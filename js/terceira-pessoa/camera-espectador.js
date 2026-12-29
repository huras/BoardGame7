import * as THREE from "three";

/** Voo livre (m/s): normal, com Shift, e subida/descida. */
const VELOCIDADE = { normal: 7, rapida: 22, vertical: 5 };
/** Inércia do voo: quanto maior, mais seco o arranque e a parada. */
const RESPOSTA = 7;
const ARFAGEM_MAX = Math.PI / 2 - 0.02;

/**
 * Câmera de espectador (tecla N): voa pelo mapa sem colisão, o personagem fica parado.
 * WASD move no rumo da câmera, mouse olha, Espaço sobe, C desce, Shift acelera.
 * @param {THREE.PerspectiveCamera} camera
 */
export function criarCameraEspectador(camera) {
  let ativo = false;
  let guinada = 0;
  let arfagem = 0;
  const velocidade = new THREE.Vector3();
  const desejada = new THREE.Vector3();
  const frente = new THREE.Vector3();
  const lado = new THREE.Vector3();
  const euler = new THREE.Euler(0, 0, 0, "YXZ");

  /** Começa de onde a câmera atual está olhando. */
  function ligar() {
    camera.getWorldDirection(frente);
    guinada = Math.atan2(-frente.x, -frente.z);
    arfagem = Math.asin(THREE.MathUtils.clamp(frente.y, -1, 1));
    velocidade.set(0, 0, 0);
    ativo = true;
  }

  /**
   * @param {number} dt
   * @param {ReturnType<ReturnType<typeof import("./entrada-controle.js").criarEntradaControle>["lerEntrada"]>} e
   */
  function atualizar(dt, e) {
    guinada -= e.olhar.x;
    arfagem = THREE.MathUtils.clamp(arfagem - e.olhar.y, -ARFAGEM_MAX, ARFAGEM_MAX);
    euler.set(arfagem, guinada, 0);
    camera.quaternion.setFromEuler(euler);

    frente.set(0, 0, -1).applyQuaternion(camera.quaternion);
    lado.set(1, 0, 0).applyQuaternion(camera.quaternion);
    const v = e.correr ? VELOCIDADE.rapida : VELOCIDADE.normal;
    desejada.set(0, 0, 0).addScaledVector(frente, e.mover.y * v).addScaledVector(lado, e.mover.x * v);
    desejada.y += ((e.pularSegurando ? 1 : 0) - (e.descer ? 1 : 0)) * VELOCIDADE.vertical * (e.correr ? 2 : 1);
    velocidade.lerp(desejada, 1 - Math.exp(-RESPOSTA * dt));
    camera.position.addScaledVector(velocidade, dt);
    camera.updateMatrixWorld();
  }

  return {
    get ativo() {
      return ativo;
    },
    alternar() {
      if (ativo) ativo = false;
      else ligar();
      return ativo;
    },
    atualizar,
  };
}
