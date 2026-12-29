import * as THREE from "three";
import { COM_ALVOS } from "../../fisica-personagem.js";
import { centroDaParte } from "../armas/misseis.js";
import { criarHudMira } from "../hud-mira.js";
import { GOLPES, comboDe, duracaoGolpe, faseDoGolpe, instanteImpacto } from "./golpes.js";
import { criarPoseCorpoACorpo } from "./pose-corpo-a-corpo.js";

const CONFIG = {
  cor: 0xe8b070,
  alcanceAlvo: 2.8,
  manterGuarda: 1.2,
  janelaCombo: 0.5,
  desalinho: 0.4,
  esperaGiro: 0.3,
  cone: 0.55,
  tremor: 0.07,
};

/**
 * Combate corpo a corpo sem arma de fogo: o clique encadeia socos e chutes, ou golpes de
 * machadinha para quem tem uma. Segurar a mira mantém a guarda.
 * @param {{
 *   fisica: any,
 *   camera: THREE.Camera,
 *   personagem: import("../../personagem-jogavel.js").PersonagemJogavel,
 *   efeitosMundo: ReturnType<typeof import("../../efeitos-mundo.js").criarEfeitosMundo>,
 *   alvos: () => any,
 *   elementos?: { mira?: HTMLElement | null, acerto?: HTMLElement | null },
 *   tremer?: (forca: number) => void,
 * }} p
 */
export function criarCombateCorpoACorpo({ fisica, camera, personagem, efeitosMundo, alvos, elementos = {}, tremer = () => {} }) {
  const { vfx, audio, fumaca } = efeitosMundo;
  const pose = criarPoseCorpoACorpo(personagem);
  const hud = criarHudMira(elementos.mira ?? null, elementos.acerto ?? null);
  const marcarAcerto = (tipo) => hud.marcarAcerto(tipo);
  efeitosMundo.definirMarcador(marcarAcerto);
  const peito = personagem.articulacoes.Spine2 ?? personagem.articulacoes.Hips;
  const arma = personagem.machadinha ?? null;
  const armado = () => !!arma?.grupo.visible;

  const decisao = { forcarMira: false, rumoMira: null };
  const fase = { fase: "pronta", preparo: 0, impacto: 0 };
  const estadoPose = { guarda: 0, golpe: null, preparo: 0, impacto: 0 };
  const origem = new THREE.Vector3();
  const pontoAlvo = new THREE.Vector3();
  const candidato = new THREE.Vector3();
  const frente = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const fim = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const tmp = new THREE.Vector3();

  let golpe = null;
  let nomeGolpe = "";
  let tempo = -1;
  let combo = 0;
  let desdeUltimo = Infinity;
  let guarda = 0;
  let manter = 0;
  let mirando = false;
  let apertado = false;
  let pendente = false;
  let esperaGiro = 0;
  let alvo = null;
  let rumoAlvo = null;
  let golpes = 0;
  let acertos = 0;

  function procurarAlvo() {
    alvo = null;
    rumoAlvo = null;
    const campo = alvos();
    if (!campo) return;
    peito.getWorldPosition(origem);
    camera.getWorldDirection(frente);
    frente.y = 0;
    frente.normalize();
    let menor = CONFIG.alcanceAlvo;
    for (const { parte } of campo.travaveis ?? []) {
      if (!parte.atingivel) continue;
      centroDaParte(parte, candidato);
      tmp.subVectors(candidato, origem);
      const d = tmp.length();
      if (d >= menor || d < 0.1) continue;
      const h = Math.hypot(tmp.x, tmp.z) || 1;
      if ((tmp.x * frente.x + tmp.z * frente.z) / h < -0.4) continue;
      menor = d;
      alvo = parte;
      pontoAlvo.copy(candidato);
    }
    if (alvo) rumoAlvo = Math.atan2(pontoAlvo.x - origem.x, pontoAlvo.z - origem.z);
  }

  function atingir(rumo) {
    const campo = alvos();
    if (!campo) return;
    peito.getWorldPosition(origem);
    frente.set(Math.sin(rumo), 0, Math.cos(rumo));
    let melhor = null;
    let menor = golpe.alcance;
    for (const { parte } of campo.travaveis ?? []) {
      if (!parte.atingivel) continue;
      centroDaParte(parte, candidato);
      tmp.subVectors(candidato, origem);
      const h = Math.hypot(tmp.x, tmp.z);
      if (h >= menor || Math.abs(tmp.y) > 1.2) continue;
      if (h > 0.3 && (tmp.x * frente.x + tmp.z * frente.z) / h < CONFIG.cone) continue;
      menor = h;
      melhor = parte;
      fim.copy(candidato);
    }
    if (!melhor) {
      /* Sem parte travável: tenta um raio à frente. */
      const hit = fisica.lancarRaio(origem, frente, golpe.alcance, COM_ALVOS);
      if (!hit || !campo.parteDoColisor?.(hit.colisor)) return;
      melhor = campo.parteDoColisor(hit.colisor);
      fim.set(hit.ponto.x, hit.ponto.y, hit.ponto.z);
    }
    dir.subVectors(fim, origem).normalize();
    normal.copy(dir).negate();
    campo.registrarTiro?.();
    const resultado = campo.registrarImpacto({ colisor: melhor.colisor, ponto: fim, normal, nivel: 1, poder: armado() ? 0.3 : 0, direcao: dir }, { quebrarSeErrar: false });
    vfx.impacto(fim, normal, CONFIG.cor, { escala: resultado ? 0.7 : 0.4, faiscas: resultado ? 8 : 3, luz: 0.3 });
    audio.impactoLanca();
    tremer(CONFIG.tremor);
    if (resultado) {
      acertos += 1;
      marcarAcerto(resultado.tipo);
    }
  }

  function cancelar() {
    golpe = null;
    tempo = -1;
    pendente = false;
    esperaGiro = 0;
    manter = 0;
    alvo = null;
    rumoAlvo = null;
    faseDoGolpe(null, -1, fase);
  }

  function guardarArma() {
    if (arma?.naMao) arma.guardar();
  }

  return {
    decidir(dt, e) {
      mirando = e.mirar;
      const clicou = e.atirar && !apertado;
      apertado = e.atirar;
      if (clicou && (tempo < 0 || tempo > instanteImpacto(golpe))) pendente = true;
      if (pendente || tempo >= 0) manter = CONFIG.manterGuarda;
      else manter = Math.max(0, manter - dt);
      const ativo = mirando || manter > 0;
      guarda += ((ativo ? 1 : 0) - guarda) * (1 - Math.exp(-(ativo ? 14 : 5) * dt));
      if (!ativo && guarda < 0.01) guarda = 0;

      if (!mirando && manter > 0) {
        if ((pendente && tempo < 0) || !alvo) procurarAlvo();
        else if (alvo.atingivel) {
          peito.getWorldPosition(origem);
          centroDaParte(alvo, pontoAlvo);
          if (origem.distanceTo(pontoAlvo) > CONFIG.alcanceAlvo + 0.5) procurarAlvo();
          else rumoAlvo = Math.atan2(pontoAlvo.x - origem.x, pontoAlvo.z - origem.z);
        } else {
          alvo = null;
          rumoAlvo = null;
        }
      } else {
        alvo = null;
        rumoAlvo = null;
      }
      decisao.forcarMira = !mirando && manter > 0 && rumoAlvo !== null;
      decisao.rumoMira = decisao.forcarMira ? rumoAlvo : null;
      return decisao;
    },
    posAnimacao() {},
    atualizar(dt, { rumo } = { rumo: 0 }) {
      if (armado() && guarda > 0.3 && !arma.naMao) arma.sacar();
      else if (arma?.naMao && (guarda < 0.1 || !armado())) arma.guardar();

      let impacto = false;
      if (tempo < 0) desdeUltimo += dt;
      if (pendente && tempo < 0) {
        esperaGiro += dt;
        const desalinho = rumoAlvo === null ? 0 : Math.abs(Math.atan2(Math.sin(rumoAlvo - rumo), Math.cos(rumoAlvo - rumo)));
        if (desalinho < CONFIG.desalinho || esperaGiro > CONFIG.esperaGiro) {
          const lista = comboDe(armado());
          combo = desdeUltimo < CONFIG.janelaCombo ? (combo + 1) % lista.length : 0;
          nomeGolpe = lista[combo];
          golpe = GOLPES[nomeGolpe];
          tempo = 0;
          pendente = false;
          esperaGiro = 0;
          golpes += 1;
        }
      } else if (tempo >= 0) {
        const antes = tempo;
        tempo += dt;
        if (antes < golpe.recuo && tempo >= golpe.recuo) audio.estocadaLanca();
        const instante = instanteImpacto(golpe);
        if (antes < instante && tempo >= instante) impacto = true;
        if (!impacto && tempo >= duracaoGolpe(golpe)) {
          tempo = -1;
          golpe = null;
          desdeUltimo = 0;
        }
      }
      faseDoGolpe(golpe, impacto ? instanteImpacto(golpe) : tempo, fase);
      estadoPose.guarda = guarda;
      estadoPose.golpe = golpe;
      estadoPose.preparo = fase.preparo;
      estadoPose.impacto = fase.impacto;
      pose.aplicar(estadoPose);
      if (impacto) atingir(rumo);

      hud.atualizarAcerto(dt);
      hud.atualizar({ visivel: mirando, repouso: !mirando, anel: tempo >= 0 ? tempo / duracaoGolpe(golpe) : 0, cor: CONFIG.cor, pulsando: false, arma: "canhao", giro: 0 });
    },
    guardar() {
      cancelar();
      guarda = 0;
      pose.zerar();
      guardarArma();
      hud.esconder();
    },
    recolher: cancelar,
    get alvoAuto() {
      return alvo ? pontoAlvo : null;
    },
    get depuracao() {
      return {
        arma: armado() ? "Machadinha" : "Corpo a corpo",
        montada: arma?.naMao ? "mão" : "punhos",
        fase: fase.fase,
        progresso: tempo >= 0 ? tempo / duracaoGolpe(golpe) : 0,
        peso: guarda,
        alinhamento: 0,
        detalhe: `${nomeGolpe || "—"} · golpes ${golpes} · acertos ${acertos}`,
        fumaca: fumaca.total,
        slots: [],
        cobertura: 0,
        autoMira: alvo ? `alvo próximo: ${alvo.nome ?? "alvo"}` : "alvo próximo: nenhum",
      };
    },
    liberar() {
      cancelar();
      guarda = 0;
      apertado = false;
      pose.zerar();
      guardarArma();
      efeitosMundo.definirMarcador(null);
      hud.esconder();
    },
  };
}
