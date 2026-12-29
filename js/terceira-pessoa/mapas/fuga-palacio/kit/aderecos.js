import { CORES } from "../materiais/materiais-fuga.js";
import * as F from "./formas.js";

/** Adereços de cidade, obra e palácio. */

export function caixote(k, x, y, z, lado = 0.8, giro = 0, solido = true) {
  const { lote, m, col } = k;
  lote.em(x, y, z, giro, () => {
    lote.caixa(m.madeira, CORES.madeiraClara, 0, lado / 2, 0, lado, lado, lado);
    for (const s of [-1, 1]) {
      lote.caixa(m.madeira, CORES.madeiraEscura, 0, lado / 2 + s * lado * 0.42, 0, lado + 0.04, lado * 0.12, lado + 0.04);
    }
  });
  if (solido) col.caixa(x, y + lado / 2, z, lado, lado, lado, giro);
}

export function vaso(k, x, y, z, escala = 1, cor = 0xb5653a) {
  k.lote.geo(k.m.reboco, cor, F.vaso(), x, y, z, { escala });
}

export function tapete(k, x0, x1, z0, z1, y, cor = CORES.vermelho, borda = CORES.ocre) {
  const { lote, m } = k;
  const o = { oclusao: 0 };
  lote.bloco(m.tecido, borda, x0, y, z0, x1, y + 0.02, z1, o);
  lote.bloco(m.tecido, cor, x0 + 0.15, y + 0.02, z0 + 0.15, x1 - 0.15, y + 0.03, z1 - 0.15, o);
}

/** Toldo inclinado preso a uma parede, saindo para +Z local. */
export function toldoParede(k, x, y, z, giro, largura, cor) {
  const { lote, m } = k;
  lote.em(x, y, z, giro, () => {
    const faixas = Math.max(2, Math.round(largura / 0.6));
    const l = largura / faixas;
    for (let i = 0; i < faixas; i += 1) {
      lote.caixa(m.tecido, i % 2 ? 0xf2e6cc : cor, -largura / 2 + l * (i + 0.5), -0.3, 0.7, l, 0.04, 1.5, [0.4, 0, 0], { oclusao: 0.3 });
    }
    for (const s of [-1, 1]) lote.barra(m.madeira, CORES.madeiraEscura, [s * largura * 0.48, -1.3, 0], [s * largura * 0.48, -0.6, 1.35], 0.06);
  });
}

/** Palmeira. */
export function palmeira(k, x, y, z, altura = 6) {
  const { lote, m, sorteio } = k;
  const curva = (sorteio() - 0.5) * 1.2;
  let ant = [x, y, z];
  const n = 6;
  for (let i = 1; i <= n; i += 1) {
    const t = i / n;
    const p = [x + curva * t * t, y + altura * t, z];
    lote.haste(m.madeira, 0x8c6a48, ant, p, 0.2 - t * 0.06, 6);
    ant = p;
  }
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2 + sorteio();
    const dx = Math.cos(a);
    const dz = Math.sin(a);
    const meio = [ant[0] + dx * 1.3, ant[1] + 0.4, ant[2] + dz * 1.3];
    const fim = [ant[0] + dx * 2.6, ant[1] - 0.7, ant[2] + dz * 2.6];
    lote.barra(m.folha, i % 2 ? CORES.folha : CORES.folhaClara, ant, meio, 0.05, 0.5, { oclusao: 0 });
    lote.barra(m.folha, i % 2 ? CORES.folha : CORES.folhaClara, meio, fim, 0.05, 0.35, { oclusao: 0 });
  }
}

/** Bloco de pedra de obra. */
export function blocoObra(k, x, y, z, sx, sy, sz, giro = 0, solido = true) {
  const { lote, m, col } = k;
  lote.caixa(m.arenito, CORES.pedraClara, x, y + sy / 2, z, sx, sy, sz, giro);
  if (solido) col.caixa(x, y + sy / 2, z, sx, sy, sz, giro);
}

/** Andaime de madeira: estrado no topo e estrutura descendo até `base`. */
export function andaime(k, { x, z, topo }, base = 0, { solido = true, guarda = true } = {}) {
  const { lote, m, col } = k;
  const [x0, x1] = x;
  const [z0, z1] = z;
  const tabuas = Math.max(3, Math.round((x1 - x0) / 0.4));
  const l = (x1 - x0) / tabuas;
  for (let i = 0; i < tabuas; i += 1) {
    lote.bloco(m.madeira, i % 3 ? CORES.madeiraClara : CORES.madeira, x0 + i * l + 0.01, topo - 0.08, z0, x0 + (i + 1) * l - 0.01, topo, z1, { oclusao: 0.3 });
  }
  for (const zz of [z0 + 0.1, z1 - 0.1]) lote.bloco(m.madeira, CORES.madeiraEscura, x0, topo - 0.3, zz - 0.1, x1, topo - 0.08, zz + 0.1);
  const cantos = [[x0 + 0.1, z0 + 0.1], [x1 - 0.1, z0 + 0.1], [x1 - 0.1, z1 - 0.1], [x0 + 0.1, z1 - 0.1]];
  for (const [px, pz] of cantos) lote.caixa(m.madeira, CORES.madeiraEscura, px, (base + topo) / 2, pz, 0.18, topo - base, 0.18);
  for (let y = topo - 3; y > base + 0.5; y -= 3) {
    for (let i = 0; i < 4; i += 1) {
      const a = cantos[i];
      const b = cantos[(i + 1) % 4];
      lote.barra(m.madeira, CORES.madeira, [a[0], y, a[1]], [b[0], y, b[1]], 0.12);
      if (i % 2 === 1) lote.barra(m.madeira, CORES.madeira, [a[0], y, a[1]], [b[0], y + 2.8, b[1]], 0.08);
    }
  }
  if (guarda) {
    for (const px of [x0 + 0.08, x1 - 0.08]) {
      for (const pz of [z0 + 0.1, z1 - 0.1]) lote.caixa(m.madeira, CORES.madeiraEscura, px, topo + 0.5, pz, 0.1, 1, 0.1);
      lote.bloco(m.madeira, CORES.madeira, px - 0.04, topo + 0.92, z0, px + 0.04, topo + 1, z1);
      if (solido) col.bloco(px - 0.05, topo, z0, px + 0.05, topo + 1, z1);
    }
  }
  if (solido) col.bloco(x0, topo - 0.6, z0, x1, topo, z1);
}

/** Viga ou ponte de tábuas. */
export function ponte(k, { x, z, topo }, { viga = false } = {}) {
  const { lote, m, col } = k;
  const [x0, x1] = x;
  const [z0, z1] = z;
  if (viga) {
    lote.bloco(m.madeira, CORES.madeira, x0, topo - 0.5, z0, x1, topo, z1);
    for (let zz = z0 + 0.5; zz < z1; zz += 1.2) lote.bloco(m.liso, 0x3c3430, x0 - 0.02, topo - 0.52, zz, x1 + 0.02, topo + 0.01, zz + 0.08);
    col.bloco(x0, topo - 0.5, z0, x1, topo, z1);
    return;
  }
  for (let zz = z0; zz < z1 - 0.01; zz += 0.4) {
    lote.bloco(m.madeira, Math.round(zz * 2.5) % 2 ? CORES.madeiraClara : CORES.madeira, x0, topo - 0.08, zz + 0.02, x1, topo, Math.min(z1, zz + 0.38), { oclusao: 0.3 });
  }
  for (const px of [x0 + 0.15, x1 - 0.15]) lote.bloco(m.madeira, CORES.madeiraEscura, px - 0.08, topo - 0.3, z0 - 0.3, px + 0.08, topo - 0.08, z1 + 0.3);
  col.bloco(x0, topo - 0.3, z0, x1, topo, z1);
}

/** Toldo de feira que serve de apoio. */
export function toldoApoio(k, { x, z, topo }) {
  const { lote, m, col } = k;
  const [x0, x1] = x;
  const [z0, z1] = z;
  const n = 6;
  const l = (x1 - x0) / n;
  for (let i = 0; i < n; i += 1) lote.bloco(m.tecido, i % 2 ? 0xf2e6cc : CORES.turquesa, x0 + i * l, topo - 0.06, z0, x0 + (i + 1) * l, topo, z1, { oclusao: 0.2 });
  for (const [px, pz] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) lote.cilindro(m.madeira, CORES.madeiraEscura, px, topo / 2, pz, 0.09, topo, { lados: 6 });
  for (const zz of [z0, z1]) lote.bloco(m.tecido, CORES.turquesa, x0, topo - 0.4, zz - 0.02, x1, topo, zz + 0.02);
  col.bloco(x0, topo - 0.3, z0, x1, topo, z1);
}

/** Floreira com arbusto e flores. */
export function floreira(k, x, y, z, escala = 1, solido = true) {
  const { lote, m, col, sorteio } = k;
  lote.cilindro(m.marmore, CORES.marmore, x, y + 0.3 * escala, z, 0.4 * escala, 0.6 * escala, { topo: 0.55 * escala, lados: 12 });
  lote.cilindro(m.ouro, CORES.ouro, x, y + 0.6 * escala, z, 0.58 * escala, 0.08 * escala, { lados: 12 });
  for (let i = 0; i < 7; i += 1) {
    const a = (i / 7) * Math.PI * 2;
    const r = i === 0 ? 0 : 0.32 * escala;
    lote.geo(m.folha, i % 2 ? CORES.folha : CORES.folhaClara, F.esfera(1), x + Math.cos(a) * r, y + (0.95 + (i === 0 ? 0.25 : 0)) * escala, z + Math.sin(a) * r, { escala: 0.36 * escala, oclusao: 0.3 });
  }
  for (let i = 0; i < 10; i += 1) {
    const a = sorteio() * Math.PI * 2;
    const h = 0.9 + sorteio() * 0.6;
    const r = (0.62 - (h - 0.9) * 0.6) * escala;
    lote.geo(m.liso, i % 3 ? CORES.flor : 0xf3c0c8, F.esfera(0), x + Math.cos(a) * r, y + h * escala, z + Math.sin(a) * r, { escala: 0.08 * escala, oclusao: 0 });
  }
  if (solido) col.prisma(x, y, z, 0.55 * escala, 1.1 * escala, 8);
}

/** Braseiro; devolve a posição da chama. */
export function braseiro(k, x, y, z) {
  const { lote, m, col } = k;
  lote.caixa(m.marmore, CORES.marmore, x, y + 0.45, z, 0.8, 0.9, 0.8);
  lote.caixa(m.ouro, CORES.ouro, x, y + 0.93, z, 0.9, 0.08, 0.9);
  lote.cilindro(m.ouro, CORES.bronze, x, y + 1.15, z, 0.1, 0.4, { lados: 8 });
  lote.geo(m.ouro, CORES.ouro, F.bacia(), x, y + 1.3, z);
  lote.cilindro(m.brilho, 0xff8040, x, y + 1.62, z, 0.42, 0.06, { lados: 10, oclusao: 0 });
  col.caixa(x, y + 0.8, z, 0.9, 1.6, 0.9);
  return [x, y + 1.7, z];
}

/** Estátua de leão sentado sobre pedestal, olhando para +Z local. */
export function leao(k, x, y, z, giro = 0) {
  const { lote, m, col } = k;
  const c = 0xe9dcc6;
  const e = F.esfera(1);
  lote.em(x, y, z, giro, () => {
    lote.caixa(m.marmore, CORES.marmore, 0, 0.1, 0, 1.2, 0.2, 1.6);
    lote.caixa(m.marmore, CORES.marmore, 0, 0.55, 0, 1.0, 0.7, 1.4);
    lote.caixa(m.ouro, CORES.ouro, 0, 0.93, 0, 1.14, 0.08, 1.54);
    lote.em(0, 0.12, 0, 0, () => {
      for (const s of [-1, 1]) lote.geo(m.marmore, c, e, s * 0.2, 1.15, -0.25, { escala: [0.16, 0.3, 0.38] });
      lote.geo(m.marmore, c, e, 0, 1.25, -0.15, { escala: [0.26, 0.32, 0.42] });
      lote.geo(m.marmore, c, e, 0, 1.55, 0.18, { escala: [0.25, 0.45, 0.28] });
      lote.geo(m.marmore, 0xd8c7a8, F.esfera(0), 0, 2.0, 0.22, { escala: [0.36, 0.4, 0.3] });
      lote.geo(m.marmore, 0xd0bd9c, F.esfera(0), 0, 1.75, 0.3, { escala: [0.3, 0.28, 0.24] });
      lote.geo(m.marmore, c, e, 0, 2.04, 0.44, { escala: [0.19, 0.21, 0.2] });
      lote.caixa(m.marmore, c, 0, 1.96, 0.62, 0.17, 0.13, 0.14);
      lote.caixa(m.liso, 0x6a5a48, 0, 2.01, 0.7, 0.07, 0.04, 0.02);
      for (const s of [-1, 1]) {
        lote.caixa(m.liso, 0x6a5a48, s * 0.08, 2.1, 0.62, 0.04, 0.03, 0.02);
        lote.cilindro(m.marmore, c, s * 0.15, 1.15, 0.38, 0.08, 0.6, { lados: 8 });
        lote.geo(m.marmore, c, e, s * 0.15, 0.92, 0.46, { escala: [0.1, 0.07, 0.14] });
        lote.geo(m.marmore, c, e, s * 0.17, 2.3, 0.35, { escala: 0.07 });
      }
      lote.haste(m.marmore, c, [0, 1.0, -0.55], [0.35, 0.92, -0.2], 0.05);
    });
  });
  col.caixa(x, y + 1, z, 1.1, 2, 1.5, giro);
}

/** Mastro para estandarte. */
export function mastro(k, x, y, z, altura = 3.2) {
  const { lote, m } = k;
  lote.cilindro(m.madeira, CORES.madeiraEscura, x, y + altura / 2, z, 0.06, altura, { lados: 6 });
  lote.geo(m.ouro, CORES.ouro, F.esfera(0), x, y + altura + 0.08, z, { escala: 0.1 });
}
