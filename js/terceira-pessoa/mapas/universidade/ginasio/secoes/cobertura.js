import { recortarVaos } from "../../comum/kit/medidas.js";
import { CLARABOIAS, EIXOS_Z, LUMINARIAS, SALAO, alturaTelhado } from "../layout/layout-ginasio.js";
import { COR } from "./comum.js";

const BEIRAL_FORA = 0.9;
/** Altura do banzo inferior das treliças. */
export const banzoInferior = (x) => alturaTelhado(x) - 1.5 + 0.5 * (Math.abs(x) / SALAO.x);

/** Placa inclinada acompanhando uma água do telhado. */
function agua(kit, mat, x0, x1, z0, z1, dy0, dy1, cor) {
  kit.prisma(mat, [[x0, alturaTelhado(x0) + dy0], [x1, alturaTelhado(x1) + dy0], [x1, alturaTelhado(x1) + dy1], [x0, alturaTelhado(x0) + dy1]], "z", z0, z1, { cor, girarUv: true });
}

/** Telhado de duas águas, treliças, terças, claraboias e luminárias. */
export function montarCobertura(kit) {
  kit.zona("cobertura");
  const X = SALAO.x + SALAO.parede + BEIRAL_FORA;
  const Z = SALAO.z + SALAO.parede + BEIRAL_FORA;
  const vaos = CLARABOIAS.map((c) => ({ u: c.x, v: c.z }));
  for (const lado of [[-X, 0], [0, X]]) {
    for (const t of recortarVaos(lado, [-Z, Z], vaos)) {
      agua(kit, "telha", t.u[0], t.u[1], t.v[0], t.v[1], 0, 0.12, COR.forro);
      agua(kit, "telha", t.u[0], t.u[1], t.v[0], t.v[1], 0.12, 0.3, COR.telhado);
    }
  }
  kit.bloco("aco", -0.5, SALAO.cumeeira + 0.2, -Z, 0.5, SALAO.cumeeira + 0.4, Z, { cor: COR.telhado, chanfro: 0.05 });
  for (const s of [-1, 1]) {
    const y = alturaTelhado(X);
    kit.bloco("aco", s * X - 0.15, y - 0.15, -Z, s * X + 0.15, y + 0.3, Z, { cor: COR.aco });
  }
  kit.colisor(-X, SALAO.cumeeira, -Z, X, SALAO.cumeeira + 0.5, Z, "parede");

  for (const c of CLARABOIAS) {
    const [x0, x1] = c.x, [z0, z1] = c.z;
    agua(kit, "vidro", x0, x1, z0, z1, 0.2, 0.22, 0xffffff);
    for (const x of [x0, x1]) kit.bloco("aco", x - 0.06, alturaTelhado(x) - 0.1, z0, x + 0.06, alturaTelhado(x) + 0.4, z1, { cor: COR.acoClaro });
    for (let i = 0; i <= 3; i += 1) {
      const z = z0 + ((z1 - z0) * i) / 3;
      const e = i === 0 || i === 3 ? 0.2 : 0.05;
      agua(kit, "aco", x0, x1, z - 0.04, z + 0.04, 0.15 - e, 0.2 + e, COR.acoClaro);
    }
  }

  /* Treliças. */
  const N = 16;
  const xs = Array.from({ length: N + 1 }, (_, i) => -SALAO.x + (i * 2 * SALAO.x) / N);
  const sup = (x, z) => [x, alturaTelhado(x) - 0.3, z];
  const inf = (x, z) => [x, banzoInferior(x), z];
  const o = { cor: COR.aco };
  for (const z of EIXOS_Z.slice(1, -1)) {
    for (const [a, b] of [[-SALAO.x, 0], [0, SALAO.x]]) {
      kit.perfilI("aco", sup(a, z), sup(b, z), 0.3, 0.36, o);
      kit.perfilI("aco", inf(a, z), inf(b, z), 0.26, 0.26, o);
    }
    for (let i = 1; i < N; i += 1) kit.barra("aco", inf(xs[i], z), sup(xs[i], z), 0.1, 0.1, o);
    for (let i = 0; i < N; i += 1) {
      const [a, b] = i < N / 2 ? [xs[i], xs[i + 1]] : [xs[i + 1], xs[i]];
      kit.barra("aco", sup(a, z), inf(b, z), 0.08, 0.1, o);
    }
    for (const s of [-1, 1]) {
      /* Consolo de apoio da treliça no pilar. */
      kit.bloco("aco", s * (SALAO.x - 0.6), banzoInferior(SALAO.x) - 0.5, z - 0.2, s * (SALAO.x - 0.3), banzoInferior(SALAO.x) + 0.1, z + 0.2, o);
    }
  }
  /* Terças e contraventamentos. */
  for (let i = 0; i <= N; i += 1) {
    const x = Math.max(-SALAO.x + 0.2, Math.min(SALAO.x - 0.2, xs[i]));
    if (CLARABOIAS.some((c) => x > c.x[0] - 0.1 && x < c.x[1] + 0.1)) continue;
    const y = alturaTelhado(x) - 0.1;
    kit.bloco("aco", x - 0.06, y - 0.1, -SALAO.z, x + 0.06, y + 0.1, SALAO.z, { cor: COR.acoClaro });
  }
  for (const x of [-15, -5, 5, 15]) kit.haste("aco", [x, banzoInferior(x), -SALAO.z], [x, banzoInferior(x), SALAO.z], 0.05, o);
  for (const [za, zb] of [[EIXOS_Z[0], EIXOS_Z[1]], [EIXOS_Z[EIXOS_Z.length - 2], EIXOS_Z[EIXOS_Z.length - 1]]]) {
    for (const [a, b] of [[-20, -12.5], [-7.5, 0], [0, 7.5], [12.5, 20]]) {
      const p = (x, z) => [x, alturaTelhado(x) - 0.25, z];
      kit.haste("aco", p(a, za), p(b, zb), 0.02, { ...o, lados: 5 });
      kit.haste("aco", p(b, za), p(a, zb), 0.02, { ...o, lados: 5 });
    }
  }

  /* Luminárias pendentes. */
  kit.prototipo("luminaria", () => {
    kit.cilindro("aco", 0, 0.32, 0, 0.14, 0.2, { cor: COR.aco, lados: 12 });
    kit.cilindro("aco", 0, 0.12, 0, 0.42, 0.26, { cor: 0x3b4450, topo: 0.16, lados: 20, tampas: false });
    kit.cilindro("brilho", 0, 0.03, 0, 0.38, 0.03, { cor: 0xfff1dc, lados: 20 });
  });
  for (const [x, y, z] of LUMINARIAS) {
    kit.instancia("luminaria", x, y, z);
    kit.haste("aco", [x, y + 0.4, z], [x, alturaTelhado(x), z], 0.012, { ...o, lados: 4, tampas: false });
  }
}
