import * as THREE from "three";
import { suavizarMola } from "../../camera-orbital.js";
import { COM_ALVOS } from "../../fisica-personagem.js";
import { criarAutoMira } from "../auto-mira/auto-mira.js";
import { criarFeixesLaser } from "../efeitos/feixe-laser.js";
import { criarTracadores } from "../efeitos/tracadores.js";
import { direcaoNoCone } from "../efeitos/vfx-armas.js";
import { criarHudAutoMira } from "../hud-auto-mira.js";
import { criarHudMira } from "../hud-mira.js";
import { criarPoseCauda } from "./pose-cauda.js";

const CONFIG = {
  /** Raio da câmera que acha o ponto mirado (m). */
  alcance: 80,
  cor: 0x4dff6a,
  /** Assentamento do peso da mira (s): a cauda sobe em arco até a posição de tiro. */
  tempoPeso: 0.11,
  /** Só dispara com a cauda quase toda erguida. */
  pesoParaDisparar: 0.8,
  /** Segurando mais que isto (s), o tiro vira carga do feixe. */
  toque: 0.28,
  /** Intervalo mínimo entre rajadas (s). */
  intervalo: 0.11,
  /** Depois de atirar, a cauda fica erguida por este tempo (s). */
  manterMira: 0.75,
  /** Se o ponto mirado sair tanto do eixo da ponta (alvo colado na câmera), o tiro segue o eixo. */
  desvioMaximo: THREE.MathUtils.degToRad(40),
  rajada: { espalhamento: THREE.MathUtils.degToRad(0.3), recuo: 0.3, tremor: 0.015 },
  feixe: { carga: 1, alcance: 120, perfurar: 5, nivel: 2, poder: 1, recuo: 1, tremor: 0.3, passoFumaca: 1.6 },
  calor: { rajada: 0.1, feixe: 0.45, limite: 1.5, esfriar: 0.6, esperaEsfriar: 0.35, travamento: 1.4 },
  /** Brilho da lente: repouso, a mais com carga cheia e clarão do disparo. */
  lente: { base: 1.4, carga: 5, clarao: 6 },
  /** Faíscas na ponta durante a carga: intervalo (s) com carga zero e cheia. */
  faiscas: [0.12, 0.035],
};

/**
 * Combate da Androide Escarlate: quem atira é a ponta da cauda. Botão direito arqueia a cauda
 * por cima do ombro e a ponta segue a retícula. Clique dispara uma rajada verde (como o drone);
 * segurando, a ponta junta carga e, ao soltar com a carga cheia, sai um feixe que atravessa
 * alvos (como o laser do braço). Soltar antes perde a carga. Rajadas e feixe esquentam e travam.
 * Sem mirar, o tiro do quadril usa a mesma auto-mira do braço: a ponta vai ao peito do alvo.
 * Uso por quadro, como o combate do braço: `decidir` antes do controlador, `posAnimacao` depois do
 * retarget e `atualizar` com a pose final (IK dos pés já aplicado) e a câmera do quadro prontas.
 * @param {{
 *   cena: THREE.Scene,
 *   fisica: any,
 *   camera: THREE.Camera,
 *   personagem: import("../../personagem-jogavel.js").PersonagemJogavel,
 *   efeitosMundo: ReturnType<typeof import("../../efeitos-mundo.js").criarEfeitosMundo>,
 *   alvos: () => any,
 *   elementos?: { mira?: HTMLElement | null, acerto?: HTMLElement | null, autoMira?: HTMLElement | null },
 *   tremer?: (forca: number) => void,
 * }} p
 */
export function criarCombateCauda({ cena, fisica, camera, personagem, efeitosMundo, alvos, elementos = {}, tremer = () => {} }) {
  const { cauda } = personagem;
  const { vfx, audio, fumaca } = efeitosMundo;
  const pose = criarPoseCauda(cauda, personagem.grupo);
  const tracadores = criarTracadores(cena);
  const feixes = criarFeixesLaser(cena);
  const hud = criarHudMira(elementos.mira ?? null, elementos.acerto ?? null);
  const marcarAcerto = (tipo) => hud.marcarAcerto(tipo);
  efeitosMundo.definirMarcador(marcarAcerto);
  const autoMira = criarAutoMira({ fisica, articulacoes: personagem.articulacoes, alvos });
  const hudAutoMira = criarHudAutoMira(elementos.autoMira ?? null);

  const pesoMira = { valor: 0, vel: { v: 0 } };
  const decisao = { forcarMira: false, rumoMira: null };
  const mover = { x: 0, y: 0 };
  const comando = { x: 0, z: 0 };
  let mirando = false;
  /** Sem o botão de mirar, com a cauda em uso: a auto-mira escolhe o alvo. */
  let querAuto = false;
  let disparandoQuadril = false;
  let apertado = false;
  let tempoApertado = 0;
  let carregando = false;
  let carga = 0;
  let rajadaPendente = false;
  let feixePendente = false;
  let espera = 0;
  let manter = 0;
  let calor = 0;
  let travada = 0;
  let semAtirar = 0;
  let recuo = 0;
  let clarao = 0;
  let faisca = 0;
  let disparos = 0;

  const cosDesvio = Math.cos(CONFIG.desvioMaximo);
  const origemCamera = new THREE.Vector3();
  const frenteCamera = new THREE.Vector3();
  const alvoCamera = new THREE.Vector3();
  const boca = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const espalhado = new THREE.Vector3();
  const origem = new THREE.Vector3();
  const fim = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const tmp = new THREE.Vector3();
  const velFumaca = new THREE.Vector3();

  function medirAlvo() {
    camera.getWorldPosition(origemCamera);
    camera.getWorldDirection(frenteCamera);
    const hit = fisica.lancarRaio(origemCamera, frenteCamera, CONFIG.alcance, COM_ALVOS);
    if (hit) alvoCamera.set(hit.ponto.x, hit.ponto.y, hit.ponto.z);
    else alvoCamera.copy(origemCamera).addScaledVector(frenteCamera, CONFIG.alcance);
  }

  /** Direcional no mundo, relativo à câmera (frente da câmera no plano + a direita dela). */
  function medirComando() {
    const n = Math.hypot(frenteCamera.x, frenteCamera.z);
    const intensidade = Math.hypot(mover.x, mover.y);
    if (n < 1e-4 || intensidade < 0.2) {
      comando.x = 0;
      comando.z = 0;
      return comando;
    }
    const fx = frenteCamera.x / n;
    const fz = frenteCamera.z / n;
    comando.x = (-fz * mover.x + fx * mover.y) / intensidade;
    comando.z = (fx * mover.x + fz * mover.y) / intensidade;
    return comando;
  }

  /** Tiro do quadril: a auto-mira troca o ponto mirado pelo peito do alvo. */
  function aplicarAutoMira(dt) {
    autoMira.atualizar(dt, {
      ativo: querAuto,
      frenteCamera,
      comando: medirComando(),
      velocidadeProjetil: 0,
    });
    if (!autoMira.alvo) return;
    alvoCamera.copy(autoMira.ponto);
  }

  /** Boca da ponta e direção até o ponto mirado, limitada ao eixo da ponta. */
  function mirarDaBoca() {
    boca.copy(pose.boca);
    dir.subVectors(alvoCamera, boca);
    if (dir.lengthSq() < 1e-6 || dir.normalize().dot(pose.direcao) < cosDesvio) dir.copy(pose.direcao);
  }

  function esquentar(quanto) {
    calor = Math.min(CONFIG.calor.limite, calor + quanto);
    semAtirar = 0;
    if (calor >= CONFIG.calor.limite) {
      travada = CONFIG.calor.travamento;
      audio.superaquecer();
      cancelarCarga(false);
    }
  }

  function cancelarCarga(avisar) {
    if (avisar && carregando && carga > 0.15) audio.falhouLaser();
    carregando = false;
    carga = 0;
    audio.pararCargaLaser();
  }

  function atirarRajada() {
    mirarDaBoca();
    direcaoNoCone(dir, CONFIG.rajada.espalhamento * (1 + (calor / CONFIG.calor.limite) * 3), espalhado);
    const campo = alvos();
    const hit = fisica.lancarRaio(boca, espalhado, CONFIG.alcance, COM_ALVOS);
    campo?.registrarTiro();
    if (hit) {
      fim.set(hit.ponto.x, hit.ponto.y, hit.ponto.z);
      normal.set(hit.normal.x, hit.normal.y, hit.normal.z);
      vfx.impacto(fim, normal, CONFIG.cor, { escala: 0.35, faiscas: 4, luz: 0 });
      const resultado = campo?.registrarImpacto({ colisor: hit.colisor, ponto: fim, normal, nivel: 0, direcao: espalhado });
      if (resultado) marcarAcerto(resultado.tipo);
    } else {
      fim.copy(boca).addScaledVector(espalhado, CONFIG.alcance);
      campo?.registrarErro();
    }
    tracadores.disparar(boca, fim, CONFIG.cor);
    vfx.clarao(boca, espalhado, CONFIG.cor, { escala: 0.4, faiscas: 2, luz: 0.5 });
    audio.tiroLaser();
    tremer(CONFIG.rajada.tremor);
    recuo = Math.min(1, recuo + CONFIG.rajada.recuo);
    clarao = 1;
    disparos += 1;
    esquentar(CONFIG.calor.rajada);
  }

  /** Feixe carregado: atravessa alvos até bater no cenário ou numa blindagem. */
  function dispararFeixe() {
    mirarDaBoca();
    const f = CONFIG.feixe;
    const campo = alvos();
    campo?.registrarTiro();
    origem.copy(boca);
    let restante = f.alcance;
    let excluir = null;
    let acertos = 0;
    fim.copy(boca).addScaledVector(dir, restante);
    for (let i = 0; i <= f.perfurar; i += 1) {
      const hit = fisica.lancarRaio(origem, dir, restante, COM_ALVOS, excluir);
      if (!hit) {
        fim.copy(origem).addScaledVector(dir, restante);
        break;
      }
      fim.set(hit.ponto.x, hit.ponto.y, hit.ponto.z);
      normal.set(hit.normal.x, hit.normal.y, hit.normal.z);
      const parte = campo?.parteDoColisor?.(hit.colisor) ?? null;
      const impacto = { colisor: hit.colisor, ponto: fim, normal, nivel: f.nivel, direcao: dir, poder: f.poder };
      if (!parte) {
        campo?.registrarImpacto(impacto, { quebrarSeErrar: false });
        vfx.impacto(fim, normal, CONFIG.cor, { escala: 1.7, faiscas: 16, luz: 2 });
        fumaca.emitir(fim, { velocidade: normal, tamanho: [0.08, 0.45], vida: 0.9, cor: 0x2f3a33, alfa: 0.45, subida: 0.5 });
        break;
      }
      const resultado = campo.registrarImpacto(impacto, { quebrarSeErrar: false, contarAcerto: acertos === 0 });
      vfx.impacto(fim, normal, CONFIG.cor, { escala: 1.3, faiscas: 12, luz: 1.5 });
      if (resultado) {
        acertos += 1;
        marcarAcerto(resultado.tipo);
        if (resultado.tipo === "ricochete") break;
      }
      origem.copy(fim);
      restante -= hit.distancia;
      excluir = hit.colisor;
      if (restante <= 0.01) break;
    }
    if (acertos === 0) campo?.registrarErro();

    feixes.disparar(boca, fim, CONFIG.cor);
    soltarRastro();
    vfx.clarao(boca, dir, CONFIG.cor, { escala: 1.8, faiscas: 10, luz: 2.5 });
    audio.pararCargaLaser();
    audio.tiroFeixe();
    tremer(f.tremor);
    recuo = 1;
    clarao = 1;
    disparos += 1;
    esquentar(CONFIG.calor.feixe);
  }

  /** Ar ionizado: fumaça fina e faíscas espalhadas pelo caminho do feixe. */
  function soltarRastro() {
    const comprimento = boca.distanceTo(fim);
    const passos = Math.min(40, Math.floor(comprimento / CONFIG.feixe.passoFumaca));
    for (let i = 1; i <= passos; i += 1) {
      tmp.copy(boca).lerp(fim, (i - Math.random() * 0.8) / (passos + 1));
      velFumaca.set(Math.random() - 0.5, Math.random() * 0.6, Math.random() - 0.5).multiplyScalar(0.4);
      fumaca.emitir(tmp, { velocidade: velFumaca, tamanho: [0.03, 0.16], vida: 0.55, cor: 0xc8ffd2, alfa: 0.22, subida: 0.3 });
      if (i % 3 === 0) vfx.faiscas(tmp, dir, 1.2, 1, CONFIG.cor, 0.5);
    }
  }

  /** Estalos na ponta enquanto a carga cresce. */
  function crepitar(dt) {
    faisca -= dt;
    if (faisca > 0) return;
    faisca = THREE.MathUtils.lerp(CONFIG.faiscas[0], CONFIG.faiscas[1], carga) * (0.6 + Math.random() * 0.8);
    vfx.faiscas(pose.boca, pose.direcao, 0.8, 1 + Math.floor(carga * 2), CONFIG.cor, 0.25 + carga * 0.3);
    audio.arranharLaser(carga);
  }

  return {
    /**
     * Antes do controlador: gatilho (toque = rajada, segurar = carga, soltar cheio = feixe).
     * @param {number} dt
     * @param {{ mirar: boolean, atirar: boolean, mover: { x: number, y: number } }} e
     * @returns {{ forcarMira: boolean, rumoMira: number | null }}
     *   rumoMira: no tiro do quadril com alvo automático, o corpo vira para ele (não para a câmera)
     */
    decidir(dt, e) {
      mirando = e.mirar;
      mover.x = e.mover.x;
      mover.y = e.mover.y;
      if (e.atirar && !apertado) {
        apertado = true;
        tempoApertado = 0;
        if (travada <= 0) rajadaPendente = true;
      } else if (e.atirar) {
        tempoApertado += dt;
        if (!carregando && carga === 0 && tempoApertado >= CONFIG.toque && travada <= 0) {
          carregando = true;
          faisca = 0;
        }
      } else if (apertado) {
        apertado = false;
        if (carregando && carga >= 1) {
          carregando = false;
          carga = 0;
          feixePendente = true;
        } else {
          cancelarCarga(true);
        }
      }
      if (carregando) carga = Math.min(1, carga + dt / CONFIG.feixe.carga);
      if (rajadaPendente || feixePendente || carregando) manter = CONFIG.manterMira;
      else manter = Math.max(0, manter - dt);

      const ativo = mirando || apertado || manter > 0;
      pesoMira.valor = THREE.MathUtils.clamp(suavizarMola(pesoMira.valor, ativo ? 1 : 0, pesoMira.vel, CONFIG.tempoPeso, dt), 0, 1);
      disparandoQuadril = !mirando && (e.atirar || manter > 0);
      querAuto = !mirando && (disparandoQuadril || carregando);
      decisao.forcarMira = apertado || manter > 0;
      decisao.rumoMira = decisao.forcarMira && !mirando ? autoMira.rumo : null;
      return decisao;
    },
    /** A cauda só é posada em `atualizar`, com a pelve final (inclinação e IK dos pés). */
    posAnimacao() {},
    /**
     * Com a pose final e a câmera do quadro prontas: posa a cauda, atira, esfria e desenha a mira.
     * @param {number} dt
     * @param {{ rumo: number }} contexto
     */
    atualizar(dt, { rumo }) {
      medirAlvo();
      aplicarAutoMira(dt);
      recuo *= Math.exp(-dt * 9);
      pose.atualizar(dt, { peso: pesoMira.valor, alvo: pesoMira.valor > 0.01 ? alvoCamera : null, rumo, recuo });

      espera = Math.max(0, espera - dt);
      // Com alvo automático, o tiro espera o ponto terminar de deslizar numa troca de alvo.
      const autoPronto = mirando || !autoMira.alvo || autoMira.assentado;
      const pronto = pesoMira.valor >= CONFIG.pesoParaDisparar && autoPronto;
      if (travada > 0) rajadaPendente = false;
      if (rajadaPendente && pronto && espera <= 0) {
        rajadaPendente = false;
        espera = CONFIG.intervalo;
        atirarRajada();
      }
      if (feixePendente && pronto) {
        feixePendente = false;
        dispararFeixe();
      }

      if (travada > 0) {
        travada = Math.max(0, travada - dt);
        calor = Math.max(0, calor - (dt * CONFIG.calor.limite) / CONFIG.calor.travamento);
        if (travada === 0) {
          calor = 0;
          audio.resfriou();
        }
      } else {
        semAtirar += dt;
        if (semAtirar > CONFIG.calor.esperaEsfriar && !carregando) calor = Math.max(0, calor - CONFIG.calor.esfriar * dt);
      }

      if (carregando) crepitar(dt);
      vfx.definirCarga(carregando ? carga * 0.8 : 0, CONFIG.cor, carga >= 1);
      efeitosMundo.boca = carregando ? pose.boca : null;
      audio.definirCargaLaser(carregando ? carga : 0);
      clarao = Math.max(0, clarao - dt * 8);
      const { base, carga: brilhoCarga, clarao: brilhoClarao } = CONFIG.lente;
      cauda.materialLente.emissiveIntensity = base + (carregando ? carga * brilhoCarga : 0) + clarao * brilhoClarao;

      tracadores.atualizar(dt);
      feixes.atualizar(dt);
      hud.atualizarAcerto(dt);
      const mirandoCauda = pesoMira.valor > 0.5;
      hudAutoMira.atualizar({ alvo: autoMira.alvo, ponto: autoMira.ponto, camera, disparando: disparandoQuadril });
      hud.atualizar({
        visivel: true,
        // Com alvo automático o tiro não vai para o centro: a retícula fica apagada.
        repouso: !mirandoCauda || autoMira.alvo !== null,
        anel: carregando ? carga : calor / CONFIG.calor.limite,
        cor: travada > 0 ? 0xff5a1f : CONFIG.cor,
        pulsando: travada > 0 || calor > CONFIG.calor.limite * 0.75 || carga >= 1,
        arma: carregando ? "laser" : "metralhadora",
        giro: 0,
      });
    },
    /** Peito do alvo da auto-mira (a cabeça olha para ele) ou null. */
    get alvoAuto() {
      return autoMira.alvo ? autoMira.ponto : null;
    },
    get pontoMirado() {
      return alvoCamera;
    },
    /** Resumo para o HUD de depuração. */
    get depuracao() {
      tmp.subVectors(alvoCamera, pose.boca).normalize();
      return {
        arma: "Cauda",
        montada: "cauda",
        fase: travada > 0 ? "travada" : carregando ? "carregando" : "pronta",
        progresso: carregando ? carga : calor / CONFIG.calor.limite,
        peso: pesoMira.valor,
        alinhamento: tmp.dot(pose.direcao),
        detalhe: `calor ${((calor / CONFIG.calor.limite) * 100).toFixed(0)}%${travada > 0 ? ` · trava ${travada.toFixed(2)} s` : ""} · disparos ${disparos}`,
        fumaca: fumaca.total,
        slots: [],
        cobertura: 0,
        autoMira: autoMira.depuracao,
      };
    },
    liberar() {
      cancelarCarga(false);
      rajadaPendente = false;
      feixePendente = false;
      apertado = false;
      manter = 0;
      pesoMira.valor = 0;
      pesoMira.vel.v = 0;
      pose.zerar();
      cauda.materialLente.emissiveIntensity = CONFIG.lente.base;
      efeitosMundo.boca = null;
      vfx.definirCarga(0, CONFIG.cor, false);
      efeitosMundo.definirMarcador(null);
      tracadores.liberar();
      feixes.liberar();
      hud.esconder();
      hudAutoMira.esconder();
      autoMira.zerar();
    },
  };
}
