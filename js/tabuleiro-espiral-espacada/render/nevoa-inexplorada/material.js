import * as THREE from "three";
import {
  GANHO_MAPA_DESCOBERTO,
  INTENSIDADE_BORDA_MAGICA,
  LARGURA_BORDA_QUEIMA,
  POS_QUEIMA_CLARAO,
} from "./revelacao.js";
import { UNIFORMES_GLOBAIS_NEVOA } from "./relogio.js";
import { NEVOA_FRAG, NEVOA_VERT } from "./shaders.js";

/**
 * @param {number} id
 */
function sementeDaCasa(id) {
  const x = Math.sin(id * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * Material procedural de casa inexplorada (cinza-carvão animado).
 * Na revelação, dissolve por ruído revelando `mapaDescoberto`.
 *
 * @param {{ id: number, mundo?: { x: number, z: number } }} casa
 * @param {{ mapaDescoberto?: THREE.Texture | null }} [opcoes]
 */
export function criarMaterialNevoaInexplorada(casa, opcoes = {}) {
  const ox = (casa.mundo?.x ?? 0) * 0.37;
  const oz = (casa.mundo?.z ?? 0) * 0.41;
  const mapa = opcoes.mapaDescoberto ?? null;

  return new THREE.ShaderMaterial({
    uniforms: {
      uTempo: UNIFORMES_GLOBAIS_NEVOA.uTempo,
      uOffset: { value: new THREE.Vector2(ox, oz) },
      uSemente: { value: sementeDaCasa(casa.id) },
      uRevelacao: { value: 0 },
      uEscurecer: { value: 1 },
      uDestino: { value: 0 },
      uBrilho: { value: 0 },
      uMapDescoberto: { value: mapa },
      uTemMapa: { value: mapa ? 1 : 0 },
      uLarguraBorda: { value: LARGURA_BORDA_QUEIMA },
      uIntensidadeBorda: { value: INTENSIDADE_BORDA_MAGICA },
      uClaraoPosQueima: { value: POS_QUEIMA_CLARAO },
      uGanhoMapa: { value: GANHO_MAPA_DESCOBERTO },
    },
    vertexShader: NEVOA_VERT,
    fragmentShader: NEVOA_FRAG,
    lights: false,
    fog: false,
    toneMapped: true,
  });
}

/**
 * @param {THREE.ShaderMaterial} material
 * @param {{
 *   escurecer?: number,
 *   destino?: number,
 *   brilho?: number,
 *   revelacao?: number,
 *   mapaDescoberto?: THREE.Texture | null,
 * }} estado
 */
export function sincronizarUniformesNevoa(material, estado) {
  if (!material?.uniforms) return;
  if (estado.escurecer != null) material.uniforms.uEscurecer.value = estado.escurecer;
  if (estado.destino != null) material.uniforms.uDestino.value = estado.destino;
  if (estado.brilho != null) material.uniforms.uBrilho.value = estado.brilho;
  if (estado.revelacao != null) material.uniforms.uRevelacao.value = estado.revelacao;
  if (estado.mapaDescoberto !== undefined) {
    material.uniforms.uMapDescoberto.value = estado.mapaDescoberto;
    material.uniforms.uTemMapa.value = estado.mapaDescoberto ? 1 : 0;
  }
}

/**
 * Casa elegível à névoa (não botão/chanfro).
 * @param {object} casa
 */
export function casaAceitaNevoa(casa) {
  if (!casa) return false;
  if (casa.plano === "chanfro" || casa.chanfro || casa.botaoEntrada) return false;
  return true;
}
