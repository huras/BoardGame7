/** Ruído de valor 2D determinístico por semente, com soma fractal (fBm). Valores em [0, 1). */

function suavizar(t) {
  return t * t * (3 - 2 * t);
}

function misturar(a, b, t) {
  return a + (b - a) * t;
}

/** Hash de inteiros 2D para [0, 1), dependente da semente. */
function aleatorioDaCelula(semente, ix, iy) {
  let h = Math.imul(ix, 374761393) ^ Math.imul(iy, 668265263) ^ Math.imul(semente | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

export function criarRuido(semente) {
  function valor(x, y) {
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const tx = suavizar(x - x0);
    const ty = suavizar(y - y0);
    const topo = misturar(aleatorioDaCelula(semente, x0, y0), aleatorioDaCelula(semente, x0 + 1, y0), tx);
    const base = misturar(
      aleatorioDaCelula(semente, x0, y0 + 1),
      aleatorioDaCelula(semente, x0 + 1, y0 + 1),
      tx
    );
    return misturar(topo, base, ty);
  }

  /** Soma de oitavas normalizada de volta para [0, 1). */
  function fractal(x, y, oitavas = 4, lacunaridade = 2, ganho = 0.5) {
    let soma = 0;
    let amplitude = 1;
    let frequencia = 1;
    let total = 0;
    for (let i = 0; i < oitavas; i += 1) {
      soma += valor(x * frequencia, y * frequencia) * amplitude;
      total += amplitude;
      amplitude *= ganho;
      frequencia *= lacunaridade;
    }
    return soma / total;
  }

  return { valor, fractal };
}

/** Combina a semente do mapa com um sal para obter campos de ruído independentes. */
export function sementeComSal(semente, sal) {
  return (Math.imul(semente | 0, 2654435761) ^ Math.imul(sal, 40503)) >>> 0;
}
