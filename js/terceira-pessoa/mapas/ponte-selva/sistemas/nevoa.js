import * as THREE from "three";
import { criarSorteio } from "../../../menus/comum/ruido.js";
import { CANION, eixoCanion } from "../layout/layout-ponte.js";

/**
 * Camadas de névoa que sobem do fundo do cânion. Cada camada é um plano horizontal com ruído
 * em movimento, recortado pelo vão e apagado perto da câmera.
 */
export function criarNevoaCanion({ grupo, atmosfera }) {
  const s = criarSorteio(808);
  /* Do fundo para cima, na ordem de mistura vista de cima. */
  const camadas = [-80, -62, -48, -36, -27, -20];
  const pos = [];
  const uv = [];
  const dados = [];
  const idx = [];
  const nx = 48;
  for (const [k, y] of camadas.entries()) {
    const base = pos.length / 3;
    const fase = s() * 10;
    const forca = 0.4 - k * 0.05;
    for (let i = 0; i <= nx; i += 1) {
      const x = -CANION.extensao + (i / nx) * CANION.extensao * 2;
      const z = eixoCanion(x);
      const meia = CANION.vao + 14;
      pos.push(x, y, z - meia, x, y, z + meia);
      uv.push(i / nx, 0, i / nx, 1);
      dados.push(fase, forca, fase, forca);
      if (i < nx) {
        const a = base + i * 2;
        idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute("aCamada", new THREE.Float32BufferAttribute(dados, 2));
  geo.setIndex(idx);

  const u = atmosfera.uniformes;
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
    uniforms: { uTempo: u.uTempo, tRuido: u.tRuido, uCorNevoa: u.uCorNevoa, uCorAbismo: u.uCorAbismo },
    vertexShader: /* glsl */ `
      attribute vec2 aCamada;
      varying vec3 vMundo;
      varying vec2 vUv;
      varying vec2 vCamada;
      void main() {
        vMundo = (modelMatrix * vec4(position, 1.0)).xyz;
        vUv = uv;
        vCamada = aCamada;
        gl_Position = projectionMatrix * viewMatrix * vec4(vMundo, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTempo;
      uniform sampler2D tRuido;
      uniform vec3 uCorNevoa, uCorAbismo;
      varying vec3 vMundo;
      varying vec2 vUv;
      varying vec2 vCamada;
      void main() {
        vec2 p = vMundo.xz + vCamada.x * 7.0;
        float a = texture2D(tRuido, p * 0.012 + vec2(uTempo * 0.006, uTempo * 0.002)).r;
        float b = texture2D(tRuido, p * 0.035 - vec2(uTempo * 0.01, -uTempo * 0.004)).g;
        float n = smoothstep(0.4, 0.9, a * 0.65 + b * 0.45);
        float bordas = smoothstep(0.0, 0.3, vUv.y) * smoothstep(0.0, 0.3, 1.0 - vUv.y) * smoothstep(0.0, 0.15, vUv.x) * smoothstep(0.0, 0.15, 1.0 - vUv.x);
        float dist = length(vMundo - cameraPosition);
        float perto = smoothstep(4.0, 18.0, dist);
        /* Vista de lado a camada some, para não virar uma linha no horizonte. */
        float rasante = smoothstep(0.04, 0.3, abs(normalize(vMundo - cameraPosition).y));
        float alfa = n * vCamada.y * bordas * perto * rasante;
        vec3 cor = mix(uCorNevoa, uCorAbismo, smoothstep(10.0, 80.0, -vMundo.y)) * (0.95 + b * 0.15);
        gl_FragColor = vec4(cor, alfa);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const malha = new THREE.Mesh(geo, mat);
  malha.name = "ponte-selva:nevoa";
  malha.frustumCulled = false;
  malha.renderOrder = 3;
  grupo.add(malha);
  return {
    liberar() {
      malha.removeFromParent();
      geo.dispose();
      mat.dispose();
    },
  };
}
