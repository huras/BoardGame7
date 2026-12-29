import * as THREE from "three";

/** Direção de onde vem o sol. */
export const DIRECAO_SOL = new THREE.Vector3(0.55, 0.62, 0.45).normalize();
export const COR_HORIZONTE = 0xf1dcb8;

const RAIO = 1500;

function materialCeu(tempo) {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTempo: tempo,
      uSol: { value: DIRECAO_SOL },
      uTopo: { value: new THREE.Color(0x5fa8c8) },
      uMeio: { value: new THREE.Color(0xa9d4d6) },
      uHorizonte: { value: new THREE.Color(COR_HORIZONTE) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTempo;
      uniform vec3 uSol, uTopo, uMeio, uHorizonte;
      varying vec3 vDir;
      float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float r(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y);
      }
      float fbm(vec2 p) {
        float s = 0.0, a = 0.5;
        for (int i = 0; i < 5; i++) { s += a * r(p); p = p * 2.03 + 17.0; a *= 0.5; }
        return s;
      }
      void main() {
        vec3 d = normalize(vDir);
        float y = max(d.y, 0.0);
        vec3 cor = mix(uHorizonte, uMeio, smoothstep(0.0, 0.18, y));
        cor = mix(cor, uTopo, smoothstep(0.15, 0.7, y));
        float s = max(dot(d, uSol), 0.0);
        cor += vec3(1.0, 0.8, 0.55) * (pow(s, 8.0) * 0.25 + pow(s, 64.0) * 0.4);
        if (d.y > 0.0) {
          vec2 uv = d.xz / (d.y + 0.12) * 1.4 + vec2(uTempo * 0.01, uTempo * 0.004);
          float n = fbm(uv);
          float nuvem = smoothstep(0.52, 0.78, n) * smoothstep(0.02, 0.2, d.y);
          vec3 cn = mix(vec3(0.95, 0.88, 0.82), vec3(1.0, 0.98, 0.94), smoothstep(0.55, 0.9, n));
          cor = mix(cor, cn, nuvem * 0.75);
        }
        cor += vec3(1.0, 0.92, 0.75) * smoothstep(0.9993, 0.9997, s) * 6.0;
        gl_FragColor = vec4(cor, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

/** Céu em gradiente com sol e nuvens, e o reflexo de ambiente gerado dele. */
export function criarCeu({ grupo, renderer }) {
  const tempo = { value: 0 };
  const geo = new THREE.SphereGeometry(RAIO, 32, 16);
  const mat = materialCeu(tempo);
  const ceu = new THREE.Mesh(geo, mat);
  ceu.name = "fuga:ceu";
  ceu.frustumCulled = false;
  ceu.renderOrder = -1000;
  ceu.onBeforeRender = (_r, _c, camera) => {
    ceu.position.copy(camera.position);
    ceu.updateMatrixWorld();
  };
  grupo.add(ceu);

  const cena = new THREE.Scene();
  cena.add(new THREE.Mesh(geo, mat));
  const chao = new THREE.Mesh(new THREE.CircleGeometry(RAIO, 16).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x8a6448 }));
  chao.position.y = -50;
  cena.add(chao);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const alvo = pmrem.fromScene(cena, 0.02, 1, RAIO * 1.5);
  pmrem.dispose();
  chao.geometry.dispose();
  chao.material.dispose();

  return {
    reflexo: alvo.texture,
    atualizar(dt) {
      tempo.value += dt;
    },
    liberar() {
      ceu.removeFromParent();
      geo.dispose();
      mat.dispose();
      alvo.dispose();
    },
  };
}
