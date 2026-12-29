import { criarOlarias } from "./olarias.js";
import { criarCarrocas } from "./carrocas.js";

export { casasDaCidade } from "./olarias.js";

/**
 * Cidade das olarias em volta da torre: olarias, avenidas, pátios de
 * carga, carroças de bois e carrinhos de mão. A gente que trabalha nela
 * fica com os construtores (`trabalharNaCidade`).
 */
export function criarCidade(grupo, mats, disposaveis, uTempo) {
  const olarias = criarOlarias(grupo, mats, disposaveis, uTempo);
  const carrocas = criarCarrocas(grupo, disposaveis);
  return {
    animar(t, noite) {
      olarias.animar(t, noite);
      carrocas.animar(t);
    },
  };
}
