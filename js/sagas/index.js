import { SAGA_ISEKAI_FANTASY } from "./isekai-fantasy.js";
import { SAGA_AFRICAN_CALM_ISEKAI } from "./african-calm-isekai.js";
import { SAGA_ASIAN_ISEKAI } from "./asian-isekai.js";
import { SAGA_BONE_TRIBE } from "./bone-tribe.js";
import { SAGA_BITTER_GUILD } from "./bitter-guild.js";

export const ID_SAGA_PADRAO = SAGA_ISEKAI_FANTASY.id;

const SAGAS = Object.freeze({
  [SAGA_ISEKAI_FANTASY.id]: SAGA_ISEKAI_FANTASY,
  [SAGA_AFRICAN_CALM_ISEKAI.id]: SAGA_AFRICAN_CALM_ISEKAI,
  [SAGA_ASIAN_ISEKAI.id]: SAGA_ASIAN_ISEKAI,
  [SAGA_BONE_TRIBE.id]: SAGA_BONE_TRIBE,
  [SAGA_BITTER_GUILD.id]: SAGA_BITTER_GUILD,
});

let sagaAtiva = SAGA_ISEKAI_FANTASY;

export function obterSaga(id) {
  return SAGAS[id] || SAGAS[ID_SAGA_PADRAO];
}

export function listarSagas() {
  return Object.freeze(
    Object.values(SAGAS).slice().sort((a, b) => a.ordem - b.ordem)
  );
}

export function obterSagaAtiva() {
  return sagaAtiva;
}

export function aplicarAparenciaSaga(saga) {
  const alvo = saga || sagaAtiva;
  document.documentElement.dataset.saga = alvo.id;
  document.documentElement.classList.toggle(
    "saga--scene-only",
    Boolean(alvo.sceneOnly)
  );
  document.documentElement.classList.toggle(
    "saga--tycoon",
    Boolean(alvo.tycoonMode)
  );
  return alvo;
}

export function definirSagaAtiva(id) {
  sagaAtiva = obterSaga(id);
  aplicarAparenciaSaga(sagaAtiva);
  return sagaAtiva;
}

export {
  SAGA_ISEKAI_FANTASY,
  SAGA_AFRICAN_CALM_ISEKAI,
  SAGA_ASIAN_ISEKAI,
  SAGA_BONE_TRIBE,
  SAGA_BITTER_GUILD,
};
