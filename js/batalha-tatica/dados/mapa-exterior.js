/** Terreno visual fora do mapa jogável — procedural por seed da fase. */

/**
 * @param {number} x
 * @param {number} y
 * @param {number} s
 */
function hash01(x, y, s = 0) {
  let n = (x * 374761393 + y * 668265263 + s * 982451653) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

/**
 * Estilos de bioma externo por fase (seed).
 * @param {number} seed
 */
function estiloDoSeed(seed) {
  const s = (seed >>> 0) || 1;
  const modos = [
    {
      // Clareira / floresta densa
      pesos: { floresta: 0.55, plano: 0.25, colina: 0.15, agua: 0.05 },
    },
    {
      // Campo aberto
      pesos: { plano: 0.55, colina: 0.25, floresta: 0.15, agua: 0.05 },
    },
    {
      // Savana úmida
      pesos: { plano: 0.35, floresta: 0.25, agua: 0.25, colina: 0.15 },
    },
    {
      // Colinas rochosas
      pesos: { colina: 0.45, plano: 0.3, floresta: 0.2, agua: 0.05 },
    },
  ];
  return modos[s % modos.length];
}

/**
 * Distância em tiles até o retângulo jogável [0,col)×[0,lin).
 * @param {number} x
 * @param {number} y
 * @param {number} colunas
 * @param {number} linhas
 */
function distanciaAoMapa(x, y, colunas, linhas) {
  const dx = x < 0 ? -x : x >= colunas ? x - (colunas - 1) : 0;
  const dy = y < 0 ? -y : y >= linhas ? y - (linhas - 1) : 0;
  if (dx === 0 && dy === 0) return 0;
  if (dx === 0) return dy;
  if (dy === 0) return dx;
  return Math.hypot(dx, dy);
}

/**
 * Id de terreno na grade jogável (ou null fora).
 * @param {object} mapa
 * @param {number} x
 * @param {number} y
 */
function idNoMapa(mapa, x, y) {
  const colunas = mapa.colunas || 0;
  const linhas = mapa.linhas || 0;
  if (x < 0 || y < 0 || x >= colunas || y >= linhas) return null;
  return mapa.celulas[y * colunas + x]?.terrenoId || null;
}

/**
 * Continua um terreno da borda jogável para o hinterland
 * (ex.: rio, caminho à aldeia) em vez de bioma procedural.
 * @param {object} mapa
 * @param {number} x
 * @param {number} y
 * @param {string} terrenoId
 */
function terrenoContinuaDaBorda(mapa, x, y, terrenoId) {
  const colunas = mapa.colunas || 0;
  const linhas = mapa.linhas || 0;
  if (colunas <= 0 || linhas <= 0) return false;

  const foraX = x < 0 || x >= colunas;
  const foraY = y < 0 || y >= linhas;
  if (!foraX && !foraY) return false;

  // Extensão horizontal: mesma linha (clamp) na coluna da borda leste/oeste
  if (foraX) {
    const ey = Math.min(linhas - 1, Math.max(0, y));
    const bx = x < 0 ? 0 : colunas - 1;
    if (idNoMapa(mapa, bx, ey) === terrenoId) return true;
  }

  // Extensão vertical: mesma coluna (clamp) na linha da borda norte/sul
  if (foraY) {
    const ex = Math.min(colunas - 1, Math.max(0, x));
    const by = y < 0 ? 0 : linhas - 1;
    if (idNoMapa(mapa, ex, by) === terrenoId) return true;
  }

  return false;
}

function aguaContinuaDaBorda(mapa, x, y) {
  return terrenoContinuaDaBorda(mapa, x, y, "agua");
}

/**
 * Oeste: caminho jogável (posto ↔ aldeia) segue no hinterland sem floresta/árvores.
 * Estágio 5 = haste do T; estágio 6 = portão da vila.
 */
function planoContinuaDaBorda(mapa, x, y) {
  const id = mapa.estagioId;
  if (id !== "estagio-5" && id !== "estagio-6") return false;
  if (x >= 0) return false;
  return terrenoContinuaDaBorda(mapa, x, y, "plano");
}

/**
 * True se o tile exterior é continuação explícita da borda (não procedural).
 * Usado pelo 3D para não forçar floresta/árvores em cima do caminho.
 * @param {object} mapa
 * @param {number} x
 * @param {number} y
 */
export function ehContinuacaoDeBorda(mapa, x, y) {
  return (
    aguaContinuaDaBorda(mapa, x, y) || planoContinuaDaBorda(mapa, x, y)
  );
}

/**
 * Terreno decorativo para uma célula fora do mapa andável.
 * @param {object} mapa
 * @param {number} x
 * @param {number} y
 * @param {number} [seed]
 * @returns {string} terrenoId
 */
export function terrenoExteriorEm(mapa, x, y, seed = 1) {
  const colunas = mapa.colunas || 0;
  const linhas = mapa.linhas || 0;
  if (x >= 0 && y >= 0 && x < colunas && y < linhas) {
    return mapa.celulas[y * colunas + x]?.terrenoId || "plano";
  }

  // Rio/lago e caminhos/clareiras da borda vencem o procedural no anel visual
  if (aguaContinuaDaBorda(mapa, x, y)) return "agua";
  if (planoContinuaDaBorda(mapa, x, y)) return "plano";

  const s = (seed >>> 0) || 1;
  const estilo = estiloDoSeed(s);
  const dist = distanciaAoMapa(x, y, colunas, linhas);
  const n = hash01(x, y, s);
  const n2 = hash01(x, y, s ^ 0x85ebca6b);
  const n3 = hash01(x * 3, y * 5, s ^ 0xc2b2ae35);

  // Longe do mapa: mais “selvagem” / água ocasional
  let pesos = { ...estilo.pesos };
  if (dist > 3) {
    pesos.agua = Math.min(0.45, (pesos.agua || 0) + 0.08 + n2 * 0.12);
    pesos.floresta = (pesos.floresta || 0) + 0.1;
  }
  // Manchas contínuas (value noise barato)
  const blob = hash01(Math.floor(x / 3), Math.floor(y / 3), s ^ 0x27d4eb2d);
  if (blob > 0.72) pesos.colina = (pesos.colina || 0) + 0.25;
  if (blob < 0.22) pesos.floresta = (pesos.floresta || 0) + 0.2;
  if (n3 > 0.88) pesos.agua = (pesos.agua || 0) + 0.2;

  const entradas = Object.entries(pesos).filter(([, w]) => w > 0);
  const total = entradas.reduce((a, [, w]) => a + w, 0) || 1;
  let r = n * total;
  for (const [id, w] of entradas) {
    r -= w;
    if (r <= 0) return id;
  }
  return entradas[entradas.length - 1]?.[0] || "plano";
}
