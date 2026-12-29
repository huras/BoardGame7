import * as THREE from "three";
import { DIRECAO_SOL } from "../layout/layout-vale.js";
import { PALETA } from "./paleta.js";

/** Uniformes compartilhados por todos os materiais da cena. */
export function criarAtmosfera() {
  const cor = (c) => ({ value: new THREE.Color(c) });
  const uniformes = {
    uTempo: { value: 0 },
    uVento: { value: 1 },
    uDirSol: { value: new THREE.Vector3(...DIRECAO_SOL) },
    uNevoaPerto: cor(PALETA.nevoaPerto),
    uNevoaVale: cor(PALETA.nevoaVale),
    uNevoaLonge: cor(PALETA.nevoaLonge),
    uCorSol: cor(PALETA.sol),
    uDensidade: { value: 0.0011 },
    uFolhaPerto: cor(PALETA.folhaPerto),
    uFolhaVale: cor(PALETA.folhaVale),
  };

  const GLSL = /* glsl */ `
    uniform float uTempo;
    uniform float uVento;
    uniform vec3 uDirSol;
    uniform vec3 uNevoaPerto, uNevoaVale, uNevoaLonge, uCorSol, uFolhaPerto, uFolhaVale;
    uniform float uDensidade;

    // Perspectiva aérea: oliva perto, carmim no vale e ouro no horizonte, mais densa rente ao chão.
    vec3 aplicarAtmosfera(vec3 cor, vec3 mundo) {
      vec3 raio = mundo - cameraPosition;
      float d = length(raio);
      vec3 dir = raio / max(d, 1e-4);
      float altura = exp(-max(mundo.y, 0.0) * 0.012);
      float densidade = uDensidade * mix(0.45, 1.25, altura);
      float f = 1.0 - exp(-max(d - 80.0, 0.0) * densidade);
      vec3 nevoa = mix(uNevoaPerto, uNevoaVale, smoothstep(120.0, 350.0, d));
      nevoa = mix(nevoa, uNevoaLonge, smoothstep(700.0, 2400.0, d));
      float s = max(dot(dir, uDirSol), 0.0);
      nevoa += uCorSol * (pow(s, 10.0) * 0.35 + pow(s, 48.0) * 0.6) * smoothstep(200.0, 1200.0, d);
      return mix(cor, nevoa, clamp(f, 0.0, 0.97));
    }
  `;

  /**
   * Injeta a atmosfera num material padrão. `extras` permite acrescentar trechos de shader.
   * @param {THREE.Material} material
   * @param {{ chave?: string, uniformes?: object, verticeCabeca?: string, vertice?: string,
   *   fragmentoCabeca?: string, cor?: string, normal?: string, luz?: string, rugosidade?: string }} [extras]
   */
  function aplicar(material, extras = {}) {
    material.fog = false;
    const chave = `por-do-sol:${extras.chave ?? "base"}`;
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
  }

  return {
    uniformes,
    GLSL,
    aplicar,
    atualizar(dt, reduzido) {
      uniformes.uTempo.value += dt * (reduzido ? 0.25 : 1);
      const t = uniformes.uTempo.value;
      // Rajadas lentas.
      uniformes.uVento.value = 0.7 + 0.45 * Math.max(0, Math.sin(t * 0.23) * Math.sin(t * 0.61 + 1.3)) + 0.15 * Math.sin(t * 1.1);
    },
  };
}
