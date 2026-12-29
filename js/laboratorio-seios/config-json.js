/**
 * Merge / load de laboratorio-seios-config.json.
 */

import { clamparParams, criarParamsPadrao } from "./params.js";

/**
 * Mescla config exportada sobre a base (objetos aninhados por chave de nó).
 * @param {import("./params.js").ParamsLaboratorioSeios} base
 * @param {Record<string, unknown>} config
 * @param {{ pularChaves?: readonly string[] }} [opcoes]
 * @returns {import("./params.js").ParamsLaboratorioSeios}
 */
export function aplicarConfigJson(base, config, opcoes = {}) {
  if (!config || typeof config !== "object") return base;

  const pular = opcoes.pularChaves?.length
    ? new Set(opcoes.pularChaves)
    : null;

  /** @type {Record<string, unknown>} */
  const out = { ...base };

  for (const [chave, valor] of Object.entries(config)) {
    if (valor == null) continue;
    if (pular?.has(chave)) continue;
    const atual = out[chave];
    if (
      valor &&
      typeof valor === "object" &&
      !Array.isArray(valor) &&
      atual &&
      typeof atual === "object" &&
      !Array.isArray(atual)
    ) {
      out[chave] = { ...atual, ...valor };
    } else {
      out[chave] = valor;
    }
  }

  return clamparParams(/** @type {import("./params.js").ParamsLaboratorioSeios} */ (out));
}

/**
 * @param {string} url
 * @returns {Promise<import("./params.js").ParamsLaboratorioSeios>}
 */
export async function carregarConfigUrl(url) {
  const res = await fetch(`${url}?t=${Date.now()}`);
  if (!res.ok) throw new Error(`Config HTTP ${res.status}`);
  const json = await res.json();
  return aplicarConfigJson(criarParamsPadrao(), json);
}

/**
 * Arredonda números pra export limpo.
 * @param {unknown} valor
 * @returns {unknown}
 */
export function sanitizarConfigExport(valor) {
  if (typeof valor === "number") {
    if (!Number.isFinite(valor)) return 0;
    const a = Math.abs(valor);
    if (a >= 100) return Math.round(valor * 10) / 10;
    if (a >= 1) return Math.round(valor * 100) / 100;
    return Math.round(valor * 1000) / 1000;
  }
  if (Array.isArray(valor)) return valor.map(sanitizarConfigExport);
  if (valor && typeof valor === "object") {
    /** @type {Record<string, unknown>} */
    const o = {};
    for (const [k, v] of Object.entries(valor)) {
      o[k] = sanitizarConfigExport(v);
    }
    return o;
  }
  return valor;
}
