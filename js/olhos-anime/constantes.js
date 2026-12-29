/** Temas de íris e constantes de timing para olhos anime (estilo manga). */

export const TEMAS_IRIS = {
  manga: {
    topo: "#1a1a1c",
    medio: "#6a6a70",
    base: "#c8c8cc",
    limbo: "#0c0c0e",
  },
  ametista: {
    topo: "#1a0e2a",
    medio: "#6b3bb8",
    base: "#c9a8f5",
    limbo: "#0c0614",
  },
  esmeralda: {
    topo: "#0a1c14",
    medio: "#1a8a5c",
    base: "#9af0c8",
    limbo: "#04140e",
  },
  ambar: {
    topo: "#2a1406",
    medio: "#c86820",
    base: "#ffd090",
    limbo: "#1a0c04",
  },
  safira: {
    topo: "#081428",
    medio: "#2a78c8",
    base: "#a8dcff",
    limbo: "#040c18",
  },
  rubi: {
    topo: "#28080e",
    medio: "#c82848",
    base: "#ffb0c0",
    limbo: "#180408",
  },
};

export const TIMING_PISCAR = {
  fecharMs: 72,
  fechadoMs: 28,
  abrirMs: 118,
  atrasoAssimetrMax: 38,
  chanceDupla: 0.18,
  intervaloMin: 1.1,
};

export const TIMING_OLHAR = {
  amplitudeMax: 0.28,
  suavizacao: 10.5,
  saccadeIntervalo: 1.8,
  saccadeAmplitude: 0.07,
};

export const LAYOUT_OLHO = {
  /** Largura / altura da órbita (mais alto = olho mais “alto”) */
  razaoOrbita: 1.28,
  espacoEntre: 2.15,
  /** Íris quase preenche a abertura (como na referência) */
  escalaIrisX: 0.78,
  escalaIrisY: 1.05,
  escalaPupilaX: 0.22,
  escalaPupilaY: 0.34,
};
