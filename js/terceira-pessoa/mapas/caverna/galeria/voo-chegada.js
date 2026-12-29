import * as THREE from "three";
import { PLATAFORMA } from "./medidas-galeria.js";

/**
 * Voo de chegada da Estrela de Fogo: vem de longe pelo cânion (leste, alto), desce em curva para
 * a baía 7, passa embaixo da verga e para pairando sobre a plataforma, de nariz para o fundo.
 * Caminho por spline Catmull-Rom percorrida por comprimento de arco; o tempo é desacelerado
 * (u = 1 − (1 − t)^p), então a nave chega rápida e para sem tranco no ponto de pairar.
 * Inclinação lateral pela aceleração centrípeta (v²κ), arfagem pela subida/descida e pela freada.
 */

const [PX, PZ] = PLATAFORMA.centro;

export const VOO = Object.freeze({
  /** Duração do voo (s). */
  duracao: 22,
  /** Expoente da freada: maior chega mais rápido e freia mais tarde. */
  expoente: 2.4,
  /** Ponto de pairar: sobre a plataforma. */
  pairar: Object.freeze([PX, PLATAFORMA.topo + PLATAFORMA.pairar, PZ]),
  /** Pontos de controle (o último é o de pairar). */
  pontos: Object.freeze([
    Object.freeze([1700, 125, 292]),
    Object.freeze([1150, 112, 290]),
    Object.freeze([620, 96, 284]),
    Object.freeze([290, 72, 276]),
    Object.freeze([120, 52, 258]),
    Object.freeze([PX + 6, 34, 214]),
    Object.freeze([PX, 22, 140]),
    Object.freeze([PX, PLATAFORMA.topo + PLATAFORMA.pairar + 1.5, PZ + 18]),
    Object.freeze([PX, PLATAFORMA.topo + PLATAFORMA.pairar, PZ]),
  ]),
  /** Limite da inclinação lateral (rad). */
  inclinacaoMaxima: 0.62,
  gravidade: 9.81,
  /** Meia janela (m) da curvatura: a tabela de arco tem ~1 m de resolução, menos que isso é ruído. */
  janelaCurvatura: 6,
  /** Suavização da inclinação (desvio do filtro gaussiano, s): o piloto antecipa a curva. */
  suavizarInclinacao: 0.7,
});

/**
 * @param {typeof VOO} [config]
 * @returns {{ duracao: number, comprimento: number,
 *   pose: (t: number) => { posicao: THREE.Vector3, velocidade: THREE.Vector3, rumo: number, inclinacao: number, arfagem: number } }}
 *   t em segundos desde o início do voo · rumo: 0 = nariz para +z · inclinacao > 0: asa direita baixa · arfagem > 0: nariz para cima
 */
export function criarVoo(config = VOO) {
  const curva = new THREE.CatmullRomCurve3(config.pontos.map((p) => new THREE.Vector3(...p)), false, "centripetal");
  curva.arcLengthDivisions = 2000;
  const comprimento = curva.getLength();
  const { duracao, expoente } = config;
  const tangente = new THREE.Vector3();
  const tangente2 = new THREE.Vector3();
  const curvatura = new THREE.Vector3();
  const cruz = new THREE.Vector3();

  /** Fração do caminho (0..1) e velocidade escalar (m/s) no instante t. */
  function avancar(t) {
    const x = Math.min(1, Math.max(0, t / duracao));
    const u = 1 - (1 - x) ** expoente;
    const velocidade = (expoente * (1 - x) ** (expoente - 1) * comprimento) / duracao;
    const aceleracao = -(expoente * (expoente - 1) * (1 - x) ** Math.max(0, expoente - 2) * comprimento) / (duracao * duracao);
    return { u, velocidade, aceleracao };
  }

  /** Curvatura (dT/ds) por diferença centrada da tangente; tangente no ponto em `tangente`. */
  function medirCurvatura(u, janela) {
    curva.getTangentAt(u, tangente);
    const du = janela / comprimento;
    const u1 = Math.max(0, u - du);
    const u2 = Math.min(1, u + du);
    curva.getTangentAt(u1, curvatura);
    curva.getTangentAt(u2, tangente2);
    return curvatura.subVectors(tangente2, curvatura).divideScalar(Math.max(1e-6, (u2 - u1) * comprimento));
  }

  /**
   * Inclinação pela aceleração lateral horizontal (só a curva no plano inclina; a descida não).
   * (T × κ)·y é a curvatura lateral com sinal: contínua, sem virar de lado de um quadro pro outro.
   */
  function inclinacaoBruta(t) {
    const { u, velocidade } = avancar(t);
    medirCurvatura(u, config.janelaCurvatura);
    cruz.crossVectors(tangente, curvatura);
    return Math.atan2(-cruz.y * velocidade * velocidade, config.gravidade);
  }

  /** Tabela da inclinação filtrada (gaussiana de fase zero, bordas repetidas). */
  const PASSO = 1 / 120;
  const bruta = [];
  for (let t = 0; t <= duracao + 1e-9; t += PASSO) bruta.push(inclinacaoBruta(t));
  const sigma = config.suavizarInclinacao / PASSO;
  const raio = Math.ceil(sigma * 3);
  const pesos = Array.from({ length: raio * 2 + 1 }, (_, k) => Math.exp(-((k - raio) ** 2) / (2 * sigma * sigma)));
  const somaPesos = pesos.reduce((s, p) => s + p, 0);
  const tabela = bruta.map((_, i) => {
    let s = 0;
    for (let k = -raio; k <= raio; k += 1) s += bruta[Math.min(bruta.length - 1, Math.max(0, i + k))] * pesos[k + raio];
    // Saturação suave: chega no limite sem quina.
    return config.inclinacaoMaxima * Math.tanh(s / somaPesos / config.inclinacaoMaxima);
  });

  function inclinacaoEm(t) {
    const f = Math.min(tabela.length - 1, Math.max(0, t / PASSO));
    const i = Math.min(tabela.length - 2, Math.floor(f));
    return tabela[i] + (tabela[i + 1] - tabela[i]) * (f - i);
  }

  return {
    duracao,
    comprimento,
    pose(t) {
      const { u, velocidade, aceleracao } = avancar(t);
      const posicao = curva.getPointAt(u);
      // Aceleração com a geometria local (as nacelas têm o próprio servo para amortecer).
      medirCurvatura(u, 1.5);
      // Parada: a inclinação some junto com a velocidade (a tabela não chega a zero sozinha na borda).
      const inclinacao = inclinacaoEm(t) * Math.min(1, velocidade / 4);
      const horizontal = Math.hypot(tangente.x, tangente.z);
      const rumo = horizontal > 1e-4 ? Math.atan2(tangente.x, tangente.z) : Math.PI;
      // Nariz acompanha a subida/descida e levanta na freada (como um VTOL desacelerando).
      const subida = Math.atan2(tangente.y, Math.max(1e-4, horizontal));
      const freada = THREE.MathUtils.clamp(-aceleracao / 25, 0, 0.35);
      const arfagem = subida * 0.6 + freada * Math.min(1, velocidade / 6);
      // Aceleração: tangencial (freada) mais centrípeta (v²κ, curvatura = dT/ds).
      const aceleracaoVetor = tangente.clone().multiplyScalar(aceleracao).addScaledVector(curvatura, velocidade * velocidade);
      return { posicao, velocidade: tangente.clone().multiplyScalar(velocidade), aceleracao: aceleracaoVetor, rumo, inclinacao, arfagem };
    },
  };
}
