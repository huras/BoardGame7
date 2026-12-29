import * as THREE from "three";
import { TAMANHO_TILE } from "./coordenadas.js";

/**
 * Grade tática no chão jogável — world-space + AA via fwidth.
 * Só fragment math (sem textura / draw extra).
 */

/** Escurecimento máximo das linhas (0..1). */
export const GRADE_INTENSIDADE = 0.16;
/** Multiplicador de espessura em relação a fwidth (px de tela ~estável). */
export const GRADE_ESPESSURA = 1.35;
/** Fade suave nas bordas do retângulo jogável (unidades de mundo). */
export const GRADE_FADE_BORDA = 0.35;

const VERT_COMMON = /* glsl */ `
#include <common>
varying vec3 vPosGrade;
`;

const VERT_PROJECT = /* glsl */ `
{
  vec4 posMundo = vec4( transformed, 1.0 );
  #ifdef USE_INSTANCING
    posMundo = instanceMatrix * posMundo;
  #endif
  posMundo = modelMatrix * posMundo;
  vPosGrade = posMundo.xyz;
}
#include <project_vertex>
`;

const FRAG_COMMON = /* glsl */ `
#include <common>
varying vec3 vPosGrade;
uniform vec2 uGradeMin;
uniform vec2 uGradeMax;
uniform float uGradeTile;
uniform float uGradeInt;
uniform float uGradeEsp;
uniform float uGradeFade;

float mascaraJogavelXZ( vec2 xz ) {
  float fade = max( 0.05, uGradeFade );
  float mx = smoothstep( uGradeMin.x, uGradeMin.x + fade, xz.x )
    * ( 1.0 - smoothstep( uGradeMax.x - fade, uGradeMax.x, xz.x ) );
  float mz = smoothstep( uGradeMin.y, uGradeMin.y + fade, xz.y )
    * ( 1.0 - smoothstep( uGradeMax.y - fade, uGradeMax.y, xz.y ) );
  return clamp( mx * mz, 0.0, 1.0 );
}

/** Linha AA estável em tela (Inigo-style fwidth). */
float linhaGrade( vec2 xz ) {
  vec2 uv = xz / max( uGradeTile, 1e-4 );
  vec2 f = fract( uv );
  vec2 fw = fwidth( uv );
  vec2 d = min( f, 1.0 - f );
  float wx = max( fw.x * uGradeEsp, 1e-4 );
  float wz = max( fw.y * uGradeEsp, 1e-4 );
  float lx = 1.0 - smoothstep( 0.0, wx, d.x );
  float lz = 1.0 - smoothstep( 0.0, wz, d.y );
  // Cruzamentos um pouco mais fortes (cantos de tile).
  return clamp( max( lx, lz ) + lx * lz * 0.35, 0.0, 1.0 );
}
`;

const FRAG_COLOR = /* glsl */ `
#include <color_fragment>
{
  vec2 xz = vPosGrade.xz;
  float mask = mascaraJogavelXZ( xz );
  if ( mask > 0.001 ) {
    float g = linhaGrade( xz ) * mask * uGradeInt;
    // Escurece + leve frio — legível sem “caneta” no chão.
    vec3 linha = diffuseColor.rgb * vec3( 0.72, 0.78, 0.74 );
    diffuseColor.rgb = mix( diffuseColor.rgb, linha, g );
  }
}
`;

/**
 * Injeta grade no material de topo do terreno (playable AABB).
 * @param {THREE.Material} mat
 * @param {{ colunas: number, linhas: number, tamanhoTile?: number, intensidade?: number }} opts
 */
export function aplicarGradeChaoJogavel(mat, opts) {
  if (!mat) return mat;
  const tile = opts.tamanhoTile ?? TAMANHO_TILE;
  const intensidade = opts.intensidade ?? GRADE_INTENSIDADE;
  const uniforms = {
    uGradeMin: { value: new THREE.Vector2(0, 0) },
    uGradeMax: {
      value: new THREE.Vector2(opts.colunas * tile, opts.linhas * tile),
    },
    uGradeTile: { value: tile },
    uGradeInt: { value: intensidade },
    uGradeEsp: { value: GRADE_ESPESSURA },
    uGradeFade: { value: GRADE_FADE_BORDA },
  };

  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (shader, renderer) => {
    prev?.(shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", VERT_COMMON)
      .replace("#include <project_vertex>", VERT_PROJECT);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", FRAG_COMMON)
      .replace("#include <color_fragment>", FRAG_COLOR);
    mat.userData.shaderGrade = shader;
  };

  const prevKey = mat.customProgramCacheKey?.bind(mat);
  mat.customProgramCacheKey = () =>
    `${prevKey?.() || mat.type}-grade-chao-v1`;

  mat.needsUpdate = true;
  mat.userData.gradeChao = uniforms;
  return mat;
}
