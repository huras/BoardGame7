import * as THREE from "three";

const olhar = new THREE.Vector3();
const desejada = new THREE.Vector3();
const frente = new THREE.Vector3();

function rumoDe(a, b) {
  return Math.atan2(b.x - a.x, b.z - a.z);
}

/**
 * Planos da lição: segue a caminhada, dois personagens, ombro e lente longa na zebra.
 */
export function criarCameraLicao() {
  let plano = null;
  let mistura = 0;
  const atual = { fov: 58 };
  const poseCena = { posicao: new THREE.Vector3(), quaternion: new THREE.Quaternion(), fov: 50 };
  const poseOrbital = { posicao: new THREE.Vector3(), quaternion: new THREE.Quaternion() };

  function alvoCabeca(p, saida) {
    return saida.set(p.x, p.y + 1.42, p.z);
  }

  return {
    definir(nome) {
      plano = nome;
    },
    get ativa() {
      return !!plano || mistura > 0.001;
    },
    /**
     * @param {number} dt
     * @param {THREE.PerspectiveCamera} camera
     * @param {{ brika: {x,y,z}, brekka: {x,y,z}, zebra: {x,y,z}, rumoBrika: number }} quadro
     */
    aplicar(dt, camera, quadro) {
      if (!plano) {
        if (mistura <= 0) return;
        poseOrbital.posicao.copy(camera.position);
        poseOrbital.quaternion.copy(camera.quaternion);
        const fovOrbital = camera.fov;
        mistura = Math.max(0, mistura - dt * 2.4);
        camera.position.lerpVectors(poseOrbital.posicao, poseCena.posicao, mistura);
        camera.quaternion.slerpQuaternions(poseOrbital.quaternion, poseCena.quaternion, mistura);
        camera.fov = fovOrbital + (poseCena.fov - fovOrbital) * mistura;
        camera.updateProjectionMatrix();
        camera.updateMatrixWorld();
        return;
      }
      mistura = Math.min(1, mistura + dt * 2.2);
      const { brika, brekka, zebra, rumoBrika } = quadro;
      let fov = 50;
      if (plano === "seguir") {
        const r = rumoBrika;
        desejada.set(brika.x - Math.sin(r) * 4.4, brika.y + 2.15, brika.z - Math.cos(r) * 4.4);
        alvoCabeca(brika, olhar);
        fov = 48;
      } else if (plano === "dois") {
        const mx = (brika.x + brekka.x) / 2;
        const mz = (brika.z + brekka.z) / 2;
        const my = (brika.y + brekka.y) / 2;
        const r = rumoDe(brika, brekka) + Math.PI / 2;
        desejada.set(mx + Math.sin(r) * 3.6, my + 1.85, mz + Math.cos(r) * 3.6);
        olhar.set(mx, my + 1.35, mz);
        fov = 42;
      } else if (plano === "ombro") {
        const r = rumoDe(brika, brekka);
        desejada.set(brika.x - Math.sin(r) * 1.7 + Math.cos(r) * 0.7, brika.y + 1.7, brika.z - Math.cos(r) * 1.7 - Math.sin(r) * 0.7);
        alvoCabeca(brekka, olhar);
        fov = 40;
      } else {
        const r = rumoDe(brika, zebra);
        desejada.set(brika.x - Math.sin(r) * 2.2, brika.y + 1.9, brika.z - Math.cos(r) * 2.2);
        olhar.set(zebra.x, zebra.y + 1.1, zebra.z);
        fov = 28;
      }
      const k = 1 - Math.exp(-6 * dt);
      camera.position.lerp(desejada, mistura < 1 ? k * 0.65 + 0.2 : k);
      camera.up.set(0, 1, 0);
      camera.lookAt(olhar);
      frente.subVectors(olhar, camera.position);
      atual.fov += (fov - atual.fov) * k;
      if (Math.abs(camera.fov - atual.fov) > 0.05) {
        camera.fov = atual.fov;
        camera.updateProjectionMatrix();
      }
      camera.updateMatrixWorld();
      poseCena.posicao.copy(camera.position);
      poseCena.quaternion.copy(camera.quaternion);
      poseCena.fov = camera.fov;
    },
    soltar() {
      plano = null;
    },
  };
}
