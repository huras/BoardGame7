import { criarFbm, criarRuidoPeriodico } from "../../../mapas/fuga-palacio/materiais/ruido.js";
import { criarSorteio, limitar, suave } from "../../comum/ruido.js";
import { criarCelulas, criarSuperficie } from "../../comum/texturas.js";

/** Ruído esticado ao longo de v, azulejável. `fu` precisa ser múltiplo de `fv`. */
function fibras(semente, fu, fv) {
  const r = criarRuidoPeriodico(semente, fu);
  const k = fu / fv;
  // Para fechar em v, mistura o ruído com ele mesmo deslocado de um período.
  return (u, v) => {
    const a = r(u * fu, (v * fu) / k), b = r(u * fu, ((v - 1) * fu) / k);
    return a + (b - a) * v;
  };
}

/** Madeira gasta: veios longos, rachaduras e manchas. */
export function criarTexturaMadeira(lado) {
  const a = fibras(3, 32, 4), b = fibras(4, 128, 8), c = fibras(5, 16, 2), w = criarFbm(6, 4, 4);
  return criarSuperficie((u, v, s) => {
    const d = (w(u, v) - 0.5) * 0.06;
    const veio = a(u + d, v) * 0.55 + b(u + d, v) * 0.45;
    const racha = 1 - suave(0.0, 0.035, Math.abs(c(u + d, v) - 0.5));
    s.h = limitar(0.25 + veio * 0.7 - racha * 0.5, 0, 1);
    s.c = limitar(0.7 + (veio - 0.5) * 0.9 + (w(u, v) - 0.5) * 1.1 - racha * 0.3, 0, 1);
    s.r = 0.8 + (1 - veio) * 0.15;
  }, lado, 5);
}

/** Feixes de palha correndo em v. */
export function criarTexturaPalha(lado) {
  const a = fibras(11, 128, 4), b = fibras(12, 256, 8), c = fibras(13, 16, 4), w = criarFbm(14, 4, 3);
  return criarSuperficie((u, v, s) => {
    const d = (w(u, v) - 0.5) * 0.03;
    const f = a(u + d, v) * 0.6 + b(u + d, v) * 0.4;
    s.h = limitar((f - 0.5) * 1.8 + 0.5, 0, 1);
    s.c = limitar(0.35 + s.h * 0.6 + (c(u, v) - 0.5) * 0.6, 0, 1);
    s.r = 0.85;
  }, lado, 6);
}

/** Parede de juncos verticais amarrados. */
export function criarTexturaJunco(lado) {
  const r = criarSorteio(21);
  const n = 40;
  const tons = Array.from({ length: n }, () => r());
  const nos = Array.from({ length: n }, () => r());
  const fino = fibras(22, 128, 8), w = criarFbm(23, 4, 3);
  return criarSuperficie((u, v, s) => {
    const x = ((u + (w(u, v) - 0.5) * 0.05 + 1) % 1) * n;
    const i = Math.floor(x) % n, fx = x - Math.floor(x);
    const bojo = Math.sin(fx * Math.PI);
    const no = ((v * 3 + nos[i]) % 1) < 0.025 ? 1 : 0;
    const f = fino(u, v);
    s.h = limitar(Math.sqrt(bojo) * 0.5 + f * 0.4 + no * 0.05, 0, 1);
    s.c = limitar((0.5 + 0.25 * Math.sqrt(bojo)) * (0.8 + tons[i] * 0.35) * (0.7 + f * 0.6) * (0.6 + w(u, v) * 0.8) - no * 0.1, 0, 1);
    s.r = 0.8;
  }, lado, 5);
}

/** Terra batida com grãos e pequenas rachaduras. */
export function criarTexturaTerra(lado) {
  const a = criarFbm(31, 4, 5), b = criarFbm(32, 24, 3), cel = criarCelulas(33, 48), cel2 = criarCelulas(34, 9);
  const contraste = (x) => (x - 0.5) * 2.4;
  return criarSuperficie((u, v, s) => {
    const w = a(u, v), g = contraste(b(u, v)), m = contraste(w);
    const c = cel(u, v);
    const grao = c.id > 0.6 ? 1 - suave(0.1, 0.45, c.d1) : 0;
    const tomGrao = (c.id - 0.8) * 4;
    const c2 = cel2((u + w * 0.15) % 1, (v + w * 0.15) % 1);
    const fenda = (1 - suave(0, 0.05, c2.d2 - c2.d1)) * suave(0.0, 0.3, m);
    s.h = limitar(0.45 + m * 0.4 + g * 0.4 + grao * 0.3 - fenda * 0.25, 0, 1);
    s.c = limitar(0.55 + m * 0.3 + g * 0.4 + grao * tomGrao * 0.3 - fenda * 0.25, 0, 1);
    s.r = 0.95;
  }, lado, 4);
}
