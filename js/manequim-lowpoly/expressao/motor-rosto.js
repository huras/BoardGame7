/**
 * Compositor do rosto: junta as camadas em uma pose por quadro.
 * Ordem: neutra → emoção → olhar (olhos lideram, cabeça acompanha) → pálpebra segue o olhar →
 * reações de sobrancelha → fala (coarticulada) → oscilação de riso → piscar → ruído de vida → limites.
 *
 * O alvo do olhar chega em radianos no espaço da cabeça *antes* da rotação aditiva que este motor pede,
 * então não há realimentação: olhos = alvo − rotação atual da cabeça.
 */
import { criarMotorPiscar } from "../../olhos-anime/motor-piscar.js";
import { criarMotorOlhar } from "../../olhos-anime/motor-olhar.js";
import { TIMING_OLHAR } from "../../olhos-anime/constantes.js";
import { poseNeutra, copiarPose, somarDeslocamento, limitarPose } from "./pose-rosto.js";
import { criarMotorFala } from "./motor-fala.js";
import { criarMisturadorEmocoes } from "./emocoes.js";

/** Alcance dos olhos (rad) que corresponde a olharX/olharY = ±1. */
const ALCANCE_OLHO = { yaw: 0.45, pitch: 0.35 };
/** Quanto do alvo a cabeça assume e o limite dela (rad). */
const CABECA = { fracao: 0.42, yawMax: 0.42, pitchMax: 0.28, taxa: 4.5 };
const SALTO_PISCA = 0.55;
const INTERVALO_MIN_PISCA_SALTO = 0.9;

const limitar = (v, min, max) => Math.min(max, Math.max(min, v));
const suavizar = (atual, alvo, taxa, dt) => atual + (alvo - atual) * (1 - Math.exp(-taxa * dt));

/** Soma de senoides com frequências irracionais entre si: ruído suave e não periódico. */
function ruido(t, semente) {
  return (
    Math.sin(t * 0.73 + semente * 1.7) * 0.5 +
    Math.sin(t * 1.37 + semente * 3.1) * 0.3 +
    Math.sin(t * 2.71 + semente * 5.3) * 0.2
  );
}

export function criarMotorRosto({ aoEventoFala, emocaoInicial } = {}) {
  const piscar = criarMotorPiscar();
  const olhar = criarMotorOlhar({ seguirPonteiro: true, saccades: true });
  const fala = criarMotorFala({ aoEvento: aoEventoFala });
  const emocoes = criarMisturadorEmocoes({ inicial: emocaoInicial });

  const neutra = poseNeutra();
  const pose = poseNeutra();
  const deslocamentoFala = { boca: null };
  const cabeca = { yaw: 0, pitch: 0, roll: 0 };
  const saida = { pose, cabeca, fala: null, emocao: emocoes.atual };

  let tempo = 0;
  let alvoOlhar = null;
  let seguirCursor = true;
  let cabecaAcompanha = true;
  let pesoFalando = 0;
  let anteriorX = 0;
  let anteriorY = 0;
  let desdeUltimoPiscaSalto = 10;

  function atualizar(dtBruto) {
    const dt = Math.min(0.1, Math.max(0, dtBruto));
    tempo += dt;
    copiarPose(pose, neutra);

    const comp = emocoes.aplicar(dt, pose);
    piscar.definirIntervalo(comp.intervaloPiscar);
    olhar.definirSaccades(comp.saccades > 0.35);

    const estadoFala = fala.atualizar(dt);
    pesoFalando = suavizar(pesoFalando, estadoFala.falando ? 1 : 0, estadoFala.falando ? 12 : 4, dt);

    // Alvo total do olhar (rad): cursor ponderado pela emoção + desvio próprio da emoção.
    const usarCursor = seguirCursor && alvoOlhar;
    const alvoYaw = (usarCursor ? alvoOlhar.yaw * comp.pesoCursor : 0) + comp.desvioOlharX * ALCANCE_OLHO.yaw;
    const alvoPitch = (usarCursor ? alvoOlhar.pitch * comp.pesoCursor : 0) + comp.desvioOlharY * ALCANCE_OLHO.pitch;

    // Cabeça segue uma fração do alvo, mais devagar que os olhos.
    const acompanha = cabecaAcompanha ? 1 : 0;
    const alvoCabecaYaw = limitar(alvoYaw * CABECA.fracao * acompanha, -CABECA.yawMax, CABECA.yawMax) + comp.cabecaYaw;
    const alvoCabecaPitch =
      limitar(alvoPitch * CABECA.fracao * acompanha, -CABECA.pitchMax, CABECA.pitchMax) + comp.cabecaPitch;
    const balanco = Math.sin(tempo * Math.PI * 2 * comp.frequenciaOscilacao) * comp.oscilacao;
    cabeca.yaw = suavizar(cabeca.yaw, alvoCabecaYaw, CABECA.taxa, dt);
    cabeca.pitch = suavizar(cabeca.pitch, alvoCabecaPitch, CABECA.taxa, dt);
    cabeca.roll = suavizar(cabeca.roll, comp.cabecaRoll, CABECA.taxa * 0.6, dt);

    // Olhos compensam o que a cabeça já virou.
    const nx = limitar((alvoYaw - cabeca.yaw) / ALCANCE_OLHO.yaw, -1, 1);
    const ny = limitar((alvoPitch - cabeca.pitch) / ALCANCE_OLHO.pitch, -1, 1);
    olhar.definirPonteiroNormalizado(nx, ny);
    const olho = olhar.atualizar(dt);
    const gx = olho.x / TIMING_OLHAR.amplitudeMax;
    const gy = olho.y / TIMING_OLHAR.amplitudeMax;

    // Saltos grandes de olhar puxam uma piscada (comportamento real de sacada).
    desdeUltimoPiscaSalto += dt;
    if (Math.hypot(nx - anteriorX, ny - anteriorY) > SALTO_PISCA && desdeUltimoPiscaSalto > INTERVALO_MIN_PISCA_SALTO) {
      piscar.pedirPiscar();
      desdeUltimoPiscaSalto = 0;
    }
    anteriorX = suavizar(anteriorX, nx, 6, dt);
    anteriorY = suavizar(anteriorY, ny, 6, dt);

    for (const lado of [pose.olhos.esquerdo, pose.olhos.direito]) {
      lado.olharX = gx;
      lado.olharY = gy;
      // Pálpebra superior acompanha o olho; inferior sobe um pouco olhando para cima.
      lado.abertura += gy * 0.18;
      lado.apertoInferior += Math.max(0, gy) * 0.12;
    }

    const enfase = estadoFala.enfase * comp.falaAmplitude;
    const reacaoSobrancelha = gy * 0.22 + enfase * 0.28 + estadoFala.pergunta * 0.3;
    pose.sobrancelhas.esquerda.altura += reacaoSobrancelha + gx * 0.06 + ruido(tempo, 1) * 0.03;
    pose.sobrancelhas.direita.altura += reacaoSobrancelha - gx * 0.06 + ruido(tempo, 2) * 0.03;
    pose.sobrancelhas.esquerda.inclinacaoInterna += estadoFala.pergunta * 0.15;
    pose.sobrancelhas.direita.inclinacaoInterna += estadoFala.pergunta * 0.15;

    // Durante a fala a abertura vem dos visemas: a da emoção recua para B/M/P conseguirem fechar.
    pose.boca.abertura *= 1 - 0.8 * pesoFalando;
    deslocamentoFala.boca = estadoFala.boca;
    somarDeslocamento(pose, deslocamentoFala, comp.falaAmplitude);

    pose.boca.abertura += (balanco * 0.5 + 0.5) * 0.16 * comp.oscilacao * (1 - pesoFalando) - 0.08 * comp.oscilacao;
    cabeca.pitch += balanco * 0.018 - enfase * 0.035;

    const aberturas = piscar.atualizar(dt);
    pose.olhos.esquerdo.abertura *= aberturas.esquerda;
    pose.olhos.direito.abertura *= aberturas.direita;

    pose.boca.cantos += ruido(tempo, 3) * 0.02;
    cabeca.yaw += ruido(tempo * 0.6, 4) * 0.008;
    cabeca.pitch += ruido(tempo * 0.6, 5) * 0.006;

    limitarPose(pose);
    saida.fala = estadoFala;
    saida.emocao = emocoes.atual;
    return saida;
  }

  function definirEmocao(nome, intensidade = 1) {
    const mudou = nome !== emocoes.atual;
    emocoes.definir(nome, intensidade);
    if (mudou && Math.random() < 0.6) piscar.pedirPiscar();
  }

  return {
    atualizar,
    definirEmocao,
    falar: (texto, opcoes) => fala.falar(texto, opcoes),
    parar: () => fala.parar(),
    /** @param {{ yaw: number, pitch: number } | null} alvo radianos no espaço da cabeça (sem a rotação aditiva). */
    definirAlvoOlhar(alvo) {
      alvoOlhar = alvo;
    },
    definirSeguirCursor(ativo) {
      seguirCursor = Boolean(ativo);
    },
    definirCabecaAcompanha(ativo) {
      cabecaAcompanha = Boolean(ativo);
    },
    piscar: () => piscar.pedirPiscar(),
    get estado() {
      return saida;
    },
    get emocao() {
      return emocoes.atual;
    },
  };
}
