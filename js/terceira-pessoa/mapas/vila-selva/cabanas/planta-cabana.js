/**
 * Planta de uma cabana, sem Three.js. As medidas são locais: a frente, com a porta e a escada,
 * olha para +Z e o piso da terra fica em y = 0.
 */
import { criarSorteio, misturar } from "../../../menus/comum/ruido.js";

export const ACESSO = {
  degrau: 0.2,
  degraus: 4,
  piso: 0.32,
  escada: 1.5,
  porta: 1.4,
  alturaPorta: 2.2,
  parede: 0.14,
};

const PORTES = {
  grande: { largura: [6.4, 6.8], fundo: [5.2, 5.5], porte: 1 },
  media: { largura: [5.9, 6.2], fundo: [4.9, 5.1], porte: 0.5 },
  pequena: { largura: [5.5, 5.8], fundo: [4.7, 4.9], porte: 0 },
};

/** Medidas de uma cabana a partir da semente. */
export function criarPlantaCabana({ id, porte = "media", semente, mobiliar = 0 }) {
  const s = criarSorteio(semente);
  const P = PORTES[porte];
  const largura = misturar(...P.largura, s());
  const fundo = misturar(...P.fundo, s());
  const casa = { x: largura / 2, z: fundo / 2 };
  const pisoY = ACESSO.degrau * ACESSO.degraus;
  const parede = 2.6;
  const topoParede = pisoY + parede;
  const plataforma = { x: casa.x + 0.75 + s() * 0.2, z0: -casa.z - 0.35, z1: casa.z + 1.45 + s() * 0.25 };
  const porta = { x: (s() - 0.5) * (largura - 4.2), largura: ACESSO.porta, altura: ACESSO.alturaPorta };
  const escada = {
    x: porta.x,
    largura: ACESSO.escada,
    z0: plataforma.z1,
    z1: plataforma.z1 + ACESSO.piso * (ACESSO.degraus - 1),
  };
  const beiral = 1.05;
  const telhado = {
    x: casa.x + beiral,
    z: casa.z + beiral,
    beiralY: topoParede - 0.12,
    cume: topoParede + misturar(2.4, 3.0, s()) + P.porte * 0.2,
  };
  telhado.meiaCumeeira = telhado.x * misturar(0.42, 0.55, s());

  const janelaL = 0.9;
  const yJ0 = pisoY + 1.05;
  const yJ1 = pisoY + 1.75;
  const paredes = [
    { id: "frente", eixo: "z", sinal: 1, meia: casa.x, vaos: [{ tipo: "porta", c: porta.x, l: porta.largura, y0: pisoY, y1: pisoY + porta.altura }] },
    { id: "fundo", eixo: "z", sinal: -1, meia: casa.x, vaos: [{ tipo: "janela", c: 0, l: janelaL, y0: yJ0, y1: yJ1 }] },
    { id: "direita", eixo: "x", sinal: 1, meia: casa.z, vaos: [{ tipo: "janela", c: 0.7, l: janelaL, y0: yJ0, y1: yJ1 }] },
    { id: "esquerda", eixo: "x", sinal: -1, meia: casa.z, vaos: [{ tipo: "janela", c: 0.7, l: janelaL, y0: yJ0, y1: yJ1 }] },
  ];
  /* Janela da frente do lado oposto ao da porta. */
  const ladoJanela = porta.x > 0 ? -1 : 1;
  paredes[0].vaos.push({ tipo: "janela", c: ladoJanela * (casa.x - 1.15), l: 0.75, y0: yJ0, y1: yJ1 });

  const moveis = mobiliar === 0 ? salaDeDormir(casa) : mobiliar === 1 ? salaDeTrabalho(casa) : despensa(casa);
  const lampiao = moveis.find((m) => m.tipo === "mesa");

  return {
    id,
    porte,
    semente,
    casa,
    pisoY,
    parede,
    topoParede,
    plataforma,
    porta,
    escada,
    telhado,
    paredes,
    moveis,
    lampiao: { x: lampiao.x, y: pisoY + 0.75, z: lampiao.z },
    desgaste: s(),
    tom: s(),
  };
}

/** Móveis encostados no fundo e nos cantos, deixando o meio e a entrada livres. */
const movel = (tipo, x, z, mx, mz, altura, colide = true) => ({ tipo, x, z, mx, mz, altura, colide });

function salaDeDormir({ x, z }) {
  return [
    movel("cama", -x + 0.75, -z + 1.35, 0.55, 1.05, 0.4),
    movel("esteira", 0.2, -z + 1.05, 0.5, 0.9, 0.03, false),
    movel("mesa", x - 0.75, -z + 0.75, 0.45, 0.4, 0.55),
    movel("banco", x - 1.6, -z + 0.95, 0.2, 0.2, 0.32),
    movel("prateleira", x - 0.3, -0.75, 0.2, 0.6, 1.4),
    movel("pote", -x + 0.45, 0.05, 0.22, 0.22, 0.6),
    movel("cesto", -x + 1.0, 0.1, 0.25, 0.25, 0.35),
    movel("rolo", -0.95, -z + 0.4, 0.35, 0.18, 0.3),
    movel("ervas", 0, -z + 0.25, 0, 0, 0, false),
  ];
}

function salaDeTrabalho({ x, z }) {
  return [
    movel("mesa", 0, -z + 0.7, 0.8, 0.4, 0.55),
    movel("banco", -1.25, -z + 0.9, 0.2, 0.2, 0.32),
    movel("banco", 1.25, -z + 0.9, 0.2, 0.2, 0.32),
    movel("prateleira", -x + 0.3, -z + 1.2, 0.2, 0.8, 1.4),
    movel("esteira", x - 0.8, -z + 1.2, 0.5, 0.9, 0.03, false),
    movel("pote", -x + 0.45, -0.15, 0.22, 0.22, 0.6),
    movel("pote", -x + 1.0, -0.2, 0.2, 0.2, 0.5),
    movel("cesto", x - 0.45, -0.1, 0.25, 0.25, 0.35),
    movel("ervas", -1.6, -z + 0.25, 0, 0, 0, false),
  ];
}

function despensa({ x, z }) {
  return [
    movel("prateleira", -x + 0.3, -z + 1.2, 0.2, 0.85, 1.4),
    movel("prateleira", x - 0.3, -z + 1.2, 0.2, 0.85, 1.4),
    movel("mesa", -0.9, -z + 0.6, 0.45, 0.35, 0.55),
    movel("pote", 0.4, -z + 0.45, 0.22, 0.22, 0.6),
    movel("pote", 1.0, -z + 0.45, 0.2, 0.2, 0.5),
    movel("pote", 0.7, -z + 1.0, 0.2, 0.2, 0.45),
    movel("cesto", x - 0.5, -0.1, 0.28, 0.28, 0.4),
    movel("cesto", -x + 0.5, -0.1, 0.28, 0.28, 0.4),
    movel("rolo", -0.9, -0.9, 0.4, 0.2, 0.35),
    movel("esteira", 0.6, -0.8, 0.45, 0.7, 0.03, false),
    movel("ervas", 1.5, -z + 0.25, 0, 0, 0, false),
  ];
}

/** Caixas de colisão locais: { c: [x, y, z], m: [meia largura, meia altura, meio fundo] }. */
export function caixasDaCabana(p) {
  const caixas = [];
  const caixa = (x0, x1, y0, y1, z0, z1, tipo = "casa") => caixas.push({
    tipo,
    c: [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2],
    m: [(x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2],
  });
  const { plataforma: pl, escada: e, casa, pisoY } = p;
  caixa(-pl.x, pl.x, -0.5, pisoY, pl.z0, pl.z1, "piso");
  for (let i = 1; i < ACESSO.degraus; i += 1) {
    const k = ACESSO.degraus - i;
    const z0 = e.z0 + (k - 1) * ACESSO.piso;
    caixa(e.x - e.largura / 2, e.x + e.largura / 2, -0.5, i * ACESSO.degrau, z0, z0 + ACESSO.piso, "escada");
  }
  const t = ACESSO.parede / 2;
  for (const pd of p.paredes) {
    const fixo = pd.sinal * (pd.eixo === "z" ? casa.z : casa.x);
    const meia = pd.meia + (pd.eixo === "z" ? t : -t);
    const vaos = [...pd.vaos].sort((a, b) => a.c - b.c);
    const trecho = (a, b, y0, y1) => {
      if (b - a < 0.01 || y1 - y0 < 0.01) return;
      if (pd.eixo === "z") caixa(a, b, y0, y1, fixo - t, fixo + t, "parede");
      else caixa(fixo - t, fixo + t, y0, y1, a, b, "parede");
    };
    let cursor = -meia;
    for (const v of vaos) {
      trecho(cursor, v.c - v.l / 2, pisoY, p.topoParede);
      trecho(v.c - v.l / 2, v.c + v.l / 2, pisoY, v.y0);
      trecho(v.c - v.l / 2, v.c + v.l / 2, v.y1, p.topoParede);
      cursor = v.c + v.l / 2;
    }
    trecho(cursor, meia, pisoY, p.topoParede);
  }
  /* Forro fino que fecha o cômodo por cima e segura a câmera. */
  caixa(-casa.x, casa.x, p.topoParede + 0.05, p.topoParede + 0.2, -casa.z, casa.z, "forro");
  for (const g of guardaCorpos(p)) {
    const [a, b] = [g.a, g.b];
    const r = 0.06;
    caixa(Math.min(a[0], b[0]) - r, Math.max(a[0], b[0]) + r, pisoY, pisoY + 1.0, Math.min(a[1], b[1]) - r, Math.max(a[1], b[1]) + r, "grade");
  }
  for (const m of p.moveis) {
    if (m.colide) caixa(m.x - m.mx, m.x + m.mx, pisoY, pisoY + Math.max(m.altura, 0.5), m.z - m.mz, m.z + m.mz, "movel");
  }
  return caixas;
}

/** Trechos do guarda-corpo da varanda, com o vão da escada. */
export function guardaCorpos(p) {
  const pl = p.plataforma;
  const x = pl.x - 0.08;
  const z = pl.z1 - 0.08;
  const zTras = pl.z0 + 0.1;
  const e = p.escada;
  return [
    { a: [-x, z], b: [e.x - e.largura / 2 - 0.06, z] },
    { a: [e.x + e.largura / 2 + 0.06, z], b: [x, z] },
    { a: [-x, zTras], b: [-x, z] },
    { a: [x, zTras], b: [x, z] },
  ];
}

/** Altura da superfície do telhado num ponto local. */
export function alturaTelhado(p, x, z) {
  const t = p.telhado;
  const tz = Math.abs(z) / t.z;
  const tx = Math.max(0, Math.abs(x) - t.meiaCumeeira) / (t.x - t.meiaCumeeira);
  const k = Math.min(1, Math.max(tx, tz));
  return t.cume + (t.beiralY - t.cume) * k;
}

/** Retângulo ocupado pela cabana no plano local. */
export function limitesDaCabana(p) {
  return {
    x0: -Math.max(p.plataforma.x, p.telhado.x),
    x1: Math.max(p.plataforma.x, p.telhado.x),
    z0: -p.telhado.z,
    z1: p.escada.z1,
  };
}

/** Do espaço local da cabana para o mundo. */
export function paraMundo(c, x, z, saida = [0, 0]) {
  const cos = Math.cos(c.giro);
  const sin = Math.sin(c.giro);
  saida[0] = c.x + x * cos + z * sin;
  saida[1] = c.z - x * sin + z * cos;
  return saida;
}

/** Do mundo para o espaço local da cabana. */
export function paraLocal(c, x, z, saida = [0, 0]) {
  const cos = Math.cos(c.giro);
  const sin = Math.sin(c.giro);
  const dx = x - c.x;
  const dz = z - c.z;
  saida[0] = dx * cos - dz * sin;
  saida[1] = dx * sin + dz * cos;
  return saida;
}
