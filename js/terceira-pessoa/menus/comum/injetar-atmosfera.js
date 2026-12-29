/**
 * Cria a função que injeta a atmosfera de uma cena num material padrão, com ganchos
 * opcionais de shader. `GLSL` precisa declarar `aplicarAtmosfera(cor, mundo)`.
 */
export function criarInjetorAtmosfera(prefixo, uniformes, GLSL) {
  return function aplicar(material, extras = {}) {
    material.fog = false;
    const chave = `${prefixo}:${extras.chave ?? "base"}`;
    material.customProgramCacheKey = () => chave;
    const nevoa = { value: extras.nevoa ?? 1 };
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniformes, extras.uniformes, { uPesoNevoa: nevoa });
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", `#include <common>\n${GLSL}\nvarying vec3 vMundo;\n${extras.verticeCabeca ?? ""}`)
        .replace("#include <begin_vertex>", `#include <begin_vertex>\n${extras.vertice ?? ""}`)
        .replace(
          "#include <project_vertex>",
          `#include <project_vertex>
          vec4 mundoAtm = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            mundoAtm = instanceMatrix * mundoAtm;
          #endif
          vMundo = (modelMatrix * mundoAtm).xyz;`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", `#include <common>\n${GLSL}\nvarying vec3 vMundo;\nuniform float uPesoNevoa;\n${extras.fragmentoCabeca ?? ""}`)
        .replace("#include <color_fragment>", `#include <color_fragment>\n${extras.cor ?? ""}`)
        .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>\n${extras.rugosidade ?? ""}`)
        .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>\n${extras.normal ?? ""}`)
        .replace("#include <lights_fragment_end>", `#include <lights_fragment_end>\n${extras.luz ?? ""}`)
        .replace("#include <opaque_fragment>", `outgoingLight = mix(outgoingLight, aplicarAtmosfera(outgoingLight, vMundo), uPesoNevoa);\n#include <opaque_fragment>`);
    };
    return material;
  };
}
