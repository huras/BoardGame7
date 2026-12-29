/**
 * Decisões do rival (puras): para onde andar e qual atributo subir.
 */

/** Pesos do destino. Presa vencível > objeto > tile vazio (compra) > carta forte. */
const PESO = Object.freeze({
  presaVencivel: 4,
  objeto: 3,
  objetoSemEspaco: 1,
  compra: 2,
  cartaForte: 0.5,
  cartaForteFerido: 0.1,
});
/** Presa conta como vencível até STR do rival + esta folga. */
const FOLGA_PRESA = 1;
/** Abaixo desta fração de HP o rival foge de cartas fortes. */
const FRACAO_FERIDO = 0.5;
/** HP mínimo (fração) para preferir +STR ao subir de nível. */
const FRACAO_PREFERE_STR = 0.6;
/** Desempate aleatório: menor que a menor diferença entre pesos. */
const RUIDO = 0.05;

/**
 * @param {{
 *   rotas: { destino: number, caminho: number[] }[],
 *   rival: { str: number, hp: number, hpMax: number, objetos?: object[] },
 *   strRival: number,
 *   cartaEm: (idCasa: number) => ({ tipo?: string, str?: number | null } | null),
 *   bloqueadas: Set<number>,
 *   limiteObjetos: number,
 *   aleatorio?: () => number,
 * }} opcoes
 * @returns {{ destino: number, caminho: number[] } | null}
 */
export function escolherDestinoRival({
  rotas,
  rival,
  strRival,
  cartaEm,
  bloqueadas,
  limiteObjetos,
  aleatorio = Math.random,
}) {
  const ferido = rival.hp / Math.max(1, rival.hpMax) < FRACAO_FERIDO;
  const temEspaco = (rival.objetos?.length ?? 0) < limiteObjetos;
  const origem = rotas[0]?.caminho[0];

  let melhor = null;
  let melhorPeso = -Infinity;
  for (const rota of rotas) {
    if (rota.destino === origem || bloqueadas.has(rota.destino)) continue;
    const carta = cartaEm(rota.destino);
    let peso;
    if (!carta) peso = PESO.compra;
    else if (carta.tipo === "objeto") peso = temEspaco ? PESO.objeto : PESO.objetoSemEspaco;
    else if ((carta.str ?? 0) <= strRival + FOLGA_PRESA) {
      peso = PESO.presaVencivel + Math.min(3, strRival - (carta.str ?? 0)) * 0.1;
    } else peso = ferido ? PESO.cartaForteFerido : PESO.cartaForte;
    peso += aleatorio() * RUIDO;
    if (peso > melhorPeso) {
      melhorPeso = peso;
      melhor = rota;
    }
  }
  return melhor;
}

/**
 * Level up do rival: +STR enquanto saudável, +HP quando ferido.
 * @param {{ hp: number, hpMax: number }} rival
 * @returns {"hp" | "str"}
 */
export function escolherAtributoRival(rival) {
  return rival.hp / Math.max(1, rival.hpMax) >= FRACAO_PREFERE_STR ? "str" : "hp";
}
