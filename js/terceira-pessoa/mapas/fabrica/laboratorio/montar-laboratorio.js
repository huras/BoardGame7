import * as THREE from "three";
import { colisaoCaixa, escada, eletrocalha, guardaCorpo, tubulacao } from "../kit-modular.js";
import { texturaTexto } from "../materiais-fabrica.js";
import { BASE_LAB, EXTENSAO_LAB, PORTAS_LAB, SALAS_LAB, pisoEm, salaLabEm } from "./layout-laboratorio.js";
import { criarPainelAcesso } from "./painel-acesso.js";
import { criarPortaSeguranca } from "./porta-seguranca.js";

const ESPESSURA = 0.4;
const VIZINHOS_4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const VIZINHOS_8 = [...VIZINHOS_4, [1, 1], [1, -1], [-1, 1], [-1, -1]];
const B = BASE_LAB;

/**
 * Luzes do laboratório: poucos PointLights de verdade que pulam para as âncoras mais perto de
 * quem joga (com fade), em vez de uma luz por luminária. O número de luzes na cena não muda,
 * então nenhum shader recompila ao andar; as faixas emissivas dão o resto.
 */
const LUZES = {
  quantidade: 4,
  troca: 3.5,
  /** Metros somados à distância de âncora fora da sala de quem joga. */
  penalidadeSala: 10,
  ancoras: [
    { p: [50.5, 2.6, 0], cor: 0xff2a3c, i: 5, a: 7 },
    { p: [57, 2.6, 0], cor: 0xff2a3c, i: 5, a: 7 },
    { p: [66, 2, 0], cor: 0xbfd8ff, i: 9, a: 11 },
    { p: [76.5, -1.2, 2.5], cor: 0xbfd8ff, i: 12, a: 12 },
    { p: [67, -4.5, 5], cor: 0x8fe8ff, i: 9, a: 11 },
    { p: [56, -5.2, 5], cor: 0xe4f4ff, i: 9, a: 8 },
    { p: [56, -5.4, 9.5], cor: 0xa070ff, i: 8, a: 6 },
    { p: [56, -2.2, 18], cor: 0xe4f4ff, i: 16, a: 16 },
    { p: [70, -2.2, 18], cor: 0xe4f4ff, i: 16, a: 16 },
    { p: [56, -2.2, 30], cor: 0xe4f4ff, i: 16, a: 16 },
    { p: [70, -2.2, 30], cor: 0xe4f4ff, i: 16, a: 16 },
    { p: [63, -6, 24], cor: 0x35e6ff, i: 7, a: 7 },
    { p: [64, -5, 40], cor: 0xff3048, i: 12, a: 9 },
  ],
};

function smooth(a, b, x) {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/**
 * Junta células de mesma chave em retângulos máximos (como no blockout da fábrica).
 * @param {number} largura
 * @param {number} altura
 * @param {(i: number, j: number) => string | null} chave
 */
function retangulos(largura, altura, chave) {
  const visto = new Uint8Array(largura * altura);
  const saida = [];
  for (let j = 0; j < altura; j += 1) {
    for (let i = 0; i < largura; i += 1) {
      if (visto[j * largura + i]) continue;
      const k = chave(i, j);
      if (k === null) continue;
      let w = 1;
      while (i + w < largura && !visto[j * largura + i + w] && chave(i + w, j) === k) w += 1;
      let h = 1;
      expandir: while (j + h < altura) {
        for (let d = 0; d < w; d += 1) if (visto[(j + h) * largura + i + d] || chave(i + d, j + h) !== k) break expandir;
        h += 1;
      }
      for (let b = 0; b < h; b += 1) for (let a = 0; a < w; a += 1) visto[(j + b) * largura + i + a] = 1;
      saida.push({ i, j, w, h, chave: k });
    }
  }
  return saida;
}

/** Holograma da mesa: icosaedro em arame, anéis girando e coluna de luz (aditivos). */
function criarHolograma(grupo, centro, disposaveis) {
  const raiz = new THREE.Group();
  raiz.position.set(...centro);
  grupo.add(raiz);
  const aditivo = (cor, opacidade) =>
    new THREE.MeshBasicMaterial({ color: cor, transparent: true, opacity: opacidade, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const matArame = aditivo(0x5ff6ff, 0.8);
  matArame.wireframe = true;
  const matAnel = aditivo(0x35e6ff, 0.55);
  const matColuna = aditivo(0x35e6ff, 0.12);
  matColuna.side = THREE.DoubleSide;
  const geos = [
    new THREE.IcosahedronGeometry(0.55, 1),
    new THREE.TorusGeometry(0.95, 0.012, 6, 64),
    new THREE.TorusGeometry(0.75, 0.01, 6, 48),
    new THREE.CylinderGeometry(1.15, 1.2, 2.4, 40, 1, true),
    new THREE.IcosahedronGeometry(0.3, 0),
  ];
  disposaveis.push(matArame, matAnel, matColuna, ...geos);
  const nucleo = new THREE.Mesh(geos[0], matArame);
  nucleo.position.y = 1.25;
  const miolo = new THREE.Mesh(geos[4], aditivo(0xb6ff3b, 0.6));
  disposaveis.push(miolo.material);
  miolo.position.y = 1.25;
  const anelA = new THREE.Mesh(geos[1], matAnel);
  const anelB = new THREE.Mesh(geos[2], matAnel);
  anelA.position.y = anelB.position.y = 1.25;
  const coluna = new THREE.Mesh(geos[3], matColuna);
  coluna.position.y = 1.2;
  raiz.add(nucleo, miolo, anelA, anelB, coluna);
  for (const o of raiz.children) o.renderOrder = 3;
  let t = 0;
  return {
    atualizar(dt) {
      t += dt;
      nucleo.rotation.set(t * 0.3, t * 0.55, 0);
      miolo.rotation.set(-t * 0.8, t * 1.1, 0);
      anelA.rotation.set(Math.PI / 2 + Math.sin(t * 0.7) * 0.4, t * 0.9, 0);
      anelB.rotation.set(Math.PI / 2 + Math.cos(t * 0.5) * 0.6, -t * 1.3, 0);
      nucleo.position.y = miolo.position.y = 1.25 + Math.sin(t * 1.4) * 0.05;
      matArame.opacity = 0.65 + Math.sin(t * 9) * 0.08 + (Math.random() < 0.02 ? -0.4 : 0);
    },
  };
}

/** Bolhas subindo nas cápsulas de criogenia: um único Points para todas. */
function criarBolhas(grupo, capsulas, disposaveis) {
  const porCapsula = 36;
  const total = capsulas.length * porCapsula;
  const pos = new Float32Array(total * 3);
  const vel = new Float32Array(total);
  const geo = new THREE.BufferGeometry();
  const atributo = new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute("position", atributo);
  const material = new THREE.PointsMaterial({ color: 0xbff6ff, size: 0.035, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending });
  disposaveis.push(geo, material);
  const pontos = new THREE.Points(geo, material);
  pontos.frustumCulled = false;
  grupo.add(pontos);
  const sortear = (k, subir) => {
    const c = capsulas[Math.floor(k / porCapsula)];
    const a = Math.random() * Math.PI * 2;
    const r = Math.random() * 0.45;
    pos[k * 3] = c[0] + Math.cos(a) * r;
    pos[k * 3 + 1] = subir ? c[1] + 0.45 : c[1] + 0.45 + Math.random() * 2;
    pos[k * 3 + 2] = c[2] + Math.sin(a) * r;
    vel[k] = 0.25 + Math.random() * 0.45;
  };
  for (let k = 0; k < total; k += 1) sortear(k, false);
  return {
    atualizar(dt) {
      for (let k = 0; k < total; k += 1) {
        pos[k * 3 + 1] += vel[k] * dt;
        pos[k * 3] += Math.sin(pos[k * 3 + 1] * 6 + k) * 0.002;
        const c = capsulas[Math.floor(k / porCapsula)];
        if (pos[k * 3 + 1] > c[1] + 2.5) sortear(k, true);
      }
      atributo.needsUpdate = true;
    },
  };
}

/**
 * Laboratório subterrâneo: blockout da planta (pisos, rampas, paredes, vergas e tetos com
 * sombra), decoração por sala, portas de segurança com painéis invasíveis e iluminação própria.
 * A geometria estática vai para os lotes da fábrica; portas, holograma e bolhas são vivos.
 * @param {{
 *   lote: ReturnType<typeof import("../kit-modular.js").criarLote>,
 *   loteSemSombra: ReturnType<typeof import("../kit-modular.js").criarLote>,
 *   m: Record<string, THREE.Material>,
 *   col: Array,
 *   grupo: THREE.Group,
 *   fisica: any,
 *   disposaveis: Array<{ dispose(): void }>,
 *   sintetizador?: any,
 * }} p
 */
export function montarLaboratorio({ lote: l, loteSemSombra: ls, m, col, grupo, fisica, disposaveis, sintetizador = null }) {
  const [x0, x1] = EXTENSAO_LAB.x;
  const [z0, z1] = EXTENSAO_LAB.z;
  const largura = x1 - x0;
  const altura = z1 - z0;
  const sala = new Int16Array(largura * altura).fill(-1);
  const idx = (i, j) => j * largura + i;
  const salaDe = (i, j) => (i >= 0 && j >= 0 && i < largura && j < altura ? sala[idx(i, j)] : -1);
  SALAS_LAB.forEach((s, n) => {
    for (let x = s.x[0]; x < s.x[1]; x += 1) for (let z = s.z[0]; z < s.z[1]; z += 1) sala[idx(x - x0, z - z0)] = n;
  });
  const pisoCelula = (n, i) => {
    const s = SALAS_LAB[n];
    return Math.min(pisoEm(s, x0 + i), pisoEm(s, x0 + i + 1));
  };

  /* ---------- paredes: células vazias encostadas em salas ---------- */
  const chaveParede = new Array(largura * altura).fill(null);
  for (let j = 0; j < altura; j += 1) {
    for (let i = 0; i < largura; i += 1) {
      if (sala[idx(i, j)] >= 0) continue;
      // A fábrica cuida da coluna x = 46 (acessoLab); aqui só do lado de fora de LIMITES.
      let baixo = Infinity;
      let alto = -Infinity;
      let material = "concreto";
      for (const [di, dj] of VIZINHOS_8) {
        const n = salaDe(i + di, j + dj);
        if (n < 0) continue;
        baixo = Math.min(baixo, pisoCelula(n, i + di));
        alto = Math.max(alto, SALAS_LAB[n].teto + ESPESSURA);
        if (SALAS_LAB[n].parede === "paredeLab") material = "paredeLab";
      }
      if (baixo === Infinity) continue;
      chaveParede[idx(i, j)] = `${Math.floor(baixo) - 0.4}:${alto}:${material}`;
    }
  }
  for (const r of retangulos(largura, altura, (i, j) => chaveParede[idx(i, j)])) {
    const [y0, y1, material] = r.chave.split(":");
    const base = Number(y0);
    const topo = Number(y1);
    const cx = x0 + r.i + r.w / 2;
    const cz = z0 + r.j + r.h / 2;
    l.caixa(m[material], cx, (base + topo) / 2, cz, r.w, topo - base, r.h);
    colisaoCaixa(col, cx, (base + topo) / 2, cz, r.w, topo - base, r.h);
  }

  /* ---------- vergas sobre passagens para salas mais altas ---------- */
  const verga = new Array(largura * altura).fill(null);
  for (let j = 0; j < altura; j += 1) {
    for (let i = 0; i < largura; i += 1) {
      const n = sala[idx(i, j)];
      if (n < 0) continue;
      let topo = -Infinity;
      for (const [di, dj] of VIZINHOS_4) {
        const v = salaDe(i + di, j + dj);
        if (v >= 0 && v !== n) topo = Math.max(topo, SALAS_LAB[v].teto);
      }
      // Passagem para o acessoLab da fábrica (teto 4) na coluna x = 47.
      if (i === 0) topo = Math.max(topo, 4);
      if (topo > SALAS_LAB[n].teto) verga[idx(i, j)] = `${SALAS_LAB[n].teto}:${topo + ESPESSURA}:${SALAS_LAB[n].parede}`;
    }
  }
  for (const r of retangulos(largura, altura, (i, j) => verga[idx(i, j)])) {
    const [y0, y1, material] = r.chave.split(":");
    const base = Number(y0);
    const topo = Number(y1);
    const cx = x0 + r.i + r.w / 2;
    const cz = z0 + r.j + r.h / 2;
    l.caixa(m[material], cx, (base + topo) / 2, cz, r.w, topo - base, r.h);
    l.caixa(m.listras, cx, base + 0.08, cz, r.w + 0.02, 0.16, r.h + 0.02);
    colisaoCaixa(col, cx, (base + topo) / 2, cz, r.w, topo - base, r.h);
  }

  /* ---------- pisos, rampas e tetos ---------- */
  for (const s of SALAS_LAB) {
    const cx = (s.x[0] + s.x[1]) / 2;
    const cz = (s.z[0] + s.z[1]) / 2;
    const sx = s.x[1] - s.x[0];
    const sz = s.z[1] - s.z[0];
    if (Array.isArray(s.piso)) {
      const [y0, y1] = s.piso;
      const ang = Math.atan2(y1 - y0, sx);
      const comprimento = Math.hypot(sx, y1 - y0);
      const normal = new THREE.Vector3(-Math.sin(ang), Math.cos(ang), 0);
      const centro = new THREE.Vector3(cx, (y0 + y1) / 2, cz).addScaledVector(normal, -0.15);
      const quat = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), ang);
      l.adicionar(new THREE.BoxGeometry(comprimento, 0.3, sz), m[s.chao], centro.toArray(), quat.clone());
      col.push({ centro: centro.toArray(), medidas: [comprimento + 0.05, 0.3, sz], quat });
      // Faixas antiderrapantes e bordas listradas ao longo da rampa.
      for (let x = s.x[0] + 0.5; x < s.x[1]; x += 1.2) {
        const y = pisoEm(s, x);
        l.adicionar(new THREE.BoxGeometry(0.12, 0.02, sz - 0.6), m.grafite, [x, y + 0.01, cz], quat.clone());
      }
      for (const borda of [s.z[0] + 0.12, s.z[1] - 0.12]) {
        l.adicionar(new THREE.BoxGeometry(comprimento, 0.02, 0.2), m.listras, [cx, (y0 + y1) / 2 + 0.012, borda], quat.clone());
      }
    } else {
      l.caixa(m[s.chao], cx, s.piso - 0.15, cz, sx, 0.3, sz);
      colisaoCaixa(col, cx, s.piso - 0.15, cz, sx, 0.3, sz);
    }
    l.caixa(s.parede === "paredeLab" ? m.tetoLab : m.teto, cx, s.teto + ESPESSURA / 2, cz, sx, ESPESSURA, sz);
    colisaoCaixa(col, cx, s.teto + ESPESSURA / 2, cz, sx, ESPESSURA, sz);
  }

  /** Decalque plano com texto (placas e avisos). */
  const decalque = (opcoes, w, h, posicao, giro, emissivo = 0) => {
    const textura = texturaTexto(opcoes);
    const material = new THREE.MeshStandardMaterial({
      map: textura,
      transparent: true,
      depthWrite: false,
      roughness: 0.6,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      emissive: emissivo ? 0xffffff : 0x000000,
      emissiveMap: emissivo ? textura : null,
      emissiveIntensity: emissivo,
    });
    const geo = new THREE.PlaneGeometry(w, h);
    const malha = new THREE.Mesh(geo, material);
    malha.position.fromArray(posicao);
    malha.rotation.set(giro[0], giro[1], giro[2]);
    malha.renderOrder = 2;
    grupo.add(malha);
    disposaveis.push(textura, material, geo);
  };
  const OESTE = [0, -Math.PI / 2, 0];
  const LESTE = [0, Math.PI / 2, 0];
  const NORTE = [0, Math.PI, 0];
  const SUL = [0, 0, 0];

  /* ===================== CORREDOR DE SERVIÇO (y 0) ===================== */
  tubulacao(l, m, [[47.5, 3.1, -1.6], [59.5, 3.1, -1.6], [65, 1.7, -1.6]], 0.12, m.acoClaro);
  tubulacao(l, m, [[47.5, 3.25, -1.2], [59.5, 3.25, -1.2]], 0.08, m.amarelo);
  eletrocalha(l, m, [47.6, 1.5], [59.5, 1.5], 3.05, 3.6);
  for (let x = 49; x < 60; x += 3.5) {
    ls.caixa(m.emergencia, x, 2.6, 1.96, 0.3, 0.12, 0.06);
    ls.caixa(m.aco, x, 2.6, 1.99, 0.4, 0.2, 0.04);
  }
  for (let x = 48.5; x < 60; x += 2) ls.caixa(m.cianoLab, x, 0.06, -1.95, 0.3, 0.05, 0.05);
  l.caixa(m.listras, 53.5, 0.005, -1.82, 13, 0.01, 0.16);
  l.caixa(m.listras, 53.5, 0.005, 1.82, 13, 0.01, 0.16);
  decalque({ texto: "ACESSO RESTRITO\nNÍVEL B", fonte: "900 90px Arial Black, Arial", cor: "#ff3048", largura: 512, altura: 256, desgaste: 0.3 }, 2.4, 1.2, [52, 1.9, 1.99], NORTE);
  decalque({ texto: "LAB ▼ −8", fonte: "900 150px Arial Black, Arial", cor: "#35e6ff", largura: 512, altura: 256, desgaste: 0.15 }, 2, 1, [58, 2.2, -1.99], SUL, 0.8);

  /* ===================== POÇO DAS RAMPAS ===================== */
  // Luzes-guia no rodapé das duas rampas e faixas verticais na parede central.
  for (let x = 60.6; x < 74; x += 1.6) {
    const t = (x - 60) / 14;
    ls.caixa(m.cianoLab, x, -4 * t + 0.07, -1.95, 0.35, 0.05, 0.05);
    ls.caixa(m.cianoLab, x, -8 + 4 * t + 0.07, 6.95, 0.35, 0.05, 0.05);
  }
  for (let x = 62; x < 74; x += 4) {
    ls.caixa(m.cianoLab, x, -2, 1.98, 0.06, 9, 0.04);
    ls.caixa(m.cianoLab, x, -2, 3.02, 0.06, 9, 0.04);
  }
  for (const [z, y0, y1] of [[-1.85, 1, -3], [6.85, -7, -3]]) {
    l.tubo(m.acoClaro, [60.3, y0, z], [73.7, y1, z], 0.03);
  }
  for (let z = -1; z <= 6; z += 3.5) ls.caixa(m.luzLab, 76.5, 3.3, z, 3.5, 0.05, 0.3);
  tubulacao(l, m, [[78.6, 3.3, -1.5], [78.6, -3.6, -1.5]], 0.14, m.amarelo);
  decalque({ texto: "NÍVEL −4", fonte: "900 160px Arial Black, Arial", cor: "#e7b416", largura: 512, altura: 256 }, 2.6, 1.3, [78.95, -1.8, 2.5], OESTE);
  decalque({ texto: "▼ LABORATÓRIO", fonte: "900 110px Arial Black, Arial", cor: "#35e6ff", largura: 1024, altura: 256 }, 3.2, 0.8, [78.95, -2.9, 5], OESTE, 0.6);

  /* ===================== CORREDOR INFERIOR (y −8) ===================== */
  ls.caixa(m.luzLab, 56, -4.42, 5, 7.6, 0.04, 0.35);
  for (let x = 52.5; x < 60; x += 1.5) ls.caixa(m.cianoLab, x, B + 0.01, 3.2, 0.9, 0.02, 0.06);
  decalque({ texto: "DESCONTAMINAÇÃO", fonte: "800 100px Arial, sans-serif", cor: "#35e6ff", largura: 1024, altura: 256, desgaste: 0.05 }, 2.6, 0.65, [56, B + 2.3, 3.01], SUL, 0.7);

  /* ===================== ANTECÂMARA ===================== */
  l.caixa(m.grade, 56, B + 0.03, 9.5, 3.6, 0.04, 4.2);
  for (const x of [54.02, 57.98]) {
    for (let z = 8.2; z < 11.5; z += 1) {
      for (const y of [B + 0.8, B + 1.8, B + 2.6]) {
        l.cilindro(m.acoClaro, x, y, z, 0.05, 0.12, { eixo: "x", lados: 8 });
      }
    }
    ls.caixa(m.cianoLab, x + (x < 56 ? 0.02 : -0.02), B + 3.05, 9.5, 0.04, 0.06, 4);
  }
  ls.caixa(m.luzLab, 56, -4.82, 9.5, 2.4, 0.04, 2.4);

  /* ===================== LABORATÓRIO ===================== */
  // Luminárias do teto e faixas no piso.
  for (let x = 52; x <= 74; x += 4) {
    for (let z = 15; z <= 33; z += 6) ls.caixa(m.luzLab, x, -1.02, z, 2.4, 0.04, 0.5);
  }
  for (const z of [17, 31]) ls.caixa(m.cianoLab, 61, B + 0.005, z, 24, 0.01, 0.04);
  for (const x of [58.5, 67.5]) ls.caixa(m.cianoLab, x, B + 0.005, 24, 0.04, 0.01, 10);
  /** Anel aceso deitado (bordas de cápsula e da mesa), em vez de um disco inteiro brilhando. */
  const anel = (x, y, z, raio, espessura = 0.018, material = m.cianoLab) =>
    ls.adicionar(new THREE.TorusGeometry(raio, espessura, 6, 48), material, [x, y, z], [Math.PI / 2, 0, 0]);
  // Rodapé escuro e faixa acesa a meia altura nas paredes do laboratório.
  const rodapes = [
    [51, 12.06, 6, 0.1], [68, 12.06, 20, 0.1],
    [55, 34.94, 14, 0.1], [72, 34.94, 12, 0.1],
    [48.06, 23.5, 0.1, 23], [77.94, 23.5, 0.1, 23],
  ];
  for (const [cx, cz, sx, sz] of rodapes) {
    l.caixa(m.grafite, cx, B + 0.12, cz, sx, 0.24, sz);
    ls.caixa(m.cianoLab, cx, B + 2.4, cz, sx === 0.1 ? 0.05 : sx, 0.04, sz === 0.1 ? 0.05 : sz);
  }

  // Pilares brancos com faixa ciano.
  for (const [x, z] of [[57, 19], [69, 19], [57, 27], [69, 27]]) {
    l.caixa(m.paredeLab, x, B + 3.5, z, 0.8, 7, 0.8);
    l.caixa(m.grafite, x, B + 0.2, z, 0.9, 0.4, 0.9);
    for (const [dx, dz] of [[0.41, 0], [-0.41, 0], [0, 0.41], [0, -0.41]]) {
      ls.caixa(m.cianoLab, x + dx, B + 3.5, z + dz, dx ? 0.02 : 0.12, 5, dz ? 0.02 : 0.12);
    }
    colisaoCaixa(col, x, B + 3.5, z, 0.9, 7, 0.9);
  }

  // Mesa holográfica no centro.
  const mesa = [63, B, 24];
  l.cilindro(m.grafite, mesa[0], B + 0.45, mesa[2], 1.35, 0.9, { lados: 40, raioTopo: 1.25 });
  l.cilindro(m.acoClaro, mesa[0], B + 0.93, mesa[2], 1.45, 0.08, { lados: 40 });
  l.cilindro(m.grafite, mesa[0], B + 0.975, mesa[2], 1.3, 0.02, { lados: 40 });
  anel(mesa[0], B + 0.99, mesa[2], 1.1);
  anel(mesa[0], B + 0.99, mesa[2], 0.45, 0.012);
  anel(mesa[0], B + 0.12, mesa[2], 1.36, 0.025);
  colisaoCaixa(col, mesa[0], B + 0.5, mesa[2], 2.7, 1, 2.7);
  const holograma = criarHolograma(grupo, [mesa[0], B + 0.95, mesa[2]], disposaveis);

  // Cápsulas de criogenia na parede oeste.
  const capsulas = [];
  for (const z of [15.5, 19, 22.5, 26]) {
    const x = 49.6;
    capsulas.push([x, B, z]);
    l.cilindro(m.grafite, x, B + 0.2, z, 0.8, 0.4, { lados: 28 });
    anel(x, B + 0.42, z, 0.7);
    ls.cilindro(m.liquidoCrio, x, B + 1.55, z, 0.6, 2.2, { lados: 28 });
    ls.cilindro(m.vidroLab, x, B + 1.55, z, 0.68, 2.3, { lados: 28, abertoNasPontas: true });
    l.cilindro(m.acoClaro, x, B + 2.85, z, 0.78, 0.35, { lados: 28 });
    anel(x, B + 2.67, z, 0.72);
    // Silhueta em suspensão.
    ls.adicionar(new THREE.CapsuleGeometry(0.2, 1.0, 6, 12), m.grafite, [x, B + 1.45, z]);
    ls.adicionar(new THREE.SphereGeometry(0.13, 14, 10), m.grafite, [x, B + 2.2, z]);
    for (const dz of [-0.55, 0.55]) l.caixa(m.aco, x + 0.45, B + 1.55, z + dz, 0.08, 2.3, 0.08);
    l.caixa(m.grafite, x - 0.55, B + 1.5, z, 0.3, 1.2, 0.9);
    ls.caixa(m.cianoLab, x - 0.39, B + 1.7, z, 0.02, 0.3, 0.5);
    colisaoCaixa(col, x, B + 1.5, z, 1.6, 3, 1.6);
  }
  const bolhas = criarBolhas(grupo, capsulas, disposaveis);
  decalque({ texto: "CRIOGENIA", fonte: "800 110px Arial, sans-serif", cor: "#35e6ff", largura: 1024, altura: 256, desgaste: 0.05 }, 3.2, 0.8, [48.12, B + 4.4, 20.75], LESTE, 0.7);

  // Escritório de vidro no canto sudoeste (x 48–58, z 29–35) com vão de porta em x 52–54.
  for (const [a, b] of [[48.1, 52], [54, 58]]) {
    const cx = (a + b) / 2;
    const w = b - a;
    ls.caixa(m.vidroLab, cx, B + 1.45, 29, w, 2.7, 0.03);
    l.caixa(m.acoClaro, cx, B + 2.85, 29, w, 0.1, 0.1);
    l.caixa(m.acoClaro, cx, B + 0.05, 29, w, 0.1, 0.1);
    for (let x = a; x <= b + 0.01; x += w / Math.max(1, Math.round(w / 1.3))) l.caixa(m.acoClaro, x, B + 1.45, 29, 0.08, 2.9, 0.1);
    colisaoCaixa(col, cx, B + 1.45, 29, w, 2.9, 0.12);
  }
  ls.caixa(m.vidroLab, 58, B + 1.45, 32, 0.03, 2.7, 6);
  l.caixa(m.acoClaro, 58, B + 2.85, 32, 0.1, 0.1, 6);
  for (let z = 29; z <= 35; z += 1.5) l.caixa(m.acoClaro, 58, B + 1.45, z, 0.1, 2.9, 0.08);
  colisaoCaixa(col, 58, B + 1.45, 32, 0.12, 2.9, 6);
  for (const [x, z] of [[50.5, 32.8], [55.5, 32.8]]) {
    l.caixa(m.branco, x, B + 0.74, z, 2.2, 0.06, 0.9);
    l.caixa(m.grafite, x, B + 0.36, z + 0.3, 2, 0.72, 0.1);
    l.caixa(m.grafite, x, B + 1.08, z + 0.3, 1.1, 0.62, 0.05);
    ls.caixa(m.cianoLab, x, B + 1.08, z + 0.27, 1.02, 0.54, 0.01);
    colisaoCaixa(col, x, B + 0.5, z, 2.2, 1, 0.9);
  }

  // Galeria elevada a leste, com escada, e racks de servidor embaixo.
  const yGaleria = B + 3.5;
  l.caixa(m.grade, 76, yGaleria - 0.03, 20.1, 4, 0.06, 15.8);
  l.caixa(m.aco, 74.05, yGaleria - 0.18, 20.1, 0.1, 0.3, 15.8);
  l.caixa(m.aco, 76, yGaleria - 0.18, 27.95, 4, 0.3, 0.1);
  colisaoCaixa(col, 76, yGaleria - 0.1, 20.1, 4, 0.2, 15.8);
  for (const z of [13, 18, 23, 27.6]) {
    l.caixa(m.aco, 74.3, (B + yGaleria - 0.3) / 2, z, 0.18, yGaleria - 0.3 - B, 0.18);
    colisaoCaixa(col, 74.3, (B + yGaleria - 0.3) / 2, z, 0.18, yGaleria - 0.3 - B, 0.18);
  }
  guardaCorpo(l, m, col, [74.1, 12.2], [74.1, 28], yGaleria);
  guardaCorpo(l, m, col, [74.1, 28], [75.15, 28], yGaleria);
  guardaCorpo(l, m, col, [76.85, 28], [77.9, 28], yGaleria);
  escada(l, m, col, { x: 76, z: 34.4, largura: 1.6, altura: 3.5, comprimento: 6.4, direcao: "-z", base: B });
  for (let z = 13; z < 27; z += 0.8) {
    l.caixa(m.grafite, 77.45, B + 1.05, z, 0.9, 2.1, 0.7);
    for (let k = 0; k < 5; k += 1) ls.caixa(k % 2 ? m.cianoLab : m.verde, 76.99, B + 0.4 + k * 0.32, z - 0.15 + (k % 3) * 0.1, 0.01, 0.03, 0.05);
  }
  colisaoCaixa(col, 77.45, B + 1.05, 20, 0.9, 2.1, 14.4);
  for (const z of [16, 22]) {
    l.caixa(m.grafite, 76.5, yGaleria + 0.5, z, 0.7, 1, 1.6);
    l.adicionar(new THREE.BoxGeometry(0.06, 0.6, 1.5), m.grafite, [76.1, yGaleria + 1.2, z], [0, 0, 0.25]);
    ls.adicionar(new THREE.BoxGeometry(0.01, 0.52, 1.42), m.cianoLab, [76.06, yGaleria + 1.2, z], [0, 0, 0.25]);
    colisaoCaixa(col, 76.5, yGaleria + 0.5, z, 0.7, 1, 1.6);
  }
  decalque({ texto: "PROJETO ÍRIS", fonte: "900 130px Arial Black, Arial", cor: "#f2f5f8", largura: 1024, altura: 256, desgaste: 0.05 }, 6, 1.5, [63, B + 5.2, 12.12], SUL, 0.5);
  decalque({ texto: "COFRE · NÍVEL 3", fonte: "800 100px Arial, sans-serif", cor: "#ff3048", largura: 1024, altura: 256, desgaste: 0.05 }, 3.2, 0.8, [64, B + 4.2, 34.88], NORTE, 0.9);

  /* ===================== COFRE ===================== */
  l.cilindro(m.grafite, 64, B + 0.5, 40.5, 0.7, 1, { lados: 8 });
  anel(64, B + 1.01, 40.5, 0.55, 0.02, m.emergencia);
  anel(64, B + 1.01, 40.5, 0.3, 0.012, m.emergencia);
  colisaoCaixa(col, 64, B + 0.5, 40.5, 1.4, 1, 1.4);
  const geoNucleo = new THREE.OctahedronGeometry(0.35, 0);
  const matNucleo = new THREE.MeshStandardMaterial({ color: 0x1a0a0c, emissive: 0xb6ff3b, emissiveIntensity: 1.3, roughness: 0.2, metalness: 0.4 });
  disposaveis.push(geoNucleo, matNucleo);
  const nucleoDados = new THREE.Mesh(geoNucleo, matNucleo);
  nucleoDados.position.set(64, B + 1.7, 40.5);
  grupo.add(nucleoDados);
  for (const x of [60.6, 67.4]) {
    for (let z = 38; z < 43; z += 1.6) {
      l.caixa(m.grafite, x, B + 1.2, z, 0.9, 2.4, 1.4);
      ls.caixa(m.emergencia, x + (x < 64 ? 0.46 : -0.46), B + 2.1, z, 0.01, 0.04, 1);
    }
    colisaoCaixa(col, x, B + 1.2, 40.2, 0.9, 2.4, 5.2);
  }
  for (let y = B + 0.6; y < B + 3.6; y += 0.5) ls.caixa(m.emergencia, 64, y, 42.96, 7.6, 0.01, 0.02);

  /* ===================== PORTAS E PAINÉIS ===================== */
  const portas = [];
  const paineis = [];
  for (const def of PORTAS_LAB) {
    const porta = criarPortaSeguranca({ grupo, fisica, m, centro: def.centro, giro: def.giro, liberada: def.nivel === 0, sintetizador });
    portas.push(porta);
    if (!def.painel) continue;
    paineis.push(
      criarPainelAcesso({
        id: `painel-${def.id}`,
        grupo,
        m,
        posicao: def.painel.posicao,
        giro: def.painel.giro,
        nivel: def.nivel,
        porta,
        rotulo: def.rotulo,
      }),
    );
  }

  /* ===================== LUZES ===================== */
  const piscina = Array.from({ length: LUZES.quantidade }, () => {
    const luz = new THREE.PointLight(0xffffff, 0, 10, 2);
    grupo.add(luz);
    return { luz, ancora: -1, peso: 0 };
  });
  const distancias = LUZES.ancoras.map(() => 0);
  const ordem = LUZES.ancoras.map((_, k) => k);
  const salaAncora = LUZES.ancoras.map((a) => salaLabEm(a.p[0], a.p[1], a.p[2]));

  function atualizarLuzes(dt, foco, fator) {
    // Sem sombra, a luz atravessa parede: âncora de outra sala só entra se nada melhor estiver perto.
    const salaFoco = salaLabEm(foco.x, foco.y, foco.z);
    LUZES.ancoras.forEach((a, k) => {
      const outraSala = salaFoco && salaAncora[k] !== salaFoco ? LUZES.penalidadeSala : 0;
      distancias[k] = Math.hypot(a.p[0] - foco.x, (a.p[1] - foco.y) * 1.5, a.p[2] - foco.z) + outraSala;
    });
    ordem.sort((a, b) => distancias[a] - distancias[b]);
    const desejadas = ordem.slice(0, LUZES.quantidade);
    const passo = LUZES.troca * dt;
    for (const s of piscina) {
      const querida = s.ancora >= 0 && desejadas.includes(s.ancora) && fator > 0;
      s.peso = querida ? Math.min(1, s.peso + passo) : Math.max(0, s.peso - passo);
      if (s.peso === 0) {
        const livre = desejadas.find((k) => !piscina.some((o) => o.ancora === k));
        if (livre !== undefined && fator > 0) {
          s.ancora = livre;
          const a = LUZES.ancoras[livre];
          s.luz.position.set(...a.p);
          s.luz.color.setHex(a.cor);
          s.luz.distance = a.a;
        } else {
          s.ancora = -1;
        }
      }
      const base = s.ancora >= 0 ? LUZES.ancoras[s.ancora].i : 0;
      s.luz.intensity = base * s.peso * fator;
    }
  }

  let relogio = 0;
  const corposPortas = [];
  return {
    /** Interagíveis do laboratório (painéis). */
    interagiveis: paineis.map((p) => p.interagivel),
    paineis,
    portas,
    /** 0 na fábrica … 1 dentro do laboratório (transição na porta 1). */
    fatorZona(p) {
      if (p.z < z0 || p.z > z1) return 0;
      return smooth(45.2, 48.5, p.x);
    },
    escuridaoEm(p) {
      return salaLabEm(p.x, p.y, p.z)?.escuridao ?? 0;
    },
    /**
     * @param {number} dt @param {{ foco: THREE.Vector3 }} quadro
     * @param {{ x: number, y: number, z: number }[]} [outros] mais corpos que abrem porta liberada (inimigas)
     */
    atualizar(dt, quadro, fator, outros = null) {
      relogio += dt;
      corposPortas.length = 1;
      corposPortas[0] = quadro.foco;
      if (outros) for (let k = 0; k < outros.length; k += 1) corposPortas.push(outros[k]);
      for (const porta of portas) porta.atualizar(dt, corposPortas);
      for (const painel of paineis) painel.atualizar(dt);
      if (fator > 0) {
        holograma.atualizar(dt);
        bolhas.atualizar(dt);
        nucleoDados.rotation.set(relogio * 0.6, relogio * 1.1, 0);
        nucleoDados.position.y = B + 1.7 + Math.sin(relogio * 1.5) * 0.06;
      }
      atualizarLuzes(dt, quadro.foco, fator);
    },
    liberar() {
      for (const porta of portas) porta.liberarRecursos();
      for (const painel of paineis) painel.liberar();
      for (const s of piscina) s.luz.dispose();
    },
  };
}
