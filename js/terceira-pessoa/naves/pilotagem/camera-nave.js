import * as THREE from "three";
import { suavizarMola } from "../../camera-orbital.js";

const CONFIG = {
  /** Pivô acima da origem da nave (m, chão sob as sapatas): mais ou menos o meio da fuselagem. */
  alturaPivo: 6.6,
  distancia: 19,
  /** Com turbo o braço estica um pouco e o campo de visão abre. */
  distanciaTurbo: 23,
  fov: { base: 60, turbo: 74 },
  arfagemMin: -1.0,
  arfagemMax: 0.55,
  arfagemInicial: -0.2,
  /** Assentamento do pivô (s): a câmera fica um tico atrás e a nave parece ter massa. */
  seguir: 0.14,
  raioColisao: 0.5,
  voltaBraco: 12,
  tremor: { angulo: THREE.MathUtils.degToRad(0.9), queda: 1.6 },
};

/**
 * Câmera de perseguição da nave: orbita com o mouse/analógico em volta de um pivô com mola, braço
 * encurtado por shape cast (paredes e pórticos) e campo de visão que abre no turbo.
 * @param {THREE.PerspectiveCamera} camera
 * @param {{ lancarEsfera: (origem, destino, raio: number) => number }} fisica
 */
export function criarCameraNave(camera, fisica) {
  let guinada = 0;
  let arfagem = CONFIG.arfagemInicial;
  let braco = CONFIG.distancia;
  let turbo = 0;
  let iniciado = false;
  let trauma = 0;
  let tempo = 0;
  const pivo = new THREE.Vector3();
  const velPivo = { x: { v: 0 }, y: { v: 0 }, z: { v: 0 } };
  const rotacao = new THREE.Euler(0, 0, 0, "YXZ");
  const quat = new THREE.Quaternion();
  const desejada = new THREE.Vector3();
  const alvoPivo = new THREE.Vector3();
  const tmp = new THREE.Vector3();
  const eulerTremor = new THREE.Euler();
  const quatTremor = new THREE.Quaternion();

  return {
    /** Começa atrás da nave, na guinada pedida (a da câmera orbital, para não girar a vista). */
    entrar(guinadaInicial) {
      guinada = guinadaInicial;
      arfagem = CONFIG.arfagemInicial;
      iniciado = false;
      braco = CONFIG.distancia;
    },
    /** @param {{ olhar: { x: number, y: number } }} entrada */
    girar(entrada) {
      guinada -= entrada.olhar.x;
      arfagem = THREE.MathUtils.clamp(arfagem - entrada.olhar.y, CONFIG.arfagemMin, CONFIG.arfagemMax);
    },
    /**
     * @param {number} dt
     * @param {{ alvo: THREE.Vector3, turbo: number, ignorar?: Set<any> | null }} estado alvo: origem da nave · turbo 0..1
     *   ignorar: colisores da própria nave (o pivô fica dentro dela; pousada eles existem)
     */
    atualizar(dt, { alvo, turbo: pedidoTurbo, ignorar = null }) {
      alvoPivo.set(alvo.x, alvo.y + CONFIG.alturaPivo, alvo.z);
      if (!iniciado) {
        pivo.copy(alvoPivo);
        velPivo.x.v = velPivo.y.v = velPivo.z.v = 0;
        iniciado = true;
      }
      pivo.x = suavizarMola(pivo.x, alvoPivo.x, velPivo.x, CONFIG.seguir, dt);
      pivo.y = suavizarMola(pivo.y, alvoPivo.y, velPivo.y, CONFIG.seguir, dt);
      pivo.z = suavizarMola(pivo.z, alvoPivo.z, velPivo.z, CONFIG.seguir, dt);
      turbo += (pedidoTurbo - turbo) * (1 - Math.exp(-3 * dt));

      rotacao.set(arfagem, guinada, 0);
      quat.setFromEuler(rotacao);
      const distancia = THREE.MathUtils.lerp(CONFIG.distancia, CONFIG.distanciaTurbo, turbo);
      desejada.set(0, 0, distancia).applyQuaternion(quat).add(pivo);
      const livre = Math.max(1.5, distancia * fisica.lancarEsfera(pivo, desejada, CONFIG.raioColisao, ignorar) - 0.1);
      braco = livre < braco ? livre : Math.min(livre, braco + CONFIG.voltaBraco * dt);
      camera.position.set(0, 0, braco).applyQuaternion(quat).add(pivo);
      camera.quaternion.copy(quat);

      if (trauma > 0) {
        tempo += dt;
        const f = trauma * trauma * CONFIG.tremor.angulo;
        eulerTremor.set(Math.sin(tempo * 21) * f, Math.sin(tempo * 17 + 2) * f, Math.sin(tempo * 13 + 4) * f * 0.6);
        camera.quaternion.multiply(quatTremor.setFromEuler(eulerTremor));
        trauma = Math.max(0, trauma - CONFIG.tremor.queda * dt);
      }

      const fov = THREE.MathUtils.lerp(CONFIG.fov.base, CONFIG.fov.turbo, turbo);
      if (Math.abs(camera.fov - fov) > 0.01) {
        camera.fov = fov;
        camera.updateProjectionMatrix();
      }
    },
    /** Guinada da câmera: a frente dela no plano é (−sen, 0, −cos). */
    get guinada() {
      return guinada;
    },
    /** Ponto para onde a câmera mira, a `alcance` metros (a cabeça da piloto olha para ele). */
    pontoMirado(alcance = 40, alvo = tmp) {
      return alvo.set(0, 0, -alcance).applyQuaternion(quat).add(camera.position);
    },
    /** @param {number} forca trauma somado (0..1) */
    tremer(forca) {
      trauma = Math.min(1, trauma + forca);
    },
  };
}

/**
 * Mistura de câmera: guarda a pose atual e, durante `duracao`, puxa a câmera do quadro (já
 * posicionada por quem manda agora) a partir dela, com entrada e saída suaves.
 * @param {THREE.PerspectiveCamera} camera
 */
export function criarMisturaCamera(camera) {
  const posicao = new THREE.Vector3();
  const rotacao = new THREE.Quaternion();
  const destino = new THREE.Quaternion();
  let fov = camera.fov;
  let t = 1;
  let duracao = 1;
  return {
    iniciar(segundos = 0.8) {
      posicao.copy(camera.position);
      rotacao.copy(camera.quaternion);
      fov = camera.fov;
      duracao = segundos;
      t = 0;
    },
    /** Chamar depois que a câmera do quadro já foi posicionada. */
    aplicar(dt) {
      if (t >= 1) return;
      t = Math.min(1, t + dt / duracao);
      const k = t * t * (3 - 2 * t);
      camera.position.lerpVectors(posicao, camera.position, k);
      destino.copy(camera.quaternion);
      camera.quaternion.slerpQuaternions(rotacao, destino, k);
      camera.fov = THREE.MathUtils.lerp(fov, camera.fov, k);
      camera.updateProjectionMatrix();
    },
  };
}
