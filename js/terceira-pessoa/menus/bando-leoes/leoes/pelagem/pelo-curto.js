import * as THREE from "three";
import { criarMaterialProprio } from "../../materiais/material-proprio.js";
import { PELAGEM } from "../../materiais/paleta.js";
import { VARIANTES } from "../escultura/anatomia.js";
import { GLSL_MARCAS } from "./marcas.js";
import { GLSL_LUZ_PELO } from "./sombreamento.js";

const CABECA_V = /* glsl */ `
  attribute vec4 aPelo;
  attribute vec3 aFluxo;
  attribute vec2 aZona;
  varying vec3 vRepouso, vNormalR;
  varying vec4 vPelo;
  varying vec2 vZona;
`;
const PASSA_V = /* glsl */ `
  vRepouso = position; vNormalR = normal; vPelo = aPelo; vZona = aZona;
`;
const CABECA_F = /* glsl */ `
  ${GLSL_MARCAS}
  ${GLSL_LUZ_PELO}
  uniform sampler2D tFios;
  varying vec3 vRepouso, vNormalR;
  varying vec4 vPelo;
  varying vec2 vZona;
  // Projeção triplanar esticada no sentido em que o pelo deita.
  vec4 fios(vec3 p, vec3 n) {
    vec3 a = pow(abs(n), vec3(4.0));
    a /= a.x + a.y + a.z;
    vec4 x = texture2D(tFios, p.yz * vec2(7.0, 3.5));
    vec4 y = texture2D(tFios, p.xz * vec2(7.0, 3.5));
    vec4 z = texture2D(tFios, p.xy * vec2(7.0, 4.5));
    return x * a.x + y * a.y + z * a.z;
  }
`;

export function uniformesPelagem(nome, { tom, semente }, recursos) {
  const V = VARIANTES[nome];
  const s = V.escalaCabeca;
  const cor = (c) => ({ value: new THREE.Color(c) });
  return {
    ...recursos.luz,
    tRuido: { value: recursos.ruido },
    tFios: { value: recursos.fios },
    uCabeca: { value: new THREE.Vector3(...V.cabeca) },
    uEscalaCabeca: { value: new THREE.Vector3(s * V.largura, s, s) },
    uTom: { value: new THREE.Vector3(...tom) },
    uMacho: { value: V.macho ? 1 : 0 },
    uSemente: { value: (semente % 17) * 0.137 },
    uPelo: cor(PELAGEM.pelo),
    uPeloEscuro: cor(PELAGEM.peloEscuro),
    uPeloClaro: cor(PELAGEM.peloClaro),
    uMarca: cor(PELAGEM.marca),
    uNariz: cor(PELAGEM.nariz),
    uBoca: cor(PELAGEM.boca),
    uJuba: cor(PELAGEM.jubaEscura),
  };
}

/** Pele de base sob as cascas. */
export function criarMaterialBase(atmosfera, uniformes, comCascas) {
  return criarMaterialProprio(atmosfera, {
    chave: "pelagem-base",
    uniformes: { ...uniformes, uRaiz: { value: comCascas ? 0.85 : 0.95 } },
    verticeCabeca: CABECA_V,
    vertice: PASSA_V,
    fragmentoCabeca: `${CABECA_F} uniform float uRaiz;`,
    cor: /* glsl */ `
      float pele, umido;
      vec3 nR = normalize(vNormalR);
      vec3 alb = corPelagem(vRepouso, nR, vPelo, vZona, pele, umido);
      vec4 fio = fios(vRepouso, nR);
      float temPelo = smoothstep(0.0, 0.004, vPelo.x) * (1.0 - pele);
      alb *= mix(1.0, uRaiz * (0.9 + fio.g * 0.2), temPelo);
    `,
    luz: /* glsl */ `
      saida = luzPelo(alb, N, V, sombra, vPelo.y, 0.5 * temPelo);
      vec3 h = normalize(uDirPreench + V);
      float brilho = pow(max(dot(N, h), 0.0), 40.0) + pow(max(dot(N, normalize(uDirSol + V)), 0.0), 40.0) * sombra;
      saida += vec3(1.0, 0.95, 0.9) * brilho * umido * 0.15 * (0.5 + fio.g);
    `,
  });
}

/** Cascas instanciadas: cada instância é uma camada do pelo. */
export function criarMaterialCascas(atmosfera, uniformes, camadas, cobertura) {
  return criarMaterialProprio(atmosfera, {
    chave: `pelagem-cascas-${camadas}`,
    uniformes,
    alphaTest: 0.5,
    alphaToCoverage: cobertura,
    verticeCabeca: `${CABECA_V} varying float vCamada;`,
    vertice: /* glsl */ `
      ${PASSA_V}
      vCamada = (float(gl_InstanceID) + 1.0) / ${camadas.toFixed(1)};
      float comp = aPelo.x;
      transformed += normal * comp * vCamada * 0.6 + aFluxo * comp * vCamada * vCamada * 1.3;
    `,
    depoisPele: /* glsl */ `
      float g = rajada((modelMatrix * vec4(transformed, 1.0)).xz);
      transformed.y -= comp * 0.3 * vCamada * vCamada;
      transformed.x -= comp * 0.25 * g * vCamada * sin(uTempo * 3.0 + position.y * 20.0 + position.z * 13.0);
    `,
    fragmentoCabeca: `${CABECA_F} varying float vCamada;`,
    cor: /* glsl */ `
      vec3 nR = normalize(vNormalR);
      vec4 fio = fios(vRepouso, nR);
      float limiar = 0.1 + vCamada * 0.6;
      diffuseColor.a = clamp((fio.r - limiar) * 4.0 + 0.5, 0.0, 1.0) * step(0.0008, vPelo.x);
      if (diffuseColor.a < 0.05) discard;
      float pele, umido;
      vec3 alb = corPelagem(vRepouso, nR, vPelo, vZona, pele, umido);
      diffuseColor.a *= 1.0 - pele;
      alb *= mix(0.86, 1.08, vCamada) * (0.9 + fio.g * 0.2);
    `,
    luz: "saida = luzPelo(alb, N, V, sombra, vPelo.y, 0.3 + vCamada * 0.6);",
  });
}
