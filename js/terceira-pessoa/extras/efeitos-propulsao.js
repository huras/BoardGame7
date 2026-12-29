import * as THREE from "three";
import { criarPropulsores } from "./propulsores.js";

/**
 * Tranco no cabelo (m/s) e tremor da câmera na decolagem, no pouso e na partida do dash; o pouso
 * só conta acima de `pousoMinimo` (m/s de queda) e cresce com o excesso.
 */
const TRANCO = {
  decolagem: 3,
  tremorDecolagem: 0.08,
  pousoMinimo: 7,
  pousoPorExcesso: 0.35,
  tremorPorExcesso: 0.02,
  tremorMaximo: 0.3,
  dash: 3.5,
  tremorDash: 0.06,
};

/**
 * Bocal das costas: jato quase reto para trás (pouco prumo), mais longo e fino que o das botas,
 * e fumaça que fica parada no mundo, desenhando o rastro do dash.
 */
const AJUSTES_COSTAS = {
  prumo: 0.12,
  chama: { raio: 0.042, comprimentoBase: 0.1, comprimentoExtra: 0.75, cobertura: 0.6 },
  fumaca: { porSegundo: 60, velocidade: 1.4, espalhar: 0.35, heranca: 0 },
  luz: { intensidade: 6, alcance: 4, recuo: 0.25 },
};

/**
 * Efeitos de propulsão dos corpos com foguete: botas no pulo e bocal das costas no dash (chama,
 * luz, fumaça, som) e o retorno físico (tranco nas físicas secundárias e tremor da câmera).
 * Corpos sem propulsores não têm efeitos (devolve null).
 * @param {{
 *   cena: THREE.Scene,
 *   personagem: import("../personagem-jogavel.js").PersonagemJogavel,
 *   tremer: (forca: number) => void,
 * }} opcoes
 */
export function criarEfeitosPropulsao({ cena, personagem, tremer }) {
  const { propulsores } = personagem;
  if (!propulsores) return null;
  const botas = criarPropulsores(cena, { ancoras: propulsores.botas });
  const costas = propulsores.costas?.length ? criarPropulsores(cena, { ancoras: propulsores.costas, ajustes: AJUSTES_COSTAS }) : null;
  const tranco = new THREE.Vector3();
  /** @type {import("./propulsores.js").ComandoPropulsores} */
  const comandoBotas = { empuxo: 0, ignicao: false, poeira: false, engasgo: false };
  /** @type {import("./propulsores.js").ComandoPropulsores} */
  const comandoCostas = { empuxo: 0, ignicao: false };
  const velocidadeParada = new THREE.Vector3();

  return {
    /** @param {number} dt @param {ReturnType<ReturnType<typeof import("../controlador-movimento.js").criarControladorMovimento>["atualizar"]>} mov */
    atualizar(dt, mov) {
      const { eventos, empuxo } = mov.pulo;
      if (eventos.decolou) {
        tremer(TRANCO.tremorDecolagem);
        personagem.empurrar?.(tranco.set(0, -TRANCO.decolagem, 0));
      }
      if (eventos.pousou) {
        const excesso = -mov.velocidade.y - TRANCO.pousoMinimo;
        if (excesso > 0) {
          tremer(Math.min(TRANCO.tremorMaximo, excesso * TRANCO.tremorPorExcesso));
          personagem.empurrar?.(tranco.set(0, -excesso * TRANCO.pousoPorExcesso, 0));
        }
      }
      const decolagemCheia = eventos.decolou && empuxo >= 1;
      comandoBotas.empuxo = empuxo;
      comandoBotas.ignicao = decolagemCheia;
      comandoBotas.poeira = decolagemCheia;
      comandoBotas.engasgo = eventos.semCombustivel;
      botas.atualizar(dt, comandoBotas, mov.velocidade);

      const dash = mov.dash;
      if (dash?.eventos.comecou) {
        tremer(TRANCO.tremorDash);
        personagem.empurrar?.(tranco.set(-dash.dir.x * TRANCO.dash, 0, -dash.dir.z * TRANCO.dash));
      }
      if (costas) {
        comandoCostas.empuxo = dash?.empuxo ?? 0;
        comandoCostas.ignicao = !!dash?.eventos.comecou;
        costas.atualizar(dt, comandoCostas, mov.velocidade);
      }
    },
    /** Na escada e pendurada o foguete apaga: o empuxo pedido vai a zero e a chama desce. */
    apagar(dt) {
      comandoBotas.empuxo = 0;
      comandoBotas.ignicao = false;
      comandoBotas.poeira = false;
      comandoBotas.engasgo = false;
      botas.atualizar(dt, comandoBotas, velocidadeParada);
      if (costas) {
        comandoCostas.empuxo = 0;
        comandoCostas.ignicao = false;
        costas.atualizar(dt, comandoCostas, velocidadeParada);
      }
    },
    liberar() {
      botas.liberar();
      costas?.liberar();
    },
  };
}
