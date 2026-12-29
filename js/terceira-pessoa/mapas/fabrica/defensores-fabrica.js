import { criarCampoInimigos } from "../../inimigos/campo-inimigos.js";
import { assarNavegacao } from "../../inimigos/navegacao/assar-navegacao.js";
import { LIMITES } from "./layout-fabrica.js";
import { EXTENSAO_LAB, SALAS_LAB, pisoEm as pisoDaSala } from "./laboratorio/layout-laboratorio.js";

const OESTE = -Math.PI / 2;
const LESTE = Math.PI / 2;
const NORTE = Math.PI;
const SUL = 0;

/**
 * Esquadrão que defende a fábrica: duas no salão (uma de guarda no portão oeste, uma rondando a
 * arena), duas na fundição (bombsite A), duas na pintura (bombsite B) e uma segurando o corredor
 * leste. Quem vem do pátio (TR) encontra a primeira linha no salão e as outras ouvem o tiroteio.
 *
 * Desligadas (`armadilha`): Pratas largadas no chão que levantam pelas costas de quem passa.
 * Duas na fábrica (caída da linha de montagem no salão e ao lado das bancadas da pintura) e
 * duas no caminho do subsolo (serviço logo depois da porta 1 e quina do patamar). O `rumo` delas
 * é para onde os pés apontam deitada (a frente de quando senta).
 *
 * Postos e rotas são encaixados na célula livre mais próxima da grade ao montar.
 */
export const DEFENSORAS_FABRICA = [
  { posto: { x: -12, z: 0, rumo: OESTE } },
  { posto: { x: 4, z: 8, rumo: OESTE }, rota: [{ x: -12, z: 7, espera: 2.5 }, { x: 12, z: 7, espera: 2.5 }, { x: 12, z: 2, espera: 1.5 }] },
  { posto: { x: 8, z: -27, rumo: OESTE } },
  { posto: { x: 18, z: -24, rumo: OESTE }, rota: [{ x: -2, z: -23, espera: 2 }, { x: 22, z: -23, espera: 2 }, { x: 22, z: -33, espera: 1.5 }] },
  { posto: { x: -10, z: 30, rumo: OESTE } },
  { posto: { x: -4, z: 20, rumo: NORTE }, rota: [{ x: -20, z: 20, espera: 2 }, { x: 2, z: 20, espera: 2 }, { x: 2, z: 32, espera: 2 }] },
  { posto: { x: 25, z: 0, rumo: OESTE } },
  { armadilha: true, posto: { x: 6, z: -2.3, rumo: SUL } },
  { armadilha: true, posto: { x: -15.5, z: 32.5, rumo: LESTE } },
  { armadilha: true, posto: { x: 54, z: 1, rumo: OESTE } },
  { armadilha: true, posto: { x: 77.5, z: 6, rumo: NORTE } },
];

/** Reforços entram pelo lado CT: sala de controle e os dois corredores dela. */
export const RENASCER_FABRICA = [
  { x: 40, z: 0, rumo: OESTE },
  { x: 33, z: -20, rumo: NORTE },
  { x: 33, z: 18, rumo: SUL },
];

/**
 * Onde o jogador começa e renasce: canto norte do pátio, fora da linha do portão oeste (o spawn TR
 * fica de frente para o portão e a guarda do salão o veria de cara).
 */
export const ENTRADA_JOGADOR = { x: -40, z: -22, rumo: Math.PI / 2 };

/** A grade cobre a fábrica e o laboratório (subsolo e rampas entram pelo piso de cada célula). */
const LIMITES_NAVEGACAO = {
  x: [Math.min(LIMITES.x[0], EXTENSAO_LAB.x[0]), Math.max(LIMITES.x[1], EXTENSAO_LAB.x[1])],
  z: [Math.min(LIMITES.z[0], EXTENSAO_LAB.z[0]), Math.max(LIMITES.z[1], EXTENSAO_LAB.z[1])],
};

/** Folga do vão da porta nas células fechadas enquanto trancada (m, além da largura e da folha). */
const FOLGA_VAO = { lateral: 0.3, profundidade: 0.55 };

/**
 * Assa a navegação (depois de todos os colisores e props) e cria o campo das defensoras; devolve
 * também a entrada do jogador encaixada numa célula livre e o sincronizador das portas.
 * @param {{
 *   fisica: Awaited<ReturnType<typeof import("../../fisica-personagem.js").criarFisicaPersonagem>>,
 *   efeitos: ReturnType<typeof import("../../efeitos-mundo.js").criarEfeitosMundo>,
 *   jogador: ReturnType<typeof import("../../jogador/jogador-combate.js").criarJogadorCombate>,
 *   animacao: import("../../inimigos/corpo/corpo-inimigo.js").AnimacaoCompartilhada,
 *   salaEm: (x: number, z: number) => object | null,
 *   portas?: ReturnType<typeof import("./laboratorio/porta-seguranca.js").criarPortaSeguranca>[],
 *   impactarCenario: (acerto: object) => void,
 *   dificuldade: string,
 * }} opcoes
 */
export function criarDefensorasFabrica({ fisica, efeitos, jogador, animacao, salaEm, portas = [], impactarCenario, dificuldade }) {
  const pisoEm = (x, z) => {
    if (salaEm(x, z) !== null) return 0;
    for (const s of SALAS_LAB) {
      if (x >= s.x[0] && x < s.x[1] && z >= s.z[0] && z < s.z[1]) return pisoDaSala(s, x);
    }
    return null;
  };

  // Assa com as folhas fora: o vão de cada porta entra na grade e a região do subsolo fica ligada.
  for (const porta of portas) porta.definirFantasma(true);
  const navegacao = assarNavegacao(fisica, { limites: LIMITES_NAVEGACAO, pisoEm });
  for (const porta of portas) porta.definirFantasma(false);
  const { grade } = navegacao;

  const vaos = portas.map((porta) => {
    const meiaLargura = porta.largura / 2 + FOLGA_VAO.lateral;
    const { profundidade } = FOLGA_VAO;
    const cos = Math.abs(Math.cos(porta.giro));
    const sen = Math.abs(Math.sin(porta.giro));
    const ex = cos * meiaLargura + sen * profundidade;
    const ez = sen * meiaLargura + cos * profundidade;
    const [cx, , cz] = porta.centro;
    const celulas = grade.celulasDaCaixa(cx - ex, cx + ex, cz - ez, cz + ez).filter((i) => grade.livre(i));
    return { porta, celulas, fechado: null };
  });

  /** Vão fechado na grade enquanto a porta estiver trancada; abre quando o painel é invadido. */
  function sincronizarPortas() {
    for (const v of vaos) {
      const fechado = v.porta.trancada;
      if (fechado === v.fechado) continue;
      v.fechado = fechado;
      grade.definirBloqueio(v.celulas, fechado);
    }
  }
  sincronizarPortas();

  const c = { x: 0, z: 0 };
  const encaixar = (p) => {
    const i = grade.celulaLivreMaisProxima(p.x, p.z, 4);
    if (i < 0) return { ...p, y: pisoEm(p.x, p.z) ?? 0 };
    grade.centro(i, c);
    return { ...p, x: c.x, y: grade.pisoDe(i), z: c.z };
  };
  const defensoras = DEFENSORAS_FABRICA.map((d) => ({
    ...(d.armadilha ? { armadilha: true } : null),
    posto: encaixar(d.posto),
    rota: d.rota ? d.rota.map(encaixar) : null,
  }));
  const renascer = RENASCER_FABRICA.map(encaixar);
  const campo = criarCampoInimigos({
    fisica,
    efeitos,
    jogador,
    animacao,
    navegacao,
    definicoes: { defensoras, renascer },
    impactarCenario,
    dificuldade,
  });

  // Quem abre porta liberada além do jogador: inimigas de pé e acordadas (lista reaproveitada).
  const corposPortas = [];
  function corposQueAbrem() {
    corposPortas.length = 0;
    for (const inimiga of campo.inimigas) {
      if (inimiga.vivo && !inimiga.adormecida) corposPortas.push(inimiga.capsula.posicao);
    }
    return corposPortas;
  }

  return { campo, entradaJogador: encaixar(ENTRADA_JOGADOR), sincronizarPortas, corposQueAbrem };
}
