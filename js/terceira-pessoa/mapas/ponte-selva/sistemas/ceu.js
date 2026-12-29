import * as THREE from "three";
import { DIRECAO_SOL } from "../materiais/atmosfera.js";

const RAIO = 900;

/** Céu encoberto da selva, com nuvens lentas e o sol difuso por trás delas. */
export function criarCeuSelva({ grupo, renderer, atmosfera }) {
  const geo = new THREE.SphereGeometry(RAIO, 32, 16);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTempo: atmosfera.uniformes.uTempo,
      uSol: { value: DIRECAO_SOL },
      uHorizonte: atmosfera.uniformes.uCorNevoa,
      uTopo: { value: new THREE.Color(0x7d8f94) },
      uNuvem: { value: new THREE.Color(0xd6dcd6) },
      uSombraNuvem: { value: new THREE.Color(0x6f7d80) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTempo;
      uniform vec3 uSol, uHorizonte, uTopo, uNuvem, uSombraNuvem;
      varying vec3 vDir;
      float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float r(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y);
      }
      float fbm(vec2 p) {
        float s = 0.0, a = 0.5;
        for (int i = 0; i < 5; i++) { s += a * r(p); p = p * 2.07 + 13.0; a *= 0.5; }
        return s;
      }
      void main() {
        vec3 d = normalize(vDir);
        float y = max(d.y, 0.0);
        vec3 cor = mix(uHorizonte, uTopo, smoothstep(0.0, 0.6, y));
        float s = max(dot(d, uSol), 0.0);
        if (d.y > 0.0) {
          vec2 uv = d.xz / (d.y + 0.15) * 1.2 + vec2(uTempo * 0.008, uTempo * 0.003);
          float n = fbm(uv);
          float luz = fbm(uv + uSol.xz * 0.08);
          float cobre = smoothstep(0.3, 0.65, n) * smoothstep(0.0, 0.25, d.y);
          vec3 nuvem = mix(uSombraNuvem, uNuvem, clamp(0.55 + (n - luz) * 6.0 + s * 0.3, 0.0, 1.0));
          cor = mix(cor, nuvem, cobre * 0.9);
        }
        cor += vec3(1.0, 0.95, 0.85) * (pow(s, 6.0) * 0.25 + pow(s, 40.0) * 0.3);
        gl_FragColor = vec4(cor, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const ceu = new THREE.Mesh(geo, mat);
  ceu.name = "ponte-selva:ceu";
  ceu.frustumCulled = false;
  ceu.renderOrder = -1000;
  ceu.onBeforeRender = (_r, _c, camera) => {
    ceu.position.copy(camera.position);
    ceu.updateMatrixWorld();
  };
  grupo.add(ceu);

  const cena = new THREE.Scene();
  cena.add(new THREE.Mesh(geo, mat));
  const chao = new THREE.Mesh(new THREE.CircleGeometry(RAIO, 16).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x2f3a24 }));
  chao.position.y = -40;
  cena.add(chao);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const alvo = pmrem.fromScene(cena, 0.03, 1, RAIO * 1.5);
  pmrem.dispose();
  chao.geometry.dispose();
  chao.material.dispose();

  return {
    reflexo: alvo.texture,
    liberar() {
      ceu.removeFromParent();
      geo.dispose();
      mat.dispose();
      alvo.dispose();
    },
  };
}
