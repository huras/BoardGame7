const IMG_TERRENO = "assets/fire-emblem/cat-womans";

export const TERRENOS = {
  plano: {
    id: "plano",
    nome: "Plano",
    custo: 1,
    bloqueia: false,
    cor: "#3d6a45",
    paleta: ["#2f5538", "#3d6a45", "#4a7d52", "#5a8f60"],
    descricao: "Campo aberto. Movimento normal.",
    imagem: `${IMG_TERRENO}/plains.jpg`,
  },
  floresta: {
    id: "floresta",
    nome: "Floresta",
    custo: 2,
    bloqueia: false,
    cor: "#1e3f2a",
    paleta: ["#14291c", "#1e3f2a", "#275338", "#1a4a2e"],
    descricao: "Vegetação densa. Custa 2 de movimento.",
    imagem: `${IMG_TERRENO}/forest.jpg`,
  },
  colina: {
    id: "colina",
    nome: "Colina",
    custo: 2,
    bloqueia: false,
    cor: "#6a6a3e",
    paleta: ["#4a4a2c", "#5c5c34", "#727244", "#8a8a55"],
    descricao: "Terreno elevado. Custa 2 de movimento.",
    imagem: `${IMG_TERRENO}/hills.jpg`,
  },
  agua: {
    id: "agua",
    nome: "Água",
    custo: 99,
    bloqueia: true,
    cor: "#1a4a6e",
    paleta: ["#0d2a42", "#154a68", "#1f6a88", "#2a88a8"],
    descricao: "Impassável para a maioria. Slimes e slime girls atravessam.",
  },
  muro: {
    id: "muro",
    nome: "Muro",
    custo: 99,
    bloqueia: true,
    cor: "#4a4a52",
    paleta: ["#2e2e34", "#3f3f48", "#565660", "#6a6a74"],
    descricao: "Obstáculo sólido. Impassável.",
  },
  forte: {
    id: "forte",
    nome: "Cabana (Forte)",
    custo: 1,
    bloqueia: false,
    cor: "#6a4a32",
    paleta: ["#3e2a1c", "#5a3c28", "#7a5236", "#9a6a45"],
    descricao: "Cabana fortificada. Abrigo e posição defensiva.",
  },
  fogueira: {
    id: "fogueira",
    nome: "Fogueira",
    custo: 99,
    bloqueia: true,
    cor: "#8a4a28",
    paleta: ["#2a1a12", "#5a3020", "#c06028", "#e8a040"],
    descricao: "Fogo da aldeia. Impassável.",
  },
  fazenda: {
    id: "fazenda",
    nome: "Fazenda de nabos",
    custo: 1,
    bloqueia: false,
    cor: "#5a4028",
    paleta: ["#3a2818", "#5a4028", "#6a5030", "#4a8a40"],
    descricao: "Canteiro de nabos. Um trabalhador por fazenda.",
  },
  depositoMadeira: {
    id: "depositoMadeira",
    nome: "Galpão de madeira",
    custo: 99,
    bloqueia: true,
    cor: "#6a5030",
    paleta: ["#3e2a1c", "#5a3c28", "#7a5236", "#4a6a38"],
    descricao: "Abrigo de machados e toros. Impassável — depósito na frente.",
  },
  ruina: {
    id: "ruina",
    nome: "Ruína",
    custo: 1,
    bloqueia: false,
    cor: "#5a5852",
    paleta: ["#3a3834", "#4e4c46", "#6a6860", "#7e7a72"],
    descricao: "Pedra antiga rachada. Movimento normal.",
  },
  ruinaBloqueia: {
    id: "ruinaBloqueia",
    nome: "Ruína (bloqueio)",
    custo: 99,
    bloqueia: true,
    cor: "#4a4842",
    paleta: ["#2e2c28", "#3e3c36", "#5a5852", "#6e6a62"],
    descricao: "Pilha de pedra intransponível.",
  },
};

/**
 * @param {string} id
 */
export function obterTerreno(id) {
  return TERRENOS[id] || TERRENOS.plano;
}

/**
 * @param {string[][]} grade ids de terreno por linha
 */
export function montarCelulas(grade) {
  const linhas = grade.length;
  const colunas = grade[0]?.length || 0;
  const celulas = [];
  for (let y = 0; y < linhas; y++) {
    for (let x = 0; x < colunas; x++) {
      const terreno = obterTerreno(grade[y][x]);
      celulas.push({
        x,
        y,
        terrenoId: terreno.id,
        custo: terreno.custo,
        bloqueia: terreno.bloqueia,
      });
    }
  }
  return { colunas, linhas, celulas };
}

/**
 * @param {{ colunas: number, celulas: object[] }} mapa
 * @param {number} x
 * @param {number} y
 */
export function celulaEm(mapa, x, y) {
  if (x < 0 || y < 0 || x >= mapa.colunas || y >= mapa.linhas) return null;
  return mapa.celulas[y * mapa.colunas + x];
}

/**
 * Água é bloqueante no mapa, mas slimes / slime girls atravessam.
 * @param {object | null | undefined} cel
 * @param {object | null | undefined} [unidade]
 */
export function celulaImpassavelPara(cel, unidade = null) {
  if (!cel) return true;
  if (!cel.bloqueia) return false;
  if (cel.terrenoId === "agua" && unidade?.atravessaAgua) return false;
  return true;
}

/**
 * Custo de movimento: água anda como plano para quem atravessa.
 * @param {object | null | undefined} cel
 * @param {object | null | undefined} [unidade]
 */
export function custoCelulaPara(cel, unidade = null) {
  if (!cel) return 99;
  if (cel.terrenoId === "agua" && unidade?.atravessaAgua) return 1;
  return cel.custo;
}
