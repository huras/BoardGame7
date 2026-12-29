import * as THREE from "three";
import {
  ALVO_Y_AVENTURA,
  CELULAS_POR_TELA,
  LAG_SEGUIR_JOGADOR_S,
  ORBITA_PITCH_POR_PX,
  ORBITA_YAW_POR_PX,
  PITCH_EXPLORACAO_GRAUS,
  PITCH_ORBITA_MAX_GRAUS,
  PITCH_ORBITA_MIN_GRAUS,
  ZOOM_FATOR_RODA,
  ZOOM_MAX,
  ZOOM_MAX_EXPLORACAO,
  ZOOM_MIN,
  ZOOM_MIN_EXPLORACAO,
} from "../../params.js";
import { limitar } from "../../utilitarios.js";
import { TAMANHO_TILE, tileParaMundo } from "./coordenadas.js";

export const PITCH_BATALHA = THREE.MathUtils.degToRad(38);
export const YAW_BATALHA = THREE.MathUtils.degToRad(45);
/** Exploração mantém o mesmo yaw da batalha; FOV é que abre na aventura. */
export const YAW_EXPLORACAO = YAW_BATALHA;
/** Pitch over-shoulder na exploração. */
export const PITCH_EXPLORACAO = THREE.MathUtils.degToRad(PITCH_EXPLORACAO_GRAUS);
const DIST_BASE = 18;
const NEAR = 0.1;
const FAR = 120;
const ALVO_Y_BATALHA = 0.15;
/** Perspectiva tática (batalha/eventos) — um pouco acima do match “orto”. */
const FOV_BATALHA_FATOR = 1.12;
const FOV_BATALHA_MAX = 58;
/**
 * Aventura 3ª pessoa: FOV mais fechado (RE4); zoom muda distância, não telefoto.
 */
const FOV_EXPLORACAO_MIN = 52;
const FOV_EXPLORACAO_MAX = 62;
const PITCH_MIN = THREE.MathUtils.degToRad(PITCH_ORBITA_MIN_GRAUS);
const PITCH_MAX = THREE.MathUtils.degToRad(PITCH_ORBITA_MAX_GRAUS);

/**
 * Câmera tática sempre em perspectiva (batalha, eventos e exploração).
 * Pose compartilhada; blendProjecao 0→1 abre o FOV (tático → aventura).
 * Botão do meio: exploração orbita yaw+pitch; batalha só yaw.
 */
export function criarCameraTatica() {
  const ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, NEAR, FAR);
  const persp = new THREE.PerspectiveCamera(35, 1, NEAR, FAR);
  /** @type {THREE.Camera} */
  let cameraAtiva = persp;

  /** Look-at em espaço de tile (centro da vista). */
  let focoX = 0;
  let focoY = 0;
  let zoom = 1;
  let yaw = YAW_BATALHA;
  let pitch = PITCH_BATALHA;
  /** 0 = FOV batalha/eventos · 1 = FOV exploração (sempre perspectiva). */
  let blendProjecao = 0;
  let larguraCss = 1;
  let alturaCss = 1;
  let colunas = 12;
  let linhas = 10;
  let tamanhoBase = 32;
  let aoZoomMudou = null;

  const _alvo = new THREE.Vector3();
  const _pos = new THREE.Vector3();

  function frustumAltura() {
    const tilesVisiveis = CELULAS_POR_TELA / Math.max(0.55, zoom);
    return tilesVisiveis * TAMANHO_TILE;
  }

  /**
   * Distância da câmera ao foco. Em exploração o zoom aproxima/afasta;
   * na batalha fica fixa (zoom via FOV).
   */
  function distCamera() {
    const t = limitar(blendProjecao, 0, 1);
    if (t <= 0) return DIST_BASE;
    const distExpl = DIST_BASE / Math.max(ZOOM_MIN, zoom);
    return DIST_BASE + (distExpl - DIST_BASE) * t;
  }

  /**
   * FOV vertical (graus) que no foco cobre a mesma altura de mundo do frustum de referência.
   */
  function fovMatch() {
    const halfH = frustumAltura() * 0.5;
    const rad = 2 * Math.atan(halfH / Math.max(0.001, DIST_BASE));
    return THREE.MathUtils.radToDeg(rad);
  }

  function fovBatalha() {
    return Math.min(FOV_BATALHA_MAX, fovMatch() * FOV_BATALHA_FATOR);
  }

  /** FOV da exploração: faixa curta estilo over-shoulder. */
  function fovExploracao() {
    const zMin = zoomMinAtual();
    const zMax = zoomMaxAtual();
    const span = Math.max(0.001, zMax - zMin);
    const tZoom = limitar((zoom - zMin) / span, 0, 1);
    return (
      FOV_EXPLORACAO_MAX +
      (FOV_EXPLORACAO_MIN - FOV_EXPLORACAO_MAX) * tZoom
    );
  }

  /** FOV ativo (lerp batalha ↔ exploração). */
  function fovAtual() {
    const t = limitar(blendProjecao, 0, 1);
    return fovBatalha() + (fovExploracao() - fovBatalha()) * t;
  }

  function tamanhoCelulaAprox() {
    return Math.max(8, (alturaCss / CELULAS_POR_TELA) * zoom);
  }

  function sincronizarPoseNasCameras() {
    ortho.position.copy(_pos);
    ortho.lookAt(_alvo);
    ortho.updateMatrixWorld();
    persp.position.copy(_pos);
    persp.lookAt(_alvo);
    persp.updateMatrixWorld();
  }

  function aplicarProjecao() {
    const h = frustumAltura() * 0.5;
    const aspect = larguraCss / Math.max(1, alturaCss);
    const w = h * aspect;

    // Orto só como referência interna (fog / match); a câmera ativa é sempre persp.
    ortho.left = -w;
    ortho.right = w;
    ortho.top = h;
    ortho.bottom = -h;
    ortho.updateProjectionMatrix();

    persp.fov = fovAtual();
    persp.aspect = aspect;
    persp.updateProjectionMatrix();
    cameraAtiva = persp;
  }

  function atualizarPose() {
    const m = tileParaMundo(focoX - 0.5, focoY - 0.5, 0);
    const t = limitar(blendProjecao, 0, 1);
    // Aventura: look-at na cintura/peito — personagem centrado, enquadra torso pra cima.
    const alvoY = ALVO_Y_BATALHA + (ALVO_Y_AVENTURA - ALVO_Y_BATALHA) * t;
    _alvo.set(m.x, alvoY, m.z);
    const dist = distCamera();
    const hor = Math.cos(pitch) * dist;
    _pos.set(
      _alvo.x + Math.sin(yaw) * hor,
      _alvo.y + Math.sin(pitch) * dist,
      _alvo.z + Math.cos(yaw) * hor,
    );
    sincronizarPoseNasCameras();
    aplicarProjecao();
  }

  function organizar(mapa, { recentrar = false } = {}, ret) {
    colunas = mapa.colunas;
    linhas = mapa.linhas;
    larguraCss = Math.max(1, ret.width);
    alturaCss = Math.max(1, ret.height);
    const bruto = Math.min(
      larguraCss / Math.min(colunas, CELULAS_POR_TELA),
      alturaCss / Math.min(linhas, CELULAS_POR_TELA),
    );
    tamanhoBase = Math.max(16, Math.floor(bruto) & ~1);
    if (recentrar) {
      zoom = 1;
      focoX = colunas / 2;
      focoY = linhas / 2;
      notificarZoom();
    }
    limitarFoco();
    atualizarPose();
  }

  function limitarFoco() {
    const margem = 1.5;
    focoX = limitar(focoX, -margem, colunas + margem);
    focoY = limitar(focoY, -margem, linhas + margem);
  }

  function panDeltaMundo(dx, dz) {
    focoX += dx / TAMANHO_TILE;
    focoY += dz / TAMANHO_TILE;
    limitarFoco();
    atualizarPose();
  }

  /**
   * Pan no chão relativo à câmera (frente/lado em tiles).
   * @param {number} frente +W / −S
   * @param {number} lado +D / −A
   */
  function panRelativoCamera(frente, lado) {
    if (!frente && !lado) return;
    const fx = -Math.sin(yaw);
    const fz = -Math.cos(yaw);
    const rx = Math.cos(yaw);
    const rz = -Math.sin(yaw);
    panDeltaMundo(
      (fx * frente + rx * lado) * TAMANHO_TILE,
      (fz * frente + rz * lado) * TAMANHO_TILE,
    );
  }

  /**
   * Órbita em torno do foco (px de arraste do mouse).
   * @param {number} dxPx
   * @param {number} dyPx
   */
  function orbitarPorDelta(dxPx, dyPx) {
    yaw -= dxPx * ORBITA_YAW_POR_PX;
    pitch = limitar(pitch + dyPx * ORBITA_PITCH_POR_PX, PITCH_MIN, PITCH_MAX);
    atualizarPose();
  }

  function definirFoco(tx, ty) {
    focoX = tx;
    focoY = ty;
    limitarFoco();
    atualizarPose();
  }

  /**
   * Cola o look-at no herói (terceira pessoa). lagS=0 = instantâneo.
   * @param {number} tx
   * @param {number} ty
   * @param {number} [dtMs]
   * @param {number} [lagS]
   */
  function seguirUnidade(tx, ty, dtMs = 16, lagS = LAG_SEGUIR_JOGADOR_S) {
    if (!Number.isFinite(tx) || !Number.isFinite(ty)) return;
    const lag = Math.max(0, lagS);
    if (lag <= 1e-4) {
      definirFoco(tx, ty);
      return;
    }
    const dt = Math.max(0, dtMs) / 1000;
    const alpha = 1 - Math.exp(-dt / lag);
    focoX += (tx - focoX) * alpha;
    focoY += (ty - focoY) * alpha;
    limitarFoco();
    atualizarPose();
  }

  function zoomMaxAtual() {
    // blend 0 = batalha · 1 = exploração
    return blendProjecao > 0.5 ? ZOOM_MAX_EXPLORACAO : ZOOM_MAX;
  }

  function zoomMinAtual() {
    return blendProjecao > 0.5 ? ZOOM_MIN_EXPLORACAO : ZOOM_MIN;
  }

  /**
   * @param {number} z
   * @param {{ silencioso?: boolean, teto?: number, piso?: number }} [op]
   */
  function definirZoom(z, { silencioso = false, teto, piso } = {}) {
    const maxZ = Number.isFinite(teto) ? teto : zoomMaxAtual();
    const minZ = Number.isFinite(piso) ? piso : zoomMinAtual();
    zoom = limitar(z, minZ, maxZ);
    limitarFoco();
    atualizarPose();
    if (!silencioso) notificarZoom();
  }

  function zoomPorRoda(deltaY) {
    const fator = deltaY > 0 ? 1 / ZOOM_FATOR_RODA : ZOOM_FATOR_RODA;
    definirZoom(zoom * fator);
  }

  function notificarZoom() {
    aoZoomMudou?.(zoom);
  }

  function definirYaw(rad) {
    yaw = rad;
    atualizarPose();
  }

  function setYawRaw(rad) {
    yaw = rad;
  }

  function definirPitch(rad) {
    pitch = limitar(rad, PITCH_MIN, PITCH_MAX);
    atualizarPose();
  }

  function definirBlendProjecao(t) {
    blendProjecao = limitar(t, 0, 1);
    // Reaplica piso/teto da camada (aventura não deixa afastar demais).
    zoom = limitar(zoom, zoomMinAtual(), zoomMaxAtual());
    atualizarPose();
    notificarZoom();
  }

  function setBlendProjecaoRaw(t) {
    blendProjecao = limitar(t, 0, 1);
    zoom = limitar(zoom, zoomMinAtual(), zoomMaxAtual());
  }

  /** Restaura yaw/pitch táticos (ex.: voltar à batalha). */
  function restaurarPoseBatalha() {
    yaw = YAW_BATALHA;
    pitch = PITCH_BATALHA;
    atualizarPose();
  }

  /** Pitch default da exploração (over-shoulder). */
  function restaurarPitchExploracao() {
    pitch = PITCH_EXPLORACAO;
    atualizarPose();
  }

  function aplicarTremor(amp, agora, inicio) {
    if (amp <= 0) {
      atualizarPose();
      return;
    }
    const t = (agora - inicio) * 0.04;
    const ox = Math.sin(t * 17.1) * amp * 0.04;
    const oy = Math.cos(t * 13.7) * amp * 0.02;
    const oz = Math.sin(t * 11.3) * amp * 0.04;
    sincronizarPoseNasCameras();
    ortho.position.x += ox;
    ortho.position.y += oy;
    ortho.position.z += oz;
    persp.position.x += ox;
    persp.position.y += oy;
    persp.position.z += oz;
    ortho.updateMatrixWorld();
    persp.updateMatrixWorld();
    aplicarProjecao();
  }

  return {
    get camera() {
      return cameraAtiva;
    },
    organizar,
    panDeltaMundo,
    panRelativoCamera,
    orbitarPorDelta,
    definirFoco,
    seguirUnidade,
    definirZoom,
    zoomPorRoda,
    definirYaw,
    setYawRaw,
    definirPitch,
    definirBlendProjecao,
    setBlendProjecaoRaw,
    restaurarPoseBatalha,
    restaurarPitchExploracao,
    aplicarTremor,
    atualizarPose,
    frustumAltura,
    fovMatch,
    fovBatalha,
    fovExploracao,
    fovAtual,
    definirAoZoomMudou(cb) {
      aoZoomMudou = cb || null;
    },
    get focoX() {
      return focoX;
    },
    get focoY() {
      return focoY;
    },
    get zoom() {
      return zoom;
    },
    get yaw() {
      return yaw;
    },
    get pitch() {
      return pitch;
    },
    get blendProjecao() {
      return blendProjecao;
    },
    get zoomMax() {
      return zoomMaxAtual();
    },
    get zoomMin() {
      return zoomMinAtual();
    },
    zoomMaxAtual,
    zoomMinAtual,
    get tamanhoCelula() {
      return tamanhoCelulaAprox();
    },
    get tamanhoBase() {
      return tamanhoBase;
    },
    get larguraCss() {
      return larguraCss;
    },
    get alturaCss() {
      return alturaCss;
    },
    setFocoRaw(x, y) {
      focoX = x;
      focoY = y;
    },
  };
}
