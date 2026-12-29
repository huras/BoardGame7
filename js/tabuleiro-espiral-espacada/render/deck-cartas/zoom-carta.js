/**
 * Zoom e pan da câmera sobre a carta comprada (pré-encontro).
 * A câmera só translada no próprio plano de visão a partir da pose de foco:
 * roda/pinça aproximam no ponto sob o cursor, arrastar desliza pela arte.
 */

import * as THREE from "three";

const ZOOM_MAX = 4;
const ZOOM_DUPLO_CLIQUE = 2.5;
const PASSO_TECLA = 1.4;
const SENSIBILIDADE_RODA = 0.0015;
/** Rigidez da suavização (1/s). */
const RIGIDEZ = 14;
const LIMIAR_REPOUSO = 1e-4;
const TEMPO_MAX_RESTAURAR_MS = 700;

const CLASSE_ATIVO = "vitrine__canvas--zoom-carta";
const CLASSE_AMPLIADO = "vitrine__canvas--zoom-carta-ampliada";

/**
 * @param {EventTarget | null} alvo
 */
function alvoEhCampo(alvo) {
  return (
    alvo instanceof HTMLInputElement ||
    alvo instanceof HTMLTextAreaElement ||
    alvo instanceof HTMLSelectElement ||
    (alvo instanceof HTMLElement && alvo.isContentEditable)
  );
}

/**
 * @param {{
 *   camera: THREE.PerspectiveCamera,
 *   canvas: HTMLCanvasElement,
 *   controles?: { target: THREE.Vector3 } | null,
 *   pedirQuadro: () => void,
 *   reduzirMovimento?: boolean,
 *   meiaLargura: number,
 *   meiaAltura: number,
 *   alturaAlvoSobreCentro?: number,
 * }} opcoes
 */
export function criarZoomCarta(opcoes) {
  const {
    camera,
    canvas,
    controles = null,
    pedirQuadro,
    reduzirMovimento = false,
    meiaLargura,
    meiaAltura,
    /** Quanto o alvo da pose de foco fica acima do centro da carta. */
    alturaAlvoSobreCentro = 0,
  } = opcoes;

  const posBase = new THREE.Vector3();
  const alvoBase = new THREE.Vector3();
  const quatBase = new THREE.Quaternion();
  const recuo = new THREE.Vector3();
  const direita = new THREE.Vector3();
  const cima = new THREE.Vector3();
  let distBase = 1;

  let zoomAlvo = 1;
  let zoomAtual = 1;
  const panAlvo = new THREE.Vector2();
  const panAtual = new THREE.Vector2();

  let ativo = false;
  /** O palco roda controles.update() todo quadro e prenderia a câmera no minDistance. */
  let distanciaMinimaOriginal = null;
  /** @type {Map<number, { x: number, y: number }>} */
  const ponteiros = new Map();
  let pinca = null;
  /** @type {(() => void) | null} */
  let aoRepousar = null;

  const _alvo = new THREE.Vector3();

  function tangenteMeiaFov() {
    return Math.tan((camera.fov * Math.PI) / 360);
  }

  /**
   * O centro da vista pode ir até as bordas da carta; a folga cresce com o
   * zoom (nada em 1×, carta inteira a partir de 2×).
   * @param {number} zoom
   */
  function limitarPan(zoom) {
    const folga = THREE.MathUtils.clamp(zoom - 1, 0, 1);
    const lx = meiaLargura * folga;
    panAlvo.x = THREE.MathUtils.clamp(panAlvo.x, -lx, lx);
    panAlvo.y = THREE.MathUtils.clamp(
      panAlvo.y,
      (-meiaAltura - alturaAlvoSobreCentro) * folga,
      (meiaAltura - alturaAlvoSobreCentro) * folga,
    );
  }

  /**
   * Muda o zoom mantendo fixo o ponto sob (ndcX, ndcY).
   * @param {number} novoZoom
   * @param {number} ndcX
   * @param {number} ndcY
   */
  function zoomEm(novoZoom, ndcX = 0, ndcY = 0) {
    const z1 = THREE.MathUtils.clamp(novoZoom, 1, ZOOM_MAX);
    const t = tangenteMeiaFov();
    const delta = distBase / zoomAlvo - distBase / z1;
    panAlvo.x += ndcX * t * camera.aspect * delta;
    panAlvo.y += ndcY * t * delta;
    zoomAlvo = z1;
    limitarPan(zoomAlvo);
    atualizarCursor();
    pedirQuadro();
  }

  /**
   * Desloca o pan em pixels de tela (arrastar = a arte segue o dedo).
   * @param {number} dxPx
   * @param {number} dyPx
   */
  function panPorPixels(dxPx, dyPx) {
    const altura = Math.max(1, canvas.clientHeight);
    const mundoPorPx = (2 * tangenteMeiaFov() * (distBase / zoomAtual)) / altura;
    panAlvo.x -= dxPx * mundoPorPx;
    panAlvo.y += dyPx * mundoPorPx;
    limitarPan(zoomAlvo);
    panAtual.copy(panAlvo);
    aplicarPose();
    pedirQuadro();
  }

  function resetar() {
    zoomAlvo = 1;
    panAlvo.set(0, 0);
    atualizarCursor();
    pedirQuadro();
  }

  function atualizarCursor() {
    canvas.classList.toggle(CLASSE_AMPLIADO, zoomAlvo > 1.01);
  }

  /**
   * @param {number} clientX
   * @param {number} clientY
   */
  function ndc(clientX, clientY) {
    const ret = canvas.getBoundingClientRect();
    return {
      x: ((clientX - ret.left) / ret.width) * 2 - 1,
      y: -((clientY - ret.top) / ret.height) * 2 + 1,
    };
  }

  function aplicarPose() {
    _alvo
      .copy(alvoBase)
      .addScaledVector(direita, panAtual.x)
      .addScaledVector(cima, panAtual.y);
    camera.position.copy(_alvo).addScaledVector(recuo, distBase / zoomAtual);
    camera.quaternion.copy(quatBase);
    camera.updateMatrixWorld();
    if (controles) controles.target.copy(_alvo);
  }

  function emRepouso() {
    return (
      Math.abs(zoomAtual - zoomAlvo) < LIMIAR_REPOUSO &&
      panAtual.distanceToSquared(panAlvo) < LIMIAR_REPOUSO * LIMIAR_REPOUSO
    );
  }

  /** @param {WheelEvent} ev */
  function aoRoda(ev) {
    ev.preventDefault();
    const escalaModo = ev.deltaMode === 1 ? 16 : ev.deltaMode === 2 ? 400 : 1;
    const fator = Math.exp(-ev.deltaY * escalaModo * SENSIBILIDADE_RODA);
    const p = ndc(ev.clientX, ev.clientY);
    zoomEm(zoomAlvo * fator, p.x, p.y);
  }

  /** @param {PointerEvent} ev */
  function aoDown(ev) {
    if (ev.pointerType === "mouse" && ev.button !== 0) return;
    ponteiros.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    try {
      canvas.setPointerCapture(ev.pointerId);
    } catch {
      /* ponteiro já liberado */
    }
    if (ponteiros.size === 2) {
      const [a, b] = [...ponteiros.values()];
      pinca = {
        dist: Math.hypot(a.x - b.x, a.y - b.y),
        mx: (a.x + b.x) / 2,
        my: (a.y + b.y) / 2,
      };
    }
  }

  /** @param {PointerEvent} ev */
  function aoMove(ev) {
    const anterior = ponteiros.get(ev.pointerId);
    if (!anterior) return;
    const atual = { x: ev.clientX, y: ev.clientY };
    ponteiros.set(ev.pointerId, atual);

    if (ponteiros.size >= 2 && pinca) {
      const [a, b] = [...ponteiros.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2;
      if (pinca.dist > 0 && dist > 0) {
        const p = ndc(mx, my);
        zoomEm(zoomAlvo * (dist / pinca.dist), p.x, p.y);
      }
      panPorPixels(mx - pinca.mx, my - pinca.my);
      pinca = { dist, mx, my };
      return;
    }

    if (zoomAlvo > 1.01) panPorPixels(atual.x - anterior.x, atual.y - anterior.y);
  }

  /** @param {PointerEvent} ev */
  function aoUp(ev) {
    ponteiros.delete(ev.pointerId);
    if (canvas.hasPointerCapture(ev.pointerId)) {
      canvas.releasePointerCapture(ev.pointerId);
    }
    if (ponteiros.size < 2) pinca = null;
  }

  /** @param {MouseEvent} ev */
  function aoDuploClique(ev) {
    ev.preventDefault();
    if (zoomAlvo > 1.05) {
      resetar();
      return;
    }
    const p = ndc(ev.clientX, ev.clientY);
    zoomEm(ZOOM_DUPLO_CLIQUE, p.x, p.y);
  }

  /** @param {KeyboardEvent} ev */
  function aoTecla(ev) {
    if (alvoEhCampo(ev.target) || ev.ctrlKey || ev.metaKey || ev.altKey) return;
    const passoPan = (distBase / zoomAlvo) * tangenteMeiaFov() * 0.25;
    switch (ev.key) {
      case "+":
      case "=":
        zoomEm(zoomAlvo * PASSO_TECLA);
        break;
      case "-":
      case "_":
        zoomEm(zoomAlvo / PASSO_TECLA);
        break;
      case "0":
        resetar();
        break;
      case "ArrowLeft":
      case "ArrowRight":
      case "ArrowUp":
      case "ArrowDown": {
        if (zoomAlvo <= 1.01) return;
        if (ev.key === "ArrowLeft") panAlvo.x -= passoPan;
        if (ev.key === "ArrowRight") panAlvo.x += passoPan;
        if (ev.key === "ArrowUp") panAlvo.y += passoPan;
        if (ev.key === "ArrowDown") panAlvo.y -= passoPan;
        limitarPan(zoomAlvo);
        pedirQuadro();
        break;
      }
      default:
        return;
    }
    ev.preventDefault();
  }

  /**
   * Captura a pose atual da câmera como base (zoom 1) e liga a entrada.
   */
  function ativar() {
    if (ativo) return;
    ativo = true;
    posBase.copy(camera.position);
    quatBase.copy(camera.quaternion);
    if (controles) alvoBase.copy(controles.target);
    else alvoBase.set(0, 0, -1).applyQuaternion(quatBase).add(posBase);
    recuo.copy(posBase).sub(alvoBase);
    distBase = Math.max(1e-3, recuo.length());
    recuo.divideScalar(distBase);
    direita.set(1, 0, 0).applyQuaternion(quatBase);
    cima.set(0, 1, 0).applyQuaternion(quatBase);
    zoomAlvo = zoomAtual = 1;
    panAlvo.set(0, 0);
    panAtual.set(0, 0);
    if (controles && "minDistance" in controles) {
      distanciaMinimaOriginal = controles.minDistance;
      controles.minDistance = 0;
    }

    canvas.addEventListener("wheel", aoRoda, { passive: false });
    canvas.addEventListener("pointerdown", aoDown);
    canvas.addEventListener("pointermove", aoMove);
    canvas.addEventListener("pointerup", aoUp);
    canvas.addEventListener("pointercancel", aoUp);
    canvas.addEventListener("dblclick", aoDuploClique);
    document.addEventListener("keydown", aoTecla);
    canvas.classList.add(CLASSE_ATIVO);
  }

  function desligarEntrada() {
    canvas.removeEventListener("wheel", aoRoda);
    canvas.removeEventListener("pointerdown", aoDown);
    canvas.removeEventListener("pointermove", aoMove);
    canvas.removeEventListener("pointerup", aoUp);
    canvas.removeEventListener("pointercancel", aoUp);
    canvas.removeEventListener("dblclick", aoDuploClique);
    document.removeEventListener("keydown", aoTecla);
    canvas.classList.remove(CLASSE_ATIVO, CLASSE_AMPLIADO);
    ponteiros.clear();
    pinca = null;
  }

  function devolverDistanciaMinima() {
    if (controles && distanciaMinimaOriginal !== null) {
      controles.minDistance = distanciaMinimaOriginal;
    }
    distanciaMinimaOriginal = null;
  }

  /**
   * @param {number} dt
   * @returns {boolean} true enquanto a câmera ainda se move
   */
  function atualizar(dt) {
    if (!ativo || emRepouso()) {
      if (aoRepousar && emRepouso()) {
        const fn = aoRepousar;
        aoRepousar = null;
        fn();
      }
      return false;
    }
    const k = reduzirMovimento ? 1 : 1 - Math.exp(-RIGIDEZ * Math.max(0, dt));
    zoomAtual += (zoomAlvo - zoomAtual) * k;
    panAtual.lerp(panAlvo, k);
    if (emRepouso()) {
      zoomAtual = zoomAlvo;
      panAtual.copy(panAlvo);
    }
    aplicarPose();
    pedirQuadro();
    return true;
  }

  /**
   * Volta suave à pose de foco e desliga a entrada.
   * @returns {Promise<void>}
   */
  function restaurar() {
    if (!ativo) return Promise.resolve();
    desligarEntrada();
    zoomAlvo = 1;
    panAlvo.set(0, 0);
    if (emRepouso()) {
      ativo = false;
      devolverDistanciaMinima();
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      const concluir = () => {
        clearTimeout(limite);
        aoRepousar = null;
        zoomAtual = 1;
        panAtual.set(0, 0);
        aplicarPose();
        ativo = false;
        devolverDistanciaMinima();
        pedirQuadro();
        resolve();
      };
      const limite = setTimeout(concluir, TEMPO_MAX_RESTAURAR_MS);
      aoRepousar = concluir;
      pedirQuadro();
    });
  }

  function destruir() {
    if (!ativo) return;
    desligarEntrada();
    if (zoomAtual !== 1 || panAtual.lengthSq() > 0) {
      zoomAtual = 1;
      panAtual.set(0, 0);
      aplicarPose();
    }
    ativo = false;
    aoRepousar = null;
    devolverDistanciaMinima();
  }

  return Object.freeze({ ativar, atualizar, restaurar, destruir });
}
