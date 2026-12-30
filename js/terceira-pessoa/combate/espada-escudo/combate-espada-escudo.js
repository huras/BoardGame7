import * as THREE from "three";
import { COM_ALVOS } from "../../fisica-personagem.js";
import { centroDaParte } from "../armas/misseis.js";
import { criarHudMira } from "../hud-mira.js";
import {
  ALCANCE_CHUTE,
  ALCANCE_ESPADA,
  ESPERA_GUARDAR,
  JANELA_COMBO,
  golpeDe,
  instanteImpacto,
  podeEncadear,
} from "./golpes.js";

const CONFIG = {
  cor: 0xd0d6de,
  alcanceAlvo: 2.9,
  cone: 0.5,
  tremor: 0.08,
  ritmoSaque: 1.15,
};

/**
 * Combate com espada e escudo: o clique encadeia cortes, o botão direito bloqueia e F chuta.
 * Os clipes tocam no grafo como especiais prefixados (`espada-slash`...).
 */
export function criarCombateEspadaEscudo({
  fisica,
  camera,
  personagem,
  grafo,
  info,
  efeitosMundo,
  alvos,
  elementos = {},
  tremer = () => {},
}) {
  const { vfx, audio } = efeitosMundo;
  const hud = criarHudMira(elementos.mira ?? null, elementos.acerto ?? null);
  const marcarAcerto = (tipo) => hud.marcarAcerto(tipo);
  const kit = personagem.kitEspada;
  const peito = personagem.articulacoes.Spine2 ?? personagem.articulacoes.Hips;
  const origem = new THREE.Vector3();
  const pontoAlvo = new THREE.Vector3();
  const candidato = new THREE.Vector3();
  const frente = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const fim = new THREE.Vector3();
  const ponta = new THREE.Vector3();
  const baseLamina = new THREE.Vector3();

  const decisao = { forcarMira: false, rumoMira: null };
  let mirando = false;
  let apertado = false;
  let chutePedido = false;
  let bloqueando = false;
  let golpe = null;
  let tempo = -1;
  let impactoFeito = false;
  let combo = 0;
  let desdeUltimo = Infinity;
  let pendente = false;
  let ocioso = 0;
  let sacando = false;
  let guardando = false;
  let reagindo = false;
  let golpes = 0;
  let acertos = 0;
  let alvo = null;
  let rumoAlvo = null;

  const nomeClipe = (slot) => `espada-${slot}`;
  const dados = (slot) => info[slot] ?? info[nomeClipe(slot)];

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
      const d = origem.distanceTo(candidato);
      if (d < menor) {
        menor = d;
        alvo = parte;
        pontoAlvo.copy(candidato);
      }
    }
    if (alvo) rumoAlvo = Math.atan2(pontoAlvo.x - origem.x, pontoAlvo.z - origem.z);
  }

  function atingir(rumo, alcance) {
    const campo = alvos();
    if (!campo) return;
    kit.ponta.getWorldPosition(ponta);
    kit.espada.grupo.getWorldPosition(baseLamina);
    origem.copy(ponta);
    frente.set(Math.sin(rumo), 0, Math.cos(rumo));
    let melhor = null;
    let menor = alcance;
    for (const { parte } of campo.travaveis ?? []) {
      if (!parte.atingivel) continue;
      centroDaParte(parte, candidato);
      tmpDist(candidato);
      if (distTmp >= menor || Math.abs(candidato.y - origem.y) > 1.3) continue;
      if (distTmp > 0.25 && (dxTmp * frente.x + dzTmp * frente.z) / distTmp < CONFIG.cone) continue;
      menor = distTmp;
      melhor = parte;
      fim.copy(candidato);
    }
    if (!melhor) {
      const hit = fisica.lancarRaio(peito.getWorldPosition(origem), frente, alcance, COM_ALVOS);
      if (!hit || !campo.parteDoColisor?.(hit.colisor)) return;
      melhor = campo.parteDoColisor(hit.colisor);
      fim.set(hit.ponto.x, hit.ponto.y, hit.ponto.z);
    }
    dir.subVectors(fim, origem).normalize();
    campo.registrarTiro?.();
    const resultado = campo.registrarImpacto(
      { colisor: melhor.colisor, ponto: fim, normal: dir.clone().negate(), nivel: 1, poder: 0.45, direcao: dir },
      { quebrarSeErrar: false },
    );
    vfx.impacto(fim, dir.clone().negate(), CONFIG.cor, { escala: resultado ? 0.85 : 0.4, faiscas: resultado ? 10 : 4, luz: 0.35 });
    audio.impactoLanca();
    tremer(CONFIG.tremor);
    if (resultado) {
      acertos += 1;
      hud.marcarAcerto(resultado.tipo);
    }
  }

  let dxTmp = 0;
  let dzTmp = 0;
  let distTmp = 0;
  function tmpDist(p) {
    dxTmp = p.x - origem.x;
    dzTmp = p.z - origem.z;
    distTmp = Math.hypot(dxTmp, dzTmp);
  }

  function tocar(slot, ritmo = 1) {
    return grafo.tocarEspecial(nomeClipe(slot), { ritmo });
  }

  function sacar() {
    if (kit.naMao || sacando) return true;
    sacando = true;
    kit.sacar();
    grafo.definirPosturaEspada?.(true);
    tocar("sacar", CONFIG.ritmoSaque);
    return false;
  }

  function guardar() {
    if (!kit.naMao || guardando) return;
    guardando = true;
    tocar("guardar", CONFIG.ritmoSaque);
  }

  function iniciarGolpe(slot) {
    golpe = slot;
    tempo = 0;
    impactoFeito = false;
    pendente = false;
    golpes += 1;
    tocar(slot, 1.05);
    audio.estocadaLanca();
  }

  return {
    preparar(e) {
      mirando = !!e.mirar;
      bloqueando = mirando && kit.vestido && kit.naMao && !sacando && !guardando && !reagindo && tempo < 0;
    },
    ativar() {
      efeitosMundo.definirMarcador(marcarAcerto);
    },
    decidir(dt, e) {
      mirando = e.mirar;
      const clicou = e.atirar && !apertado;
      apertado = e.atirar;
      if (e.detonar) chutePedido = true;
      if (clicou) pendente = true;
      bloqueando = mirando && kit.naMao && !sacando && !guardando && tempo < 0;
      if (!kit.naMao || bloqueando || tempo >= 0 || sacando || guardando) ocioso = 0;
      else ocioso += dt;
      if (!mirando && (pendente || tempo >= 0)) procurarAlvo();
      else {
        alvo = null;
        rumoAlvo = null;
      }
      decisao.forcarMira = kit.naMao && (bloqueando || rumoAlvo !== null);
      decisao.rumoMira = rumoAlvo;
      return decisao;
    },
    posAnimacao() {},
    atualizar(dt, { rumo, dePe = true, agachado = false } = { rumo: 0 }) {
      if (!kit.vestido) return;
      if (sacando && grafo.estado !== "especial") {
        sacando = false;
        grafo.definirPosturaEspada?.(true);
      }
      if (guardando && grafo.estado !== "especial") {
        guardando = false;
        kit.guardar();
        grafo.definirPosturaEspada?.(false);
      }
      if (reagindo && grafo.estado !== "especial") reagindo = false;

      if (bloqueando && tempo < 0 && !sacando && !guardando && !reagindo) {
        grafo.tocarEspecial(nomeClipe(agachado || !dePe ? "agachado-bloqueio-parado" : "bloqueio-parado"), { repetir: true });
      } else if (!bloqueando && grafo.estado === "especial" && tempo < 0 && !sacando && !guardando && !reagindo) {
        grafo.soltarEspecial();
      }

      if (tempo < 0) desdeUltimo += dt;
      const ocupado = sacando || guardando || reagindo;
      if (!ocupado && (pendente || chutePedido) && tempo < 0) {
        if (!sacar()) {
          /* espera o saque */
        } else if (chutePedido) {
          chutePedido = false;
          iniciarGolpe("chute");
        } else if (pendente) {
          combo = desdeUltimo < JANELA_COMBO ? combo + 1 : 0;
          iniciarGolpe(golpeDe(agachado || !dePe, combo));
        }
      } else if (tempo >= 0 && golpe) {
        tempo += dt;
        const dadosGolpe = dados(golpe);
        const impacto = instanteImpacto(info, golpe);
        if (!impactoFeito && tempo >= impacto) {
          impactoFeito = true;
          atingir(rumo, golpe === "chute" ? ALCANCE_CHUTE : ALCANCE_ESPADA);
        }
        if (pendente && podeEncadear(tempo, impacto, dadosGolpe?.duracao ?? 1)) {
          combo = combo + 1;
          iniciarGolpe(golpeDe(agachado || !dePe, combo));
        } else if (tempo >= (dadosGolpe?.duracao ?? 0.8) / 1.05) {
          tempo = -1;
          golpe = null;
          desdeUltimo = 0;
          grafo.soltarEspecial();
        }
      }

      if (kit.naMao && ocioso > ESPERA_GUARDAR && tempo < 0 && !bloqueando && !ocupado) guardar();

      if (tempo >= 0 && kit.naMao) {
        kit.ponta.getWorldPosition(ponta);
        vfx.impacto(ponta, frente.set(0, 1, 0), CONFIG.cor, { escala: 0.18, faiscas: 1, luz: 0.08 });
      }

      hud.atualizarAcerto(dt);
      hud.atualizar({
        visivel: mirando || kit.naMao,
        repouso: !mirando,
        anel: tempo >= 0 && golpe ? tempo / (dados(golpe)?.duracao ?? 1) : bloqueando ? 1 : 0,
        cor: CONFIG.cor,
        pulsando: bloqueando,
        arma: "canhao",
        giro: 0,
      });
    },
    get bloqueando() {
      return bloqueando;
    },
    receberGolpe() {
      if (bloqueando) {
        kit.escudo.grupo.getWorldPosition(fim);
        vfx.impacto(fim, frente.set(0, 0, 1), 0xf0d080, { escala: 0.7, faiscas: 12, luz: 0.45 });
        tremer(0.05);
        return;
      }
      reagindo = true;
      tempo = -1;
      golpe = null;
      tocar(Math.random() > 0.5 ? "impacto" : "impacto-2");
    },
    morrer() {
      reagindo = true;
      kit.sacar();
      grafo.definirPosturaEspada?.(true);
      tocar(Math.random() > 0.5 ? "morte" : "morte-2", 1);
    },
    guardar() {
      pendente = false;
      tempo = -1;
      golpe = null;
      bloqueando = false;
      kit.guardar();
      grafo.definirPosturaEspada?.(false);
      grafo.soltarEspecial();
      hud.esconder();
    },
    recolher() {
      this.guardar();
    },
    get alvoAuto() {
      return alvo ? pontoAlvo : null;
    },
    get depuracao() {
      return {
        arma: "Espada e escudo",
        montada: kit.naMao ? "mão" : "bainha",
        fase: golpe ?? (bloqueando ? "bloqueio" : "pronta"),
        progresso: tempo >= 0 && golpe ? tempo / (dados(golpe)?.duracao ?? 1) : 0,
        peso: bloqueando ? 1 : 0,
        alinhamento: 0,
        detalhe: `${golpe || "—"} · golpes ${golpes} · acertos ${acertos}`,
        fumaca: 0,
        slots: [],
        cobertura: 0,
        autoMira: alvo ? "alvo próximo" : "alvo próximo: nenhum",
      };
    },
    liberar() {
      this.guardar();
    },
  };
}
