import { SALAO } from "../layout/layout-ginasio.js";

/** Paleta e referenciais usados pelas seções do ginásio. */

export const COR = {
  parede: 0xd9dde2,
  paredeAlta: 0xcfd5dc,
  pilar: 0xc4cad2,
  fachada: 0xc9c2b6,
  fachadaBase: 0x8d8a86,
  concreto: 0x9a9ea4,
  degrau: 0xa7abb1,
  testeira: 0xe2e4e6,
  aco: 0x4d5968,
  acoClaro: 0x7d8896,
  grade: 0x2c3440,
  caixilho: 0x56606c,
  banco: 0xa8433a,
  madeiraEscura: 0x8a6a50,
  forro: 0xb9bec4,
  telhado: 0x6d7680,
  time: 0x23406e,
  timeB: 0xc9a23a,
};

/** Fachadas: origem no meio da face interna, +Z para dentro e `sinal` convertendo a coordenada da planta em X local. */
export const FACHADAS = {
  oeste: { x: -SALAO.x, z: 0, giro: Math.PI / 2, meia: SALAO.z, sinal: -1, eixo: "z" },
  leste: { x: SALAO.x, z: 0, giro: -Math.PI / 2, meia: SALAO.z, sinal: 1, eixo: "z" },
  norte: { x: 0, z: -SALAO.z, giro: 0, meia: SALAO.x, sinal: 1, eixo: "x" },
  sul: { x: 0, z: SALAO.z, giro: Math.PI, meia: SALAO.x, sinal: -1, eixo: "x" },
};

export function naFachada(kit, id, fn) {
  const f = FACHADAS[id];
  const u = (c) => c * f.sinal;
  const faixa = ([a, b]) => (f.sinal > 0 ? [a, b] : [-b, -a]);
  return kit.em(f.x, 0, f.z, f.giro, () => fn({ ...f, u, faixa }));
}

export const noLado = (kit, L, fn) => kit.em(L.origem[0], 0, L.origem[1], L.giro, fn);
