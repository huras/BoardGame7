/**
 * Câmera da mesa: arrastar na horizontal gira só em torno do "cima" do
 * tabuleiro (normal da face atual); na vertical inclina, preso a uma faixa
 * (ex.: 30°–45° da normal). Substitui a órbita livre do OrbitControls (que
 * continua com zoom e pan).
 */

import * as THREE from "three";

const VOLTAS_POR_LARGURA = 0.75;
/** Arrastar a altura inteira do canvas percorre ~60° de inclinação. */
const RAD_POR_ALTURA = Math.PI / 3;
const LIMITE_ARRASTE_PX = 6;
/** Inércia ao soltar (fração da velocidade que sobra por segundo). */
const RETENCAO_POR_SEGUNDO = 0.004;
const VELOCIDADE_MINIMA = 0.02;

const _eixo = new THREE.Vector3();
const _deslocamento = new THREE.Vector3();
const _horizontal = new THREE.Vector3();
const _giro = new THREE.Quaternion();

/**
 * @param {number} grau
 */
const radianos = (grau) => (grau * Math.PI) / 180;

/**
 * @param {{
 *   canvas: HTMLCanvasElement,
 *   camera: THREE.PerspectiveCamera,
 *   controles: { target: THREE.Vector3, enabled: boolean, enableRotate: boolean },
 *   obterEixo: () => { x: number, y: number, z: number },
 *   pedirQuadro: () => void,
 *   inclinacaoMinDeg: number,
 *   inclinacaoMaxDeg: number,
 *   inclinacaoInicialDeg: number,
 *   podeGirar?: () => boolean,
 *   reduzirMovimento?: () => boolean,
 * }} opcoes
 */
export function ativarGiroCamera({
  canvas,
  camera,
  controles,
  obterEixo,
  pedirQuadro,
  inclinacaoMinDeg,
  inclinacaoMaxDeg,
  inclinacaoInicialDeg,
  podeGirar = () => true,
  reduzirMovimento = () => false,
}) {
  controles.enableRotate = false;

  const inclinacaoMin = radianos(inclinacaoMinDeg);
  const inclinacaoMax = radianos(inclinacaoMaxDeg);
  const limitarInclinacao = (t) => Math.min(inclinacaoMax, Math.max(inclinacaoMin, t));

  /** Giro acumulado pelo jogador (rad) — as poses de câmera o respeitam. */
  let anguloAcumulado = 0;
  /** Inclinação atual (rad, a partir da normal). */
  let inclinacao = limitarInclinacao(radianos(inclinacaoInicialDeg));
  /** @type {Set<number>} */
  const ponteiros = new Set();
  /** @type {{ id: number, x: number, y: number, ultimoX: number, ultimoY: number, ativo: boolean } | null} */
  let arraste = null;
  let velocidade = 0;
  let ultimoMovimento = 0;

  function eixoAtual() {
    const eixo = obterEixo();
    return _eixo.set(eixo.x, eixo.y, eixo.z).normalize();
  }

  /**
   * Gira câmera e "cima" em torno da normal da face, pivô no alvo.
   * @param {number} angulo rad
   */
  function girar(angulo) {
    if (!angulo) return;
    _giro.setFromAxisAngle(eixoAtual(), angulo);
    _deslocamento.subVectors(camera.position, controles.target).applyQuaternion(_giro);
    camera.position.copy(controles.target).add(_deslocamento);
    camera.up.applyQuaternion(_giro).normalize();
    camera.lookAt(controles.target);
    anguloAcumulado += angulo;
    pedirQuadro();
  }

  /**
   * Recoloca a câmera na inclinação atual, mantendo distância e direção
   * horizontal (sem direção horizontal, recua para o "sul" da tela).
   */
  function aplicarInclinacao() {
    const normal = eixoAtual();
    _deslocamento.subVectors(camera.position, controles.target);
    const distancia = _deslocamento.length();
    if (distancia < 1e-6) return;
    _horizontal.copy(_deslocamento).projectOnPlane(normal);
    if (_horizontal.lengthSq() < 1e-8) {
      _horizontal.copy(camera.up).projectOnPlane(normal).negate();
    }
    if (_horizontal.lengthSq() < 1e-8) return;
    _horizontal.normalize();
    _deslocamento
      .copy(normal)
      .multiplyScalar(Math.cos(inclinacao) * distancia)
      .addScaledVector(_horizontal, Math.sin(inclinacao) * distancia);
    camera.position.copy(controles.target).add(_deslocamento);
    camera.lookAt(controles.target);
    pedirQuadro();
  }

  /** @param {number} delta rad */
  function inclinar(delta) {
    const nova = limitarInclinacao(inclinacao + delta);
    if (nova === inclinacao) return;
    inclinacao = nova;
    aplicarInclinacao();
  }

  function aoBaixar(ev) {
    ponteiros.add(ev.pointerId);
    // Pinça (2 dedos) é zoom/pan do OrbitControls
    if (ponteiros.size > 1) {
      arraste = null;
      return;
    }
    if (ev.pointerType === "mouse" && ev.button !== 0) return;
    if (!controles.enabled || !podeGirar()) return;
    velocidade = 0;
    arraste = {
      id: ev.pointerId,
      x: ev.clientX,
      y: ev.clientY,
      ultimoX: ev.clientX,
      ultimoY: ev.clientY,
      ativo: false,
    };
    ultimoMovimento = performance.now();
  }

  function aoMover(ev) {
    if (!arraste || ev.pointerId !== arraste.id) return;
    if (!arraste.ativo) {
      if (Math.hypot(ev.clientX - arraste.x, ev.clientY - arraste.y) < LIMITE_ARRASTE_PX) return;
      arraste.ativo = true;
      arraste.ultimoX = ev.clientX;
      arraste.ultimoY = ev.clientY;
    }
    const agora = performance.now();
    const largura = canvas.clientWidth || 1;
    const altura = canvas.clientHeight || 1;
    const angulo = (-(ev.clientX - arraste.ultimoX) / largura) * Math.PI * 2 * VOLTAS_POR_LARGURA;
    // Arrastar pra cima deita a câmera (mais inclinada)
    const deltaInclinacao = (-(ev.clientY - arraste.ultimoY) / altura) * RAD_POR_ALTURA;
    const dt = Math.max(1, agora - ultimoMovimento) / 1000;
    velocidade = angulo / dt;
    ultimoMovimento = agora;
    arraste.ultimoX = ev.clientX;
    arraste.ultimoY = ev.clientY;
    girar(angulo);
    inclinar(deltaInclinacao);
  }

  function aoSoltar(ev) {
    ponteiros.delete(ev.pointerId);
    if (!arraste || ev.pointerId !== arraste.id) return;
    // Parado antes de soltar = sem inércia
    if (performance.now() - ultimoMovimento > 80 || reduzirMovimento()) velocidade = 0;
    arraste = null;
  }

  canvas.addEventListener("pointerdown", aoBaixar);
  window.addEventListener("pointermove", aoMover);
  window.addEventListener("pointerup", aoSoltar);
  window.addEventListener("pointercancel", aoSoltar);

  return {
    /** Por quadro: inércia do giro depois de soltar. */
    atualizar(dt) {
      if (arraste || !velocidade) return;
      if (!controles.enabled || !podeGirar()) {
        velocidade = 0;
        return;
      }
      girar(velocidade * dt);
      velocidade *= Math.pow(RETENCAO_POR_SEGUNDO, dt);
      if (Math.abs(velocidade) < VELOCIDADE_MINIMA) velocidade = 0;
    },
    /** Giro acumulado (rad) para aplicar nas poses de câmera. */
    get angulo() {
      return anguloAcumulado;
    },
    /** Inclinação atual (rad, a partir da normal) para as poses de câmera. */
    get inclinacao() {
      return inclinacao;
    },
    /** Interrompe arraste e inércia (ex.: antes de uma transição de câmera). */
    parar() {
      arraste = null;
      velocidade = 0;
    },
    destruir() {
      canvas.removeEventListener("pointerdown", aoBaixar);
      window.removeEventListener("pointermove", aoMover);
      window.removeEventListener("pointerup", aoSoltar);
      window.removeEventListener("pointercancel", aoSoltar);
    },
  };
}
