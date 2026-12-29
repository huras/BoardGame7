import * as THREE from "three";
import { NIVEL_AGUA } from "../layout/layout-vale.js";
import { GLSL_CEU } from "./ceu.js";

/** Superfície da água recortada da própria grade do terreno, sem sobreposições nas junções. */
function geometriaRio(terreno) {
  const P = terreno.attributes.position;
  const M = terreno.attributes.aMargem;
  const I = terreno.index.array;
  const mapa = new Int32Array(P.count).fill(-1);
  const pos = [];
  const margem = [];
  const idx = [];
  for (let i = 0; i < I.length; i += 3) {
    const a = I[i], b = I[i + 1], c = I[i + 2];
    if (Math.min(M.getX(a), M.getX(b), M.getX(c)) > 8) continue;
    for (const v of [a, b, c]) {
      if (mapa[v] < 0) {
        mapa[v] = margem.length;
        pos.push(P.getX(v), NIVEL_AGUA, P.getZ(v));
        margem.push(M.getX(v));
      }
      idx.push(mapa[v]);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("aMargem", new THREE.Float32BufferAttribute(margem, 1));
  geo.setIndex(idx);
  return geo;
}

export function criarRio({ cena, atmosfera, ceu, texturas, terreno }) {
  const geo = geometriaRio(terreno);
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      ...ceu.uniformes,
      tAgua: { value: texturas.agua.normal },
    },
    vertexShader: /* glsl */ `
      attribute float aMargem;
      varying vec3 vMundo;
      varying float vMargem;
      void main() {
        vec4 m = modelMatrix * vec4(position, 1.0);
        vMundo = m.xyz;
        vMargem = aMargem;
        gl_Position = projectionMatrix * viewMatrix * m;
      }`,
    fragmentShader: /* glsl */ `
      ${atmosfera.GLSL}
      ${GLSL_CEU}
      uniform sampler2D tAgua, tRuido;
      varying vec3 vMundo;
      varying float vMargem;

      vec3 onda(vec2 uv) {
        vec3 n = texture2D(tAgua, uv).xyz * 2.0 - 1.0;
        return vec3(n.x, 0.0, n.y);
      }

      void main() {
        float borda = vMargem + (texture2D(tRuido, vMundo.xz / 60.0).g - 0.5) * 4.0;
        if (borda > 4.0) discard;
        vec3 paraCam = cameraPosition - vMundo;
        float dist = length(paraCam);
        vec3 v = paraCam / dist;

        // Fluxo em duas fases para a correnteza não esticar.
        vec2 fluxo = (texture2D(tRuido, vMundo.xz / 500.0).rg - 0.5) * 1.2 + vec2(-0.5, 0.2);
        float f0 = fract(uTempo * 0.1);
        float f1 = fract(uTempo * 0.1 + 0.5);
        float peso = abs(f0 * 2.0 - 1.0);
        vec2 uv = vMundo.xz / 24.0;
        vec3 n = mix(onda(uv - fluxo * f0), onda(uv + 0.37 - fluxo * f1), peso);
        n += onda(vMundo.xz / 7.0 + vec2(uTempo * 0.03, uTempo * 0.017)) * 0.6;
        float forca = mix(0.4, 0.15, smoothstep(150.0, 1200.0, dist));
        vec3 N = normalize(vec3(n.x * forca, 1.0, n.z * forca));

        vec3 R = reflect(-v, N);
        R.y = abs(R.y);
        float fresnel = 0.04 + 0.96 * pow(1.0 - max(dot(N, v), 0.0), 5.0);
        vec3 reflexo = gradienteCeu(normalize(vec3(R.x, R.y * 0.5 + 0.01, R.z)));
        vec3 fundo = vec3(0.3, 0.1, 0.04);
        vec3 c = mix(fundo, reflexo, clamp(fresnel + 0.4, 0.0, 1.0));
        float s = max(dot(R, uDirSol), 0.0);
        c += uCorSol * (pow(s, 90.0) * 5.0 + pow(s, 12.0) * 0.45);
        c = c * 1.35 + uCorSol * 0.15;

        c *= mix(0.7, 1.0, smoothstep(2.0, -3.0, borda));
        c = mix(c, aplicarAtmosfera(c, vMundo), 0.4);
        gl_FragColor = vec4(c, smoothstep(3.5, -0.5, borda));
      }`,
  });
  const malha = new THREE.Mesh(geo, material);
  malha.name = "por-do-sol:rio";
  malha.renderOrder = 1;
  cena.add(malha);
  return {
    malha,
    liberar() {
      malha.removeFromParent();
      geo.dispose();
      material.dispose();
    },
  };
}
