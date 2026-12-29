import * as THREE from "three";
import { criarConstrutor } from "../../comum/construtor.js";
import { criarSorteio } from "../../comum/ruido.js";
import { CABANAS, FOGUEIRAS, alturaTerreno } from "../layout/layout-baoba.js";
import { arco, matriz, parede, telhado, torno, vara } from "./pecas.js";

const cinza = (v) => [v, v, v];

/** Aldeia primitiva distante: cabanas de barro e palha com janelas acesas, celeiros, paliçadas e tochas. */
export function criarAldeia({ cena, atmosfera, materiais, qualidade }) {
  const s = criarSorteio(3601);
  const lados = qualidade.densidade < 0.5 ? 8 : 12;
  const partes = {
    barro: criarConstrutor({ uv: false }),
    palha: criarConstrutor({ uv: false }),
    madeira: criarConstrutor({ uv: false }),
    brilho: criarConstrutor({ uv: true, extra: 1 }),
  };
  const tochas = [];

  /** Monta uma peça em coordenadas locais e a leva para o mundo. */
  const peca = (m, montar, tom = 1, fase = 0) => {
    const local = {};
    const de = (nome) => (local[nome] ??= criarConstrutor({ uv: nome === "brilho" }));
    montar(de);
    for (const [nome, c] of Object.entries(local)) {
      const g = c.geometria();
      const cor = g.attributes.color;
      const P = g.attributes.position;
      const N = g.attributes.normal;
      const U = g.attributes.uv;
      const nm = new THREE.Matrix3().getNormalMatrix(m);
      const v = new THREE.Vector3();
      const n = new THREE.Vector3();
      const alvo = partes[nome];
      const inicio = alvo.total;
      for (let i = 0; i < P.count; i += 1) {
        v.fromBufferAttribute(P, i).applyMatrix4(m);
        n.fromBufferAttribute(N, i).applyMatrix3(nm).normalize();
        const k = nome === "brilho" ? [cor.getX(i), cor.getY(i), cor.getZ(i)] : [cor.getX(i) * tom, cor.getY(i) * tom, cor.getZ(i) * tom];
        alvo.vertice([v.x, v.y, v.z], [n.x, n.y, n.z], U ? [U.getX(i), U.getY(i)] : [0, 0], k, nome === "brilho" ? [fase] : null);
      }
      for (let i = 0; i < g.index.count; i += 3) alvo.tri(inicio + g.index.getX(i), inicio + g.index.getX(i + 1), inicio + g.index.getX(i + 2));
      g.dispose();
    }
  };

  const noChao = (x, z, giro = 0, escala = 1) => matriz(x, alturaTerreno(x, z), z, giro, escala);
  const mundo = (x, z, y = 0) => [x, alturaTerreno(x, z) + y, z];

  // Cabanas.
  CABANAS.forEach((h, i) => {
    const chefe = h.tamanho > 1.4;
    const pinturas = [[1.6, 0.75, 0.45], [1.7, 1.5, 1.2], [0.5, 0.35, 0.3]];
    const luz = [1, 0.75 + h.tom * 0.25, 0.35 + h.tom * 0.2];
    peca(matriz(h.x, h.y, h.z, h.giro, h.tamanho), (de) => {
      const raio = 1.7;
      const alt = 1.9;
      parede(de("barro"), { raio, altura: alt, lados, semente: i * 3, pintura: pinturas[i % 3] });
      telhado(de("palha"), { raio: 2.45, base: alt - 0.15, altura: chefe ? 3.2 : 2.6, camadas: chefe ? 5 : 3, lados, semente: i * 5 });
      const mad = de("madeira");
      vara(mad, [0, alt + (chefe ? 3.1 : 2.5), 0], [0, alt + (chefe ? 4.2 : 3.2), 0], 0.1, 0.04);
      // Porta e janelas acesas.
      const z = raio + 0.08;
      arco(de("brilho"), { largura: 1.0, altura: 1.5, z, y: 0.05, k: luz });
      for (const sx of [-1, 1]) {
        if (sx > 0 || i % 2 === 0) arco(de("brilho"), { largura: 0.55, altura: 0.55, x: sx * 1.05, y: 0.95, z: 1.5, k: luz });
      }
      if (chefe) {
        for (const sx of [-1, 1]) {
          mad.tubo([[0, alt + 3.6, 0], [sx * 0.6, alt + 3.9, 0], [sx * 0.8, alt + 4.5, 0]], [0.16, 0.1, 0.03], 5, { k: [2.5, 2.4, 2.2] });
        }
      }
    }, 0.85 + h.tom * 0.3, s() * 6.28);
  });

  // Celeiros, paliçadas e tochas de cada núcleo.
  const mad = partes.madeira;
  const nucleos = new Map();
  for (const h of CABANAS) {
    if (!nucleos.has(h.nucleo)) nucleos.set(h.nucleo, []);
    nucleos.get(h.nucleo).push(h);
  }
  for (const lista of nucleos.values()) {
    const cx = lista.reduce((a, h) => a + h.x, 0) / lista.length;
    const cz = lista.reduce((a, h) => a + h.z, 0) / lista.length;
    const d = Math.hypot(cx, cz);
    const fx = cx / d;
    const fz = cz / d;
    const lx = -fz;
    const lz = fx;
    const ladosN = lista.map((h) => (h.x - cx) * lx + (h.z - cz) * lz);
    const fundos = lista.map((h) => (h.x - cx) * fx + (h.z - cz) * fz);
    const meia = Math.max(...ladosN.map(Math.abs)) + 4;
    const tras = Math.max(...fundos) + 4;
    const frente = Math.min(...fundos) - 4;
    const em = (l, f) => [cx + lx * l + fx * f, cz + lz * l + fz * f];

    // Paliçada atrás do núcleo.
    const nEstacas = Math.round(meia * 2.2 * Math.max(0.5, qualidade.densidade));
    for (let i = 0; i <= nEstacas; i += 1) {
      const t = i / nEstacas;
      const l = (t - 0.5) * 2 * meia;
      const f = tras - ((l / meia) ** 2) * 6;
      const [x, z] = em(l, f);
      const b = mundo(x, z, -0.3);
      const alt = 2.4 + s() * 0.7;
      mad.tubo([b, [x, b[1] + alt, z], [x, b[1] + alt + 0.4, z]], [0.35, 0.3, 0.02], 4, { k: (q) => cinza(0.6 + q * 0.6) });
    }

    // Celeiros sobre palafitas nas pontas.
    for (const sx of [-1, 1]) {
      const [x, z] = em(sx * (meia + 1.5), (s() - 0.5) * 6);
      peca(noChao(x, z, s() * 6), (de) => {
        for (let k = 0; k < 4; k += 1) {
          const a = (k / 4) * Math.PI * 2;
          vara(de("madeira"), [Math.cos(a) * 0.7, -0.3, Math.sin(a) * 0.7], [Math.cos(a) * 0.7, 1.4, Math.sin(a) * 0.7], 0.12);
        }
        torno(de("barro"), [[0.1, 1.3], [0.9, 1.4], [1.15, 2.1], [1.0, 2.8], [0.8, 3.0]], 8, { k: (t) => cinza(0.6 + t * 0.5) });
        telhado(de("palha"), { raio: 1.45, base: 2.9, altura: 1.5, camadas: 2, lados: 8, semente: x });
      });
    }

    // Tochas na frente do núcleo.
    const nTochas = Math.max(2, Math.round(lista.length / 3));
    for (let i = 0; i < nTochas; i += 1) {
      const [x, z] = em(((i + 0.5) / nTochas - 0.5) * 2 * meia + (s() - 0.5) * 2, frente + s() * 2);
      const p = mundo(x, z, -0.2);
      vara(mad, p, [x, p[1] + 2.2, z], 0.1, 0.08);
      tochas.push([x, p[1] + 2.3, z]);
    }
  }

  // Totens ao lado das fogueiras.
  for (const f of FOGUEIRAS) {
    const d = Math.hypot(f.x, f.z);
    const x = f.x + (-f.z / d) * 3;
    const z = f.z + (f.x / d) * 3;
    peca(noChao(x, z, Math.atan2(-x, -z)), (de) => {
      const m = de("madeira");
      torno(m, [[0.4, -0.3], [0.35, 1], [0.45, 1.4], [0.32, 1.8], [0.42, 2.6], [0.3, 3], [0.48, 3.5], [0.32, 4.2], [0.05, 4.6]], 8, {
        k: (t, p) => (Math.floor(p[1] * 2) % 2 ? [1.8, 0.9, 0.5] : [1.2, 1.1, 1]),
      });
      vara(m, [-1.1, 3.6, 0], [1.1, 3.6, 0], 0.14, 0.14, 5, 1.3);
    });
  }

  const matBrilho = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { ...atmosfera.uniformes },
    vertexShader: /* glsl */ `
      attribute vec3 color;
      attribute float aFase;
      varying vec3 vCor;
      varying vec2 vUv;
      varying float vFase;
      void main() {
        vCor = color; vUv = uv; vFase = aFase;
        gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTempo;
      varying vec3 vCor;
      varying vec2 vUv;
      varying float vFase;
      void main() {
        float pisca = 0.85 + 0.15 * sin(uTempo * 3.0 + vFase) * sin(uTempo * 1.7 + vFase * 1.3);
        float dentro = 1.0 - smoothstep(0.0, 1.1, length((vUv - vec2(0.5, 0.2)) * vec2(1.4, 1.0)));
        gl_FragColor = vec4(vCor * (1.4 + dentro * 1.4) * pisca, 1.0);
      }`,
  });

  const grupo = new THREE.Group();
  grupo.name = "baoba-noturno:aldeia";
  const malhas = [
    [partes.barro.geometria(), materiais.barro, "barro"],
    [partes.palha.geometria(), materiais.palha, "palha"],
    [partes.madeira.geometria(), materiais.madeira, "madeira"],
    [partes.brilho.geometria("aFase"), matBrilho, "janelas"],
  ].map(([geo, mat, nome]) => {
    const m = new THREE.Mesh(geo, mat);
    m.name = `baoba-noturno:aldeia-${nome}`;
    grupo.add(m);
    return m;
  });
  cena.add(grupo);

  return {
    tochas,
    liberar() {
      grupo.removeFromParent();
      for (const m of malhas) m.geometry.dispose();
      matBrilho.dispose();
    },
  };
}
