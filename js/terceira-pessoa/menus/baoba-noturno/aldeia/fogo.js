import * as THREE from "three";
import { criarSorteio } from "../../comum/ruido.js";
import { CABANAS, FOGUEIRAS } from "../layout/layout-baoba.js";

const VERTICE_CARTAO = /* glsl */ `
  attribute float aFase;
  varying vec2 vUv;
  varying float vFase;
  varying vec3 vMundo;
  void main() {
    vUv = uv;
    vFase = aFase;
    vec3 centro = instanceMatrix[3].xyz;
    float w = length(instanceMatrix[0].xyz);
    float h = length(instanceMatrix[1].xyz);
    vec3 dir = normalize(vec3(cameraPosition.x - centro.x, 0.0, cameraPosition.z - centro.z));
    vec3 lado = vec3(dir.z, 0.0, -dir.x);
    vMundo = centro + lado * position.x * w + vec3(0.0, (position.y + 0.5) * h, 0.0);
    gl_Position = projectionMatrix * viewMatrix * vec4(vMundo, 1.0);
  }`;

function cartoes(lista, material) {
  const geo = new THREE.PlaneGeometry(1, 1);
  geo.setAttribute("aFase", new THREE.InstancedBufferAttribute(new Float32Array(lista.map((c) => c.fase)), 1));
  const malha = new THREE.InstancedMesh(geo, material, lista.length);
  const m = new THREE.Matrix4();
  lista.forEach((c, i) => malha.setMatrixAt(i, m.makeScale(c.w, c.h, 1).setPosition(...c.p)));
  malha.frustumCulled = false;
  return malha;
}

/** Fogueiras, tochas, fumaça e o brilho quente da aldeia no horizonte. */
export function criarFogo({ cena, atmosfera, texturas, tochas }) {
  const s = criarSorteio(3701);
  const grupo = new THREE.Group();
  grupo.name = "baoba-noturno:fogo";
  const disposaveis = [];
  const add = (o, ordem) => {
    o.renderOrder = ordem;
    grupo.add(o);
    disposaveis.push(o.geometry, o.material);
    if (o.isInstancedMesh) disposaveis.push(o);
    return o;
  };

  const chamas = [
    ...FOGUEIRAS.map((f) => ({ p: [f.x, f.y, f.z], w: 3.2, h: 4.2, fase: s() })),
    ...tochas.map((p) => ({ p: [p[0], p[1] - 0.2, p[2]], w: 1.2, h: 1.8, fase: s() })),
  ];
  add(
    cartoes(
      chamas,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { ...atmosfera.uniformes, tRuido: { value: texturas.ruido } },
        vertexShader: VERTICE_CARTAO,
        fragmentShader: /* glsl */ `
          uniform float uTempo;
          uniform vec3 uCorFogo;
          uniform sampler2D tRuido;
          varying vec2 vUv;
          varying float vFase;
          void main() {
            vec2 q = vec2(vUv.x - 0.5, vUv.y);
            float n = texture2D(tRuido, vec2(vUv.x * 0.5 + vFase, vUv.y * 0.6 - uTempo * 0.7)).r;
            q.x += (n - 0.5) * 0.35 * q.y;
            float largura = 0.32 * (1.0 - q.y) * smoothstep(0.0, 0.15, q.y + 0.05);
            float forma = 1.0 - smoothstep(largura * 0.3, largura + 0.02, abs(q.x));
            forma *= 1.0 - smoothstep(0.45, 1.0, q.y + (n - 0.5) * 0.6);
            vec3 c = mix(uCorFogo * vec3(1.0, 0.7, 0.4), vec3(1.0, 0.85, 0.5), forma * (1.0 - q.y));
            gl_FragColor = vec4(c * forma * 3.0, 1.0);
          }`,
      }),
    ),
    4,
  );

  // Brilho difuso sobre cada fogueira.
  const halos = FOGUEIRAS.map((f) => ({ p: [f.x, f.y - 2, f.z], w: 40, h: 14, fase: 1 }));
  add(
    cartoes(
      halos,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { ...atmosfera.uniformes },
        vertexShader: VERTICE_CARTAO,
        fragmentShader: /* glsl */ `
          uniform vec3 uCorFogo;
          uniform float uFogo;
          varying vec2 vUv;
          void main() {
            float d = length((vUv - vec2(0.5, 0.3)) * vec2(2.0, 2.4));
            float a = pow(max(1.0 - d, 0.0), 2.0);
            gl_FragColor = vec4(uCorFogo * a * 0.12 * uFogo, 1.0);
          }`,
      }),
    ),
    5,
  );

  const fumacas = FOGUEIRAS.map((f) => ({ p: [f.x, f.y + 2, f.z], w: 14, h: 20, fase: s() }));
  CABANAS.filter((_, i) => i % 9 === 2).forEach((c) => fumacas.push({ p: [c.x, c.y + 4.4 * c.tamanho, c.z], w: 8, h: 11, fase: s() }));
  add(
    cartoes(
      fumacas,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { ...atmosfera.uniformes, tRuido: { value: texturas.ruido } },
        vertexShader: VERTICE_CARTAO,
        fragmentShader: /* glsl */ `
          ${atmosfera.GLSL}
          uniform sampler2D tRuido;
          varying vec2 vUv;
          varying float vFase;
          varying vec3 vMundo;
          void main() {
            float y = vUv.y;
            float n = texture2D(tRuido, vec2(vUv.x * 0.9 + vFase, y * 0.8 - uTempo * 0.06)).r;
            float n2 = texture2D(tRuido, vec2(vUv.x * 2.1 + vFase * 2.0, y * 1.7 - uTempo * 0.1)).g;
            float x = vUv.x - 0.5 - y * y * 0.2 - sin(y * 5.0 - uTempo * 0.5 + vFase * 6.0) * 0.06 * y + (n - 0.5) * 0.15 * y;
            float largura = 0.05 + y * 0.2;
            float forma = 1.0 - smoothstep(0.0, largura, abs(x));
            float a = forma * smoothstep(0.35, 0.75, n * 0.7 + n2 * 0.4) * smoothstep(0.0, 0.15, y) * (1.0 - smoothstep(0.35, 0.95, y)) * 0.35;
            vec3 c = mix(uCorFogo * 0.3, uNevoaLonge * 1.2, smoothstep(0.0, 0.3, y));
            gl_FragColor = vec4(aplicarAtmosfera(c, vMundo), a);
          }`,
      }),
    ),
    3,
  );

  // Pontos de luz das janelas, para continuarem visíveis de longe.
  const luzes = [];
  for (const c of CABANAS) {
    const dx = Math.sin(c.giro);
    const dz = Math.cos(c.giro);
    luzes.push([c.x + dx * 2.2 * c.tamanho, c.y + 0.9 * c.tamanho, c.z + dz * 2.2 * c.tamanho, 1]);
  }
  for (const p of tochas) luzes.push([p[0], p[1] + 0.4, p[2], 0.8]);
  for (const f of FOGUEIRAS) luzes.push([f.x, f.y + 1.2, f.z, 1.8]);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(luzes.flatMap((l) => l.slice(0, 3)), 3));
  g.setAttribute("aLuz", new THREE.Float32BufferAttribute(luzes.flatMap((l) => [l[3], s()]), 2));
  const pontos = add(
    new THREE.Points(
      g,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { ...atmosfera.uniformes, uEscala: { value: 600 } },
        vertexShader: /* glsl */ `
          uniform float uTempo, uEscala;
          attribute vec2 aLuz;
          varying float vBrilho;
          void main() {
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            gl_Position = projectionMatrix * mv;
            gl_PointSize = clamp(uEscala * 2.0 * aLuz.x / -mv.z, 2.0, 16.0);
            vBrilho = (0.8 + 0.2 * sin(uTempo * (1.5 + aLuz.y * 2.0) + aLuz.y * 40.0)) * (0.6 + aLuz.y * 0.5);
          }`,
        fragmentShader: /* glsl */ `
          varying float vBrilho;
          void main() {
            float a = 1.0 - smoothstep(0.0, 0.5, length(gl_PointCoord - 0.5));
            gl_FragColor = vec4(vec3(1.0, 0.75, 0.32) * a * a * vBrilho * 1.1, 1.0);
          }`,
      }),
    ),
    6,
  );
  pontos.frustumCulled = false;

  cena.add(grupo);
  return {
    atualizar(altura) {
      pontos.material.uniforms.uEscala.value = altura;
    },
    liberar() {
      grupo.removeFromParent();
      for (const d of disposaveis) d.dispose();
    },
  };
}
