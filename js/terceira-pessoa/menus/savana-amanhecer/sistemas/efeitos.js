import * as THREE from "three";
import { criarSorteio } from "../../comum/ruido.js";
import { POSICAO_CAMERA, pontoTela } from "../layout/enquadramento.js";
import { CURSO } from "../layout/layout-amanhecer.js";

/** Bruma sobre o rio, pólen dourado e pássaros distantes. */
export function criarEfeitos({ cena, atmosfera, texturas, qualidade }) {
  const s = criarSorteio(2401);
  const grupo = new THREE.Group();
  grupo.name = "savana-amanhecer:efeitos";
  const disposaveis = [];
  const add = (o) => {
    grupo.add(o);
    disposaveis.push(o.geometry, o.material);
    if (o.isInstancedMesh) disposaveis.push(o);
    return o;
  };

  const nP = Math.round(220 * qualidade.densidade);
  const pos = new Float32Array(nP * 3);
  const sem = new Float32Array(nP);
  for (let i = 0; i < nP; i += 1) {
    pos.set(pontoTela(s(), 0.4 + s() * 0.6, 4 + s() * 25), i * 3);
    sem[i] = s();
  }
  const gP = new THREE.BufferGeometry();
  gP.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  gP.setAttribute("aSemente", new THREE.BufferAttribute(sem, 1));
  const polen = add(
    new THREE.Points(
      gP,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { ...atmosfera.uniformes, uEscala: { value: 600 } },
        vertexShader: /* glsl */ `
          uniform float uTempo, uVento, uEscala;
          attribute float aSemente;
          varying float vBrilho;
          void main() {
            float f = aSemente * 100.0;
            vec3 p = position;
            float ciclo = mod(uTempo * 0.3 * uVento + f, 6.0);
            p.x += sin(uTempo * 0.3 + f) * 0.8 + ciclo - 3.0;
            p.y += sin(uTempo * 0.5 + f * 1.3) * 0.4;
            p.z += cos(uTempo * 0.27 + f) * 0.5;
            vec4 mv = modelViewMatrix * vec4(p, 1.0);
            gl_Position = projectionMatrix * mv;
            gl_PointSize = clamp(uEscala * (0.02 + aSemente * 0.03) / -mv.z, 1.0, 7.0);
            vBrilho = sin(ciclo / 6.0 * 3.14159) * (0.5 + 0.5 * sin(uTempo * 2.0 + f));
          }`,
        fragmentShader: /* glsl */ `
          uniform vec3 uCorSol;
          varying float vBrilho;
          void main() {
            float a = 1.0 - smoothstep(0.0, 0.5, length(gl_PointCoord - 0.5));
            gl_FragColor = vec4(uCorSol * a * vBrilho * 1.4, 1.0);
          }`,
      }),
    ),
  );
  polen.frustumCulled = false;

  const nB = 24;
  const bruma = new THREE.InstancedMesh(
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
          float forma = 1.0 - smoothstep(0.1, 0.5, length(q * vec2(1.0, 1.25)));
          float n = texture2D(tRuido, vMundo.xz / 250.0 + vec2(uTempo * 0.005, vUv.y * 0.2)).r;
          float a = forma * smoothstep(0.3, 0.8, n) * 0.2;
          gl_FragColor = vec4(aplicarAtmosfera(uNevoaLonge, vMundo) * 1.1, a);
        }`,
    }),
    nB,
  );
  const m = new THREE.Matrix4();
  for (let i = 0; i < nB; i += 1) {
    let x, z;
    if (i % 2 === 0) {
      [x, z] = CURSO[Math.floor(s() * CURSO.length)];
    } else {
      const d = 150 + s() * 700;
      x = (s() - 0.5) * d * 1.5;
      z = -d;
    }
    const d = Math.hypot(x, z);
    m.makeScale(d * 0.5, d * 0.045, 1).setPosition(x, d * 0.015, z);
    bruma.setMatrixAt(i, m);
  }
  bruma.frustumCulled = false;
  bruma.renderOrder = 2;
  add(bruma);

  const gA = new THREE.BufferGeometry();
  gA.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0, -1, 0.1, 0.2, -0.2, 0, 0.4, 0, 0, 0, 0.2, 0, 0.4, 1, 0.1, 0.2], 3));
  const nA = 6;
  const passaros = new THREE.InstancedMesh(
    gA,
    new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: { ...atmosfera.uniformes },
      vertexShader: /* glsl */ `
        uniform float uTempo;
        void main() {
          vec3 p = position;
          p.y += abs(p.x) * sin(uTempo * 6.0 + float(gl_InstanceID) * 1.7) * 0.55;
          gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uNevoaMeio;
        void main() { gl_FragColor = vec4(uNevoaMeio * 0.3, 1.0); }`,
    }),
    nA,
  );
  passaros.frustumCulled = false;
  add(passaros);
  const formacao = Array.from({ length: nA }, (_, i) => [i * 3 + s() * 2, (s() - 0.5) * 4, (s() - 0.5) * 6]);

  cena.add(grupo);
  let tempo = 30;
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.5, 0.6, 0));
  const esc = new THREE.Vector3(1.3, 1.3, 1.3);
  const p = new THREE.Vector3();

  return {
    grupo,
    polen,
    bruma,
    atualizar(dt, reduzido, altura) {
      tempo += dt * (reduzido ? 0.25 : 1);
      polen.material.uniforms.uEscala.value = altura;
      const percurso = 600;
      const x0 = percurso / 2 - ((tempo * 6) % percurso);
      formacao.forEach(([dx, dy, dz], i) => {
        p.set(x0 + dx, POSICAO_CAMERA[1] + 35 + dy + Math.sin(tempo * 0.5 + i), -260 + dz);
        passaros.setMatrixAt(i, m.compose(p, q, esc));
      });
      passaros.instanceMatrix.needsUpdate = true;
    },
    liberar() {
      grupo.removeFromParent();
      for (const d of disposaveis) d.dispose();
    },
  };
}
