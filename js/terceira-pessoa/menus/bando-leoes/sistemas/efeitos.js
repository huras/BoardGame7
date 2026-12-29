import * as THREE from "three";
import { criarSorteio } from "../../comum/ruido.js";
import { PALETA } from "../materiais/paleta.js";

/** Poeira e pólen suspensos, levados pelo mesmo vento do capim. */
export function criarEfeitos({ cena, atmosfera, perfil }) {
  const s = criarSorteio(808);
  const n = perfil.poeira;
  const pos = new Float32Array(n * 3), sem = new Float32Array(n * 2);
  for (let i = 0; i < n; i += 1) {
    pos.set([(s() * 2 - 1) * 3, 0.2 + s() * 1.8, -(4 + s() * 8)], i * 3);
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
        p.x = mod(p.x - uTempo * 0.12 * aSemente.y + 3.0, 6.0) - 3.0;
        p.y += sin(uTempo * 0.5 + f) * 0.12 + rajada(p.xz) * 0.1;
        p.z += cos(uTempo * 0.4 + f * 2.0) * 0.1;
        vec4 mv = viewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(0.006 * aSemente.y * projectionMatrix[1][1] * uAltura * 0.5 / -mv.z, 1.0, 12.0);
        vBrilho = (0.4 + 0.6 * sin(uTempo * 1.3 + f * 5.0) * 0.5 + 0.3) * (1.0 - smoothstep(2.4, 3.0, abs(p.x)));
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uCor;
      varying float vBrilho;
      void main() {
        float a = 1.0 - smoothstep(0.0, 0.5, length(gl_PointCoord - 0.5));
        gl_FragColor = vec4(uCor * a * vBrilho * 0.5, 1.0);
      }`,
  });
  const pontos = new THREE.Points(geo, material);
  pontos.name = "bando-leoes:poeira";
  pontos.frustumCulled = false;
  pontos.renderOrder = 10;
  cena.add(pontos);
  return {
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
