import * as THREE from "three";

/** Teclas para pular a cena, por dispositivo. */
const TECLA_PULAR = { teclado: "E", controle: "Y" };

/**
 * Planos da chegada. `local`: posição e alvo no espaço do solo da nave (andam com ela);
 * `mundo`: montados a partir da plataforma (ver `montarMundo`). `seguir`: taxa (1/s) com que a
 * câmera persegue o plano (0 = parada no lugar do corte).
 */
const PLANOS = {
  /** Da boca do hangar, teleobjetiva no cânion: a nave surge lá longe. */
  canion: { fov: 38, seguir: 0 },
  /** Atrás e acima, pegando o cânion passando. */
  perseguicao: { fov: 56, seguir: 5, local: { posicao: [-6, 10.5, -24], alvo: [0, 6.5, 8] } },
  /** Fechado na cabine traseira: ela pilotando. */
  cabine: { fov: 48, seguir: 9, local: { posicao: [1.75, 8.75, 4.5], alvo: [0, 7.75, 1.2] } },
  /** De lado, as nacelas indo para a vertical e a pirueta. */
  nacelas: { fov: 50, seguir: 7, local: { posicao: [9, 8.6, 3.8], alvo: [2.6, 6.3, -1.2] } },
  /** Rente ao deque: tripés abrindo na descida. */
  tripes: { fov: 46, seguir: 0 },
  /** Uma sapata e a garra fechando sobre ela. */
  garras: { fov: 42, seguir: 0 },
  /** Lado da escada: capota abre, escada desce, ela sai. */
  escada: { fov: 52, seguir: 4, local: { posicao: [-9, 3.4, 9.5], alvo: [-2.4, 4.4, 2] } },
};

/** Plano pelo estado da chegada (tempo no estado em segundos). */
function escolherPlano(estado, tempo) {
  if (estado === "espera") return "canion";
  if (estado === "aproximacao") return tempo < 9 ? "canion" : tempo < 16 ? "perseguicao" : "cabine";
  if (estado === "pairando") return "nacelas";
  if (estado === "pousando") return "tripes";
  if (estado === "travando") return "garras";
  return "escada";
}

/**
 * Câmera de cinema da chegada, com tarjas pretas e dica para pular. Corta entre planos; dentro de
 * um plano persegue com mola leve e um balanço de câmera na mão.
 * @param {THREE.PerspectiveCamera} camera
 * @param {HTMLElement | null} pai
 */
export function criarCameraChegada(camera, pai) {
  const tarjas = document.createElement("div");
  tarjas.className = "terceira-pessoa__cinema";
  const dica = document.createElement("div");
  dica.className = "terceira-pessoa__cinema-dica";
  const tecla = document.createElement("kbd");
  tecla.className = "terceira-pessoa__interacao-tecla";
  dica.append(tecla, "Pular");
  tarjas.append(dica);
  pai?.append(tarjas);

  let ativa = false;
  let plano = "";
  let tempo = 0;
  const posicao = new THREE.Vector3();
  const alvo = new THREE.Vector3();
  const posicaoPlano = new THREE.Vector3();
  const alvoPlano = new THREE.Vector3();
  const lateral = new THREE.Vector3();
  const olhar = new THREE.Matrix4();
  const balanco = new THREE.Euler();
  const quatBalanco = new THREE.Quaternion();
  const tmp = new THREE.Vector3();
  const mostrado = { ativo: false, dica: false, tecla: "" };

  /** Planos presos ao deque, a partir da plataforma e da direção do cânion. */
  function montarMundo(nome, c, nave) {
    lateral.set(-c.paraCanion.z, 0, c.paraCanion.x);
    if (nome === "canion") {
      posicaoPlano.copy(c.plataforma).addScaledVector(c.paraCanion, 26).addScaledVector(lateral, 5);
      posicaoPlano.y += 9;
      alvoPlano.copy(nave.position);
      alvoPlano.y += 6;
    } else if (nome === "tripes") {
      posicaoPlano.copy(c.plataforma).addScaledVector(lateral, 10).addScaledVector(c.paraCanion, 5);
      posicaoPlano.y += 1.1;
      alvoPlano.copy(nave.position);
      alvoPlano.y += 3;
    } else {
      posicaoPlano.copy(c.sapata).addScaledVector(c.paraCanion, 2.4).addScaledVector(lateral, 2.2);
      posicaoPlano.y += 1;
      alvoPlano.copy(c.sapata);
      alvoPlano.y += 0.35;
    }
  }

  return {
    get ativa() {
      return ativa;
    },
    iniciar() {
      ativa = true;
      plano = "";
      tempo = 0;
    },
    encerrar() {
      ativa = false;
    },
    /**
     * @param {number} dt
     * @param {{ grupo: THREE.Object3D, chegada: { estado: string, tempo: number, plataforma: THREE.Vector3,
     *   paraCanion: THREE.Vector3, sapata: THREE.Vector3 } | null }} veiculo
     */
    atualizar(dt, veiculo) {
      ativa = true;
      tempo += dt;
      const c = veiculo.chegada;
      const nave = veiculo.grupo;
      nave.updateWorldMatrix(true, false);
      // Depois que a nave trava a chegada some, mas o desembarque segue no plano da escada.
      const nome = c ? escolherPlano(c.estado, c.tempo) : "escada";
      const p = PLANOS[nome];
      if (p.local) {
        posicaoPlano.fromArray(p.local.posicao).applyMatrix4(nave.matrixWorld);
        alvoPlano.fromArray(p.local.alvo).applyMatrix4(nave.matrixWorld);
      } else {
        montarMundo(nome, c, nave);
      }
      if (nome !== plano) {
        plano = nome;
        posicao.copy(posicaoPlano);
        alvo.copy(alvoPlano);
      } else {
        const k = p.seguir > 0 ? 1 - Math.exp(-p.seguir * dt) : 0;
        posicao.lerp(posicaoPlano, k);
        // O alvo sempre acompanha: plano parado vira panorâmica seguindo a nave.
        alvo.lerp(alvoPlano, 1 - Math.exp(-8 * dt));
      }
      camera.position.copy(posicao);
      camera.quaternion.setFromRotationMatrix(olhar.lookAt(posicao, alvo, camera.up));
      balanco.set(Math.sin(tempo * 0.7) * 0.004, Math.sin(tempo * 0.53 + 1.3) * 0.005, Math.sin(tempo * 0.41 + 2.1) * 0.003);
      camera.quaternion.multiply(quatBalanco.setFromEuler(balanco));
      if (Math.abs(camera.fov - p.fov) > 0.01) {
        camera.fov = p.fov;
        camera.updateProjectionMatrix();
      }
    },
    /** Ponto para onde a câmera olha (a cabeça da piloto acompanha). */
    pontoMirado(alcance = 40, destino = tmp) {
      return destino.set(0, 0, -alcance).applyQuaternion(camera.quaternion).add(camera.position);
    },
    /** Tarjas e dica (só mexe no DOM quando muda). */
    atualizarHud(dispositivo) {
      if (ativa !== mostrado.ativo) {
        mostrado.ativo = ativa;
        tarjas.toggleAttribute("data-ativo", ativa);
      }
      const comDica = ativa && plano !== "escada";
      if (comDica !== mostrado.dica) {
        mostrado.dica = comDica;
        dica.hidden = !comDica;
      }
      const t = TECLA_PULAR[dispositivo] ?? TECLA_PULAR.teclado;
      if (t !== mostrado.tecla) {
        mostrado.tecla = t;
        tecla.textContent = t;
      }
    },
    liberar() {
      tarjas.remove();
    },
  };
}
