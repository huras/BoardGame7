import { CORES } from "../materiais/materiais-fuga.js";
import * as F from "./formas.js";

/**
 * Peças paramétricas de arquitetura. Cada função recebe `k = { lote, m, col, sorteio }` e despeja
 * geometria no lote; as que bloqueiam passagem também registram colisão quando `solido`.
 */

/** Faces de um retângulo: centro da face, giro para fora e comprimento. */
function faces(x0, x1, z0, z1) {
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  return [
    { x: cx, z: z1, giro: 0, comp: x1 - x0 },
    { x: cx, z: z0, giro: Math.PI, comp: x1 - x0 },
    { x: x1, z: cz, giro: Math.PI / 2, comp: z1 - z0 },
    { x: x0, z: cz, giro: -Math.PI / 2, comp: z1 - z0 },
  ];
}

/**
 * Casa de adobe com janelas, porta, frisos e vigas aparentes.
 * @param {{ x: [number, number], z: [number, number], topo: number, base?: number, tom?: number,
 *   detalhe?: boolean, solido?: boolean }} c
 */
export function casaAdobe(k, { x, z, topo, base = 0, tom = 0, detalhe = true, solido = true }) {
  const { lote, m, col, sorteio } = k;
  const [x0, x1] = x;
  const [z0, z1] = z;
  const cor = CORES.adobe[tom % CORES.adobe.length];
  lote.bloco(m.reboco, cor, x0, base, z0, x1, topo - 0.08, z1);
  lote.bloco(m.reboco, CORES.telhado, x0, topo - 0.08, z0, x1, topo, z1, { oclusao: 0.3 });
  // Rodapé e cornija.
  lote.bloco(m.reboco, CORES.pedraEscura, x0 - 0.05, base, z0 - 0.05, x1 + 0.05, base + 0.7, z1 + 0.05);
  lote.bloco(m.reboco, CORES.pedraClara, x0 - 0.08, topo - 0.32, z0 - 0.08, x1 + 0.08, topo - 0.12, z1 + 0.08);
  if (solido) col.bloco(x0, base, z0, x1, topo, z1);

  const andares = Math.max(1, Math.floor((topo - base) / 3.2));
  for (const [i, f] of faces(x0, x1, z0, z1).entries()) {
    lote.em(f.x, base, f.z, f.giro, () => {
      const n = Math.max(1, Math.floor(f.comp / 2.4));
      const passo = f.comp / n;
      for (let a = 0; a < andares; a += 1) {
        const y = 1.3 + a * 3.2;
        if (y + 1.5 > topo - base) break;
        for (let j = 0; j < n; j += 1) {
          const px = -f.comp / 2 + passo * (j + 0.5);
          if (a === 0 && j === Math.floor(n / 2) && i % 2 === tom % 2) {
            porta(k, px, 0);
            continue;
          }
          if (sorteio() < 0.25) continue;
          janela(k, px, y, detalhe);
        }
      }
      if (detalhe) {
        const vigas = Math.floor(f.comp / 1.2);
        for (let j = 0; j < vigas; j += 1) {
          lote.caixa(m.madeira, CORES.madeiraEscura, -f.comp / 2 + (f.comp / vigas) * (j + 0.5), topo - base - 0.6, 0.15, 0.14, 0.14, 0.4);
        }
      }
    });
  }
}

function janela(k, x, y, detalhe) {
  const { lote, m } = k;
  lote.geo(m.liso, CORES.janela, F.janelaArco(), x, y, 0.02, { escala: [0.7, 0.8, 1], oclusao: 0 });
  if (!detalhe) return;
  lote.caixa(m.reboco, CORES.pedraClara, x, y - 0.05, 0.08, 0.95, 0.1, 0.18);
  lote.caixa(m.madeira, CORES.madeira, x, y + 0.5, 0.04, 0.05, 1, 0.04);
}

function porta(k, x, y) {
  const { lote, m } = k;
  lote.geo(m.madeira, CORES.madeiraEscura, F.janelaArco(), x, y, 0.03, { escala: [1.3, 1.5, 1] });
  lote.geo(m.reboco, CORES.pedraClara, F.molduraArco(0.65, 0.15, 0.16), x, y + 1.5, 0.06);
  for (const s of [-1, 1]) lote.caixa(m.reboco, CORES.pedraClara, x + s * 0.725, y + 0.75, 0.06, 0.15, 1.5, 0.16);
}

/** Mureta ao longo de um segmento reto, com aberturas. */
export function mureta(k, a, b, y, { altura = 0.45, espessura = 0.25, cor = CORES.adobe[1], solido = true, aberturas = [] } = {}) {
  const { lote, m, col } = k;
  const emX = Math.abs(b[0] - a[0]) > Math.abs(b[1] - a[1]);
  const i = emX ? 0 : 1;
  const ini = Math.min(a[i], b[i]);
  const fim = Math.max(a[i], b[i]);
  const fixo = a[1 - i];
  const cortes = [...aberturas].sort((p, q) => p[0] - q[0]);
  let atual = ini;
  const trechos = [];
  for (const [c0, c1] of cortes) {
    if (c0 > atual) trechos.push([atual, Math.min(c0, fim)]);
    atual = Math.max(atual, c1);
  }
  if (atual < fim) trechos.push([atual, fim]);
  for (const [t0, t1] of trechos) {
    if (t1 - t0 < 0.2) continue;
    const h = espessura / 2;
    const [x0, x1, z0, z1] = emX ? [t0, t1, fixo - h, fixo + h] : [fixo - h, fixo + h, t0, t1];
    lote.bloco(m.reboco, cor, x0, y, z0, x1, y + altura, z1);
    lote.bloco(m.reboco, CORES.pedraClara, x0 - 0.03, y + altura, z0 - 0.03, x1 + 0.03, y + altura + 0.06, z1 + 0.03);
    if (solido) col.bloco(x0, y, z0, x1, y + altura + 0.06, z1);
  }
}

/** Faixa clara na beira de um piso, para ler onde termina o apoio. */
export function beira(k, x, z, y, lado) {
  const { lote, m } = k;
  const l = 0.22;
  const o = { oclusao: 0 };
  if (lado === "n") lote.bloco(m.liso, CORES.borda, x[0], y, z[0], x[1], y + 0.015, z[0] + l, o);
  if (lado === "s") lote.bloco(m.liso, CORES.borda, x[0], y, z[1] - l, x[1], y + 0.015, z[1], o);
  if (lado === "o") lote.bloco(m.liso, CORES.borda, x[0], y, z[0], x[0] + l, y + 0.015, z[1], o);
  if (lado === "l") lote.bloco(m.liso, CORES.borda, x[1] - l, y, z[0], x[1], y + 0.015, z[1], o);
}

/** Coluna com base e capitel. */
export function coluna(k, x, y, z, altura, raio = 0.4, { mat = k.m.marmore, cor = CORES.marmore, friso = CORES.ouro, solido = true } = {}) {
  const { lote, m, col } = k;
  lote.geo(mat, cor, F.baseColuna(), x, y, z, { escala: raio });
  lote.cilindro(mat, cor, x, y + altura / 2, z, raio, altura, { lados: 16, topo: raio * 0.88 });
  lote.geo(m.ouro, friso, F.capitel(), x, y + altura - raio * 0.9, z, { escala: raio * 0.95 });
  lote.caixa(mat, cor, x, y + altura + 0.1, z, raio * 3, 0.2, raio * 3);
  if (solido) col.prisma(x, y, z, raio * 1.2, altura, 10);
}

/** Cúpula sobre tambor. */
export function cupula(k, x, y, z, raio, { cor = CORES.adobe[1], tambor = CORES.pedra, ponta = CORES.ouro, lados = 20 } = {}) {
  const { lote, m } = k;
  const h = raio * 0.35;
  lote.cilindro(m.arenito, tambor, x, y + h / 2, z, raio * 1.04, h, { lados });
  lote.geo(m.reboco, cor, F.cupula(lados), x, y + h, z, { escala: raio });
  lote.cilindro(m.ouro, ponta, x, y + h + raio * 1.35, z, raio * 0.04, raio * 0.5, { lados: 6, topo: 0.01 });
  lote.geo(m.ouro, ponta, F.esfera(1), x, y + h + raio * 1.25, z, { escala: raio * 0.08 });
}

/** Minarete. */
export function minarete(k, x, y, z, altura, raio = 1.4) {
  const { lote, m } = k;
  lote.caixa(m.arenito, CORES.pedraEscura, x, y + 2, z, raio * 2.6, 4, raio * 2.6);
  lote.cilindro(m.arenito, CORES.pedra, x, y + altura / 2, z, raio, altura, { lados: 12, topo: raio * 0.8 });
  for (const t of [0.55, 0.85]) {
    lote.cilindro(m.arenito, CORES.pedraClara, x, y + altura * t, z, raio * 1.5, 0.5, { lados: 12 });
    lote.cilindro(m.arenito, CORES.pedraEscura, x, y + altura * t - 0.5, z, raio * 0.9, 0.6, { lados: 12, topo: raio * 1.45 });
  }
  lote.cilindro(m.arenito, CORES.pedraClara, x, y + altura + 1.2, z, raio * 0.7, 2.4, { lados: 12 });
  cupula(k, x, y + altura + 2.4, z, raio * 0.8, { lados: 12 });
}

/** Torre quadrada com ameias. */
export function torre(k, x, y, z, lado, altura, cor = CORES.adobe[2]) {
  const { lote, m } = k;
  lote.caixa(m.reboco, cor, x, y + altura / 2, z, lado, altura, lado);
  lote.caixa(m.reboco, CORES.pedraClara, x, y + altura, z, lado + 0.4, 0.4, lado + 0.4);
  ameias(k, x - lado / 2, x + lado / 2, z - lado / 2, z + lado / 2, y + altura + 0.2, cor);
  for (const f of faces(x - lado / 2, x + lado / 2, z - lado / 2, z + lado / 2)) {
    lote.em(f.x, y, f.z, f.giro, () => {
      for (const s of [-0.22, 0.22]) lote.geo(m.liso, CORES.janela, F.janelaArco(), s * lado, altura - 3, 0.03, { escala: [0.6, 1.3, 1], oclusao: 0 });
    });
  }
}

/** Fileira de ameias no contorno de um retângulo. */
export function ameias(k, x0, x1, z0, z1, y, cor = CORES.pedra, passo = 1.4) {
  const { lote, m } = k;
  for (const f of faces(x0, x1, z0, z1)) {
    const n = Math.max(1, Math.round(f.comp / passo));
    lote.em(f.x, y, f.z, f.giro, () => {
      for (let i = 0; i < n; i += 1) {
        lote.geo(m.arenito, cor, F.ameia(), -f.comp / 2 + (f.comp / n) * (i + 0.5), 0, -0.25, { escala: [passo * 0.6, 1, 0.5] });
      }
    });
  }
}

/**
 * Moldura em volta de um vão em arco. Entra um pouco no vão para a face interna dela não
 * disputar o mesmo plano com a da parede.
 */
export function molduraVao(lote, mat, cor, vao, mola, faixa, espessura) {
  const entra = 0.03;
  lote.geo(mat, cor, F.molduraArco(vao / 2 - entra, faixa + entra, espessura), 0, mola, 0);
  for (const s of [-1, 1]) lote.caixa(mat, cor, s * (vao / 2 + (faixa - entra) / 2), mola / 2, 0, faixa + entra, mola, espessura);
}

/** Arcada: parede com vão em arco e moldura. */
export function arcada(k, x, y, z, giro, { largura, altura, espessura = 0.8, vao, mola, mat = k.m.arenito, cor = CORES.pedra, moldura = CORES.pedraClara, matMoldura = k.m.arenito, solido = true }) {
  const { lote, col } = k;
  lote.em(x, y, z, giro, () => {
    lote.geo(mat, cor, F.paredeArco(largura, altura, espessura, vao, mola));
    molduraVao(lote, matMoldura, moldura, vao, mola, 0.3, espessura + 0.16);
  });
  if (!solido) return;
  const c = Math.cos(giro);
  const s = Math.sin(giro);
  const pilar = (largura - vao) / 2;
  for (const lado of [-1, 1]) {
    const d = lado * (vao / 2 + pilar / 2);
    col.caixa(x + c * d, y + altura / 2, z - s * d, pilar, altura, espessura, giro);
  }
  const topoArco = mola + vao / 2;
  if (altura > topoArco) col.caixa(x, y + (altura + topoArco) / 2, z, vao, altura - topoArco, espessura, giro);
}

/** Escada de pedra que sobe para o norte, com rampa de colisão. */
export function escada(k, { x, z, y0, y1 }, { mat = k.m.arenito, cor = CORES.pedra, base = 0 } = {}) {
  const { lote, col } = k;
  const [x0, x1] = x;
  const [z0, z1] = z;
  const n = Math.round((y1 - y0) / 0.2);
  const dy = (y1 - y0) / n;
  const dz = (z1 - z0) / n;
  lote.bloco(mat, cor, x0, base, z0, x1, y0, z1);
  for (let i = 0; i < n; i += 1) {
    const zs = z1 - i * dz;
    const topo = y0 + (i + 0.5) * dy;
    lote.bloco(mat, i % 2 ? cor : CORES.pedraClara, x0, y0, zs - dz, x1, topo, zs, { oclusao: 0.4 });
  }
  col.rampa(x0, x1, z0, z1, y0, y1, base);
}

/** Balaustrada reta entre dois pontos. */
export function balaustrada(k, a, b, y, { mat = k.m.marmore, cor = CORES.marmore, solido = true } = {}) {
  const { lote, col } = k;
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const comp = Math.hypot(dx, dz);
  const giro = Math.atan2(-dz, dx);
  const cx = (a[0] + b[0]) / 2;
  const cz = (a[1] + b[1]) / 2;
  lote.em(cx, y, cz, giro, () => {
    lote.caixa(mat, cor, 0, 0.1, 0, comp, 0.2, 0.35);
    lote.caixa(mat, cor, 0, 0.92, 0, comp, 0.14, 0.4);
    const n = Math.max(2, Math.floor(comp / 0.35));
    for (let i = 0; i < n; i += 1) lote.geo(mat, cor, F.balaustre(), -comp / 2 + (comp / n) * (i + 0.5), 0.2, 0);
  });
  if (solido) col.caixa(cx, y + 0.5, cz, comp, 1, 0.35, giro);
}
