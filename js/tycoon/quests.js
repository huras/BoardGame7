/** Quests disponíveis após sede Nv1 */

export const QUESTS_GUILDA = Object.freeze([
  Object.freeze({
    id: "patrulha-estrada",
    titulo: "Patrulha na estrada",
    descricao: "Espantar bandidos da rota de carvão.",
    ouro: 18,
    notoriedade: 2,
    custoEnergia: 2,
  }),
  Object.freeze({
    id: "escolta-trigo",
    titulo: "Escolta de trigo",
    descricao: "Levar sacas até o armazém do vale.",
    ouro: 14,
    notoriedade: 1,
    custoEnergia: 1,
  }),
  Object.freeze({
    id: "ratoeira-porao",
    titulo: "Ratos no porão",
    descricao: "O padeiro jura que não é só rato.",
    ouro: 22,
    notoriedade: 3,
    custoEnergia: 2,
  }),
]);

export function listarQuestsDisponiveis(estado) {
  if (!estado?.flags?.sedeAberta) return [];
  return QUESTS_GUILDA.filter((q) => !estado.questsFeitas.includes(q.id));
}

export function obterQuest(id) {
  return QUESTS_GUILDA.find((q) => q.id === id) || null;
}
