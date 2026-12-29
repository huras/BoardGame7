/**
 * @typedef {{
 *   nivel: string,
 *   pixelRatio: number,
 *   amostras: number,
 *   densidade: number,
 *   sombra: number,
 *   raios: number,
 *   profundidadeCampo: boolean,
 *   bloom: boolean,
 *   textura: number,
 * }} Qualidade
 */

/** @type {Record<string, Qualidade>} */
const PREDEFINICOES = {
  baixa: { nivel: "baixa", pixelRatio: 0.8, amostras: 0, densidade: 0.4, sombra: 0, raios: 0, profundidadeCampo: false, bloom: true, textura: 256 },
  media: { nivel: "media", pixelRatio: 1, amostras: 2, densidade: 0.7, sombra: 1024, raios: 24, profundidadeCampo: false, bloom: true, textura: 512 },
  alta: { nivel: "alta", pixelRatio: 1.5, amostras: 4, densidade: 1, sombra: 2048, raios: 48, profundidadeCampo: true, bloom: true, textura: 512 },
};

export function obterQualidade(nivel) {
  return PREDEFINICOES[nivel] ?? PREDEFINICOES.alta;
}
