import { criarArmaCanhao } from "./arma-canhao.js";
import { criarArmaGranada } from "./arma-granada.js";
import { criarArmaLaser } from "./arma-laser.js";
import { criarArmaMetralhadora } from "./arma-metralhadora.js";
import { criarArmaMissil } from "./arma-missil.js";

/**
 * Serviços compartilhados que o combate entrega a cada arma.
 * @typedef {{
 *   cena: import("three").Scene,
 *   fisica: Awaited<ReturnType<typeof import("../../fisica-personagem.js").criarFisicaPersonagem>>,
 *   vfx: ReturnType<typeof import("../efeitos/vfx-armas.js").criarVfxArmas>,
 *   fumaca: ReturnType<typeof import("../efeitos/fumaca.js").criarFumaca>,
 *   tracadores: ReturnType<typeof import("../efeitos/tracadores.js").criarTracadores>,
 *   explosoes: ReturnType<typeof import("../efeitos/explosoes.js").criarExplosoes>,
 *   audio: ReturnType<typeof import("../audio/audio-armas.js").criarAudioArmas>,
 *   audioCanhao: ReturnType<typeof import("../audio/audio-canhao.js").criarAudioCanhao>,
 *   alvos: () => (ReturnType<typeof import("../../alvos/campo-alvos.js").criarCampoAlvos> | null),
 *   marcarAcerto: (tipo: "acerto" | "critico" | "ricochete") => void,
 *   coice: (recuo: number, direcao: import("three").Vector3) => void,
 *   tremer: (forca: number) => void,
 *   reprodutor: { tocarUmaVez: (nome: string) => void } | null,
 * }} ServicosArma
 *   coice: mola de recuo do braço + empurrão nas físicas secundárias
 */

/**
 * Entrada do gatilho (só a arma selecionada recebe), antes do controlador.
 * @typedef {{
 *   atirar: boolean,
 *   armado: boolean,
 *   pronto: boolean,
 *   manterArmado: (segundos: number) => void,
 * }} EntradaGatilho
 *   armado: a forma desta arma está aberta · pronto: o braço já aponta para o alvo
 */

/**
 * Quadro com a pose final e a câmera prontas (todas as armas recebem: projéteis em voo seguem).
 * @typedef {{
 *   selecionada: boolean,
 *   armado: boolean,
 *   mirando: boolean,
 *   origemCamera: import("three").Vector3,
 *   frenteCamera: import("three").Vector3,
 *   alvoCamera: import("three").Vector3,
 *   colisorCamera: object | null,
 *   autoMira: { parte: object, colisor: object } | null,
 *   direcaoDaBoca: (boca: import("three").Object3D, pos: import("three").Vector3, dir: import("three").Vector3) => void,
 * }} QuadroArma
 *   colisorCamera: o que o raio da câmera atingiu (null = nada ao alcance); com auto-mira, o colisor do alvo
 *   autoMira: alvo escolhido pela auto-mira no tiro do quadril (null na mira manual ou sem alvo);
 *     com ele, `alvoCamera` já é o peito do alvo
 *   direcaoDaBoca: posição da boca e direção do tiro até o ponto mirado (limitada ao eixo do cano)
 */

/**
 * Cada arma pode expor `velocidadeProjetil` (m/s do próximo tiro): a auto-mira antecipa o alvo
 * em movimento. Sem ela o tiro é tratado como instantâneo.
 */

/**
 * Ordem das armas = teclas 1–5 e ciclo de Q/E e do direcional.
 * @param {ServicosArma} servicos
 * @param {ReturnType<typeof import("../../../manequim-lowpoly/braco-armas.js").criarBracoArmas>["morfos"]} morfos
 */
export function criarArmas(servicos, morfos) {
  return [
    criarArmaCanhao(servicos, morfos.canhao),
    criarArmaMissil(servicos, morfos.missil),
    criarArmaGranada(servicos, morfos.granada),
    criarArmaMetralhadora(servicos, morfos.metralhadora),
    criarArmaLaser(servicos, morfos.laser),
  ];
}
