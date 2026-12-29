import * as THREE from "three";
import { DISTANCIA_FOCO, POSICAO_CAMERA, vistaPara } from "../layout/enquadramento.js";
import { PORTA } from "../layout/layout-abrigo.js";

const DURACAO_INICIO = 1.8;

/** Câmera com deslocamento de lente: reenquadra sem girar, preservando a perspectiva. */
export function criarCameraAbrigo() {
  const camera = new THREE.PerspectiveCamera(34, 16 / 9, 0.3, 120);
  const base = new THREE.Vector3(...POSICAO_CAMERA);
  const porta = new THREE.Vector3(...PORTA);
  const vista = {};
  const olhar = new THREE.Vector2();
  let aspecto = 16 / 9, livre = 0, alvoLivre = 0, tempo = 0, peso = 1, inicio = -1, selecao = 0, alvoSelecao = 0, avanco = 0;

  // Ponto da porta projetado no plano de foco.
  const k0 = DISTANCIA_FOCO / -porta.z;
  const px = porta.x * k0, py = base.y + (porta.y - base.y) * k0;

  function aplicar() {
    vistaPara(aspecto, livre * livre * (3 - 2 * livre), vista);
    let { x, y, meia } = vista;
    avanco = 0;
    if (inicio >= 0) {
      const t = Math.min(1, inicio / DURACAO_INICIO);
      const e = t * t * (3 - 2 * t);
      avanco = e * 1.2;
      x += (px - x) * e * 0.7;
      y += (py - y) * e * 0.7;
      meia *= 1 - e * 0.3;
    }
    const a = peso;
    camera.position.set(
      base.x + (Math.sin(tempo * 0.13) * 0.05 + olhar.x * 0.07) * a + avanco * 0.25,
      base.y + (Math.sin(tempo * 0.19 + 2) * 0.015 - olhar.y * 0.02 - selecao * 0.01) * a,
      base.z - avanco,
    );
    const k = camera.near / DISTANCIA_FOCO;
    const cx = (x - base.x) * k, cy = (y - base.y) * k;
    const hh = meia * k, hw = hh * aspecto;
    camera.aspect = aspecto;
    camera.fov = (Math.atan(meia / DISTANCIA_FOCO) * 360) / Math.PI;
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
      return DISTANCIA_FOCO - avanco;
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
