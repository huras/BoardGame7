import * as THREE from "three";
import { criarInjetorAtmosfera } from "../../comum/injetar-atmosfera.js";
import { DIRECAO_SOL } from "../layout/layout-bando.js";
import { PALETA } from "./paleta.js";

/** Luz direta do sol em unidades do renderizador, repetida nos shaders próprios. */
export const FORCA_SOL = 4.2;

export const GLSL_VENTO = /* glsl */ `
  uniform float uTempo;
  uniform float uVento;
  // Campo de rajadas que atravessa o capim da direita para a esquerda.
  float rajada(vec2 p) {
    float a = sin(p.x * 0.55 + p.y * 0.3 + uTempo * 1.1);
    float b = sin(p.x * 1.3 - p.y * 0.7 + uTempo * 1.9 + 1.7);
    return (0.5 + 0.32 * a + 0.18 * b) * uVento;
  }
`;

export function criarAtmosfera() {
  const cor = (c, k = 1) => ({ value: new THREE.Color(c).multiplyScalar(k) });
  const uniformes = {
    uTempo: { value: 0 },
    uVento: { value: 1 },
    uDirSol: { value: new THREE.Vector3(...DIRECAO_SOL) },
    uCorSol: cor(PALETA.luzSol, FORCA_SOL / Math.PI),
    uAmbCeu: cor(PALETA.luzCeu, 0.42),
    uAmbChao: cor(PALETA.luzChao, 0.4),
    uNevoaPerto: cor(PALETA.nevoaPerto, 0.75),
    uNevoaLonge: cor(PALETA.nevoaLonge, 0.85),
  };

  const GLSL = /* glsl */ `
    ${GLSL_VENTO}
    uniform vec3 uDirSol, uCorSol, uAmbCeu, uAmbChao, uNevoaPerto, uNevoaLonge;

    vec3 aplicarAtmosfera(vec3 cor, vec3 mundo) {
      vec3 raio = mundo - cameraPosition;
      float d = length(raio);
      vec3 dir = raio / max(d, 1e-4);
      float baixa = exp(-max(mundo.y, 0.0) * 0.12);
      float f = 1.0 - exp(-max(d - 8.0, 0.0) * 0.016 * mix(0.7, 1.3, baixa));
      vec3 nevoa = mix(uNevoaPerto, uNevoaLonge, smoothstep(10.0, 60.0, d));
      nevoa += uCorSol * pow(max(dot(dir, uDirSol), 0.0), 4.0) * 0.25;
      return mix(cor, nevoa, clamp(f, 0.0, 0.7));
    }
  `;

  return {
    uniformes,
    GLSL,
    aplicar: criarInjetorAtmosfera("bando-leoes", uniformes, GLSL),
    atualizar(dt, reduzido) {
      uniformes.uTempo.value += dt * (reduzido ? 0.25 : 1);
      const t = uniformes.uTempo.value;
      uniformes.uVento.value = 0.65 + 0.35 * Math.max(0, Math.sin(t * 0.21) * Math.sin(t * 0.47 + 1.3));
    },
  };
}
