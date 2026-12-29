import * as THREE from "three";
import { ABRIGO, DIRECAO_SOL, TELHADO } from "../layout/layout-abrigo.js";
import { PALETA } from "./paleta.js";

/** Luz direta do sol em unidades do renderizador. */
export const FORCA_SOL = 5.6;

const f = (v) => v.toFixed(4);
const C = f(Math.cos(ABRIGO.giro)), S = f(Math.sin(ABRIGO.giro));

export const GLSL_VENTO = /* glsl */ `
  uniform float uTempo;
  uniform float uVento;
  // Rajadas que atravessam a lavoura da esquerda para a direita.
  float rajada(vec2 p) {
    float a = sin(p.x * 0.45 - p.y * 0.25 - uTempo * 0.9);
    float b = sin(p.x * 1.1 + p.y * 0.6 - uTempo * 1.7 + 1.7);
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
    uRebote: cor(PALETA.rebote, 0.2),
    uNevoa: cor(PALETA.nevoa, 1.0),
  };

  const GLSL = /* glsl */ `
    ${GLSL_VENTO}
    uniform vec3 uDirSol, uCorSol, uRebote, uNevoa;

    vec2 noAbrigo(vec3 p) {
      vec2 d = p.xz - vec2(${f(ABRIGO.esteio.x)}, ${f(ABRIGO.esteio.z)});
      return vec2(d.x * ${C} + d.y * ${S}, d.x * ${S} - d.y * ${C});
    }

    // 0 ao ar livre, 1 no fundo do abrigo.
    float interiorAbrigo(vec3 p) {
      vec2 q = noAbrigo(p);
      float lado = smoothstep(-0.8, 0.6, q.x) * (1.0 - smoothstep(${f(ABRIGO.largura)}, ${f(ABRIGO.largura + 1)}, q.x));
      float fundo = smoothstep(-0.9, ${f(ABRIGO.fundo)}, q.y) * (1.0 - smoothstep(${f(TELHADO.t1)}, ${f(TELHADO.t1 + 1)}, q.y));
      return lado * fundo * (1.0 - smoothstep(3.0, 3.6, p.y));
    }

    // Sombra analítica do telhado: projeta o ponto até a altura média da cobertura.
    float solSobTelhado(vec3 p) {
      float h = max(${f(ABRIGO.alturaParede)} - p.y, 0.0);
      vec2 q = noAbrigo(p + uDirSol * (h / uDirSol.y));
      float borda = 0.08 + h * 0.06;
      // A parede lateral e a franja do beiral ampliam a sombra do lado do sol.
      float m = smoothstep(${f(TELHADO.s0 - 0.4)} - borda, ${f(TELHADO.s0 - 0.4)} + borda, q.x)
        * (1.0 - smoothstep(${f(TELHADO.s1)} - borda, ${f(TELHADO.s1)} + borda, q.x))
        * smoothstep(${f(TELHADO.t0 - 0.15)} - borda, ${f(TELHADO.t0 - 0.15)} + borda, q.y)
        * (1.0 - smoothstep(${f(TELHADO.t1)} - borda, ${f(TELHADO.t1)} + borda, q.y));
      // Tudo o que fica abaixo da cumeeira dentro da planta do abrigo está coberto.
      vec2 r = noAbrigo(p);
      float coberto = step(${f(TELHADO.s0)}, r.x) * step(r.x, ${f(TELHADO.s1)}) * step(${f(TELHADO.t0)}, r.y) * step(r.y, ${f(TELHADO.t1)})
        * step(${f(ABRIGO.alturaParede - 0.6)}, p.y) * step(p.y, ${f(ABRIGO.alturaCumeeira + 0.05)});
      return 1.0 - max(m * step(0.001, h), coberto);
    }

    vec3 aplicarAtmosfera(vec3 cor, vec3 mundo) {
      float d = length(mundo - cameraPosition);
      return mix(cor, uNevoa, clamp(1.0 - exp(-max(d - 12.0, 0.0) * 0.005), 0.0, 0.25));
    }
  `;

  return {
    uniformes,
    GLSL,
    atualizar(dt, reduzido) {
      uniformes.uTempo.value += dt * (reduzido ? 0.25 : 1);
      const t = uniformes.uTempo.value;
      uniformes.uVento.value = 0.6 + 0.4 * Math.max(0, Math.sin(t * 0.23) * Math.sin(t * 0.41 + 1.3));
    },
  };
}
