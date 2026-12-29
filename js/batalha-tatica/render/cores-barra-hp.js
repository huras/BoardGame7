/**
 * Gradientes de HP por equipe — cores bem distintas entre si.
 * @param {string} equipe
 * @param {number} pct 0..1
 * @returns {{ de: string, para: string, baixo: boolean }}
 */
export function coresBarraHp(equipe, pct) {
  const baixo = pct <= 0.35;
  if (equipe === "jogador") {
    return baixo
      ? { de: "#1f6a9c", para: "#4aa3d8", baixo }
      : { de: "#2f8fd4", para: "#8fd4ff", baixo };
  }
  if (equipe === "aliado") {
    return baixo
      ? { de: "#8a6a18", para: "#c4a038", baixo }
      : { de: "#c49a28", para: "#f2d56a", baixo };
  }
  // inimigo
  return baixo
    ? { de: "#8a2030", para: "#d04858", baixo }
    : { de: "#d43848", para: "#f07888", baixo };
}
