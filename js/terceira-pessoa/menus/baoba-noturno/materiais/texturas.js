import { criarFbm } from "../../../mapas/fuga-palacio/materiais/ruido.js";
import { limitar, suave } from "../../comum/ruido.js";
import { criarCelulas, criarSuperficie } from "../../comum/texturas.js";

/** Casca do baobá: sulcos verticais profundos e retorcidos. */
export function criarTexturaCascaBaoba(lado) {
  const a = criarFbm(601, 4, 4);
  const b = criarFbm(603, 16, 3);
  const cel = criarCelulas(605, 6);
  return criarSuperficie(
    (u, v, o) => {
      const w = a(u, v);
      const c = cel((u * 3 + w * 0.15) % 1, v);
      const sulco = suave(0, 0.18, c.d2 - c.d1);
      const f = b(u, v);
      o.h = limitar(sulco * 0.6 + w * 0.25 + f * 0.2, 0, 1);
      o.c = limitar(0.35 + o.h * 0.75, 0, 1);
      o.r = 0.85 + f * 0.1;
    },
    lado,
    6,
  );
}

/** Palha dos telhados em camadas de fibras. */
export function criarTexturaPalha(lado) {
  const a = criarFbm(611, 8, 3);
  const b = criarFbm(613, 64, 2);
  return criarSuperficie(
    (u, v, o) => {
      const fibra = b(u, (v * 0.25) % 1);
      const camada = (v * 6 + a(u, v) * 0.6) % 1;
      o.h = limitar(fibra * 0.5 + camada * 0.5, 0, 1);
      o.c = limitar(0.4 + fibra * 0.5 + camada * 0.3, 0, 1);
      o.r = 0.95;
    },
    lado,
    4,
  );
}
