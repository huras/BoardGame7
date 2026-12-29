import { idEspaco } from "../dados-cartas.js";
import { CENARIO_CRYSTAL_THRESHOLD } from "./crystal-threshold.js";
import { CENARIO_TWILIGHT_SAVANNAH_CALM } from "./twilight-savannah-calm.js";
import { CENARIO_ASIAN_FRONTIER } from "./asian-frontier.js";
import { CENARIO_BONE_CLEARING } from "./bone-clearing.js";
import { CENARIO_VALE_CINZA } from "./vale-cinza.js";
import { obterSagaAtiva } from "../sagas/index.js";

const CENARIOS = Object.freeze({
  [CENARIO_CRYSTAL_THRESHOLD.id]: CENARIO_CRYSTAL_THRESHOLD,
  [CENARIO_TWILIGHT_SAVANNAH_CALM.id]: CENARIO_TWILIGHT_SAVANNAH_CALM,
  [CENARIO_ASIAN_FRONTIER.id]: CENARIO_ASIAN_FRONTIER,
  [CENARIO_BONE_CLEARING.id]: CENARIO_BONE_CLEARING,
  [CENARIO_VALE_CINZA.id]: CENARIO_VALE_CINZA,
});

export function obterCenario(id) {
  const cenario = id ? CENARIOS[id] : null;
  if (cenario) return cenario;
  console.warn(`[cenario] Unknown scenario "${id}", falling back.`);
  const inicial = CENARIOS[obterSagaAtiva()?.cenarioInicialId];
  return inicial || CENARIO_CRYSTAL_THRESHOLD;
}

export function obterIdInicioJogador(cenario = obterCenario(obterSagaAtiva()?.cenarioInicialId)) {
  return idEspaco(cenario.jogadorInicio.linha, cenario.jogadorInicio.coluna);
}

export function obterIdsInimigos(cenario = obterCenario(obterSagaAtiva()?.cenarioInicialId)) {
  return cenario.inimigos.map((i) => ({
    ...i,
    espacoId: idEspaco(i.linha, i.coluna),
  }));
}

export {
  CENARIO_CRYSTAL_THRESHOLD,
  CENARIO_TWILIGHT_SAVANNAH_CALM,
  CENARIO_ASIAN_FRONTIER,
  CENARIO_BONE_CLEARING,
  CENARIO_VALE_CINZA,
};

export {
  obterExitsDisponiveis,
  idEntradaAoViajar,
  direcoesDeBordaNoTile,
  DIRECOES_VIAGEM,
  ROTULO_DIRECAO,
} from "./viagem.js";
