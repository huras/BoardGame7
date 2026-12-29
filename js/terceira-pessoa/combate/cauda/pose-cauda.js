import * as THREE from "three";
import { suavizarMola } from "../../camera-orbital.js";

/**
 * Curvas da cauda ao longo da cadeia (t = 0 na raiz, 1 na ponta), no referencial do corpo:
 * - arfagem: ângulo do segmento a partir da horizontal para trás (0 = para trás, π/2 = para
 *   cima, além disso passa para a frente; negativo desce);
 * - lado: quanto o segmento puxa para a direita dela (−X do corpo), somado à direção.
 */
export const CONFIG_CAUDA = {
  repouso: {
    arfagem: [
      [0, -0.25],
      [0.3, -0.95],
      [0.6, -1.2],
      [0.82, -0.75],
      [1, 0.55],
    ],
    lado: [
      [0, 0],
      [1, 0.12],
    ],
  },
  /** Escorpião: sobe atrás dela e arqueia para a frente por cima do ombro direito. */
  mira: {
    arfagem: [
      [0, 0.35],
      [0.35, 1.3],
      [0.65, 1.85],
      [1, 2.55],
    ],
    lado: [
      [0, 0],
      [0.35, 0.22],
      [0.7, 0.8],
      [1, 0.7],
    ],
  },
  /** Juntas da ponta que viram para o alvo (a última aponta direto para ele). */
  juntasMira: 4,
  /** Balanço parado: amplitude (rad e fração lateral) e frequências (rad/s). */
  balanco: { arfagem: 0.12, lado: 0.22, frequenciaArfagem: 1.3, frequenciaLado: 0.9, fase: 0.45 },
  /** Atraso da cauda quando ela gira: fração lateral por rad/s de giro, limite e assentamento (s). */
  atrasoGiro: { ganho: 0.12, maximo: 0.55, tempo: 0.35 },
  /** Coice: quanto a ponta levanta por unidade de recuo. */
  coice: 0.9,
};

const CIMA = new THREE.Vector3(0, 1, 0);

/** Interpolação linear por trechos numa tabela [[t, valor], ...] ordenada por t. */
export function valorNoPerfil(tabela, t) {
  if (t <= tabela[0][0]) return tabela[0][1];
  for (let i = 1; i < tabela.length; i += 1) {
    const [t1, v1] = tabela[i];
    if (t <= t1) {
      const [t0, v0] = tabela[i - 1];
      return v0 + (v1 - v0) * ((t - t0) / (t1 - t0));
    }
  }
  return tabela[tabela.length - 1][1];
}

function anguloMaisCurto(de, para) {
  return Math.atan2(Math.sin(para - de), Math.cos(para - de));
}

/**
 * Pose procedural da cauda segmentada: curva de repouso com balanço e atraso nos giros,
 * curva de mira (arco de escorpião por cima do ombro direito) e, com alvo, as últimas juntas
 * viram até a ponta apontar para ele. `peso` mistura repouso e mira pelos ângulos da curva
 * (a cauda varre o caminho, não corta por dentro do corpo).
 * Cada junta é um grupo com o segmento ao longo do +Y local; a junta seguinte fica no fim dele.
 * @param {{ raiz: THREE.Object3D, juntas: THREE.Object3D[], comprimentos: number[], ponta: THREE.Object3D }} cauda
 * @param {THREE.Object3D} corpo grupo do personagem (frente em +Z local)
 */
export function criarPoseCauda(cauda, corpo) {
  const { raiz, juntas, comprimentos, ponta } = cauda;
  const n = juntas.length;
  const direcoes = juntas.map(() => new THREE.Vector3());
  const posicoes = Array.from({ length: n + 1 }, () => new THREE.Vector3());
  const qCorpo = new THREE.Quaternion();
  const qPai = new THREE.Quaternion();
  const qInversa = new THREE.Quaternion();
  const qGiro = new THREE.Quaternion();
  const qCheio = new THREE.Quaternion();
  const local = new THREE.Vector3();
  const paraAlvo = new THREE.Vector3();
  const escala = new THREE.Vector3();
  const boca = new THREE.Vector3();
  const direcaoPonta = new THREE.Vector3();
  const cimaMundo = new THREE.Vector3();
  const identidade = new THREE.Quaternion();

  let tempo = 0;
  let rumoAnterior = null;
  const atraso = { valor: 0, vel: { v: 0 } };

  /** Direção do segmento no referencial do corpo a partir da arfagem e do lado. */
  function direcaoNoCorpo(arfagem, lado, alvo) {
    return alvo.set(-lado, Math.sin(arfagem), -Math.cos(arfagem)).normalize();
  }

  /** Gira `dir` em direção a `para` pela fração `w` (0 = fica, 1 = igual a `para`). */
  function virarPara(dir, para, w) {
    if (w <= 0) return;
    qCheio.setFromUnitVectors(dir, para);
    qGiro.slerpQuaternions(identidade, qCheio, Math.min(1, w));
    dir.applyQuaternion(qGiro).normalize();
  }

  /**
   * @param {number} dt
   * @param {{ peso: number, alvo?: THREE.Vector3 | null, rumo?: number, recuo?: number }} p
   *   peso: 0 repouso, 1 mira · alvo: ponto no mundo · rumo: guinada do corpo · recuo: coice (0..1)
   */
  function atualizar(dt, { peso, alvo = null, rumo = 0, recuo = 0 }) {
    tempo += dt;
    const giro = rumoAnterior === null || dt <= 0 ? 0 : anguloMaisCurto(rumoAnterior, rumo) / dt;
    rumoAnterior = rumo;
    const { ganho, maximo, tempo: tempoAtraso } = CONFIG_CAUDA.atrasoGiro;
    const alvoAtraso = THREE.MathUtils.clamp(-giro * ganho, -maximo, maximo);
    atraso.valor = dt > 0 ? suavizarMola(atraso.valor, alvoAtraso, atraso.vel, tempoAtraso, dt) : atraso.valor;

    corpo.getWorldQuaternion(qCorpo);
    raiz.updateWorldMatrix(true, false);
    raiz.getWorldPosition(posicoes[0]);
    raiz.getWorldScale(escala);
    raiz.getWorldQuaternion(qPai);
    cimaMundo.copy(CIMA).applyQuaternion(qCorpo);

    const { repouso, mira, balanco, juntasMira, coice } = CONFIG_CAUDA;
    const primeiraMira = n - juntasMira;
    for (let i = 0; i < n; i += 1) {
      const t = n > 1 ? i / (n - 1) : 1;
      const onda = tempo - i * balanco.fase;
      const arfagemRepouso =
        valorNoPerfil(repouso.arfagem, t) + balanco.arfagem * Math.sin(onda * balanco.frequenciaArfagem) * t;
      const ladoRepouso =
        valorNoPerfil(repouso.lado, t) + balanco.lado * Math.sin(onda * balanco.frequenciaLado) * t + atraso.valor * t;
      const arfagem = THREE.MathUtils.lerp(arfagemRepouso, valorNoPerfil(mira.arfagem, t), peso);
      const lado = THREE.MathUtils.lerp(ladoRepouso, valorNoPerfil(mira.lado, t), peso);
      const dir = direcaoNoCorpo(arfagem, lado, direcoes[i]).applyQuaternion(qCorpo);

      if (i >= primeiraMira) {
        const w = (i - primeiraMira + 1) / juntasMira;
        if (alvo) {
          paraAlvo.subVectors(alvo, posicoes[i]);
          if (paraAlvo.lengthSq() > 1e-8) virarPara(dir, paraAlvo.normalize(), w * peso);
        }
        if (recuo > 0) dir.addScaledVector(cimaMundo, recuo * coice * w).normalize();
      }
      posicoes[i + 1].copy(posicoes[i]).addScaledVector(dir, comprimentos[i] * escala.y);
    }

    for (let i = 0; i < n; i += 1) {
      qInversa.copy(qPai).invert();
      local.copy(direcoes[i]).applyQuaternion(qInversa);
      juntas[i].quaternion.setFromUnitVectors(CIMA, local);
      qPai.multiply(juntas[i].quaternion);
    }
    juntas[0].updateMatrixWorld(true);
    ponta.getWorldPosition(boca);
    direcaoPonta.copy(direcoes[n - 1]);
  }

  return {
    atualizar,
    /** Boca do emissor no mundo (depois de `atualizar`). */
    boca,
    /** Eixo do último segmento no mundo (depois de `atualizar`). */
    direcao: direcaoPonta,
    zerar() {
      tempo = 0;
      rumoAnterior = null;
      atraso.valor = 0;
      atraso.vel.v = 0;
    },
  };
}
