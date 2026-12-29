/**
 * Face de carta com parallax em camadas (um draw call, três amostras).
 *
 * Cada camada fica a uma profundidade virtual atrás da superfície; o desvio de
 * UV sai da direção de visão no espaço do objeto (face +Z: tangente = X,
 * bitangente = Y). Iluminação, tone mapping e sRGB continuam os do
 * MeshStandardMaterial — só o `map_fragment` é trocado.
 */

import * as THREE from "three";
import { CARTA_ALTURA, CARTA_LARGURA } from "./constantes.js";
import { ESCALA_UV_FUNDO } from "./composicao-recorte.js";

const PARALAXE = Object.freeze({
  /** Profundidades em unidades da carta (largura = 1). */
  profundidadeFundo: 0.11,
  profundidadeFigura: 0.022,
  /** Ângulo rasante: limita o desvio quando a face fica quase de perfil. */
  cossenoMinimo: 0.3,
});

/** Desvio máximo do fundo em UV — a folga deixada por ESCALA_UV_FUNDO. */
const FOLGA_UV_FUNDO = (1 - ESCALA_UV_FUNDO) * 0.5 * 0.96;

const VERTEX_DECLARACOES = /* glsl */ `
#include <common>
varying vec3 vVistaObjeto;
`;

const VERTEX_VISTA = /* glsl */ `
#include <project_vertex>
vVistaObjeto = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz - transformed;
`;

const FRAGMENT_DECLARACOES = /* glsl */ `
#include <common>
varying vec3 vVistaObjeto;
uniform sampler2D uFundo;
uniform sampler2D uFigura;
uniform vec2 uTamanho;
uniform float uEscalaFundo;
uniform float uFolgaFundo;
uniform float uProfundidadeFundo;
uniform float uProfundidadeFigura;
uniform float uCossenoMinimo;
`;

const FRAGMENT_MAPA = /* glsl */ `
vec3 vistaCarta = normalize(vVistaObjeto);
vec2 desvio = vistaCarta.xy / max(vistaCarta.z, uCossenoMinimo) / uTamanho;
vec2 desvioFundo = clamp(desvio * uProfundidadeFundo, -uFolgaFundo, uFolgaFundo);
vec2 uvFundo = 0.5 + (vMapUv - 0.5) * uEscalaFundo - desvioFundo;
vec2 uvFigura = vMapUv - desvio * uProfundidadeFigura;

vec3 corFundo = texture2D(uFundo, uvFundo).rgb;
vec4 corFigura = texture2D(uFigura, uvFigura);
vec4 corSuperficie = texture2D(map, vMapUv);

vec3 corCarta = mix(corFundo, corFigura.rgb, corFigura.a);
corCarta = mix(corCarta, corSuperficie.rgb, corSuperficie.a);
diffuseColor.rgb *= corCarta;
`;

/** Personagem fosco: o reflexo especular fica só na arte de fundo. */
const FRAGMENT_RUGOSIDADE = /* glsl */ `
#include <roughnessmap_fragment>
roughnessFactor = mix(roughnessFactor, 1.0, corFigura.a);
`;

const FRAGMENT_METALICIDADE = /* glsl */ `
#include <metalnessmap_fragment>
metalnessFactor = mix(metalnessFactor, 0.0, corFigura.a);
`;

/**
 * @param {{ fundo: THREE.Texture, figura: THREE.Texture, superficie: THREE.Texture }} camadas
 * @param {THREE.MeshStandardMaterialParameters} parametros
 */
export function criarMaterialFaceParalaxe(camadas, parametros) {
  const material = new THREE.MeshStandardMaterial({
    ...parametros,
    map: camadas.superficie,
  });

  const uniforms = {
    uFundo: { value: camadas.fundo },
    uFigura: { value: camadas.figura },
    uTamanho: { value: new THREE.Vector2(CARTA_LARGURA, CARTA_ALTURA) },
    uEscalaFundo: { value: ESCALA_UV_FUNDO },
    uFolgaFundo: { value: FOLGA_UV_FUNDO },
    uProfundidadeFundo: { value: PARALAXE.profundidadeFundo },
    uProfundidadeFigura: { value: PARALAXE.profundidadeFigura },
    uCossenoMinimo: { value: PARALAXE.cossenoMinimo },
  };

  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", VERTEX_DECLARACOES)
      .replace("#include <project_vertex>", VERTEX_VISTA);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", FRAGMENT_DECLARACOES)
      .replace("#include <map_fragment>", FRAGMENT_MAPA)
      .replace("#include <roughnessmap_fragment>", FRAGMENT_RUGOSIDADE)
      .replace("#include <metalnessmap_fragment>", FRAGMENT_METALICIDADE);
  };
  material.customProgramCacheKey = () => "carta-face-paralaxe-fosca";
  return material;
}
