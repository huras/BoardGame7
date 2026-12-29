/**
 * Equipe que acompanha o jogador.
 */
import { obterPersonagem } from "./personagens.js";

let membrosIds = [];

export function definirEquipe(ids = []) {
  membrosIds = (ids || [])
    .map((id) => String(id))
    .filter((id) => obterPersonagem(id));
  return listarEquipe();
}

export function limparEquipe() {
  membrosIds = [];
  return [];
}

export function listarEquipe() {
  return membrosIds
    .map((id) => obterPersonagem(id))
    .filter(Boolean);
}

export function temEquipe() {
  return membrosIds.length > 0;
}

export function serializarEquipe() {
  return membrosIds.slice();
}

export function restaurarEquipe(ids = []) {
  return definirEquipe(Array.isArray(ids) ? ids : []);
}

export function adicionarMembroEquipe(personagemId) {
  const id = String(personagemId || "");
  if (!id || !obterPersonagem(id) || membrosIds.includes(id)) {
    return listarEquipe();
  }
  membrosIds = [...membrosIds, id];
  return listarEquipe();
}
