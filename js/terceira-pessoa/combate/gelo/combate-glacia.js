import { criarCombateCorpoACorpo } from "../corpo-a-corpo/combate-corpo-a-corpo.js";
import { criarCombateGelo } from "./combate-gelo.js";

/**
 * Combate da Glacia: poderes de gelo, ou corpo a corpo enquanto o mapa bloquear os poderes.
 * @param {Parameters<typeof criarCombateGelo>[0] & { bloqueado?: () => boolean }} opcoes
 */
export function criarCombateGlacia({ bloqueado = () => false, ...opcoes }) {
  let semPoderes = null;
  let atual = null;

  function escolher() {
    const b = !!bloqueado();
    if (b === semPoderes) return atual;
    atual?.liberar();
    semPoderes = b;
    atual = b ? criarCombateCorpoACorpo(opcoes) : criarCombateGelo(opcoes);
    return atual;
  }
  escolher();

  return {
    decidir: (dt, e) => escolher().decidir(dt, e),
    posAnimacao: (dt) => atual.posAnimacao(dt),
    atualizar: (dt, contexto) => atual.atualizar(dt, contexto),
    guardar: (dt) => atual.guardar(dt),
    recolher: () => atual.recolher(),
    get alvoAuto() {
      return atual.alvoAuto;
    },
    get depuracao() {
      return atual.depuracao;
    },
    liberar: () => atual.liberar(),
  };
}
