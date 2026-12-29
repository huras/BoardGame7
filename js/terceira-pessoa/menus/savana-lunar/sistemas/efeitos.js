import * as THREE from "three";
import { criarSorteio } from "../../comum/ruido.js";
import { pontoTela } from "../layout/enquadramento.js";
import { alturaTerreno } from "../layout/layout-savana.js";

/** Vaga-lumes sobre o capim e névoa rasteira na planície. */
export function criarEfeitos({ cena, atmosfera, texturas, qualidade }) {
  const s = criarSorteio(6262);
  const grupo = new THREE.Group();
  grupo.name = "savana-lunar:efeitos";
  const disposaveis = [];
  const add = (o) => {
    grupo.add(o);
    disposaveis.push(o.geometry, o.material);
    return o;
  };

  const n = Math.round(70 * qualidade.densidade);
  const pos = new Float32Array(n * 3);
  const sem = new Float32Array(n);
  for (let i = 0; i < n; i += 1) {
    const d = 7 + s() * 35;
    const a = (s() - 0.5) * 1.3;
    const x = Math.sin(a) * d;
    const z = -Math.cos(a) * d;
    pos.set([x, alturaTerreno(x, z) + 0.4 + s() * 1.4, z], i * 3);
    sem[i] = s();
  }
  const gV = new THREE.BufferGeometry();
  gV.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  gV.setAttribute("aSemente", new THREE.BufferAttribute(sem, 1));
  const vagalumes = add(
    new THREE.Points(
      gV,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { ...atmosfera.uniformes, uEscala: { value: 600 } },
        vertexShader: /* glsl */ `
          uniform float uTempo, uEscala;
          attribute float aSemente;
          varying float vBrilho;
          void main() {
            float f = aSemente * 100.0;
            vec3 p = position;
            p.x += sin(uTempo * 0.25 + f) * 1.2;
            p.y += sin(uTempo * 0.4 + f * 1.7) * 0.3;
            p.z += cos(uTempo * 0.21 + f) * 0.8;
            vec4 mv = modelViewMatrix * vec4(p, 1.0);
            gl_Position = projectionMatrix * mv;
            gl_PointSize = clamp(uEscala * 0.06 / -mv.z, 1.5, 10.0);
            vBrilho = smoothstep(0.55, 1.0, sin(uTempo * (0.6 + aSemente) + f));
          }`,
        fragmentShader: /* glsl */ `
          varying float vBrilho;
          void main() {
            float d = length(gl_PointCoord - 0.5);
            float a = 1.0 - smoothstep(0.0, 0.5, d);
            gl_FragColor = vec4(vec3(0.65, 0.8, 1.0) * a * a * vBrilho * 2.5, 1.0);
          }`,
      }),
    ),
  );
  vagalumes.frustumCulled = false;

  const nNevoa = 16;
  const nevoa = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { ...atmosfera.uniformes, tRuido: { value: texturas.ruido } },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vMundo;
        void main() {
          vUv = uv;
          vec3 centro = instanceMatrix[3].xyz;
          float w = length(instanceMatrix[0].xyz);
          float h = length(instanceMatrix[1].xyz);
          vec3 dir = normalize(vec3(cameraPosition.x - centro.x, 0.0, cameraPosition.z - centro.z));
          vec3 lado = vec3(dir.z, 0.0, -dir.x);
          vMundo = centro + lado * position.x * w + vec3(0.0, position.y * h, 0.0);
          gl_Position = projectionMatrix * viewMatrix * vec4(vMundo, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        ${atmosfera.GLSL}
        uniform sampler2D tRuido;
        varying vec2 vUv;
        varying vec3 vMundo;
        void main() {
          vec2 q = vUv - 0.5;
          float forma = 1.0 - smoothstep(0.1, 0.5, length(q * vec2(1.0, 1.2)));
          float r = texture2D(tRuido, vMundo.xz / 120.0 + vec2(uTempo * 0.006, vUv.y * 0.15)).r;
          float a = forma * smoothstep(0.25, 0.8, r) * 0.1;
          gl_FragColor = vec4(aplicarAtmosfera(uNevoaLonge, vMundo) * 1.3, a);
        }`,
    }),
    nNevoa,
  );
  const m = new THREE.Matrix4();
  for (let i = 0; i < nNevoa; i += 1) {
    const d = 40 + s() * 400;
    const [x] = pontoTela(s(), 0.5, d);
    m.makeScale(d * 0.7, d * 0.05, 1).setPosition(x, alturaTerreno(x, -d) + d * 0.015, -d);
    nevoa.setMatrixAt(i, m);
  }
  nevoa.frustumCulled = false;
  nevoa.renderOrder = 2;
  add(nevoa);
  disposaveis.push(nevoa);

  cena.add(grupo);
  return {
    atualizar(altura) {
      vagalumes.material.uniforms.uEscala.value = altura;
    },
    liberar() {
      grupo.removeFromParent();
      for (const d of disposaveis) d.dispose();
    },
  };
}
