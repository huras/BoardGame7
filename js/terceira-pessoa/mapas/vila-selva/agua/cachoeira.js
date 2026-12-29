import * as THREE from "three";
import { criarSorteio } from "../../../menus/comum/ruido.js";
import { geometriaPedra } from "../../ponte-selva/canion/canion.js";
import { BACIA, CACHOEIRA, nivelAgua } from "../layout/layout-vila.js";
import { criarNuvensDeNevoa } from "../sistemas/nuvens.js";

/** Fita de água caindo em arco. */
function fita(x, largura, recuo, fase, saida) {
  const C = CACHOEIRA;
  const base = nivelAgua(BACIA.z);
  const nx = 8;
  const ny = 32;
  const inicio = saida.pos.length / 3;
  for (let j = 0; j <= ny; j += 1) {
    const t = j / ny;
    const y = C.topo + (base - C.topo) * t;
    const z = C.z - 2 + Math.sqrt(t) * 6 + recuo;
    const abre = largura * (0.85 + t * 0.45);
    for (let i = 0; i <= nx; i += 1) {
      const u = i / nx;
      saida.pos.push(x + (u - 0.5) * abre, y, z + Math.sin(u * Math.PI) * 0.8);
      saida.uv.push(u, t);
      saida.fase.push(fase);
      if (i < nx && j < ny) {
        const a = inicio + j * (nx + 1) + i;
        saida.idx.push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2);
      }
    }
  }
}

/** Cachoeira dupla com camadas de água em movimento e pluma de névoa. */
export function criarCachoeira({ grupo, recursos }) {
  const C = CACHOEIRA;
  const { atmosfera, materiais: m } = recursos;
  const raiz = new THREE.Group();
  raiz.name = "vila-selva:cachoeira";
  grupo.add(raiz);
  const saida = { pos: [], uv: [], fase: [], idx: [] };
  C.quedas.forEach((q, i) => {
    fita(C.x + q.x, q.largura, 0, i * 3.1, saida);
    fita(C.x + q.x + 0.4, q.largura * 1.12, 0.7, i * 3.1 + 1.7, saida);
    fita(C.x + q.x - 0.5, q.largura * 0.7, 1.3, i * 3.1 + 4.3, saida);
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(saida.pos, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(saida.uv, 2));
  geo.setAttribute("aFase", new THREE.Float32BufferAttribute(saida.fase, 1));
  geo.setIndex(saida.idx);
  const u = atmosfera.uniformes;
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
    uniforms: { uTempo: u.uTempo, tRuido: u.tRuido, uCorNevoa: u.uCorNevoa },
    vertexShader: /* glsl */ `
      attribute float aFase;
      varying vec2 vUv;
      varying float vFase;
      varying vec3 vMundo;
      void main() {
        vUv = uv;
        vFase = aFase;
        vMundo = (modelMatrix * vec4(position, 1.0)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(vMundo, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTempo;
      uniform sampler2D tRuido;
      uniform vec3 uCorNevoa;
      varying vec2 vUv;
      varying float vFase;
      varying vec3 vMundo;
      void main() {
        /* A água acelera enquanto cai. */
        float v = pow(vUv.y, 0.7);
        float a = texture2D(tRuido, vec2(vUv.x * 1.6 + vFase, v * 0.5 - uTempo * 0.35)).r;
        float b = texture2D(tRuido, vec2(vUv.x * 4.0 - vFase, v * 1.2 - uTempo * 0.7)).g;
        float c = texture2D(tRuido, vec2(vUv.x * 0.7 + vFase * 2.0, v * 0.25 - uTempo * 0.2)).b;
        float fios = texture2D(tRuido, vec2(vUv.x * 9.0 + vFase, v * 0.3 - uTempo * 0.25)).a;
        float listras = a * 0.45 + b * 0.3 + c * 0.2 + (fios - 0.5) * 0.5;
        float borda = smoothstep(0.0, 0.25, vUv.x + (c - 0.5) * 0.3) * smoothstep(0.0, 0.25, 1.0 - vUv.x + (a - 0.5) * 0.3);
        float alfa = borda * smoothstep(0.4, 0.85, listras + 0.05) * smoothstep(0.0, 0.04, vUv.y) * (1.0 - smoothstep(0.75, 1.0, vUv.y));
        vec3 cor = mix(vec3(0.38, 0.47, 0.52), vec3(0.85, 0.9, 0.92), smoothstep(0.45, 0.85, listras));
        float dist = length(vMundo - cameraPosition);
        cor = mix(cor, uCorNevoa, (1.0 - exp(-max(dist - 30.0, 0.0) * 0.0026)) * 0.9);
        gl_FragColor = vec4(cor, alfa * 0.65);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const quedas = new THREE.Mesh(geo, mat);
  quedas.name = "quedas";
  quedas.frustumCulled = false;
  quedas.renderOrder = 3;
  raiz.add(quedas);

  /* Rocha do lábio e a pedra que separa as quedas. */
  const rocha = geometriaPedra(31, 2);
  const pedras = [
    { p: [C.x, C.topo - 2.5, C.z - 8.5], e: [16, 4, 6] },
    { p: [C.x + 0.8, C.topo - 14, C.z - 4], e: [2.6, 18, 4] },
    { p: [C.x - 15, C.topo - 20, C.z - 4], e: [5, 26, 6] },
    { p: [C.x + 15, C.topo - 20, C.z - 4], e: [5, 26, 6] },
  ];
  for (const k of pedras) {
    const o = new THREE.Mesh(rocha, m.penhasco);
    o.position.set(...k.p);
    o.scale.set(...k.e);
    o.receiveShadow = true;
    raiz.add(o);
  }

  const s = criarSorteio(612);
  const base = nivelAgua(BACIA.z);
  const pluma = [];
  for (let i = 0; i < 34; i += 1) {
    const h = s() ** 1.6;
    const q = C.quedas[i % 2];
    pluma.push({
      x: C.x + q.x + (s() - 0.5) * (14 + h * 20),
      y: base + 2 + h * 18,
      z: C.z + 6 + s() * 10,
      largura: 10 + h * 16 + s() * 6,
      altura: 7 + h * 10,
      forca: 0.3 - h * 0.16,
      velocidade: 3,
    });
  }
  const nevoa = criarNuvensDeNevoa(atmosfera, pluma, { cor: 0xdde8ea, nome: "pluma", sombra: 0.9 });
  raiz.add(nevoa);

  return {
    grupo: raiz,
    liberar() {
      geo.dispose();
      mat.dispose();
      rocha.dispose();
      nevoa.geometry.dispose();
      nevoa.material.dispose();
      raiz.removeFromParent();
    },
  };
}
