import { ENCAIXES, ITENS } from "./itens.js";

export const TAMANHO_MOCHILA = 18;

/**
 * Equipamento e mochila de um personagem. Começa com todas as `pecas` do corpo vestidas.
 * @param {Record<string, (vestida: boolean) => void>} [pecas] mostra ou esconde cada item no corpo
 * @param {{ naMochila?: string[] }} [opcoes] ids que nascem na mochila, sem vestir
 */
export function criarInventario(pecas = {}, { naMochila = [] } = {}) {
  /** @type {Record<string, string | null>} */
  const equipados = Object.fromEntries(Object.keys(ENCAIXES).map((encaixe) => [encaixe, null]));
  /** @type {(string | null)[]} */
  const mochila = Array(TAMANHO_MOCHILA).fill(null);
  const guardar = new Set(naMochila);

  const usados = new Set();
  for (const id of Object.keys(pecas)) {
    const item = ITENS[id];
    if (!item) continue;
    usados.add(item.encaixe);
    if (guardar.has(id) || equipados[item.encaixe]) {
      mochila[mochila.indexOf(null)] = id;
      pecas[id](false);
    } else {
      equipados[item.encaixe] = id;
    }
  }

  /** Tira o item do encaixe e guarda na mochila (no lugar pedido, se estiver livre). */
  function desequipar(encaixe, lugar = -1) {
    const id = equipados[encaixe];
    if (!id) return false;
    const destino = lugar >= 0 && !mochila[lugar] ? lugar : mochila.indexOf(null);
    if (destino < 0) return false;
    mochila[destino] = id;
    equipados[encaixe] = null;
    pecas[id]?.(false);
    return true;
  }

  /** Veste o item da mochila; o que estava no encaixe vai para o lugar dele. */
  function equipar(lugar) {
    const id = mochila[lugar];
    if (!id) return false;
    const { encaixe } = ITENS[id];
    const anterior = equipados[encaixe];
    mochila[lugar] = anterior;
    equipados[encaixe] = id;
    if (anterior) pecas[anterior]?.(false);
    pecas[id]?.(true);
    return true;
  }

  /** Troca dois lugares da mochila. */
  function mover(de, para) {
    if (de === para || !mochila[de]) return false;
    [mochila[de], mochila[para]] = [mochila[para], mochila[de]];
    return true;
  }

  /** Encaixes mostrados para este personagem: quem usa os extras vê só os seus. */
  const temExtras = [...usados].some((e) => ENCAIXES[e].extra);
  const encaixes = new Set(Object.keys(ENCAIXES).filter((e) => (temExtras ? usados.has(e) : !ENCAIXES[e].extra)));

  return {
    encaixes,
    equipados,
    mochila,
    equipar,
    desequipar,
    mover,
    get vazio() {
      return !Object.values(equipados).some(Boolean) && !mochila.some(Boolean);
    },
  };
}
