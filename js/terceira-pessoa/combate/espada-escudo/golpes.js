/** Combo em pé: slash, slash cruzado, ataque alto, estocada. */
export const COMBO_ESPADA = ["slash", "slash-3", "slash-4", "ataque-4"];
export const COMBO_AGACHADO = ["slash-agachado"];
export const JANELA_COMBO = 0.42;
export const ALCANCE_ESPADA = 2.15;
export const ALCANCE_CHUTE = 1.85;
export const ESPERA_GUARDAR = 5.5;

export function golpeDe(agachado, combo) {
  const lista = agachado ? COMBO_AGACHADO : COMBO_ESPADA;
  return lista[combo % lista.length];
}

export function instanteImpacto(info, nome) {
  const dados = info?.[nome] ?? info?.[`espada-${nome}`];
  if (!dados) return 0.4;
  return (dados.impacto ?? 0.42) * dados.duracao;
}

export function podeEncadear(tempo, impacto, duracao) {
  return tempo >= impacto && tempo < duracao;
}
