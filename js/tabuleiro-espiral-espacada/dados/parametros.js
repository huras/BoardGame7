import { PARAMETROS as BASE } from "../../vitrine-tabuleiro/dados/parametros.js";
import { CASAS_SAVANNAH } from "./combate.js";

export const PARAMETROS = Object.freeze({
  ...BASE,

  /** Abertura: só as casas savannah; +/− pode expandir depois. */
  casasMinimo: CASAS_SAVANNAH,
  casasMaximo: 81,
  casasInicial: CASAS_SAVANNAH,
  /** Passo da grade (1 = casas adjacentes no caminho; vão entre braços vem da perna 1,2,3…). */
  passoGrade: 1,
  casasDungeon: 16,

  folgaEnquadramento: 1.15,
  folgaSombra: 1.25,

  /** Espaço: peças flutuam; sem placa. */
  corEspacoFundo: 0x03050c,
  exposicaoEspaco: 1.12,
  densidadeNevoaEspaco: 0.008,
  intensidadeAmbienteEspaco: 0.18,
  estrelasCamadaLonge: 2800,
  estrelasCamadaMedia: 900,
  estrelasCamadaPerto: 180,

  // Permite transição top-down → vista de lado na dungeon
  anguloPolarInicial: 0.001,
  anguloPolarMin: 0,
  anguloPolarMax: Math.PI / 2 + 0.05,
  faixaZoom: Object.freeze({ minimo: 0.12, maximo: 1.5 }),
  zoomDuranteMovimento: 5,
  velocidadePanWasd: 0.9,
  cameraTransicaoMs: 850,
  /** Inclinação da câmera em relação à normal da face (0° = top-down). */
  cameraInclinacaoMinDeg: 30,
  cameraInclinacaoMaxDeg: 60,
  cameraInclinacaoInicialDeg: 38,
  /** Dado de movimento do peão e dos rivais (1dN). */
  dadoMovimentoFaces: 3,
  /** Folga ao enquadrar peão + destinos do dado (HUD / bordas da viewport). */
  folgaFocoDestinos: 1.45,

  escurecerBloqueada: 0.36,
  cinzaBloqueada: 1,
  rigidezMolaBloqueio: 9,

  /** Casas inexploradas: queima por ruído (névoa → textura), ms. */
  nevoaRevelacaoMs: 1280,

  /** Escala normal do peão no tabuleiro (1 = tamanho legado). */
  peaoEscala: 2 / 3,
  /** Encontro no tabuleiro: peão encolhe, câmera obliqua (mesa), baralho no tile. */
  /** Escala no encontro — 1/4 sumia na vista obliqua; ~0.55 mantém legível. */
  peaoEscalaEncontro: 0.55,
  /** Distância câmera→tile e inclinação a partir do zênite (0° = top-down). */
  cameraDistEncontro: 2.55,
  cameraInclinacaoEncontroDeg: 58,
  peaoEncontroDuracaoMs: 700,
  deckEscalaNoTile: 0.36,
  /** Escala mundial da carta apresentada (tile ≈ 1). */
  cartaEscalaApresentacao: 0.5,
  /** Folga no enquadramento da carta (1 = justo no FOV; >1 afasta). */
  cartaFocoFolga: 1.4,
  /** Distância aproximada ao baralho deitado no tile. */
  cameraDistBaralho: 1.55,

  /** Talk: mergulho da câmera no tile (janela) até o corte para a cena VN. */
  mergulhoAlinharMs: 900,
  mergulhoDollyMs: 1500,
  /** Profundidade do plano virtual do fundo VN atrás do tampo (paralaxe). */
  mergulhoProfundidade: 0.9,
  /** FOV no corte relativo ao da cena (dolly-zoom sutil). */
  mergulhoFovFinal: 0.9,
  /** Fração do menor lado da tela ocupada pela janela ao fim do alinhamento. */
  mergulhoFracaoAlinhada: 0.72,
  /** < 1: a moldura já passou das bordas no quadro de corte. */
  mergulhoSobraMoldura: 0.86,
  /** Cena VN: expansão do recorte do canvas para a tela cheia. */
  vnExpandirMs: 650,
  vnMsPorCaractere: 24,
  /** Auto: espera após a fala completa (+ um pouco por caractere). */
  vnAutoMs: 1300,

  entradaAlturaInicial: 2.8,
  entradaDuracaoMs: 520,
  saidaDuracaoMs: 380,
  movimentoMsPorCasa: 280,
});
