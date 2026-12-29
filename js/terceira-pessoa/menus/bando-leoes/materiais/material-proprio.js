import * as THREE from "three";

/**
 * Material com iluminação própria montado sobre o MeshLambertMaterial, que cuida de pele,
 * instâncias e sombras. O gancho `luz` escreve em `saida` e dispõe de:
 *   N, V (mundo), sombra (0..1), vMundo.
 */
export function criarMaterialProprio(atmosfera, { chave, uniformes = {}, verticeCabeca = "", vertice = "", depoisPele = "", fragmentoCabeca = "", cor = "", luz, ...resto }) {
  const m = new THREE.MeshLambertMaterial(resto);
  m.fog = false;
  m.customProgramCacheKey = () => `bando-leoes:${chave}`;
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, atmosfera.uniformes, uniformes);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\n${atmosfera.GLSL}\nvarying vec3 vMundo;\n${verticeCabeca}`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>\n${vertice}`)
      .replace("#include <skinning_vertex>", `#include <skinning_vertex>\n${depoisPele}`)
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
      .replace("#include <common>", `#include <common>\n${atmosfera.GLSL}\nvarying vec3 vMundo;\n${fragmentoCabeca}`)
      .replace("#include <shadowmap_pars_fragment>", "#include <shadowmap_pars_fragment>\n#include <shadowmask_pars_fragment>")
      .replace("#include <color_fragment>", `#include <color_fragment>\n${cor}`)
      .replace("#include <lights_lambert_fragment>", "")
      .replace("#include <lights_fragment_begin>", "")
      .replace("#include <lights_fragment_maps>", "")
      .replace("#include <lights_fragment_end>", "")
      .replace(
        "#include <opaque_fragment>",
        `vec3 N = transformDirectionByInverseViewMatrix(normalize(vNormal), viewMatrix);
        vec3 V = normalize(cameraPosition - vMundo);
        float sombra = getShadowMask();
        vec3 saida = vec3(0.0);
        ${luz}
        outgoingLight = aplicarAtmosfera(saida, vMundo);
        #include <opaque_fragment>`,
      );
  };
  return m;
}

/** Material de profundidade que repete o deslocamento e o recorte do material visível. */
export function criarProfundidadePropria(atmosfera, { chave, uniformes = {}, verticeCabeca = "", vertice = "", depoisPele = "", fragmentoCabeca = "", recorte = "" }) {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
  m.customProgramCacheKey = () => `bando-leoes:prof:${chave}`;
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, atmosfera.uniformes, uniformes);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\n${atmosfera.GLSL}\n${verticeCabeca}`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>\n${vertice}`)
      .replace("#include <skinning_vertex>", `#include <skinning_vertex>\n${depoisPele}`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${fragmentoCabeca}`)
      .replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>\n${recorte}`);
  };
  return m;
}
