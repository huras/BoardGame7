/** Locais do mapa esquemático · Vale Cinza */

export const LOCAL_DEFAULT = "lote";

export const LOCAIS_VALE = Object.freeze([
  Object.freeze({
    id: "floresta",
    nome: "Floresta",
    hint: "Toras baratas. Energia por machado.",
    tipoPainel: "campo-floresta",
    pos: Object.freeze({ x: 18, y: 22 }),
  }),
  Object.freeze({
    id: "montanha",
    nome: "Montanha",
    hint: "Pedra e ferro. Lobos na pedreira.",
    tipoPainel: "campo-montanha",
    pos: Object.freeze({ x: 78, y: 18 }),
  }),
  Object.freeze({
    id: "lote",
    nome: "Lote / Sede",
    hint: "Construção da guild. Etapas em ordem.",
    tipoPainel: "lote",
    pos: Object.freeze({ x: 48, y: 48 }),
  }),
  Object.freeze({
    id: "guilda",
    nome: "Guilda",
    hint: "Quadro de missões. Abre com o Balcão.",
    tipoPainel: "guilda",
    pos: Object.freeze({ x: 68, y: 52 }),
    requerSedeAberta: true,
  }),
  Object.freeze({
    id: "mercado",
    nome: "Mercado",
    hint: "Comprar e vender madeira, pedra e ferro.",
    tipoPainel: "mercado",
    pos: Object.freeze({ x: 42, y: 78 }),
  }),
]);

export function obterLocal(id) {
  return LOCAIS_VALE.find((l) => l.id === id) || null;
}

export function localEstaBloqueado(local, estado) {
  if (!local?.requerSedeAberta) return false;
  return !estado?.flags?.sedeAberta;
}
