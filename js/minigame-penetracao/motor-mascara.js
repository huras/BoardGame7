import { grausParaRadianos } from "./utilitarios.js";
import { normalizarMascara } from "./dados-presets-mascara.js";

/**
 * Resolve os círculos no espaço de design a partir da raiz da máscara.
 * @param {object} mascaraBruta
 * @param {{ ignorarAtiva?: boolean }} [opts] — guias/editor usam ignorarAtiva
 * @returns {{ x: number, y: number, raio: number }[]}
 */
export function obterCirculosMascara(mascaraBruta, opts = {}) {
  const m = normalizarMascara(mascaraBruta);
  if (!m.ativa && !opts.ignorarAtiva) return [];

  if (m.presetId === "doisCirculos") {
    const ang = grausParaRadianos(m.rotacaoGraus);
    const hx = Math.cos(ang) * (m.distancia * 0.5);
    const hy = Math.sin(ang) * (m.distancia * 0.5);
    return [
      { x: m.x - hx, y: m.y - hy, raio: m.raioA },
      { x: m.x + hx, y: m.y + hy, raio: m.raioB },
    ];
  }

  return [{ x: m.x, y: m.y, raio: m.raio }];
}

/** Hit-test: raiz ou qualquer círculo (mesmo desativada, para editar). */
export function pontoPertoDaMascara(px, py, mascaraBruta, folga = 10) {
  const m = normalizarMascara(mascaraBruta);
  const dx = px - m.x;
  const dy = py - m.y;
  if (dx * dx + dy * dy <= (18 + folga) * (18 + folga)) return true;

  for (const c of obterCirculosMascara(m, { ignorarAtiva: true })) {
    const ex = px - c.x;
    const ey = py - c.y;
    const r = c.raio + folga;
    if (ex * ex + ey * ey <= r * r) return true;
  }
  return false;
}
