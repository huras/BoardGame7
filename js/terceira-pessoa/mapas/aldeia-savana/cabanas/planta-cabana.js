/**
 * Planta de uma cabana redonda, sem Three.js. A porta olha para +Z e o chão fica em y = 0.
 */
import { criarSorteio, misturar } from "../../../menus/comum/ruido.js";

export const ACESSO = {
  porta: 1.5,
  alturaPorta: 2.15,
  parede: 0.16,
  degrau: 0.12,
};

const PORTES = {
  grande: { raio: [3.35, 3.55], parede: [2.55, 2.7] },
  media: { raio: [3.05, 3.25], parede: [2.45, 2.55] },
  pequena: { raio: [2.75, 2.95], parede: [2.35, 2.45] },
};

/** Medidas de uma cabana a partir da semente. */
export function criarPlantaCabana({ id, porte = "media", semente, mobiliar = 0 }) {
  const s = criarSorteio(semente);
  const P = PORTES[porte];
  const raio = misturar(...P.raio, s());
  const parede = misturar(...P.parede, s());
  const beiral = 0.85 + s() * 0.15;
  const cume = parede + 2.85 + s() * 0.3;
  const porta = { largura: ACESSO.porta, altura: ACESSO.alturaPorta, angulo: 0 };
  const postes = [
    { x: -1.15, z: raio + 0.08, altura: parede + 0.35 },
    { x: 1.15, z: raio + 0.08, altura: parede + 0.35 },
  ];
  const moveis = [
    { tipo: "cama", x: -raio * 0.42, z: -raio * 0.35, largura: 1.5, fundo: 0.85 },
    { tipo: "esteira", x: raio * 0.35, z: -raio * 0.4, largura: 1.1, fundo: 0.7 },
    { tipo: "cesto", x: -raio * 0.45, z: raio * 0.15, raio: 0.28 },
    { tipo: "pote", x: raio * 0.42, z: raio * 0.05, raio: 0.22 },
    { tipo: "fogo", x: 0.15, z: -0.15, raio: 0.42 },
  ];
  if (mobiliar === 1) moveis.push({ tipo: "banco", x: raio * 0.2, z: raio * 0.35, largura: 0.7, fundo: 0.32 });
  if (mobiliar === 2) moveis[0].x *= -1;
  return {
    id,
    porte,
    raio,
    parede,
    beiral,
    raioTelhado: raio + beiral,
    cume,
    porta,
    postes,
    moveis,
    degrau: ACESSO.degrau,
  };
}

export function paraMundo(c, x, z) {
  const cos = Math.cos(c.giro);
  const sin = Math.sin(c.giro);
  return [c.x + x * cos + z * sin, c.z - x * sin + z * cos];
}

export function paraLocal(c, x, z, saida = [0, 0]) {
  const dx = x - c.x;
  const dz = z - c.z;
  const cos = Math.cos(c.giro);
  const sin = Math.sin(c.giro);
  saida[0] = dx * cos - dz * sin;
  saida[1] = dx * sin + dz * cos;
  return saida;
}

/** Caixas de colisão locais: paredes em segmentos, postes, telhado e móveis grandes. */
export function caixasDaCabana(p) {
  const caixas = [];
  const n = 14;
  const meiaPorta = Math.asin(Math.min(0.95, (p.porta.largura / 2) / p.raio));
  for (let i = 0; i < n; i += 1) {
    const a0 = (i / n) * Math.PI * 2;
    const a1 = ((i + 1) / n) * Math.PI * 2;
    const meio = (a0 + a1) / 2;
    const frente = Math.atan2(Math.sin(meio), Math.cos(meio));
    if (Math.abs(frente) < meiaPorta + 0.08) continue;
    const largura = p.raio * (a1 - a0) * 1.05;
    caixas.push({
      c: [Math.sin(meio) * p.raio, p.parede / 2, Math.cos(meio) * p.raio],
      h: [largura / 2, p.parede / 2, p.parede / 2 + 0.02],
      giro: -meio,
    });
  }
  for (const poste of p.postes) {
    caixas.push({ c: [poste.x, poste.altura / 2, poste.z], h: [0.16, poste.altura / 2, 0.16], giro: 0 });
  }
  caixas.push({ c: [0, p.degrau / 2, p.raio + 0.35], h: [0.95, p.degrau / 2, 0.38], giro: 0 });
  for (const m of p.moveis) {
    if (m.tipo === "cama") caixas.push({ c: [m.x, 0.22, m.z], h: [m.largura / 2, 0.22, m.fundo / 2], giro: 0 });
    if (m.tipo === "banco") caixas.push({ c: [m.x, 0.18, m.z], h: [m.largura / 2, 0.18, m.fundo / 2], giro: 0 });
  }
  return caixas;
}

/** Pontos do casco do telhado, para o colisor convexo. */
export function cascoTelhado(p) {
  const pts = [0, p.cume + 0.08, 0];
  for (let i = 0; i < 10; i += 1) {
    const a = (i / 10) * Math.PI * 2;
    pts.push(Math.sin(a) * (p.raioTelhado + 0.08), p.parede - 0.18, Math.cos(a) * (p.raioTelhado + 0.08));
  }
  return pts;
}

export function limitesDaCabana(p) {
  const r = p.raioTelhado + 0.4;
  return { x0: -r, x1: r, z0: -r, z1: r + 0.8 };
}
