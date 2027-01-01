import { BANDOS, PONTO_INICIAL, alturaTerreno } from "../layout-cacada.js";

const ponto = (x, z) => ({ x, y: alturaTerreno(x, z), z });

/** Marcas da lição na savana, no eixo do spawn até o primeiro bando. */
export const MARCAS_LICAO = {
  inicio: { x: PONTO_INICIAL[0], y: PONTO_INICIAL[1], z: PONTO_INICIAL[2] },
  pausa1: ponto(-53, -56),
  pausa2: ponto(-51, -64),
  encontroBrika: ponto(-48, -72),
  espera: ponto(-47.2, -74.2),
  brekka: ponto(-46, -78),
  caca: ponto(-44, -86),
  zebra: { x: BANDOS[0].x, y: alturaTerreno(BANDOS[0].x, BANDOS[0].z), z: BANDOS[0].z },
};

export const RUMO_ENCONTRO = Math.atan2(MARCAS_LICAO.espera.x - MARCAS_LICAO.encontroBrika.x, MARCAS_LICAO.espera.z - MARCAS_LICAO.encontroBrika.z);
export const RUMO_ZEBRA = Math.atan2(MARCAS_LICAO.zebra.x - MARCAS_LICAO.caca.x, MARCAS_LICAO.zebra.z - MARCAS_LICAO.caca.z);

/**
 * Falas da lição. `quem` é o nome na caixa; `clipe` toca enquanto a linha está aberta.
 * `anda` leva a Brika até a marca antes da fala; `camera` escolhe o plano da linha.
 * `cameraAndar` vale enquanto ela caminha até a próxima marca.
 */
export const ROTEIRO_LICAO = [
  {
    estado: "caminhada",
    cameraAndar: "abre",
    camera: "rosto",
    falas: [
      { quem: "Brika", papel: "Huntress", texto: "Brekka left before the sun cleared the ridge. The grass is still bent where she passed.", clipe: "falando", anda: "pausa1", camera: "rosto" },
      { quem: "Brika", papel: "Huntress", texto: "If she meant to hunt alone, she could have said so. The herds already shifted west.", clipe: "falando-2", anda: "pausa2", camera: "corpo" },
    ],
  },
  {
    estado: "encontro",
    cameraAndar: "revelar",
    camera: "dois",
    anda: "encontroBrika",
    falas: [
      { quem: "Brika", papel: "Huntress", texto: "There you are. I walked half the slope talking to the wind.", clipe: "falando-3", camera: "dois" },
      { quem: "Brekka", papel: "Hunter", texto: "Keep your voice down. The chief already counted today's meat.", clipe: "discutindo", camera: "rosto" },
      { quem: "Brekka", papel: "Hunter", texto: "Another hunter brought a zebra in at first light. The village does not need a second kill.", clipe: "discutindo-2", camera: "ombro" },
      { quem: "Brika", papel: "Huntress", texto: "So we came all this way to watch the grass grow?", clipe: "falando-3", camera: "ombro-inverso" },
    ],
  },
  {
    estado: "licao",
    camera: "ombro",
    falas: [
      { quem: "Brekka", papel: "Hunter", texto: "The meat is spoken for. The light is clean, and the wind is honest.", clipe: "discutindo", camera: "rosto" },
      { quem: "Brekka", papel: "Hunter", texto: "That is a good day for a hunting lesson, not a feast. Watch how I hold the spear.", clipe: "falando", camera: "corpo" },
    ],
  },
  {
    estado: "avistar",
    camera: "longe",
    falas: [
      { quem: "Brika", papel: "Huntress", texto: "Wait. There. One zebra, far, head down.", clipe: "falando-2", camera: "rosto" },
      { quem: "Brekka", papel: "Hunter", texto: "Good eyes. Now you hunt her. I stay close and I talk you through it.", clipe: "falando", camera: "longe" },
    ],
  },
];

export const FALA_EPILOGO = [
  { quem: "Brekka", papel: "Hunter", texto: "Clean throw. The lesson is done. If you want another, she will come back to the grass.", clipe: "falando", camera: "rosto" },
];

export const DICAS_CACA = {
  inicio: "Crouch with C. Close the gap. Do not sprint until the last stretch.",
  alerta: "She heard you. Crouch, wait, then move when her head drops.",
  fuga: "She bolted. Circle wide. A miss sends her running.",
  perto: "Close enough. Thrust, or throw with F if she holds still.",
};
