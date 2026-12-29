import { criarCanhaoBraco } from "./canhao-braco.js";
import { criarGranadaBraco } from "./granada-braco.js";
import { criarLaserBraco } from "./laser-braco.js";
import { criarMaoRecolhivel } from "./mao-recolhivel.js";
import { criarMetralhadoraBraco } from "./metralhadora-braco.js";
import { criarMissilBraco } from "./missil-braco.js";

/**
 * Braço armado: a mão e as formas de arma que saem da luva do antebraço.
 * Só uma forma fica montada por vez; a mão some enquanto qualquer uma estiver fora.
 * @param {{ antebraco: import("three").Object3D, mao: import("three").Object3D, materiais: Record<string, import("three").Material> }} opcoes
 */
export function criarBracoArmas({ antebraco, mao, materiais }) {
  const opcoes = { antebraco, materiais };
  const morfos = {
    canhao: criarCanhaoBraco(opcoes),
    missil: criarMissilBraco(opcoes),
    granada: criarGranadaBraco(opcoes),
    metralhadora: criarMetralhadoraBraco(opcoes),
    laser: criarLaserBraco(opcoes),
  };
  const lista = Object.values(morfos);
  const maoRecolhivel = criarMaoRecolhivel(mao);
  let montada = "canhao";

  /**
   * Abre a forma pedida até `progresso` e mantém as outras guardadas.
   * @param {keyof typeof morfos} id
   * @param {number} progresso 0..1
   */
  function definirForma(id, progresso) {
    montada = id;
    for (const m of lista) {
      const alvo = m.id === id ? progresso : 0;
      if (m.progresso !== alvo) m.definirProgresso(alvo);
    }
    maoRecolhivel.definir(progresso);
  }

  return {
    morfos,
    definirForma,
    get montada() {
      return montada;
    },
    atualizar(dt) {
      for (const m of lista) if (m.progresso > 0 || m.id === montada) m.atualizar(dt);
    },
    reiniciar() {
      for (const m of lista) m.reiniciar();
      maoRecolhivel.definir(0);
    },
    disposaveis: lista.flatMap((m) => m.disposaveis),
  };
}
