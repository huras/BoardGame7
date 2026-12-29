import { ACACIAS, MOITAS, alturaTerreno, espalharAcacias, espalharArbustos, margemRio } from "../../menus/savana-amanhecer/layout/layout-amanhecer.js";

export { alturaTerreno, margemRio };

export const DENSIDADE = 0.7;
/** Retângulo da área de caça, na margem de cá do rio. */
export const AREA = { x0: -175, x1: 85, z0: -280, z1: -35 };
/** Folga mínima até a água. */
export const FOLGA_AGUA = 1.5;

const PASSO = 2;
const limites = [];
for (let z = AREA.z1; z >= AREA.z0; z -= PASSO) {
  let x = AREA.x0;
  while (x < AREA.x1 && margemRio(x, z) > FOLGA_AGUA) x += 1;
  limites.push(x);
}

/** Fim da margem de cá nesta linha. */
export function limiteLeste(z) {
  const f = Math.min(limites.length - 1, Math.max(0, (AREA.z1 - z) / PASSO));
  const i = Math.floor(f);
  const a = limites[i];
  const b = limites[Math.min(limites.length - 1, i + 1)];
  return Math.min(a, b);
}

/** Linha da borda leste da área, de sul para norte. */
export function bordaLeste() {
  return limites.map((x, i) => [x, AREA.z1 - i * PASSO]);
}

export function dentroDaArea(x, z, folga = 0) {
  return x >= AREA.x0 + folga && z <= AREA.z1 - folga && z >= AREA.z0 + folga && x <= limiteLeste(z) - folga;
}

const acacias = espalharAcacias({ densidade: DENSIDADE });
export const ACACIAS_PERTO = acacias.meio;
export const ACACIAS_LONGE = acacias.longe;
export const ARBUSTOS = espalharArbustos({ densidade: DENSIDADE });

/** Troncos que bloqueiam a passagem dentro da área. */
export const TRONCOS = [
  ...ACACIAS.map((a) => ({ x: a.x, z: a.z, raio: 0.25 + a.altura * 0.025 })),
  ...MOITAS.map((a) => ({ x: a.x, z: a.z, raio: 0.2 + a.altura * 0.15 })),
  ...ACACIAS_PERTO.map((a) => ({ x: a.x, z: a.z, raio: 0.25 + a.altura * 0.025 })),
].filter((t) => dentroDaArea(t.x, t.z, -1));

/** Chão seco, dentro da área e longe dos troncos. */
export function chaoLivre(x, z, folga = 2) {
  if (!dentroDaArea(x, z, folga) || margemRio(x, z) < FOLGA_AGUA + folga) return false;
  for (const t of TRONCOS) if ((t.x - x) ** 2 + (t.z - z) ** 2 < (t.raio + folga) ** 2) return false;
  return true;
}

/** Centros dos bandos. */
export const BANDOS = [
  { x: -40, z: -115 },
  { x: -105, z: -105 },
  { x: -55, z: -205 },
  { x: -125, z: -185 },
  { x: -85, z: -255 },
];

export const PONTO_INICIAL = [-55, alturaTerreno(-55, -48), -48];
export const RUMO_INICIAL = Math.atan2(BANDOS[0].x - PONTO_INICIAL[0], BANDOS[0].z - PONTO_INICIAL[2]);
