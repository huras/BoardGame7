import { BANDOS, PONTO_INICIAL, alturaTerreno } from "../layout-cacada.js";

const ponto = (x, z) => ({ x, y: alturaTerreno(x, z), z });

/** Marcas da lição: corridas longas, vigia distante da Brekka e o encontro. */
export const MARCAS_LICAO = {
  inicio: { x: PONTO_INICIAL[0], y: PONTO_INICIAL[1], z: PONTO_INICIAL[2] },
  pausa1: ponto(-60, -84),
  pausa2: ponto(-54, -92),
  horizonte: ponto(-42, -100),
  vigia: ponto(-72, -112),
  espera: ponto(-42.7, -100.4),
  encontroBrika: ponto(-42, -100),
  brekka: ponto(-46, -78),
  caca: ponto(-44, -86),
  zebra: { x: BANDOS[0].x, y: alturaTerreno(BANDOS[0].x, BANDOS[0].z), z: BANDOS[0].z },
};

export const RUMO_ENCONTRO = Math.atan2(MARCAS_LICAO.vigia.x - MARCAS_LICAO.horizonte.x, MARCAS_LICAO.vigia.z - MARCAS_LICAO.horizonte.z);
export const RUMO_ZEBRA = Math.atan2(MARCAS_LICAO.zebra.x - MARCAS_LICAO.caca.x, MARCAS_LICAO.zebra.z - MARCAS_LICAO.caca.z);

/**
 * Falas da lição. `quem` é o nome na caixa; `clipe` toca enquanto a linha está aberta.
 * `anda` leva a Brika até a marca antes da fala; `corre` faz o trecho em corrida.
 * `camera` escolhe o plano da linha; `cameraAndar` vale enquanto ela corre até a próxima marca.
 */
export const ROTEIRO_LICAO = [
  {
    estado: "caminhada",
    cameraAndar: "abre",
    correAndar: true,
    camera: "rosto",
    falas: [
      { quem: "Brika", papel: "Huntress", texto: "Brekka left before the sun cleared the ridge. The grass is still bent where she passed.", clipe: "falando", emocao: "pensativa", anda: "pausa1", corre: true, camera: "rosto" },
      { quem: "Brika", papel: "Huntress", texto: "If she meant to hunt alone, she could have said so. The herds already shifted west.", clipe: "falando-2", emocao: "raiva", anda: "pausa2", corre: true, camera: "corpo" },
    ],
  },
  {
    estado: "encontro",
    cameraAndar: "revelar",
    correAndar: true,
    camera: "dois",
    anda: "horizonte",
    aproximar: "espera",
    falas: [
      { quem: "Brekka", papel: "Hunter", texto: "There you are. I saw you running the horizon like the grass was on fire.", clipe: "falando", emocao: "sorriso", camera: "dois" },
      { quem: "Brika", papel: "Huntress", texto: "I called your name across half the slope. You were already gone.", clipe: "falando-3", emocao: "triste", camera: "ombro-inverso" },
      { quem: "Brekka", papel: "Hunter", texto: "Keep your voice down. The chief already counted today's meat.", clipe: "discutindo", emocao: "seria", camera: "rosto" },
      { quem: "Brekka", papel: "Hunter", texto: "Another hunter brought a zebra in at first light. The village does not need a second kill.", clipe: "discutindo-2", emocao: "seria", camera: "ombro" },
      { quem: "Brika", papel: "Huntress", texto: "So we came all this way to watch the grass grow?", clipe: "falando-3", emocao: "raiva", camera: "ombro-inverso" },
    ],
  },
  {
    estado: "licao",
    camera: "ombro",
    falas: [
      { quem: "Brekka", papel: "Hunter", texto: "The meat is spoken for. The light is clean, and the wind is honest.", clipe: "discutindo", emocao: "seria", camera: "rosto" },
      { quem: "Brekka", papel: "Hunter", texto: "That is a good day for a hunting lesson, not a feast. Watch how I hold the spear.", clipe: "falando", emocao: "determinada", camera: "corpo" },
    ],
  },
  {
    estado: "avistar",
    camera: "longe",
    falas: [
      { quem: "Brika", papel: "Huntress", texto: "Wait. There. One zebra, far, head down.", clipe: "falando-2", emocao: "surpresa", camera: "rosto" },
      { quem: "Brekka", papel: "Hunter", texto: "Good eyes. Now you hunt her. I stay close and I talk you through it.", clipe: "falando", emocao: "sorriso", camera: "longe" },
    ],
  },
];

export const FALA_EPILOGO = [
  { quem: "Brekka", papel: "Hunter", texto: "Clean throw. The lesson is done. If you want another, she will come back to the grass.", clipe: "falando", emocao: "sorriso", camera: "rosto" },
];

export const DICAS_CACA = {
  inicio: "Crouch with C. Close the gap. Do not sprint until the last stretch.",
  alerta: "She heard you. Crouch, wait, then move when her head drops.",
  fuga: "She bolted. Circle wide. A miss sends her running.",
  perto: "Close enough. Thrust, or throw with F if she holds still.",
};
