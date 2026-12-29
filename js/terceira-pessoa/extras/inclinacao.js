import * as THREE from "three";
import { suavizarMola } from "../camera-orbital.js";

const CONFIG = {
  /** Rolagem na curva: rad por (rad/s × m/s), com limite. */
  curva: 0.035,
  curvaMax: THREE.MathUtils.degToRad(14),
  /** Arfagem pela aceleração para a frente (rad por m/s²) e limite. */
  aceleracao: 0.012,
  aceleracaoMax: THREE.MathUtils.degToRad(9),
  /** Arrancada (dash): mergulho para a frente no máximo do empuxo, também no ar, com mola curta. */
  arranqueMax: THREE.MathUtils.degToRad(20),
  tempoArranque: 0.07,
  /** Tempo de assentamento da mola (s). */
  tempo: 0.18,
  /** Divisão entre quadril (corpo inteiro a partir do pé) e colunas. */
  divisao: [
    { nome: "Hips", fracao: 0.35 },
    { nome: "Spine", fracao: 0.3 },
    { nome: "Spine1", fracao: 0.2 },
    { nome: "Spine2", fracao: 0.15 },
  ],
};

function anguloMaisCurto(de, para) {
  return Math.atan2(Math.sin(para - de), Math.cos(para - de));
}

/**
 * Inclina o corpo na curva (velocidade angular × velocidade) e na aceleração, por cima da pose.
 * A rotação é dada no referencial do corpo e repartida entre quadril e coluna.
 * @param {Record<string, THREE.Object3D>} articulacoes
 */
export function criarInclinacao(articulacoes) {
  const juntas = CONFIG.divisao.map((d) => ({ ...d, no: articulacoes[d.nome] })).filter((j) => j.no);
  let rumoAnterior = null;
  const velAnterior = new THREE.Vector2();
  const estado = { rolagem: 0, arfagem: 0, vr: { v: 0 }, va: { v: 0 } };
  const eixoFrente = new THREE.Vector3();
  const eixoLado = new THREE.Vector3();
  const giro = new THREE.Quaternion();
  const q1 = new THREE.Quaternion();
  const qPai = new THREE.Quaternion();
  const qMundo = new THREE.Quaternion();

  /**
   * @param {number} dt
   * @param {{ rumo: number, velocidade: THREE.Vector3, apoiado: boolean, arranque?: number }} e
   *   arranque: força do dash (0..1); enquanto houver, manda na arfagem
   */
  function atualizar(dt, e) {
    if (dt <= 0) return;
    const sr = Math.sin(e.rumo);
    const cr = Math.cos(e.rumo);
    const omega = rumoAnterior === null ? 0 : anguloMaisCurto(rumoAnterior, e.rumo) / dt;
    rumoAnterior = e.rumo;
    const vh = Math.hypot(e.velocidade.x, e.velocidade.z);
    const frente = e.velocidade.x * sr + e.velocidade.z * cr;
    const acel = (frente - (velAnterior.x * sr + velAnterior.y * cr)) / dt;
    velAnterior.set(e.velocidade.x, e.velocidade.z);

    const alvoRolagem = e.apoiado && !e.arranque ? THREE.MathUtils.clamp(omega * vh * CONFIG.curva, -CONFIG.curvaMax, CONFIG.curvaMax) : 0;
    const arranque = e.arranque ?? 0;
    let alvoArfagem = 0;
    if (arranque > 0) alvoArfagem = arranque * CONFIG.arranqueMax;
    else if (e.apoiado) alvoArfagem = THREE.MathUtils.clamp(acel * CONFIG.aceleracao, -CONFIG.aceleracaoMax, CONFIG.aceleracaoMax);
    estado.rolagem = suavizarMola(estado.rolagem, alvoRolagem, estado.vr, CONFIG.tempo, dt);
    const tempoArfagem = arranque > 0 ? CONFIG.tempoArranque : CONFIG.tempo * 1.4;
    estado.arfagem = suavizarMola(estado.arfagem, alvoArfagem, estado.va, tempoArfagem, dt);
    if (Math.abs(estado.rolagem) + Math.abs(estado.arfagem) < 1e-4) return;

    // Curva para a esquerda (ω > 0) inclina o corpo para dentro: rola sobre a frente.
    eixoFrente.set(sr, 0, cr);
    eixoLado.set(cr, 0, -sr);
    for (const j of juntas) {
      giro.setFromAxisAngle(eixoFrente, -estado.rolagem * j.fracao);
      q1.setFromAxisAngle(eixoLado, estado.arfagem * j.fracao);
      giro.multiply(q1);
      j.no.parent.getWorldQuaternion(qPai);
      j.no.getWorldQuaternion(qMundo);
      qMundo.premultiply(giro);
      j.no.quaternion.copy(qPai.invert().multiply(qMundo));
      j.no.updateMatrixWorld(true);
    }
  }

  return {
    atualizar,
    get rolagem() {
      return estado.rolagem;
    },
    get arfagem() {
      return estado.arfagem;
    },
  };
}
