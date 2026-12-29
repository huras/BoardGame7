/**
 * Ferramentas de cena do laboratório.
 * @typedef {"pose" | "osso" | "peca"} IdFerramenta
 */

/**
 * @typedef {Object} DefFerramenta
 * @property {IdFerramenta} id
 * @property {string} rotulo
 * @property {string} atalho
 * @property {string} dica
 * @property {string} cursor
 * @property {string} cursorHover
 * @property {boolean} exigeGuias
 * @property {boolean} usaIk
 */

/** @type {readonly DefFerramenta[]} */
export const FERRAMENTAS = Object.freeze([
  {
    id: "pose",
    rotulo: "Pose",
    atalho: "1",
    dica: "Ossos = pose · raiz = corpo · vazio = pan · seios = física",
    cursor: "grab",
    cursorHover: "grab",
    exigeGuias: true,
    usaIk: true,
  },
  {
    id: "osso",
    rotulo: "Osso",
    atalho: "2",
    dica: "Arraste o pivô · arte fica no lugar",
    cursor: "default",
    cursorHover: "grab",
    exigeGuias: true,
    usaIk: false,
  },
  {
    id: "peca",
    rotulo: "Peça",
    atalho: "3",
    dica: "Arraste a peça · move sprite + joint",
    cursor: "default",
    cursorHover: "move",
    exigeGuias: true,
    usaIk: false,
  },
]);

/** @type {Map<IdFerramenta, DefFerramenta>} */
export const MAPA_FERRAMENTAS = new Map(FERRAMENTAS.map((f) => [f.id, f]));

/** @param {string} id @returns {id is IdFerramenta} */
export function ehFerramenta(id) {
  return MAPA_FERRAMENTAS.has(/** @type {IdFerramenta} */ (id));
}
