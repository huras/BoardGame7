import * as THREE from "three";
import { criarSorteio } from "../../comum/ruido.js";
import { PALETA } from "../materiais/paleta.js";

/** Poeira suspensa, visível só onde o sol alcança. */
export function criarEfeitos({ cena, atmosfera, perfil }) {
  const s = criarSorteio(909);
  const n = perfil.poeira;
  const pos = new Float32Array(n * 3), sem = new Float32Array(n * 2);
  for (let i = 0; i < n; i += 1) {
    pos.set([s() * 5, 0.2 + s() * 1.8, -(2.4 + s() * 4)], i * 3);
    sem.set([s(), 0.5 + s()], i * 2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("aSemente", new THREE.BufferAttribute(sem, 2));
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { ...atmosfera.uniformes, uCor: { value: new THREE.Color(PALETA.poeira) }, uAltura: { value: 720 } },
    vertexShader: /* glsl */ `
      ${atmosfera.GLSL}
      attribute vec2 aSemente;
      uniform float uAltura;
      varying float vBrilho;
      void main() {
        vec3 p = position;
        float f = aSemente.x * 6.2831;
        float x = mod(p.x + uTempo * 0.06 * aSemente.y, 5.0);
        p.x = x - 3.2;
        p.y += sin(uTempo * 0.4 + f) * 0.1;
        p.z += cos(uTempo * 0.3 + f * 2.0) * 0.1;
        vec4 mv = viewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(0.005 * aSemente.y * projectionMatrix[1][1] * uAltura * 0.5 / -mv.z, 1.0, 8.0);
        vBrilho = (0.6 + 0.4 * sin(uTempo * 1.1 + f * 5.0)) * smoothstep(0.0, 0.6, x) * (1.0 - smoothstep(4.4, 5.0, x)) * mix(0.25, 1.0, solSobTelhado(p));
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uCor;
      varying float vBrilho;
      void main() {
        float a = 1.0 - smoothstep(0.0, 0.5, length(gl_PointCoord - 0.5));
        gl_FragColor = vec4(uCor * a * vBrilho * 0.35, 1.0);
      }`,
  });
  const pontos = new THREE.Points(geo, material);
  pontos.name = "abrigo-prata:poeira";
  pontos.frustumCulled = false;
  pontos.renderOrder = 10;
  cena.add(pontos);
  return {
    pontos,
    atualizar(altura) {
      material.uniforms.uAltura.value = altura;
    },
    liberar() {
      pontos.removeFromParent();
      geo.dispose();
      material.dispose();
    },
  };
}
