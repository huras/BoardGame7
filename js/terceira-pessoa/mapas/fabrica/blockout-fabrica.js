import { colisaoCaixa } from "./kit-modular.js";
import { LIMITES, SALAS } from "./layout-fabrica.js";

const ESPESSURA_TETO = 0.4;
const ALTURA_BARRADO = 2.4;
const VIZINHOS_4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const VIZINHOS_8 = [...VIZINHOS_4, [1, 1], [1, -1], [-1, 1], [-1, -1]];

/**
 * Junta células de mesma chave em retângulos máximos (varredura gulosa): poucas caixas, sem
 * frestas entre elas.
 * @param {number} largura
 * @param {number} altura
 * @param {(i: number, j: number) => string | null} chave
 * @returns {Array<{ i: number, j: number, w: number, h: number, chave: string }>}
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
        for (let d = 0; d < w; d += 1) {
          if (visto[(j + h) * largura + i + d] || chave(i + d, j + h) !== k) break expandir;
        }
        h += 1;
      }
      for (let b = 0; b < h; b += 1) for (let a = 0; a < w; a += 1) visto[(j + b) * largura + i + a] = 1;
      saida.push({ i, j, w, h, chave: k });
    }
  }
  return saida;
}

/**
 * Blockout jogável a partir da planta: pisos por sala, paredes em volta de tudo que é andável,
 * vergas sobre as passagens para salas mais baixas e tetos. Colisão em caixas limpas.
 * @param {ReturnType<typeof import("./kit-modular.js").criarLote>} lote
 * @param {ReturnType<typeof import("./kit-modular.js").criarLote>} loteTeto lote sem sombra: a luz
 *   direcional faz o papel das claraboias e precisa atravessar o telhado
 * @param {Record<string, import("three").Material>} m
 * @param {Array} col
 */
export function montarBlockout(lote, loteTeto, m, col) {
  const [x0, x1] = LIMITES.x;
  const [z0, z1] = LIMITES.z;
  const largura = x1 - x0;
  const altura = z1 - z0;
  const sala = new Int16Array(largura * altura).fill(-1);
  const idx = (i, j) => j * largura + i;
  const dentro = (i, j) => i >= 0 && j >= 0 && i < largura && j < altura;

  SALAS.forEach((s, n) => {
    for (let x = s.x[0]; x < s.x[1]; x += 1) {
      for (let z = s.z[0]; z < s.z[1]; z += 1) sala[idx(x - x0, z - z0)] = n;
    }
  });
  const alturaSala = (n) => SALAS[n].teto ?? SALAS[n].alturaParede;
  const salaDe = (i, j) => (dentro(i, j) ? sala[idx(i, j)] : -1);

  // Paredes: células vazias encostadas (inclusive na diagonal) em células andáveis.
  const alturaParede = new Float32Array(largura * altura);
  for (let j = 0; j < altura; j += 1) {
    for (let i = 0; i < largura; i += 1) {
      if (sala[idx(i, j)] >= 0) continue;
      let h = 0;
      for (const [di, dj] of VIZINHOS_8) {
        const n = salaDe(i + di, j + dj);
        if (n < 0) continue;
        const s = SALAS[n];
        h = Math.max(h, s.teto === null ? s.alturaParede : s.teto + ESPESSURA_TETO);
      }
      alturaParede[idx(i, j)] = h;
    }
  }
  for (const r of retangulos(largura, altura, (i, j) => (alturaParede[idx(i, j)] > 0 ? String(alturaParede[idx(i, j)]) : null))) {
    const h = Number(r.chave);
    const cx = x0 + r.i + r.w / 2;
    const cz = z0 + r.j + r.h / 2;
    const barrado = Math.min(ALTURA_BARRADO, h);
    lote.caixa(m.blocos, cx, barrado / 2, cz, r.w, barrado, r.h);
    if (h > barrado) lote.caixa(m.paredeMetal, cx, barrado + (h - barrado) / 2, cz, r.w, h - barrado, r.h);
    lote.caixa(m.aco, cx, barrado, cz, r.w + 0.08, 0.1, r.h + 0.08);
    colisaoCaixa(col, cx, h / 2, cz, r.w, h, r.h);
  }

  // Vergas: sobre a célula de passagem da sala mais baixa, até o teto da vizinha mais alta.
  const verga = new Float32Array(largura * altura);
  for (let j = 0; j < altura; j += 1) {
    for (let i = 0; i < largura; i += 1) {
      const n = sala[idx(i, j)];
      if (n < 0) continue;
      let topo = 0;
      for (const [di, dj] of VIZINHOS_4) {
        const v = salaDe(i + di, j + dj);
        if (v >= 0 && v !== n) topo = Math.max(topo, alturaSala(v));
      }
      if (topo > alturaSala(n)) verga[idx(i, j)] = topo;
    }
  }
  for (const r of retangulos(largura, altura, (i, j) => {
    const topo = verga[idx(i, j)];
    return topo > 0 ? `${alturaSala(sala[idx(i, j)])}:${topo}` : null;
  })) {
    const [base, topo] = r.chave.split(":").map(Number);
    const cx = x0 + r.i + r.w / 2;
    const cz = z0 + r.j + r.h / 2;
    const h = topo + ESPESSURA_TETO - base;
    lote.caixa(m.paredeMetal, cx, base + h / 2, cz, r.w, h, r.h);
    lote.caixa(m.listras, cx, base + 0.1, cz, r.w + 0.02, 0.2, r.h + 0.02);
    colisaoCaixa(col, cx, base + h / 2, cz, r.w, h, r.h);
  }

  // Pisos (visuais) e tetos por sala; um único colisor de chão para o mapa todo.
  for (const s of SALAS) {
    const cx = (s.x[0] + s.x[1]) / 2;
    const cz = (s.z[0] + s.z[1]) / 2;
    const sx = s.x[1] - s.x[0];
    const sz = s.z[1] - s.z[0];
    lote.caixa(m[s.piso], cx, -0.1, cz, sx, 0.2, sz);
    if (s.teto !== null) {
      loteTeto.caixa(m.teto, cx, s.teto + ESPESSURA_TETO / 2, cz, sx, ESPESSURA_TETO, sz);
      colisaoCaixa(col, cx, s.teto + ESPESSURA_TETO / 2, cz, sx, ESPESSURA_TETO, sz);
    }
  }
  colisaoCaixa(col, (x0 + x1) / 2, -0.5, (z0 + z1) / 2, largura, 1, altura);

  return {
    /** Sala (id) que contém o ponto, ou `null` fora da área andável. */
    salaEm(x, z) {
      const n = salaDe(Math.floor(x) - x0, Math.floor(z) - z0);
      return n >= 0 ? SALAS[n].id : null;
    },
  };
}
