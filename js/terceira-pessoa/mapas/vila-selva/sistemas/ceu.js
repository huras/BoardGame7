import * as THREE from "three";
import { DIRECAO_SOL_VILA } from "../materiais/materiais-vila.js";

const RAIO = 900;

/** Céu azul de dia claro com cúmulos brilhantes. */
export function criarCeuVila({ grupo, renderer, atmosfera }) {
  const geo = new THREE.SphereGeometry(RAIO, 32, 16);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTempo: atmosfera.uniformes.uTempo,
      uSol: { value: DIRECAO_SOL_VILA },
      uHorizonte: atmosfera.uniformes.uCorNevoa,
      uMeio: { value: new THREE.Color(0x7fb2de) },
      uTopo: { value: new THREE.Color(0x2f6fbf) },
      uNuvem: { value: new THREE.Color(1.5, 1.45, 1.38) },
      uSombraNuvem: { value: new THREE.Color(0x8796ab) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTempo;
      uniform vec3 uSol, uHorizonte, uMeio, uTopo, uNuvem, uSombraNuvem;
      varying vec3 vDir;
      float h(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float r(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y);
      }
      float fbm(vec2 p) {
        float s = 0.0, a = 0.5;
        mat2 g = mat2(0.8, 0.6, -0.6, 0.8);
        for (int i = 0; i < 6; i++) { s += a * r(p); p = g * p * 2.03 + 7.1; a *= 0.5; }
        return s;
      }
      float densidade(vec2 p) { return fbm(p); }
      void main() {
        vec3 d = normalize(vDir);
        float y = max(d.y, 0.0);
        vec3 cor = mix(uHorizonte, uMeio, smoothstep(0.0, 0.22, y));
        cor = mix(cor, uTopo, smoothstep(0.15, 0.9, y));
        float s = max(dot(d, uSol), 0.0);
        cor += vec3(1.0, 0.9, 0.75) * (pow(s, 8.0) * 0.2 + pow(s, 600.0) * 3.0);
        if (d.y > 0.0) {
          vec2 uv = d.xz / (d.y + 0.1) * 0.9 + vec2(uTempo * 0.006, uTempo * 0.002);
          float n = densidade(uv);
          float cobre = smoothstep(0.5, 0.68, n) * smoothstep(0.01, 0.16, d.y);
          float luz = densidade(uv + normalize(uSol.xz) * 0.06);
          float claro = clamp(0.62 + (n - luz) * 7.0 - (n - 0.55) * 1.2, 0.0, 1.0);
          vec3 nuvem = mix(uSombraNuvem, uNuvem, claro);
          nuvem += vec3(1.0, 0.9, 0.7) * pow(s, 10.0) * (1.0 - cobre) * 0.5;
          cor = mix(cor, mix(uHorizonte, nuvem, smoothstep(0.0, 0.2, d.y)), cobre);
        }
        gl_FragColor = vec4(cor, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const ceu = new THREE.Mesh(geo, mat);
  ceu.name = "vila-selva:ceu";
  ceu.frustumCulled = false;
  ceu.renderOrder = -1000;
  ceu.onBeforeRender = (_r, _c, camera) => {
    ceu.position.copy(camera.position);
    ceu.updateMatrixWorld();
  };
  grupo.add(ceu);

  const cena = new THREE.Scene();
  cena.add(new THREE.Mesh(geo, mat));
  const chao = new THREE.Mesh(new THREE.CircleGeometry(RAIO, 16).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x3a4426 }));
  chao.position.y = -60;
  cena.add(chao);
  /* A mata em volta escurece o horizonte do reflexo. */
  const mata = new THREE.Mesh(new THREE.CylinderGeometry(RAIO * 0.8, RAIO * 0.8, 180, 24, 1, true), new THREE.MeshBasicMaterial({ color: 0x465a3c, side: THREE.BackSide }));
  cena.add(mata);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const alvo = pmrem.fromScene(cena, 0.03, 1, RAIO * 1.5);
  pmrem.dispose();
  for (const o of [chao, mata]) {
    o.geometry.dispose();
    o.material.dispose();
  }

  return {
    ceu,
    reflexo: alvo.texture,
    liberar() {
      ceu.removeFromParent();
      geo.dispose();
      mat.dispose();
      alvo.dispose();
    },
  };
}
