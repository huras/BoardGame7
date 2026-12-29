import * as THREE from "three";
import { direcaoNoCone } from "./vfx-armas.js";

const FUMACA = {
  nuvens: 9,
  /** Fuligem escura logo no começo, depois fumaça clara que sobe. */
  corEscura: 0x3a2e26,
  corClara: 0x8d877d,
  vida: [1.3, 2.3],
};

/**
 * Explosão completa: bola de fogo, onda de choque, faíscas, fumaça, som, tremor da câmera
 * (pela distância) e dano em área no campo de alvos.
 * @param {{
 *   vfx: ReturnType<typeof import("./vfx-armas.js").criarVfxArmas>,
 *   fumaca: ReturnType<typeof import("./fumaca.js").criarFumaca>,
 *   audio: ReturnType<typeof import("../audio/audio-armas.js").criarAudioArmas>,
 *   camera: THREE.Camera,
 *   tremer: (forca: number) => void,
 *   alvos: () => ({ registrarExplosao: Function } | null),
 *   marcarAcerto: (tipo: string) => void,
 * }} servicos
 */
export function criarExplosoes({ vfx, fumaca, audio, camera, tremer, alvos, marcarAcerto }) {
  const posCamera = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const pos = new THREE.Vector3();
  const vel = new THREE.Vector3();

  /**
   * @param {THREE.Vector3} ponto
   * @param {THREE.Vector3} normal superfície onde explodiu (para cima no ar)
   * @param {{ raio: number, cor: THREE.ColorRepresentation, forca?: number, fonte?: object | null }} opcoes
   *   fonte: quem explodiu (um tambor, por exemplo), para o campo não se atingir de novo
   * @returns {object | null} resultado do melhor alvo atingido
   */
  function explodir(ponto, normal, { raio, cor, forca = 1, fonte = null }) {
    vfx.explosao(ponto, raio, cor);
    for (let i = 0; i < FUMACA.nuvens; i += 1) {
      const escura = i < 3;
      direcaoNoCone(normal, 1.25, dir);
      pos.copy(ponto).addScaledVector(dir, raio * 0.2 * Math.random());
      vel.copy(dir).multiplyScalar((escura ? 2.6 : 1.4 + Math.random() * 1.6) * raio);
      const vida = FUMACA.vida[0] + Math.random() * (FUMACA.vida[1] - FUMACA.vida[0]);
      fumaca.emitir(pos, {
        velocidade: vel,
        tamanho: [raio * 0.45, raio * (escura ? 1.3 : 1.9)],
        vida: escura ? vida * 0.55 : vida,
        cor: escura ? FUMACA.corEscura : FUMACA.corClara,
        alfa: escura ? 0.75 : 0.5,
        subida: escura ? 0.3 : 0.9,
      });
    }
    audio.explosao(forca);

    camera.getWorldPosition(posCamera);
    const perto = 1 - posCamera.distanceTo(ponto) / (raio * 12);
    if (perto > 0) tremer(Math.min(0.75, perto * 0.6 * forca));

    const resultado = alvos()?.registrarExplosao({ ponto, raio, nivel: 2, fonte }) ?? null;
    if (resultado) marcarAcerto(resultado.tipo);
    return resultado;
  }

  return { explodir };
}
