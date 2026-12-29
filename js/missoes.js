/**
 * Lightweight quest log for village encounter cards.
 */
const missoesAceitas = new Map();

export function aceitarMissao(quest) {
  if (!quest?.id) return null;
  if (missoesAceitas.has(quest.id)) {
    return missoesAceitas.get(quest.id);
  }
  const registro = Object.freeze({
    id: quest.id,
    titulo: quest.titulo,
    objetivo: quest.objetivo,
    status: "ativa",
  });
  missoesAceitas.set(quest.id, registro);
  return registro;
}

export function listarMissoesAtivas() {
  return [...missoesAceitas.values()].filter((m) => m.status === "ativa");
}

export function obterMissao(id) {
  return missoesAceitas.get(id) || null;
}

export function serializarMissoes() {
  return [...missoesAceitas.values()].map((missao) => ({
    id: missao.id,
    titulo: missao.titulo,
    objetivo: missao.objetivo,
    status: missao.status,
  }));
}

export function restaurarMissoes(lista = []) {
  missoesAceitas.clear();
  for (const missao of lista || []) {
    if (!missao?.id) continue;
    missoesAceitas.set(
      missao.id,
      Object.freeze({
        id: missao.id,
        titulo: missao.titulo || missao.id,
        objetivo: missao.objetivo || "",
        status: missao.status || "ativa",
      })
    );
  }
}
