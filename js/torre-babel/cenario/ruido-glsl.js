/**
 * Ruído procedural em GLSL (hash, value noise e fbm de 4 oitavas) para
 * detalhe por pixel em coordenada de mundo, sem textura.
 */
export const RUIDO_GLSL = /* glsl */ `
float hashRuido(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float ruido2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hashRuido(i);
  float b = hashRuido(i + vec2(1.0, 0.0));
  float c = hashRuido(i + vec2(0.0, 1.0));
  float d = hashRuido(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm2(vec2 p) {
  float soma = 0.0;
  float amp = 0.5;
  for (int k = 0; k < 4; k++) {
    soma += amp * ruido2(p);
    p = p * 2.03 + vec2(17.1, 9.7);
    amp *= 0.5;
  }
  return soma / 0.9375;
}
`;

/** Declarações e cálculo da posição de mundo para usar no fragment shader. */
export const POS_MUNDO_VERTEX_PARS = "varying vec3 vPosMundo;";
export const POS_MUNDO_VERTEX = "vPosMundo = (modelMatrix * vec4(transformed, 1.0)).xyz;";
export const POS_MUNDO_FRAGMENT_PARS = "varying vec3 vPosMundo;";

/** Fração da profundidade usada na névoa do paredão: vira perspectiva aérea em vez de sumir. */
export const FATOR_NEVOA_PAREDAO = 0.32;

/** Névoa medida com profundidade reduzida (para o paredão, a vegetação e a água dele). */
export function atenuarNevoa(vertexShader, fator = FATOR_NEVOA_PAREDAO) {
  return vertexShader.replace(
    "#include <fog_vertex>",
    `#include <fog_vertex>
    #ifdef USE_FOG
      vFogDepth *= ${fator.toFixed(3)};
    #endif`,
  );
}

/** Relevo falso: inclina a normal (em espaço de vista) pelo gradiente de tela de `alturaDetalhe`. */
export const RELEVO_FALSO_GLSL = /* glsl */ `
{
  vec3 sigmaX = dFdx(-vViewPosition);
  vec3 sigmaY = dFdy(-vViewPosition);
  vec3 r1 = cross(sigmaY, normal);
  vec3 r2 = cross(normal, sigmaX);
  float det = dot(sigmaX, r1);
  vec2 dH = vec2(dFdx(alturaDetalhe), dFdy(alturaDetalhe));
  vec3 grad = sign(det) * (dH.x * r1 + dH.y * r2);
  normal = normalize(abs(det) * normal - grad);
}
`;
