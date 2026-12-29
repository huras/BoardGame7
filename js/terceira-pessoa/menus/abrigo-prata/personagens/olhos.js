import * as THREE from "three";
import { criarMaterialPbr } from "../materiais/material-pbr.js";
import { ROSTO } from "./escultura/cabeca.js";

export function criarMaterialOlho(atmosfera, { sonda }) {
  return criarMaterialPbr(atmosfera, {
    chave: "olho",
    fisico: true,
    roughness: 0.3,
    clearcoat: 1,
    clearcoatRoughness: 0.05,
    envMap: sonda,
    oclusaoInterior: 0.3,
    cor: /* glsl */ `
      vec3 o = normalize(vRepouso);
      float r = length(o.xy) / 0.54;
      float ang = atan(o.y, o.x);
      float fib = 0.5 + 0.5 * sin(ang * 40.0 + r * 8.0);
      vec3 iris = mix(vec3(0.05, 0.025, 0.012), vec3(0.02, 0.01, 0.006), smoothstep(0.4, 0.95, r)) * (0.8 + fib * 0.4);
      iris = mix(vec3(0.003), iris, smoothstep(0.36, 0.42, r));
      vec3 esclera = vec3(0.3, 0.26, 0.23) * mix(1.0, 0.6, smoothstep(1.1, 1.9, r));
      diffuseColor.rgb = mix(iris, esclera, smoothstep(0.93, 1.05, r));
      diffuseColor.rgb *= mix(1.0, 0.5, smoothstep(0.0, 0.35, o.y));
    `,
    luz: /* glsl */ `
      reflectedLight.indirectDiffuse += material.diffuseContribution * 0.35;
      vec3 R = reflect(-V, N);
      reflectedLight.directSpecular += vec3(1.6) * smoothstep(0.985, 0.995, dot(R, normalize(vec3(-0.35, 0.4, 1.0))));
    `,
  });
}

export function criarGeometriasOlho() {
  const globo = new THREE.SphereGeometry(1, 32, 24);
  // Calota da pálpebra: cobre o hemisfério superior e gira para baixo ao piscar.
  const palpebra = new THREE.SphereGeometry(1.06, 24, 10, 0, Math.PI * 2, 0, Math.PI * 0.5);
  palpebra.setAttribute("aOclusao", new THREE.Float32BufferAttribute(new Float32Array(palpebra.attributes.position.count).fill(0.8), 1));
  return { globo, palpebra };
}

export const PALPEBRA_ABERTA = -0.75, PALPEBRA_FECHADA = 0.6;

export function montarOlhos({ cabeca, geos, matOlho, matPalpebra }) {
  return [1, -1].map((l) => {
    const grupo = new THREE.Group();
    grupo.position.set(ROSTO.olho[0] * l, ROSTO.olho[1], ROSTO.olho[2]);
    grupo.scale.setScalar(ROSTO.raioOlho);
    const globo = new THREE.Mesh(geos.globo, matOlho);
    const palpebra = new THREE.Mesh(geos.palpebra, matPalpebra);
    palpebra.rotation.x = PALPEBRA_ABERTA;
    grupo.add(globo, palpebra);
    cabeca.add(grupo);
    return { globo, palpebra };
  });
}
