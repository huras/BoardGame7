import * as THREE from "three";

const DURACAO_INICIO = 1.8;

/**
 * Câmera cinematográfica: respiração lenta, paralaxe do ponteiro e avanço ao iniciar.
 * `amplitude` escala os deslocamentos e `avanco` é o percurso ao começar o jogo.
 * @param {ReturnType<import("./enquadramento.js").criarEnquadramento>} quadro
 */
export function criarCameraMenu(quadro, { amplitude = 1, avanco = [3, 2.5, -22], perto = 0.5, longe = 4000 } = {}) {
  const { ENQUADRAMENTO, INCLINACAO, POSICAO_CAMERA, fovPara } = quadro;
  const camera = new THREE.PerspectiveCamera(ENQUADRAMENTO.fov, ENQUADRAMENTO.aspecto, perto, longe);
  camera.rotation.order = "YXZ";
  const base = new THREE.Vector3(...POSICAO_CAMERA);
  camera.position.copy(base);
  camera.rotation.set(-INCLINACAO, 0, 0);

  let tempo = 0;
  let peso = 1;
  const olhar = new THREE.Vector2();
  const selecao = new THREE.Vector2();
  const alvoSelecao = new THREE.Vector2();
  let inicio = -1;

  return {
    camera,
    redimensionar(aspecto) {
      const fov = fovPara(aspecto);
      camera.fov = fov;
      // Em telas estreitas o quadro cresce mais para o céu do que para o chão.
      const extra = Math.tan((fov * Math.PI) / 360) / Math.tan((ENQUADRAMENTO.fov * Math.PI) / 360) - 1;
      if (extra > 0.001) {
        const desloc = (extra / (1 + extra)) * 0.5 * 0.7;
        camera.setViewOffset(1, 1, 0, -desloc, 1, 1);
      } else {
        camera.clearViewOffset();
      }
      camera.aspect = aspecto;
    },
    selecionar(indice, tela) {
      alvoSelecao.set(tela === "principal" ? 0 : 0.3, (indice - 1.5) * 0.2);
    },
    iniciar() {
      inicio = 0;
      return DURACAO_INICIO;
    },
    atualizar(dt, { ponteiro, movimento }) {
      tempo += dt;
      const k = 1 - Math.exp(-2.2 * dt);
      peso += (movimento - peso) * k;
      olhar.x += (ponteiro.x - olhar.x) * k;
      olhar.y += (ponteiro.y - olhar.y) * k;
      selecao.lerp(alvoSelecao, k);

      const a = peso * amplitude;
      const rx = Math.sin(tempo * 0.11) * 0.5 + Math.sin(tempo * 0.23 + 1) * 0.15;
      const ry = Math.sin(tempo * 0.17 + 2) * 0.18;
      camera.position.set(
        base.x + (rx * 0.6 + olhar.x * 0.4 + selecao.x) * a,
        base.y + (ry - olhar.y * 0.25 - selecao.y * 0.3) * a,
        base.z + Math.sin(tempo * 0.07) * 0.4 * a,
      );
      let guinada = (-olhar.x * 0.012 - selecao.x * 0.01) * peso;
      let arfagem = (-olhar.y * 0.006 - selecao.y * 0.004) * peso;
      if (inicio >= 0) {
        inicio += dt;
        const t = Math.min(1, inicio / DURACAO_INICIO);
        const e = t * t * (3 - 2 * t);
        camera.position.x += e * avanco[0];
        camera.position.y += e * avanco[1];
        camera.position.z += e * avanco[2];
        guinada -= e * 0.06;
        arfagem += e * 0.03;
      }
      camera.rotation.set(-INCLINACAO + arfagem, guinada, 0);
      camera.updateMatrixWorld();
    },
  };
}
