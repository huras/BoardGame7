import * as THREE from "three";
import { criarSorteio, misturar } from "../../../menus/comum/ruido.js";
import { AREA, CABANAS, alturaTerreno, distanciaDasCabanas } from "../layout/layout-vila.js";
import { DIRECAO_SOL_VILA } from "../materiais/materiais-vila.js";
import { criarNuvensDeNevoa } from "./nuvens.js";

function instanciado(base, n, preencher) {
  const geo = new THREE.InstancedBufferGeometry();
  geo.index = base.index;
  geo.setAttribute("position", base.attributes.position);
  geo.setAttribute("uv", base.attributes.uv);
  const s = new Float32Array(n * 4);
  for (let i = 0; i < n; i += 1) s.set(preencher(i), i * 4);
  geo.setAttribute("aSemente", new THREE.InstancedBufferAttribute(s, 4));
  geo.instanceCount = n;
  base.dispose();
  return geo;
}

function feixes(atmosfera) {
  const s = criarSorteio(3001);
  const desce = DIRECAO_SOL_VILA.clone().negate();
  const e1 = new THREE.Vector3().crossVectors(desce, new THREE.Vector3(0, 0, 1)).normalize();
  const e2 = new THREE.Vector3().crossVectors(desce, e1).normalize();
  const pos = [];
  const uv = [];
  const fase = [];
  const idx = [];
  let feitos = 0;
  while (feitos < 26) {
    const lado = s() < 0.5 ? -1 : 1;
    const x = lado * misturar(8, AREA.x[1], s());
    const z = misturar(-45, 28, s());
    if (distanciaDasCabanas(x, z) < 1) continue;
    feitos += 1;
    const alvo = new THREE.Vector3(x, alturaTerreno(x, z), z);
    const topo = alvo.clone().addScaledVector(DIRECAO_SOL_VILA, 20);
    const l = 1 + s() * 2;
    const f = s() * 10;
    for (const e of [e1, e2]) {
      const b = pos.length / 3;
      for (const [c, k] of [[topo, -0.35], [topo, 0.35], [alvo, 0.6], [alvo, -0.6]]) {
        const q = c.clone().addScaledVector(e, l * k);
        pos.push(q.x, q.y, q.z);
        fase.push(f);
      }
      uv.push(0, 0, 1, 0, 1, 1, 0, 1);
      idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute("aFase", new THREE.Float32BufferAttribute(fase, 1));
  geo.setIndex(idx);
  return new THREE.Mesh(geo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
    uniforms: { uTempo: atmosfera.uniformes.uTempo, tRuido: atmosfera.uniformes.tRuido, uCor: atmosfera.uniformes.uCorSol },
    vertexShader: /* glsl */ `
      attribute float aFase; varying vec2 vUv; varying float vF; varying float vD;
      void main() { vUv = uv; vF = aFase; vec4 mv = modelViewMatrix * vec4(position, 1.0); vD = -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */ `
      uniform float uTempo; uniform sampler2D tRuido; uniform vec3 uCor;
      varying vec2 vUv; varying float vF; varying float vD;
      void main() {
        float b = pow(max(sin(vUv.x * 3.14159), 0.0), 2.0);
        float f = smoothstep(0.0, 0.3, vUv.y) * (1.0 - smoothstep(0.55, 1.0, vUv.y));
        float r = texture2D(tRuido, vec2(vUv.x * 0.3 + vF + uTempo * 0.01, vUv.y * 0.1 - uTempo * 0.02)).r;
        float p = smoothstep(2.0, 10.0, vD) * (1.0 - smoothstep(50.0, 90.0, vD));
        gl_FragColor = vec4(uCor * b * f * (0.4 + r) * p * 0.05, 1.0);
      }`,
  }));
}

function nevoaDoFundo(atmosfera) {
  const s = criarSorteio(3011);
  const itens = [];
  for (let i = 0; i < 48; i += 1) {
    const z = misturar(-42, -165, s());
    const x = misturar(-25, 50, s());
    const l = 14 + s() * 16;
    const a = 3 + s() * 4;
    itens.push({ x, y: alturaTerreno(x, z) + a * 0.25, z, largura: l, altura: a, forca: 0.12 + s() * 0.1, velocidade: 0.8 });
  }
  return criarNuvensDeNevoa(atmosfera, itens, { nome: "nevoa-fundo", perto: [6, 20] });
}

const CAIXA = 24;

function fagulhas(atmosfera, centro, dentro) {
  const s = criarSorteio(3021);
  const n = 320;
  const pos = new Float32Array(n * 3);
  const k = new Float32Array(n);
  for (let i = 0; i < n; i += 1) {
    pos.set([s() * CAIXA, s() * 6, s() * CAIXA], i * 3);
    k[i] = s();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("aK", new THREE.BufferAttribute(k, 1));
  return new THREE.Points(geo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    uniforms: { uTempo: atmosfera.uniformes.uTempo, uCentro: centro, uDentro: dentro },
    vertexShader: /* glsl */ `
      attribute float aK; uniform float uTempo, uDentro; uniform vec3 uCentro; varying float vA;
      void main() {
        float t = uTempo * (0.4 + aK * 0.6) + aK * 60.0;
        vec3 p = position + vec3(uTempo * 0.35 + sin(t) * 0.4, sin(t * 1.7) * 0.3, uTempo * 0.15 + cos(t * 1.2) * 0.4);
        p.xz = mod(p.xz - uCentro.xz, ${CAIXA}.0) - ${CAIXA / 2}.0;
        p.y -= 2.5;
        vec4 mv = viewMatrix * vec4(uCentro + p, 1.0);
        vA = (1.0 - smoothstep(6.0, 12.0, length(p.xz))) * smoothstep(0.6, 1.8, -mv.z) * (1.0 - uDentro * 0.7) * (0.6 + 0.4 * sin(t * 3.0));
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(22.0 / max(-mv.z, 0.1), 1.0, 4.0);
      }`,
    fragmentShader: /* glsl */ `
      varying float vA;
      void main() {
        float a = 1.0 - smoothstep(0.1, 0.5, length(gl_PointCoord - 0.5));
        gl_FragColor = vec4(vec3(1.0, 0.9, 0.65) * a * vA * 0.35, 1.0);
      }`,
  }));
}

function folhasCaindo(atmosfera, centro, dentro) {
  const s = criarSorteio(3031);
  const geo = instanciado(new THREE.PlaneGeometry(0.07, 0.12), 70, () => [s() * CAIXA, s() * CAIXA, s() * CAIXA, s()]);
  return new THREE.Mesh(geo, new THREE.ShaderMaterial({
    side: THREE.DoubleSide, fog: false,
    uniforms: { uTempo: atmosfera.uniformes.uTempo, uCentro: centro, uDentro: dentro },
    vertexShader: /* glsl */ `
      attribute vec4 aSemente; uniform float uTempo, uDentro; uniform vec3 uCentro; varying vec2 vUv; varying float vT;
      mat3 giro(vec3 a) {
        vec3 c = cos(a), s = sin(a);
        return mat3(c.y * c.z, c.y * s.z, -s.y, s.x * s.y * c.z - c.x * s.z, s.x * s.y * s.z + c.x * c.z, s.x * c.y, c.x * s.y * c.z + s.x * s.z, c.x * s.y * s.z - s.x * c.z, c.x * c.y);
      }
      void main() {
        float t = uTempo + aSemente.w * 40.0;
        vec3 p = aSemente.xyz + vec3(t * 0.7 + sin(t), -t * (0.45 + aSemente.w * 0.4), cos(t * 0.8) * 0.7);
        p = mod(p - uCentro, ${CAIXA}.0) - ${CAIXA / 2}.0;
        float k = (1.0 - smoothstep(8.0, 12.0, length(p))) * (1.0 - uDentro);
        vec3 v = giro(vec3(t * 1.6, t * 1.2, t)) * position * k;
        vUv = uv; vT = aSemente.w;
        gl_Position = projectionMatrix * viewMatrix * vec4(uCentro + p + v, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vUv; varying float vT;
      void main() {
        vec2 q = vUv * 2.0 - 1.0;
        if (abs(q.x) > 1.0 - q.y * q.y) discard;
        gl_FragColor = vec4(mix(vec3(0.18, 0.28, 0.07), vec3(0.45, 0.32, 0.1), smoothstep(0.5, 0.9, vT)), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
}

/** Asas: dois quadros presos ao eixo do corpo. */
function geometriaAsas(envergadura, corda) {
  const g = new THREE.BufferGeometry();
  const e = envergadura / 2;
  g.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, -corda / 2, e, 0, -corda / 2, e, 0, corda / 2, 0, 0, corda / 2, 0, 0, -corda / 2, -e, 0, -corda / 2, -e, 0, corda / 2, 0, 0, corda / 2], 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1], 2));
  g.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
  return g;
}

function voadores(atmosfera, { n, base, raio, velocidade, batida, altura, cor, semente, tipo }) {
  const s = criarSorteio(semente);
  const geo = instanciado(base, n, () => [misturar(-1, 1, s()) * raio.x + raio.cx, misturar(altura[0], altura[1], s()), misturar(-1, 1, s()) * raio.z + raio.cz, s()]);
  return new THREE.Mesh(geo, new THREE.ShaderMaterial({
    side: THREE.DoubleSide, fog: false,
    uniforms: { uTempo: atmosfera.uniformes.uTempo, uCorA: { value: new THREE.Color(cor[0]) }, uCorB: { value: new THREE.Color(cor[1]) } },
    vertexShader: /* glsl */ `
      attribute vec4 aSemente; uniform float uTempo; varying vec2 vUv; varying float vK;
      vec3 rota(float t) {
        float k = aSemente.w * 6.283;
        float R = ${raio.orbita.toFixed(1)};
        return aSemente.xyz + vec3(cos(t + k) * R + sin(t * 2.3 + k) * R * 0.3, sin(t * 3.1 + k * 2.0) * ${tipo === "borboleta" ? "0.35" : "2.0"}, sin(t + k) * R + cos(t * 1.7 + k) * R * 0.3);
      }
      void main() {
        float t = uTempo * ${velocidade.toFixed(2)} * (0.7 + aSemente.w * 0.6);
        vec3 c = rota(t);
        vec3 f = normalize(rota(t + 0.05) - c);
        vec3 l = normalize(cross(vec3(0.0, 1.0, 0.0), f));
        vec3 u = cross(f, l);
        float bate = sin(uTempo * ${batida.toFixed(1)} + aSemente.w * 30.0) * 0.9 + 0.2;
        vec3 p = position;
        p.y = abs(p.x) * sin(bate);
        p.x *= cos(bate);
        vUv = uv; vK = aSemente.w;
        gl_Position = projectionMatrix * viewMatrix * vec4(c + l * p.x + u * p.y + f * p.z, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uCorA, uCorB; varying vec2 vUv; varying float vK;
      void main() {
        ${tipo === "borboleta"
          ? `vec2 q = vUv - vec2(0.0, 0.5);
             float a = length((q - vec2(0.45, 0.2)) * vec2(1.0, 1.4));
             float b = length((q - vec2(0.3, -0.22)) * vec2(1.2, 1.4));
             float d = min(a, b);
             if (d > 0.38) discard;
             vec3 c = mix(uCorA, uCorB, vK) * mix(1.0, 0.25, smoothstep(0.28, 0.36, d));`
          : `if (abs(vUv.y - 0.5) > 0.5 * (1.0 - vUv.x * 0.85)) discard;
             vec3 c = mix(uCorA, uCorB, vK);`}
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
}

/** Névoa, feixes de luz, pólen, folhas, borboletas e pássaros. */
export function criarEfeitosVila({ grupo, atmosfera }) {
  const raiz = new THREE.Group();
  raiz.name = "vila-selva:efeitos";
  grupo.add(raiz);
  const centro = { value: new THREE.Vector3() };
  const dentro = { value: 0 };
  const chao = CABANAS.reduce((t, c) => t + c.y, 0) / CABANAS.length;
  const objetos = [
    nevoaDoFundo(atmosfera),
    feixes(atmosfera),
    fagulhas(atmosfera, centro, dentro),
    folhasCaindo(atmosfera, centro, dentro),
    voadores(atmosfera, {
      tipo: "borboleta", n: 22, base: geometriaAsas(0.11, 0.08), raio: { cx: 0, cz: -8, x: 22, z: 32, orbita: 2.2 },
      velocidade: 0.25, batida: 16, altura: [chao + 0.6, chao + 1.8], cor: [0x2f7fe0, 0xf0a020], semente: 3041,
    }),
    voadores(atmosfera, {
      tipo: "passaro", n: 14, base: geometriaAsas(1.4, 0.5), raio: { cx: 15, cz: -120, x: 30, z: 25, orbita: 22 },
      velocidade: 0.2, batida: 5, altura: [48, 70], cor: [0x1e2226, 0x3a3a38], semente: 3051,
    }),
  ];
  for (const o of objetos) {
    o.frustumCulled = false;
    raiz.add(o);
  }
  return {
    grupo: raiz,
    atualizar(olho, naCabana) {
      centro.value.copy(olho);
      dentro.value = naCabana;
    },
    liberar() {
      for (const o of objetos) {
        o.geometry.dispose();
        o.material.dispose();
      }
      raiz.removeFromParent();
    },
  };
}
