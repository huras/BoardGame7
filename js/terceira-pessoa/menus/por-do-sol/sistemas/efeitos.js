import * as THREE from "three";
import { POSICAO_CAMERA, pontoTela } from "../layout/enquadramento.js";
import { criarSorteio } from "../../comum/ruido.js";

/** Partículas de pólen, pássaros distantes e névoa rasteira no vale. */
export function criarEfeitos({ cena, atmosfera, texturas, qualidade }) {
  const s = criarSorteio(5150);
  const grupo = new THREE.Group();
  grupo.name = "por-do-sol:efeitos";
  const disposaveis = [];
  const add = (o) => {
    grupo.add(o);
    disposaveis.push(o.geometry, o.material);
    return o;
  };

  // Pólen iluminado pelo sol.
  const nPolen = Math.round(260 * qualidade.densidade);
  const pos = new Float32Array(nPolen * 3);
  const sem = new Float32Array(nPolen);
  for (let i = 0; i < nPolen; i += 1) {
    const p = pontoTela(s(), 0.2 + s() * 0.8, 6 + s() * 40);
    pos.set(p, i * 3);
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
            p.x += sin(uTempo * 0.3 + f) * 1.5 + mod(uTempo * 0.4 * uVento + f, 8.0) - 4.0;
            p.y += sin(uTempo * 0.5 + f * 1.3) * 0.8;
            p.z += cos(uTempo * 0.27 + f) * 1.0;
            vec4 mv = modelViewMatrix * vec4(p, 1.0);
            gl_Position = projectionMatrix * mv;
            gl_PointSize = clamp(uEscala * (0.03 + aSemente * 0.04) / -mv.z, 1.0, 8.0);
            float ciclo = mod(uTempo * 0.4 * uVento + f, 8.0) / 8.0;
            vBrilho = sin(ciclo * 3.14159) * (0.5 + 0.5 * sin(uTempo * 2.0 + f));
          }`,
        fragmentShader: /* glsl */ `
          uniform vec3 uCorSol;
          varying float vBrilho;
          void main() {
            float d = length(gl_PointCoord - 0.5);
            float a = smoothstep(0.5, 0.0, d);
            gl_FragColor = vec4(uCorSol * a * vBrilho * 1.6, 1.0);
          }`,
      }),
    ),
  );
  polen.frustumCulled = false;

  // Névoa rasteira sobre o vale.
  const gN = new THREE.PlaneGeometry(1, 1);
  const nNevoa = 18;
  const nevoa = new THREE.InstancedMesh(
    gN,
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
          float forma = smoothstep(0.5, 0.1, length(q * vec2(1.0, 1.3)));
          float n = texture2D(tRuido, vMundo.xz / 500.0 + vec2(uTempo * 0.004, vUv.y * 0.2)).r;
          float a = forma * smoothstep(0.3, 0.8, n) * 0.22;
          vec3 c = aplicarAtmosfera(uNevoaLonge, vMundo) * 1.15;
          gl_FragColor = vec4(c, a);
        }`,
    }),
    nNevoa,
  );
  const m = new THREE.Matrix4();
  for (let i = 0; i < nNevoa; i += 1) {
    const d = 250 + s() * 1300;
    const x = (s() - 0.5) * d * 1.6;
    m.makeScale(d * 0.6, d * 0.05, 1).setPosition(x, 8 + d * 0.01, -d);
    nevoa.setMatrixAt(i, m);
  }
  nevoa.frustumCulled = false;
  nevoa.renderOrder = 2;
  add(nevoa);
  disposaveis.push(nevoa);

  // Bando de pássaros cruzando o céu.
  const gB = new THREE.BufferGeometry();
  gB.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0, -1, 0.1, 0.2, -0.2, 0, 0.4, 0, 0, 0, 0.2, 0, 0.4, 1, 0.1, 0.2], 3));
  const nB = 7;
  const passaros = new THREE.InstancedMesh(
    gB,
    new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: { ...atmosfera.uniformes },
      vertexShader: /* glsl */ `
        uniform float uTempo;
        void main() {
          vec3 p = position;
          float f = float(gl_InstanceID) * 1.7;
          p.y += abs(p.x) * sin(uTempo * 7.0 + f) * 0.55;
          gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uNevoaVale;
        void main() { gl_FragColor = vec4(uNevoaVale * 0.35, 1.0); }`,
    }),
    nB,
  );
  passaros.frustumCulled = false;
  add(passaros);
  disposaveis.push(passaros);
  const formacao = Array.from({ length: nB }, (_, i) => [i * 5 + s() * 3, (s() - 0.5) * 6, (s() - 0.5) * 10]);

  cena.add(grupo);
  let tempo = 20;
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.5, -0.6, 0));
  const esc = new THREE.Vector3(2.2, 2.2, 2.2);
  const p = new THREE.Vector3();

  return {
    atualizar(dt, reduzido, altura) {
      tempo += dt * (reduzido ? 0.25 : 1);
      polen.material.uniforms.uEscala.value = altura;
      const percurso = 900;
      const x0 = ((tempo * 9) % percurso) - percurso / 2;
      formacao.forEach(([dx, dy, dz], i) => {
        p.set(x0 - dx, POSICAO_CAMERA[1] + 30 + dy + Math.sin(tempo * 0.5 + i) * 1.5, -420 + dz);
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
