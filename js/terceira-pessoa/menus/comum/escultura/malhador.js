/**
 * Surface nets sobre uma grade retilínea de espaçamento variável. A grade fica mais densa
 * numa faixa de cada eixo, o que dá detalhe à cabeça mantendo uma única superfície fechada.
 */

/** Coordenadas de um eixo com passo fino dentro de [f0, f1] e grosso fora. */
export function eixoGraduado(min, max, f0, f1, fino, grosso) {
  const transicao = (grosso - fino) * 8 + 0.02;
  const passo = (v) => {
    const fora = v < f0 ? f0 - v : v > f1 ? v - f1 : 0;
    const t = Math.min(1, fora / transicao);
    return fino + (grosso - fino) * t * t * (3 - 2 * t);
  };
  const eixo = [min];
  let v = min;
  while (v < max) {
    v += passo(v);
    eixo.push(v);
  }
  return Float64Array.from(eixo);
}

const BLOCO = 4;

/** Eixo de passo uniforme. */
export function eixoUniforme(min, max, passo) {
  const n = Math.max(2, Math.ceil((max - min) / passo));
  return Float64Array.from({ length: n + 1 }, (_, i) => min + i * passo);
}

export function malhar(campo, [ex, ey, ez], { eps = 0.002, ajuste = 0.004 } = {}) {
  const nx = ex.length, ny = ey.length, nz = ez.length;
  const sxy = nx * ny;
  const valores = new Float32Array(sxy * nz);
  const { distancia } = campo;

  // Banda estreita: blocos longe da superfície recebem um valor constante.
  for (let bk = 0; bk < nz; bk += BLOCO) {
    const k1 = Math.min(nz - 1, bk + BLOCO - 1);
    for (let bj = 0; bj < ny; bj += BLOCO) {
      const j1 = Math.min(ny - 1, bj + BLOCO - 1);
      for (let bi = 0; bi < nx; bi += BLOCO) {
        const i1 = Math.min(nx - 1, bi + BLOCO - 1);
        const cx = (ex[bi] + ex[i1]) / 2, cy = (ey[bj] + ey[j1]) / 2, cz = (ez[bk] + ez[k1]) / 2;
        const raio = Math.hypot(ex[i1] - ex[bi], ey[j1] - ey[bj], ez[k1] - ez[bk]) * 0.5;
        const dc = distancia(cx, cy, cz);
        const longe = Math.abs(dc) > raio * 1.6 + 0.004;
        for (let k = bk; k <= k1; k += 1)
          for (let j = bj; j <= j1; j += 1) {
            const base = nx * j + sxy * k;
            for (let i = bi; i <= i1; i += 1) valores[base + i] = longe ? dc : distancia(ex[i], ey[j], ez[k]);
          }
      }
    }
  }

  const cantos = [0, 1, nx, nx + 1, sxy, sxy + 1, sxy + nx, sxy + nx + 1];
  const arestas = [0, 1, 2, 3, 4, 5, 6, 7, 0, 2, 1, 3, 4, 6, 5, 7, 0, 4, 1, 5, 2, 6, 3, 7];
  const celulas = new Int32Array(sxy * nz).fill(-1);
  const pos = [];
  const v = new Float32Array(8);

  for (let k = 0; k < nz - 1; k += 1) {
    for (let j = 0; j < ny - 1; j += 1) {
      for (let i = 0; i < nx - 1; i += 1) {
        const c = i + nx * j + sxy * k;
        let mascara = 0;
        for (let q = 0; q < 8; q += 1) {
          v[q] = valores[c + cantos[q]];
          if (v[q] < 0) mascara |= 1 << q;
        }
        if (mascara === 0 || mascara === 255) continue;
        let sx = 0, sy = 0, sz = 0, total = 0;
        for (let a = 0; a < 24; a += 2) {
          const p = arestas[a], q = arestas[a + 1];
          if ((v[p] < 0) === (v[q] < 0)) continue;
          const t = v[p] / (v[p] - v[q]);
          sx += (p & 1) + ((q & 1) - (p & 1)) * t;
          sy += ((p >> 1) & 1) + (((q >> 1) & 1) - ((p >> 1) & 1)) * t;
          sz += ((p >> 2) & 1) + (((q >> 2) & 1) - ((p >> 2) & 1)) * t;
          total += 1;
        }
        celulas[c] = pos.length / 3;
        pos.push(
          ex[i] + ((ex[i + 1] - ex[i]) * sx) / total,
          ey[j] + ((ey[j + 1] - ey[j]) * sy) / total,
          ez[k] + ((ez[k + 1] - ez[k]) * sz) / total,
        );
      }
    }
  }

  const idx = [];
  const quad = (a, b, c, d, inverte) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (inverte) idx.push(a, c, b, a, d, c);
    else idx.push(a, b, c, a, c, d);
  };
  for (let k = 1; k < nz - 1; k += 1) {
    for (let j = 1; j < ny - 1; j += 1) {
      for (let i = 1; i < nx - 1; i += 1) {
        const c = i + nx * j + sxy * k;
        const dentro = valores[c] < 0;
        if (dentro !== valores[c + 1] < 0) quad(celulas[c], celulas[c - nx], celulas[c - nx - sxy], celulas[c - sxy], !dentro);
        if (dentro !== valores[c + nx] < 0) quad(celulas[c], celulas[c - sxy], celulas[c - sxy - 1], celulas[c - 1], !dentro);
        if (dentro !== valores[c + sxy] < 0) quad(celulas[c], celulas[c - 1], celulas[c - 1 - nx], celulas[c - nx], !dentro);
      }
    }
  }

  const posicao = Float32Array.from(pos);
  const normal = new Float32Array(posicao.length);
  const n = [0, 0, 0];
  for (let i = 0; i < posicao.length; i += 3) {
    let x = posicao[i], y = posicao[i + 1], z = posicao[i + 2];
    campo.normal(x, y, z, n, eps);
    // Um passo de projeção devolve o vértice à superfície exata.
    const d = Math.max(-ajuste, Math.min(ajuste, distancia(x, y, z)));
    x -= n[0] * d;
    y -= n[1] * d;
    z -= n[2] * d;
    posicao[i] = x;
    posicao[i + 1] = y;
    posicao[i + 2] = z;
    normal[i] = n[0];
    normal[i + 1] = n[1];
    normal[i + 2] = n[2];
  }
  return { posicao, normal, indice: Uint32Array.from(idx) };
}
