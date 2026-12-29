import * as THREE from "three";
import { GLSL_VENTO } from "./atmosfera.js";

const GLSL_COMUM = /* glsl */ `
  // Perturba a normal de vista por um campo de altura em metros (Mikkelsen).
  vec3 relevo(vec3 pos, vec3 n, float h) {
    vec3 dx = dFdx(pos), dy = dFdy(pos);
    vec3 r1 = cross(dy, n), r2 = cross(n, dx);
    float det = dot(dx, r1);
    vec3 g = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2);
    return normalize(abs(det) * n - g);
  }
  // Linha antisserrilhada de meia largura w.
  float linha(float d, float w) {
    float aa = max(fwidth(d), 1e-5);
    return 1.0 - smoothstep(w - aa, w + aa, abs(d));
  }
`;

const DIRETA = THREE.ShaderChunk.lights_fragment_begin.replace(
  /(getDirectionalLightInfo\( directionalLight, directLight \);[\s\S]*?)(RE_Direct\( directLight)/,
  "$1directLight.color *= mascaraSol; luzDireta = directLight.color;\n$2",
);

/**
 * Material PBR do three com ganchos da cena. Todo material recebe a oclusão do interior do
 * abrigo, o rebote quente do chão, a sombra analítica quando não há mapa de sombra e a névoa.
 *
 * Ganchos de fragmento, em ordem:
 *   cor      -> diffuseColor, oclusao, alturaRelevo
 *   superficie -> roughnessFactor, metalnessFactor
 *   normal   -> normal (espaço de vista)
 *   luz      -> reflectedLight, com N, V (mundo), luzDireta e dentro
 */
export function criarMaterialPbr(atmosfera, {
  chave, fisico = false, uniformes = {}, verticeCabeca = "", vertice = "", fragmentoCabeca = "",
  cor = "", superficie = "", normal = "", luz = "", oclusaoInterior = 0.72, ...resto
}) {
  const m = fisico ? new THREE.MeshPhysicalMaterial(resto) : new THREE.MeshStandardMaterial(resto);
  m.fog = false;
  m.customProgramCacheKey = () => `abrigo-prata:${chave}`;
  const kInterior = { value: oclusaoInterior };
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, atmosfera.uniformes, uniformes, { uKInterior: kInterior });
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\n${atmosfera.GLSL}\nvarying vec3 vMundo;\nvarying vec2 vUvP;\nvarying vec3 vRepouso;\nvarying vec3 vNormalR;\n${verticeCabeca}`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>\nvUvP = uv; vRepouso = position; vNormalR = normal;\n${vertice}`)
      .replace(
        "#include <project_vertex>",
        `#include <project_vertex>
        vec4 pm = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          pm = instanceMatrix * pm;
        #endif
        vMundo = (modelMatrix * pm).xyz;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>\n${atmosfera.GLSL}\n${GLSL_COMUM}
        varying vec3 vMundo; varying vec2 vUvP; varying vec3 vRepouso; varying vec3 vNormalR;
        uniform float uKInterior;\n${fragmentoCabeca}`,
      )
      .replace("#include <color_fragment>", `#include <color_fragment>\nfloat oclusao = 1.0; float alturaRelevo = 0.0;\n${cor}`)
      .replace("#include <metalnessmap_fragment>", `#include <metalnessmap_fragment>\n${superficie}`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>\n${normal}`)
      .replace(
        "#include <lights_fragment_begin>",
        `float dentro = interiorAbrigo(vMundo);
        vec3 luzDireta = vec3(0.0);
        #ifdef USE_SHADOWMAP
          // Fora do alcance do mapa de sombra, a máscara analítica assume.
          float mascaraSol = mix(1.0, solSobTelhado(vMundo), smoothstep(7.0, 9.0, length(vMundo.xz - vec2(0.0, -3.5))));
        #else
          float mascaraSol = solSobTelhado(vMundo);
        #endif
        ${DIRETA}`,
      )
      .replace(
        "#include <aomap_fragment>",
        `#include <aomap_fragment>
        vec3 N = inverseTransformDirection(normal, viewMatrix);
        vec3 V = normalize(cameraPosition - vMundo);
        float amb = oclusao * (1.0 - dentro * uKInterior);
        reflectedLight.indirectDiffuse *= amb;
        reflectedLight.indirectSpecular *= amb * oclusao;
        #ifdef USE_SHEEN
          sheenSpecularIndirect *= amb;
        #endif
        #ifdef USE_CLEARCOAT
          clearcoatSpecularIndirect *= amb;
        #endif
        // Rebote do chão ensolarado, vindo de baixo e da frente.
        float reb = clamp(dot(N, normalize(vec3(-0.5, -0.55, 0.65))) * 0.6 + 0.4, 0.0, 1.0);
        reflectedLight.indirectDiffuse += material.diffuseContribution * uRebote * reb * oclusao * (1.0 - dentro * 0.6);
        ${luz}`,
      )
      .replace("#include <opaque_fragment>", "outgoingLight = aplicarAtmosfera(outgoingLight, vMundo);\n#include <opaque_fragment>");
  };
  return m;
}

/** Material de profundidade que repete o deslocamento do material visível. */
export function criarProfundidade(atmosfera, { chave, uniformes = {}, verticeCabeca = "", vertice = "" }) {
  const m = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide });
  m.customProgramCacheKey = () => `abrigo-prata:prof:${chave}`;
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, atmosfera.uniformes, uniformes);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\n${GLSL_VENTO}\n${verticeCabeca}`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>\n${vertice}`);
  };
  return m;
}
