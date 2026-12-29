import * as THREE from "three";
import { DIRECAO_LUA } from "../layout/layout-savana.js";
import { PALETA } from "./paleta.js";

/** Uniformes compartilhados pela cena noturna. */
export function criarAtmosfera() {
  const cor = (c) => ({ value: new THREE.Color(c) });
  const uniformes = {
    uTempo: { value: 0 },
    uVento: { value: 1 },
    uDirLua: { value: new THREE.Vector3(...DIRECAO_LUA) },
    uCorLua: cor(PALETA.lua),
    uNevoaPerto: cor(PALETA.nevoaPerto),
    uNevoaLonge: cor(PALETA.nevoaLonge),
    uDensidade: { value: 0.0045 },
  };

  const GLSL = /* glsl */ `
    uniform float uTempo;
    uniform float uVento;
    uniform vec3 uDirLua;
    uniform vec3 uCorLua, uNevoaPerto, uNevoaLonge;
    uniform float uDensidade;

    // Névoa noturna violeta, mais densa rente ao chão.
    vec3 aplicarAtmosfera(vec3 cor, vec3 mundo) {
      vec3 raio = mundo - cameraPosition;
      float d = length(raio);
      vec3 dir = raio / max(d, 1e-4);
      float altura = exp(-max(mundo.y, 0.0) * 0.08);
      float f = 1.0 - exp(-max(d - 15.0, 0.0) * uDensidade * mix(0.6, 1.2, altura));
      vec3 nevoa = mix(uNevoaPerto, uNevoaLonge, smoothstep(40.0, 500.0, d));
      float s = max(dot(dir, uDirLua), 0.0);
      nevoa += uCorLua * pow(s, 12.0) * 0.08;
      return mix(cor, nevoa, clamp(f, 0.0, 0.92));
    }
  `;

  /** Injeta a atmosfera num material padrão, com ganchos opcionais de shader. */
  function aplicar(material, extras = {}) {
    material.fog = false;
    const chave = `savana-lunar:${extras.chave ?? "base"}`;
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
      uniformes.uVento.value = 0.6 + 0.4 * Math.max(0, Math.sin(t * 0.2) * Math.sin(t * 0.53 + 1.3)) + 0.1 * Math.sin(t * 0.9);
    },
  };
}
