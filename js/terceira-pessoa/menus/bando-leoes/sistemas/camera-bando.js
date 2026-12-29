import * as THREE from "three";
import { DISTANCIA_FOCO, POSICAO_CAMERA, vistaPara } from "../layout/enquadramento.js";

const DURACAO_INICIO = 1.8;

/**
 * Câmera de teleobjetiva com deslocamento de lente: reenquadra sem girar, preservando a
 * perspectiva. `foco` acompanha a distância até os olhos do bando.
 */
export function criarCameraBando(alvoInicio) {
  const camera = new THREE.PerspectiveCamera(14, 16 / 9, 0.8, 160);
  const base = new THREE.Vector3(...POSICAO_CAMERA);
  camera.position.copy(base);
  const vista = {};
  const olhar = new THREE.Vector2();
  let aspecto = 16 / 9, livre = 0, alvoLivre = 0, tempo = 0, peso = 1, inicio = -1, selecao = 0, alvoSelecao = 0;

  function aplicar() {
    vistaPara(aspecto, livre * livre * (3 - 2 * livre), vista);
    let { x, y, meia } = vista;
    let avanco = 0;
    if (inicio >= 0) {
      const t = Math.min(1, inicio / DURACAO_INICIO);
      const e = t * t * (3 - 2 * t);
      avanco = e * 1.6;
      x += (alvoInicio[0] - x) * e;
      y += (alvoInicio[1] - 0.08 - y) * e;
      meia *= 1 - e * 0.35;
    }
    const a = peso;
    camera.position.set(
      base.x + (Math.sin(tempo * 0.13) * 0.12 + olhar.x * 0.14) * a,
      base.y + (Math.sin(tempo * 0.19 + 2) * 0.03 - olhar.y * 0.04 - selecao * 0.02) * a,
      base.z - avanco,
    );
    // Projeção descentrada que mantém o centro da vista no plano de foco.
    const d = DISTANCIA_FOCO;
    const k = camera.near / d;
    const cx = (x - base.x) * k, cy = (y - base.y) * k;
    const hh = meia * k, hw = hh * aspecto;
    camera.aspect = aspecto;
    camera.fov = (Math.atan(meia / d) * 360) / Math.PI;
    camera.projectionMatrix.makePerspective(cx - hw, cx + hw, cy + hh, cy - hh, camera.near, camera.far);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    camera.updateMatrixWorld();
  }
  // O pipeline chama updateProjectionMatrix depois de redimensionar.
  camera.updateProjectionMatrix = aplicar;
  aplicar();

  return {
    camera,
    get foco() {
      return DISTANCIA_FOCO + 0.1 + camera.position.z;
    },
    redimensionar(a) {
      aspecto = a;
      aplicar();
    },
    selecionar(indice, tela) {
      alvoSelecao = tela === "principal" ? indice - 1.5 : 0;
    },
    ocultar(sim) {
      alvoLivre = sim ? 1 : 0;
    },
    iniciar() {
      inicio = 0;
      return DURACAO_INICIO;
    },
    atualizar(dt, { ponteiro, movimento, reduzido }) {
      tempo += dt;
      const k = 1 - Math.exp(-2 * dt);
      peso += (movimento - peso) * k;
      olhar.x += (ponteiro.x - olhar.x) * k;
      olhar.y += (ponteiro.y - olhar.y) * k;
      selecao += (alvoSelecao - selecao) * k;
      const passo = reduzido ? 1 : dt / 1.6;
      livre += Math.max(-passo, Math.min(passo, alvoLivre - livre));
      if (inicio >= 0) inicio += dt;
      aplicar();
    },
  };
}
