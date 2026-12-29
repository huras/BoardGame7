import { limparEquipe } from "../equipe.js";

export const ID_SAGA_AFRICAN_CALM_ISEKAI = "african-calm-isekai";

export function criarPassosPrologoAfricanCalmIsekai(api) {
  const {
    atualizarHudEquipe,
    comecarTurnoJogador,
    mostrarDicaInicio,
    marcarPrologoConcluido,
  } = api;

  return [
    async () => {
      limparEquipe();
      atualizarHudEquipe();
      marcarPrologoConcluido();
      await comecarTurnoJogador();
      mostrarDicaInicio("African Calm Isekai · 5×5 — Explore a savana");
    },
  ];
}

export const SAGA_AFRICAN_CALM_ISEKAI = Object.freeze({
  id: ID_SAGA_AFRICAN_CALM_ISEKAI,
  ordem: 3,
  nome: "African Calm Isekai",
  subtitulo: "Planícies · Aldeia Bantu",
  sinopse:
    "Explore a savana do crepúsculo, encontre animais selvagens e visite a aldeia.",
  selo: "Calma",
  capa: "assets/sagas/african-calm-isekai/capa.jpg",
  cenarioInicialId: "twilight-savannah-calm",
  cenarioCacaId: null,
  dicaInicio: "African Calm Isekai · 5×5 — Explore a savana",
  tituloMenu: "African Calm Isekai",
  subtituloMenu: "Planícies da Savana do Crepúsculo",
  cartasPresentePrologo: Object.freeze([]),
  criarPassosPrologo: criarPassosPrologoAfricanCalmIsekai,
});
