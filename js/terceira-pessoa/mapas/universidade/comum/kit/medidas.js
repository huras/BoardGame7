/** Cálculos puros das peças de arquitetura, compartilhados entre visual, colisão e testes. */

export const ESPELHO_IDEAL = 0.18;
export const INCLINACAO_MAXIMA_ESCADA = (38 * Math.PI) / 180;

/**
 * Divide um retângulo [u0,u1]x[v0,v1] nos trechos cheios que sobram em volta dos vãos.
 * @param {{ u: [number, number], v: [number, number] }[]} vaos
 * @returns {{ u: [number, number], v: [number, number] }[]}
 */
export function recortarVaos(u, v, vaos) {
  const cortes = (faixa, chave) => {
    const c = new Set(faixa);
    for (const o of vaos) for (const k of o[chave]) if (k > faixa[0] + 1e-6 && k < faixa[1] - 1e-6) c.add(k);
    return [...c].sort((a, b) => a - b);
  };
  const us = cortes(u, "u");
  const vs = cortes(v, "v");
  const cheio = (i, j) => {
    const cu = (us[i] + us[i + 1]) / 2;
    const cv = (vs[j] + vs[j + 1]) / 2;
    return !vaos.some((o) => cu > o.u[0] && cu < o.u[1] && cv > o.v[0] && cv < o.v[1]);
  };
  /* Junta colunas vizinhas iguais e depois estende cada faixa na vertical. */
  const colunas = [];
  for (let i = 0; i < us.length - 1; i += 1) {
    const faixas = [];
    for (let j = 0; j < vs.length - 1; j += 1) {
      if (!cheio(i, j)) continue;
      const ult = faixas[faixas.length - 1];
      if (ult && ult[1] === vs[j]) ult[1] = vs[j + 1];
      else faixas.push([vs[j], vs[j + 1]]);
    }
    const assinatura = faixas.join(";");
    const ant = colunas[colunas.length - 1];
    if (ant && ant.assinatura === assinatura) ant.u[1] = us[i + 1];
    else colunas.push({ u: [us[i], us[i + 1]], faixas, assinatura });
  }
  return colunas.flatMap((c) => c.faixas.map((f) => ({ u: [...c.u], v: [...f] })));
}

/** Remove intervalos de uma faixa. */
export function subtrairFaixas([a, b], cortes) {
  let resto = [[a, b]];
  for (const [c0, c1] of cortes) {
    resto = resto.flatMap(([p, q]) => {
      if (c1 <= p || c0 >= q) return [[p, q]];
      const r = [];
      if (c0 > p + 1e-6) r.push([p, c0]);
      if (c1 < q - 1e-6) r.push([c1, q]);
      return r;
    });
  }
  return resto;
}

/** Dimensiona um lance de escada. */
export function medirEscada(desnivel, avanco, espelho = ESPELHO_IDEAL) {
  const degraus = Math.max(1, Math.round(desnivel / espelho));
  return { degraus, espelho: desnivel / degraus, piso: avanco / degraus, inclinacao: Math.atan2(desnivel, avanco), desnivel, avanco };
}

/** `n` posições igualmente espaçadas, centradas em cada célula da faixa. */
export function distribuir([a, b], n) {
  return Array.from({ length: n }, (_, i) => a + ((i + 0.5) / n) * (b - a));
}
