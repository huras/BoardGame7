/** Distribuição da vegetação pelo cânion, sem Three.js. */
import { criarRuido, criarSorteio, misturar, suave } from "../../../menus/comum/ruido.js";
import { CANION, CHEGADA, CHECKPOINTS, MARGENS, MOEDAS, PONTE, alturaTerreno, avancoParede, bordaEm, distanciaDasTrilhas, foraDaArea, pontoParede } from "../layout/layout-ponte.js";

const manchas = criarRuido(5150);

const LIVRES = [
  ...MOEDAS.map((m) => [m.posicao[0], m.posicao[2], 1.4]),
  ...CHECKPOINTS.map((c) => [c.posicao[0], c.posicao[2], 2]),
  [CHEGADA.posicao[0], CHEGADA.posicao[2], 3],
  [0, PONTE.z0 + 1.5, 4.5],
  [0, PONTE.z1 - 1.5, 4.5],
];

function livre(x, z, folga) {
  for (const [lx, lz, r] of LIVRES) if (Math.hypot(x - lx, z - lz) < r + folga) return false;
  return true;
}

/** Ponto sorteado sobre o topo de uma margem. */
function noTopo(s, margem, alcanceX, fundo, desde = 1) {
  const x = misturar(-alcanceX, alcanceX, s());
  const z = bordaEm(x, margem.lado) + margem.lado * (desde + s() * fundo);
  return [x, alturaTerreno(x, z), z];
}

/**
 * @returns {Record<string, { x: number, y: number, z: number, giro: number, escala: number, tom: number, inclina?: number }[]>}
 */
export function espalharVegetacao(semente = 2024) {
  const s = criarSorteio(semente);
  const r = { arvores: [], palmeiras: [], samambaias: [], largas: [], cipos: [], moitas: [], capim: [], distantes: [] };
  const item = (x, y, z, escala, extra = {}) => ({ x, y, z, giro: s() * Math.PI * 2, escala, tom: s(), ...extra });

  for (const margem of Object.values(MARGENS)) {
    const lx = margem.x[1];
    /* Árvores: ralas na área caminhável e fechadas em volta. */
    for (let i = 0; i < 900 && r.arvores.length < (margem.lado > 0 ? 150 : 270); i += 1) {
      const [x, y, z] = noTopo(s, margem, lx + 45, margem.fundo + 40, 2.5);
      const fora = foraDaArea(x, z);
      const densidade = fora > 0 ? 0.9 : 0.12 + 0.2 * (manchas(x * 0.08, z * 0.08) + 0.5);
      if (s() > densidade) continue;
      if (distanciaDasTrilhas(x, z) < 4 || !livre(x, z, 2.5)) continue;
      if (Math.abs(x) < 7 && Math.abs(z) < CANION.vao + 12) continue;
      if (r.arvores.some((a) => Math.hypot(a.x - x, a.z - z) < 4.5)) continue;
      r.arvores.push(item(x, y, z, 0.75 + s() * 0.6));
    }
    for (let i = 0; i < 300; i += 1) {
      const [x, y, z] = noTopo(s, margem, lx + 20, margem.fundo + 15, 1.5);
      if (s() > 0.3 || distanciaDasTrilhas(x, z) < 3 || !livre(x, z, 1.5)) continue;
      if (Math.abs(x) < 6 && Math.abs(z) < CANION.vao + 10) continue;
      r.palmeiras.push(item(x, y, z, 0.7 + s() * 0.6));
    }
    for (let i = 0; i < 1400; i += 1) {
      const [x, y, z] = noTopo(s, margem, lx + 8, margem.fundo + 8, 0.4);
      const d = distanciaDasTrilhas(x, z);
      if (d < 1.7 || !livre(x, z, 0.4)) continue;
      const m = manchas(x * 0.15 + 7, z * 0.15);
      if (s() > 0.45 + m * 0.8) continue;
      if (m > 0.15) r.largas.push(item(x, y, z, 0.7 + s() * 0.7));
      else r.samambaias.push(item(x, y, z, 0.6 + s() * 0.8));
    }
    for (let i = 0; i < 2600; i += 1) {
      const [x, y, z] = noTopo(s, margem, lx, margem.fundo, 0.3);
      if (distanciaDasTrilhas(x, z) < 1.1) continue;
      r.capim.push(item(x, y, z, 0.7 + s() * 0.8));
    }
    /* Sub-bosque fechando a mata em volta da área caminhável. */
    for (let i = 0; i < 700; i += 1) {
      const [x, y, z] = noTopo(s, margem, lx + 35, margem.fundo + 30, 1.5);
      const fora = foraDaArea(x, z);
      if (fora <= 0 && (s() > 0.12 || distanciaDasTrilhas(x, z) < 5 || !livre(x, z, 2.5))) continue;
      if (Math.abs(x) < 6 && Math.abs(z) < CANION.vao + 10) continue;
      r.moitas.push(item(x, y - 0.2, z, fora > 0 ? 0.9 + s() * 1.1 : 0.5 + s() * 0.4));
    }
    /* Moitas na beirada e na parede do cânion. */
    for (let i = 0; i < 220; i += 1) {
      const x = (s() < 0.5 ? -1 : 1) * (3 + s() ** 1.6 * 150);
      const z = bordaEm(x, margem.lado) + margem.lado * (0.1 + s() * 0.8);
      if (Math.abs(x) < 3.5 || !livre(x, z, 1.5)) continue;
      const dentro = foraDaArea(x, z) <= 0;
      if (dentro && s() > 0.4) continue;
      r.moitas.push(item(x, alturaTerreno(x, z) - 0.4, z, dentro ? 0.4 + s() * 0.3 : 0.6 + s() * 0.9));
    }
    for (let i = 0; i < 520; i += 1) {
      const x = (s() < 0.5 ? -1 : 1) * (s() ** 1.5 * 170);
      const y = -3 - s() ** 1.3 * 60;
      if (manchas(x * 0.05, y * 0.05 + margem.lado * 10) < -0.1) continue;
      if (Math.abs(x) < 6 && y > -9) continue;
      const [px, py, pz] = pontoParede(x, y, margem.lado);
      const topo = alturaTerreno(x, bordaEm(x, margem.lado));
      const ajuste = topo * (1 - suave(0, 8, -y));
      r.moitas.push(item(px, Math.min(topo - 0.5, py + ajuste), pz - margem.lado * 0.3, 0.8 + s() * 1.4));
    }
    /* Cipós caindo da beirada, à frente dos ressaltos da parede. */
    for (let i = 0; i < 90; i += 1) {
      const x = (s() < 0.5 ? -1 : 1) * (3 + s() ** 1.4 * 90);
      const z = bordaEm(x, margem.lado);
      const escala = 0.8 + s() * 1.2;
      let avanco = 0;
      for (let k = 1; k <= 5; k += 1) avanco = Math.max(avanco, avancoParede(x, -k * escala, margem.lado));
      r.cipos.push(item(x, alturaTerreno(x, z) + 0.15, z - margem.lado * (avanco * 0.7 + 0.3), escala));
    }
    /* Mata distante. */
    for (let i = 0; i < 700; i += 1) {
      const x = misturar(-CANION.extensao, CANION.extensao, s());
      const z = bordaEm(x, margem.lado) + margem.lado * (2 + s() ** 1.5 * 200);
      if (foraDaArea(x, z) < 40) continue;
      r.distantes.push(item(x, alturaTerreno(x, z) - 0.5, z, 0.8 + s() * 0.7));
    }
  }
  return r;
}

/** Pendura cipós nos galhos das árvores próximas. */
export function pendurarCipos(arvores, galhos, semente = 77) {
  const s = criarSorteio(semente);
  const cipos = [];
  for (const a of arvores) {
    if (foraDaArea(a.x, a.z) > 6 || s() > 0.7) continue;
    const c = Math.cos(a.giro);
    const sn = Math.sin(a.giro);
    for (const g of galhos.slice(1, 4)) {
      if (s() > 0.6) continue;
      const k = 0.6 + s() * 0.3;
      const lx = g[0] * k * a.escala;
      const lz = g[2] * k * a.escala;
      cipos.push({
        x: a.x + lx * c + lz * sn,
        y: a.y + (g[1] - 1.2) * a.escala,
        z: a.z - lx * sn + lz * c,
        giro: s() * Math.PI * 2,
        escala: 0.8 + s() * 0.5,
        tom: s(),
      });
    }
  }
  return cipos;
}
