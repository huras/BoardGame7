import { vizinhasDaCasa } from "./grade-deslocada.js";
import { criarGerador } from "../../vitrine-tabuleiro/nucleo/aleatorio.js";
import { sementeComSal } from "./ruido.js";

const SAL_VARIANTES = 6;

/**
 * Sorteia a imagem de cada casa dentro do seu bioma, evitando repetir a imagem
 * de vizinhas já sorteadas (as de índice menor, visitadas antes).
 * `catalogo` é o Map id do bioma -> { imagens }. Retorna, por casa, o índice da
 * imagem na lista do bioma, ou -1 quando o bioma não tem nenhuma (provisório).
 */
export function sortearVariantes(grade, biomaPorCasa, catalogo, semente) {
  const gerador = criarGerador(sementeComSal(semente, SAL_VARIANTES));
  const variante = new Int16Array(grade.total).fill(-1);

  for (let casa = 0; casa < grade.total; casa += 1) {
    const { imagens } = catalogo.get(biomaPorCasa[casa]);
    if (imagens.length === 0) continue;

    const proibidas = new Set();
    for (const vizinha of vizinhasDaCasa(grade, casa)) {
      if (vizinha >= casa || biomaPorCasa[vizinha] !== biomaPorCasa[casa]) continue;
      proibidas.add(variante[vizinha]);
    }

    const livres = [];
    for (let i = 0; i < imagens.length; i += 1) if (!proibidas.has(i)) livres.push(i);
    const opcoes = livres.length > 0 ? livres : imagens.map((_, i) => i);
    variante[casa] = opcoes[Math.floor(gerador() * opcoes.length)];
  }
  return variante;
}
