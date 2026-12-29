/** Relevo distante em volta da aldeia: colinas suaves e serras no horizonte, sem Three.js. */
import { criarRuido, criarSorteio, misturar, suave } from "../../../menus/comum/ruido.js";
import { alturaTerreno, foraDaArea } from "../layout/layout-aldeia.js";

const ruido = criarRuido(7311);

/** Meia largura do chão quadrado e raio externo do relevo distante. */
export const BORDA_CHAO = 230;
export const RAIO_HORIZONTE = 1240;
export const INICIO_SERRAS = 560;

/* [rumo em graus (0 = norte, 90 = leste), distância, raio, altura, alongamento lateral] */
const MACICOS = [
  [-24, 860, 190, 118, 1.15],
  [-8, 1060, 200, 82, 1.8],
  [8, 1020, 210, 100, 1.7],
  [22, 980, 220, 112, 1.6],
  [38, 820, 230, 122, 1.7],
  [62, 900, 220, 92, 1.8],
  [95, 960, 230, 96, 1.8],
  [135, 900, 210, 80, 1.9],
  [172, 980, 240, 92, 1.8],
  [210, 900, 210, 78, 1.9],
  [248, 970, 230, 98, 1.7],
  [285, 900, 220, 84, 1.9],
  [312, 1000, 220, 90, 1.8],
].map(([graus, dist, raio, altura, alonga]) => {
  const a = (graus * Math.PI) / 180;
  const dx = Math.sin(a);
  const dz = -Math.cos(a);
  return { x: dx * dist, z: dz * dist, dx, dz, raio, altura, alonga };
});

/** Quanto o relevo distante sobe acima do chão comum. */
export function elevacaoHorizonte(x, z) {
  const r = Math.hypot(x, z);
  const quadrado = Math.max(Math.abs(x), Math.abs(z)) - BORDA_CHAO;
  if (quadrado <= 0) return 0;

  const colinas = suave(20, 260, quadrado) * (5 + 16 * suave(-0.35, 0.45, ruido.fbm(x * 0.0045, z * 0.0045, 3)));
  const entra = suave(INICIO_SERRAS, INICIO_SERRAS + 200, r);
  if (entra <= 0) return colinas;

  const crista = ruido.cristas(x * 0.007, z * 0.007, 3);
  const detalhe = 0.55 + 0.85 * crista;
  let serra = 0;
  for (const m of MACICOS) {
    const ox = x - m.x;
    const oz = z - m.z;
    const fundo = ox * m.dx + oz * m.dz;
    const lado = (ox * -m.dz + oz * m.dx) / m.alonga;
    const d = Math.hypot(fundo, lado) / m.raio;
    if (d >= 1) continue;
    serra = Math.max(serra, m.altura * (1 - d ** 1.3) ** 1.6 * misturar(detalhe, 1, 0.3));
  }
  const cordilheira = suave(700, 1080, r) * (26 + 40 * suave(-0.3, 0.4, ruido.fbm(x * 0.0022 + 40, z * 0.0022, 2)));
  const contraforte = suave(600, 760, r) * (1 - suave(820, 980, r)) * 34 * suave(0.35, 0.85, crista);
  return colinas + entra * 0.8 * (Math.max(serra, cordilheira * detalhe) + contraforte * 0.6);
}

export function alturaHorizonte(x, z) {
  return alturaTerreno(x, z) + elevacaoHorizonte(x, z);
}

/** Árvores simples espalhadas pelo campo entre a aldeia e as serras. */
export function espalharArvoresDistantes(quantidade = 1000, semente = 515) {
  const s = criarSorteio(semente);
  const lista = [];
  let tentativas = 0;
  while (lista.length < quantidade && tentativas < quantidade * 8) {
    tentativas += 1;
    const a = s() * Math.PI * 2;
    const r = 170 + 540 * s() ** 0.7;
    const x = Math.sin(a) * r;
    const z = -Math.cos(a) * r;
    if (foraDaArea(x, z) < 110) continue;
    if (ruido(x * 0.02 + 90, z * 0.02) < -0.12 + s() * 0.3) continue;
    lista.push({ x, y: alturaHorizonte(x, z), z, escala: misturar(0.7, 1.5, s()), giro: s() * 6.28, tom: s() });
  }
  return lista;
}
