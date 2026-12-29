import * as THREE from "three";
import { criarInjetorAtmosfera } from "../../comum/injetar-atmosfera.js";
import { DIRECAO_LUA, FOGUEIRAS } from "../layout/layout-baoba.js";
import { PALETA } from "./paleta.js";

/** Uniformes compartilhados pela noite do baobá. */
export function criarAtmosfera() {
  const cor = (c) => ({ value: new THREE.Color(c) });
  const uniformes = {
    uTempo: { value: 0 },
    uVento: { value: 1 },
    uDirLua: { value: new THREE.Vector3(...DIRECAO_LUA) },
    uCorLua: cor(PALETA.luzLua),
    uNevoaPerto: cor(PALETA.nevoaPerto),
    uNevoaLonge: cor(PALETA.nevoaLonge),
    uDensidade: { value: 0.003 },
    uFogoPos: { value: FOGUEIRAS.map((f) => new THREE.Vector3(f.x, f.y + 1.5, f.z)) },
    uCorFogo: cor(PALETA.fogo),
    uFogo: { value: 1 },
  };

  const GLSL = /* glsl */ `
    uniform float uTempo;
    uniform float uVento;
    uniform vec3 uDirLua;
    uniform vec3 uCorLua, uNevoaPerto, uNevoaLonge, uCorFogo;
    uniform vec3 uFogoPos[${FOGUEIRAS.length}];
    uniform float uDensidade, uFogo;

    // Luz quente das fogueiras sobre a aldeia.
    vec3 luzFogo(vec3 mundo, vec3 n) {
      float soma = 0.0;
      for (int i = 0; i < ${FOGUEIRAS.length}; i++) {
        vec3 l = uFogoPos[i] - mundo;
        float d = length(l);
        float queda = 1.0 / (1.0 + d * d * 0.02);
        soma += queda * (0.25 + 0.75 * max(dot(n, l / max(d, 1e-3)), 0.0));
      }
      return uCorFogo * soma * uFogo * 1.2;
    }

    vec3 aplicarAtmosfera(vec3 cor, vec3 mundo) {
      vec3 raio = mundo - cameraPosition;
      float d = length(raio);
      vec3 dir = raio / max(d, 1e-4);
      float altura = exp(-max(mundo.y, 0.0) * 0.05);
      float f = 1.0 - exp(-max(d - 25.0, 0.0) * uDensidade * mix(0.6, 1.2, altura));
      vec3 nevoa = mix(uNevoaPerto, uNevoaLonge, smoothstep(60.0, 600.0, d));
      float s = max(dot(dir, uDirLua), 0.0);
      nevoa += uCorLua * pow(s, 10.0) * 0.06;
      // A serra distante se dissolve na névoa, mais clara a cada cadeia.
      float serra = smoothstep(20.0, 120.0, mundo.y);
      float longe = smoothstep(1500.0, 3800.0, d);
      nevoa = mix(nevoa, uNevoaLonge * 1.3, longe * serra);
      return mix(cor, nevoa, clamp(f, 0.0, mix(0.8, mix(0.7, 0.88, longe), serra)));
    }
  `;

  return {
    uniformes,
    GLSL,
    aplicar: criarInjetorAtmosfera("baoba-noturno", uniformes, GLSL),
    atualizar(dt, reduzido) {
      uniformes.uTempo.value += dt * (reduzido ? 0.25 : 1);
      const t = uniformes.uTempo.value;
      uniformes.uVento.value = 0.6 + 0.4 * Math.max(0, Math.sin(t * 0.19) * Math.sin(t * 0.51 + 1.3)) + 0.1 * Math.sin(t * 0.9);
      uniformes.uFogo.value = 0.85 + 0.1 * Math.sin(t * 7.3) * Math.sin(t * 3.1) + 0.06 * Math.sin(t * 13.7);
    },
  };
}
