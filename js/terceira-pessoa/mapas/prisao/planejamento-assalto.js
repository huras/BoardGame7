import * as THREE from "three";
import { BLOCOS, PISO, SALA } from "./layout-prisao.js";

const TECLA_PULAR = { teclado: "E", controle: "Y" };

function centro(id) {
  const s = SALA[id];
  return { x: (s.x[0] + s.x[1]) / 2, z: (s.z[0] + s.z[1]) / 2, y: s.y ?? 0 };
}

/** Planos da turnê: estudo e manutenção de cada aparelho. */
export function planosPlanejamento() {
  const planos = [
    { id: "abertura", fov: 46, duracao: 3.2, posicao: [0, 3.2, -198], alvo: [0, 1.4, -188] },
  ];
  for (const b of BLOCOS) {
    const estudo = centro(`estudo-${b.id}`);
    const manut = centro(`manutencao-${b.id}`);
    const cela = centro(b.cela);
    const paraCela = b.lado < 0 ? 1 : -1;
    planos.push({
      id: `estudo-${b.id}`,
      fov: 40,
      duracao: 3.4,
      posicao: [estudo.x - paraCela * 2.4, PISO.estudo + 1.7, estudo.z + 2.2],
      alvo: [cela.x, 1.6, cela.z],
    });
    planos.push({
      id: `manut-${b.id}`,
      fov: 42,
      duracao: 3.2,
      posicao: [manut.x, PISO.servico + 1.8, manut.z + 3.4],
      alvo: [manut.x, PISO.servico + 1.2, manut.z - 1.6],
    });
  }
  return planos;
}

/**
 * Câmera de cinema do planejamento, com tarjas e atalho para pular.
 * @param {THREE.PerspectiveCamera} camera
 * @param {HTMLElement | null} pai
 */
export function criarPlanejamentoAssalto(cameraInicial, pai) {
  const tarjas = document.createElement("div");
  tarjas.className = "terceira-pessoa__cinema";
  const dica = document.createElement("div");
  dica.className = "terceira-pessoa__cinema-dica";
  const tecla = document.createElement("kbd");
  tecla.className = "terceira-pessoa__interacao-tecla";
  dica.append(tecla, "Pular");
  tarjas.append(dica);
  pai?.append(tarjas);

  const planos = planosPlanejamento();
  const posicao = new THREE.Vector3();
  const alvo = new THREE.Vector3();
  const olhar = new THREE.Matrix4();
  let camera = cameraInicial;
  let ativa = false;
  let indice = 0;
  let tempo = 0;
  let pulou = false;

  function aplicar(plano) {
    if (!camera) return;
    posicao.fromArray(plano.posicao);
    alvo.fromArray(plano.alvo);
    camera.position.copy(posicao);
    camera.quaternion.setFromRotationMatrix(olhar.lookAt(posicao, alvo, camera.up));
    if (Math.abs(camera.fov - plano.fov) > 0.01) {
      camera.fov = plano.fov;
      camera.updateProjectionMatrix();
    }
  }

  return {
    get ativa() {
      return ativa;
    },
    get acabou() {
      return pulou || indice >= planos.length;
    },
    iniciar() {
      ativa = true;
      indice = 0;
      tempo = 0;
      pulou = false;
      tarjas.setAttribute("data-ativo", "");
    },
    pular() {
      pulou = true;
      ativa = false;
      tarjas.removeAttribute("data-ativo");
    },
    ligar(proxima) {
      camera = proxima;
    },
    atualizar(dt) {
      if (!ativa) return;
      const plano = planos[indice];
      if (!plano) {
        this.pular();
        return;
      }
      tempo += dt;
      aplicar(plano);
      if (tempo >= plano.duracao) {
        indice += 1;
        tempo = 0;
        if (indice >= planos.length) this.pular();
      }
    },
    atualizarHud(dispositivo = "teclado") {
      tecla.textContent = TECLA_PULAR[dispositivo] ?? TECLA_PULAR.teclado;
      dica.hidden = !ativa;
    },
    liberar() {
      tarjas.remove();
    },
  };
}
