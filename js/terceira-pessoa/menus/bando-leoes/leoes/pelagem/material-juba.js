import * as THREE from "three";
import { criarMaterialProprio, criarProfundidadePropria } from "../../materiais/material-proprio.js";
import { GLSL_LUZ_PELO } from "./sombreamento.js";

const ATRIB = "attribute vec3 aMecha; varying vec2 vUvM;";
const BALANCO = /* glsl */ `
  vUvM = uv;
  vec3 pm0 = (modelMatrix * vec4(position, 1.0)).xyz;
  float gm = rajada(pm0.xz);
  float peso = aMecha.x * aMecha.x;
  transformed.x -= peso * (0.012 + 0.03 * gm) * (0.7 + 0.3 * sin(uTempo * 2.3 + aMecha.y));
  transformed.y += peso * 0.008 * sin(uTempo * 3.1 + aMecha.y * 2.0);
  transformed.z += peso * 0.012 * sin(uTempo * 1.7 + aMecha.y);
`;
// Compensa a perda de cobertura nos mipmaps.
const COBERTURA = /* glsl */ `
  uniform sampler2D tMechas;
  varying vec2 vUvM;
  vec4 amostraMecha() {
    vec4 a = texture2D(tMechas, vUvM);
    vec2 dx = dFdx(vUvM * 512.0), dy = dFdy(vUvM * 512.0);
    float nivel = max(0.0, 0.5 * log2(max(dot(dx, dx), dot(dy, dy))));
    a.a *= 1.0 + nivel * 0.3;
    return a;
  }
`;

export function criarMaterialJuba(atmosfera, recursos, cobertura) {
  const uniformes = { ...recursos.luz, tMechas: { value: recursos.mechas } };
  const material = criarMaterialProprio(atmosfera, {
    chave: "juba",
    uniformes,
    side: THREE.DoubleSide,
    alphaTest: 0.4,
    alphaToCoverage: cobertura,
    verticeCabeca: `${ATRIB}
      attribute vec3 aTangente; attribute vec3 aCor;
      varying vec3 vT, vCorM; varying vec3 vMecha;`,
    vertice: `${BALANCO} vCorM = aCor; vMecha = aMecha;`,
    depoisPele: /* glsl */ `
      vec3 tm = aTangente;
      #ifdef USE_SKINNING
        tm = (skinMatrix * vec4(tm, 0.0)).xyz;
      #endif
      vT = normalize(mat3(modelMatrix) * tm);`,
    fragmentoCabeca: `${COBERTURA} ${GLSL_LUZ_PELO} varying vec3 vT, vCorM; varying vec3 vMecha;`,
    cor: /* glsl */ `
      vec4 am = amostraMecha();
      diffuseColor.a = am.a;
    `,
    luz: /* glsl */ `
      vec3 alb = vCorM * (0.75 + am.r * 0.5) * (0.8 + am.g * 0.3);
      saida = luzFio(alb, normalize(vT), N, V, sombra, vMecha.z, (am.r - 0.5) * 0.3);
    `,
  });
  const profundidade = criarProfundidadePropria(atmosfera, {
    chave: "juba",
    uniformes: { tMechas: uniformes.tMechas },
    verticeCabeca: ATRIB,
    vertice: BALANCO,
    fragmentoCabeca: COBERTURA,
    recorte: "if (amostraMecha().a < 0.5) discard;",
  });
  return { material, profundidade };
}
