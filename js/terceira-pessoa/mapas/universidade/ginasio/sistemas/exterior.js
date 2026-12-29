import * as THREE from "three";
import { criarRuido, criarSorteio, limitar, misturar, suave } from "../../../../menus/comum/ruido.js";
import { criarTexturaRuido } from "../../../../menus/comum/texturas.js";

/** Paisagem do mapa avulso: céu com cúmulos, gramado, árvores e montanhas enevoadas. */

export const COR_HORIZONTE = new THREE.Color(0.5, 0.68, 0.92);
const BRILHO = 1.35;

const CEU_FRAG = /* glsl */ `
uniform float uTempo, uBrilho;
uniform vec3 uSol, uHorizonte;
uniform sampler2D uRuido;
varying vec3 vDir;
float nuvem(vec2 p) {
  return texture2D(uRuido, p).a * 0.65 + texture2D(uRuido, p * 3.1 + 0.3).r * 0.35;
}
void main() {
  vec3 d = normalize(vDir);
  float y = max(d.y, 0.0);
  vec3 cor = mix(uHorizonte, vec3(0.10, 0.32, 0.85), smoothstep(0.0, 0.25, y));
  cor = mix(cor, vec3(0.06, 0.22, 0.65), smoothstep(0.3, 1.0, y));
  float s = max(dot(d, uSol), 0.0);
  cor += vec3(1.0, 0.85, 0.65) * (pow(s, 10.0) * 0.25 + pow(s, 900.0) * 6.0);
  if (d.y > 0.0) {
    /* Cúmulos baixos projetados num cilindro e camada alta num plano. */
    float az = atan(d.z, d.x) / 6.2831853;
    vec2 uv = vec2(az * 6.0 + uTempo * 0.0008, y * 1.6);
    float massa = texture2D(uRuido, vec2(az * 3.0 + uTempo * 0.0004, 0.21)).r;
    float presenca = smoothstep(0.36, 0.58, massa);
    float topo = 0.08 + presenca * 0.2;
    float n = nuvem(uv * vec2(1.0, 1.0));
    float forma = (n - 0.5) * 1.2 + presenca * 0.35 - 0.2 - smoothstep(0.08, topo + 0.05, y) * 0.5;
    float c = smoothstep(0.0, 0.1, forma) * smoothstep(0.05, 0.09, y);
    float luz = clamp(0.55 + (n - nuvem(uv + vec2(0.0, 0.03))) * 5.0 + y * 2.0, 0.0, 1.0);
    vec3 cn = mix(vec3(0.6, 0.68, 0.82), vec3(1.4, 1.38, 1.34), luz);
    vec2 alto = d.xz / (d.y + 0.15) * 0.25 + uTempo * 0.002;
    float ca = smoothstep(0.58, 0.75, nuvem(alto)) * smoothstep(0.15, 0.4, y) * 0.8;
    cor = mix(cor, vec3(1.15), ca);
    cor = mix(cor, cn, c);
  }
  gl_FragColor = vec4(cor * uBrilho, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

function criarMontanhas(raio, altura, semente, cor, nevoa) {
  const r = criarRuido(semente);
  const N = 256, M = 6;
  const pos = [], cores = [], idx = [];
  const base = new THREE.Color(cor), c = new THREE.Color();
  for (let i = 0; i <= N; i += 1) {
    const a = (i / N) * Math.PI * 2;
    const ca = Math.cos(a), sa = Math.sin(a);
    const h = altura * (0.25 + 1.3 * r.cristas(ca * 2.2 + 3, sa * 2.2, 5)) * (0.6 + 0.6 * (r(ca * 1.1, sa * 1.1) * 0.5 + 0.5));
    for (let j = 0; j <= M; j += 1) {
      const t = j / M;
      const rr = raio * (0.9 + 0.1 * t);
      pos.push(ca * rr, -20 + (h + 20) * t, sa * rr);
      const sombra = 0.8 + 0.4 * r(ca * 12, t * 3 + sa * 12);
      c.copy(base).multiplyScalar(sombra).lerp(COR_HORIZONTE, limitar(nevoa + (1 - t) * 0.35, 0, 1)).multiplyScalar(BRILHO);
      cores.push(c.r, c.g, c.b);
    }
  }
  for (let i = 0; i < N; i += 1) for (let j = 0; j < M; j += 1) {
    const a = i * (M + 1) + j, b = a + M + 1;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(cores, 3));
  g.setIndex(idx);
  return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false }));
}

/** Copa pintada em tufos de folhas, iluminada de um lado. */
function texturaArvore(semente, conifera) {
  const r = criarSorteio(semente);
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 384;
  const g = c.getContext("2d");
  g.fillStyle = "#4a3a2c";
  g.fillRect(120, 180, 16, 204);
  const tufos = [];
  if (conifera) {
    for (let i = 0; i < 70; i += 1) {
      const t = i / 70;
      const w = 12 + t * 85;
      tufos.push([128 + (r() - 0.5) * 2 * w * 0.8, 30 + t * 280, 14 + t * 16]);
    }
  } else {
    for (let i = 0; i < 46; i += 1) {
      const a = r() * Math.PI * 2, d = Math.sqrt(r());
      tufos.push([128 + Math.cos(a) * d * 92, 150 + Math.sin(a) * d * 105, 22 + r() * 16]);
    }
  }
  tufos.sort((p, q) => q[1] - p[1]);
  for (const [x, y, rad] of tufos) {
    for (let k = 0; k < 70; k += 1) {
      const a = r() * Math.PI * 2, d = Math.sqrt(r()) * rad;
      const px = x + Math.cos(a) * d, py = y + Math.sin(a) * d;
      const l = limitar(0.45 + ((x - px) / rad) * 0.25 + ((y - py) / rad) * 0.35 + (160 - y) / 500 + (r() - 0.5) * 0.3, 0, 1);
      const h = conifera ? 140 : 100 + r() * 20;
      g.fillStyle = `hsl(${h},${conifera ? 30 : 38}%,${14 + l * 30}%)`;
      g.beginPath();
      g.ellipse(px, py, 3 + r() * 4, 2.5 + r() * 3, r() * 3, 0, Math.PI * 2);
      g.fill();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
export function criarExteriorGinasio({ grupo, sol }) {
  const raiz = new THREE.Group();
  raiz.name = "ginasio:exterior";
  grupo.add(raiz);
  const ruido = criarTexturaRuido(256);
  const tempo = { value: 0 };

  const ceu = new THREE.Mesh(new THREE.SphereGeometry(1000, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uTempo: tempo, uBrilho: { value: BRILHO }, uSol: { value: sol }, uHorizonte: { value: COR_HORIZONTE }, uRuido: { value: ruido } },
    vertexShader: "varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: CEU_FRAG,
  }));
  ceu.renderOrder = -1000;
  ceu.frustumCulled = false;
  ceu.onBeforeRender = (_r, _c, camera) => {
    ceu.position.setFromMatrixPosition(camera.matrixWorld);
    ceu.updateMatrixWorld();
  };
  raiz.add(ceu);

  /* Gramado que se dissolve na névoa. */
  const chaoGeo = new THREE.RingGeometry(1, 900, 64, 12).rotateX(-Math.PI / 2);
  const chao = new THREE.Mesh(chaoGeo, new THREE.ShaderMaterial({
    uniforms: { uRuido: { value: ruido }, uHorizonte: { value: COR_HORIZONTE }, uBrilho: { value: BRILHO } },
    vertexShader: "varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: /* glsl */ `
      uniform sampler2D uRuido; uniform vec3 uHorizonte; uniform float uBrilho; varying vec3 vP;
      void main() {
        float n = texture2D(uRuido, vP.xz * 0.01).r * 0.6 + texture2D(uRuido, vP.xz * 0.08).g * 0.4;
        vec3 c = mix(vec3(0.08, 0.13, 0.05), vec3(0.14, 0.2, 0.08), n);
        vec2 q = abs(vP.xz) - vec2(20.0, 25.0);
        c = mix(vec3(0.3, 0.3, 0.29), c, smoothstep(9.0, 9.3, max(q.x, q.y)));
        c = mix(c, uHorizonte, smoothstep(150.0, 800.0, length(vP.xz)) * 0.8);
        gl_FragColor = vec4(c * uBrilho, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  chao.position.y = -0.25;
  raiz.add(chao);

  raiz.add(criarMontanhas(820, 210, 31, 0x4f72a4, 0.35), criarMontanhas(620, 95, 57, 0x40648a, 0.28), criarMontanhas(420, 40, 83, 0x34584e, 0.22));

  /* Árvores em cartões voltados para o prédio, em bosques espaçados. */
  const sorteio = criarSorteio(4242);
  const bosque = criarRuido(77);
  const cartao = new THREE.PlaneGeometry(8, 12).translate(0, 5.8, 0);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), e = new THREE.Vector3(), cima = new THREE.Vector3(0, 1, 0);
  const tinta = new THREE.Color();
  for (const [i, conifera] of [false, false, true].entries()) {
    const total = conifera ? 200 : 320;
    const mat = new THREE.MeshBasicMaterial({ map: texturaArvore(100 + i * 7, conifera), alphaTest: 0.45, side: THREE.DoubleSide, fog: false, color: new THREE.Color(BRILHO, BRILHO, BRILHO) });
    const malha = new THREE.InstancedMesh(cartao, mat, total);
    for (let k = 0; k < total; k += 1) {
      let d, a;
      do {
        a = sorteio() * Math.PI * 2;
        d = misturar(conifera ? 130 : 60, 340, sorteio());
        p.set(Math.cos(a) * d, -0.3, Math.sin(a) * d);
      } while (d < 200 && bosque(p.x / 60, p.z / 60) < -0.1);
      const s = 0.9 + sorteio() * 0.7;
      malha.setMatrixAt(k, m4.compose(p, q.setFromAxisAngle(cima, Math.atan2(-p.x, -p.z)), e.set(s, s, s)));
      const v = 0.8 + sorteio() * 0.4;
      malha.setColorAt(k, tinta.setRGB(v, v, v * (1 + suave(150, 360, d) * 0.4)));
    }
    malha.computeBoundingSphere();
    raiz.add(malha);
  }

  return {
    grupo: raiz,
    atualizar(dt) {
      tempo.value += dt;
    },
    liberar() {
      raiz.removeFromParent();
      raiz.traverse((o) => {
        o.geometry?.dispose();
        o.material?.map?.dispose();
        o.material?.dispose();
        if (o.isInstancedMesh) o.dispose();
      });
      ruido.dispose();
    },
  };
}
