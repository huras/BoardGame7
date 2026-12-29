/** Modos de pose da mulher (tronco / coluna). */
export const MODOS_POSE_MULHER = [
  {
    id: "idle",
    nome: "Parada",
    descricao: "Pose bind sem balanço.",
  },
  {
    id: "provocacao",
    nome: "Provocação",
    descricao: "Balanço de tease sem precisar de contato (dificulta inserir).",
  },
  {
    id: "reacaoEstocada",
    nome: "Reação à estocada",
    descricao: "Empurrão só com pau alinhado e no alcance da buceta.",
  },
  {
    id: "encontroBunda",
    nome: "Encontro de bunda",
    descricao: "Quadril busca o pau (ass tackle).",
  },
];

export function obterModoPosePorId(id) {
  return MODOS_POSE_MULHER.find((m) => m.id === id) || MODOS_POSE_MULHER[0];
}

export function obterModoPosePadrao() {
  return MODOS_POSE_MULHER[0];
}
