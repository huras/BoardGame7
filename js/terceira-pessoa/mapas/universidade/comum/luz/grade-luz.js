/**
 * Assa a luz indireta de um interior numa grade 3D grossa. Cada célula guarda um cubo ambiente
 * (irradiância nas seis direções dos eixos) e a oclusão.
 *
 * A cena é descrita por caixas que bloqueiam a luz e por emissores retangulares (janelas,
 * claraboias, manchas de sol rebatidas pelo piso, luminárias).
 */

export const LOBOS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];

/** O segmento de `o` na direção `d` (comprimento `alcance`) cruza a caixa? */
function cruza(c, ox, oy, oz, ix, iy, iz, alcance) {
  let t1 = (c[0] - ox) * ix, t2 = (c[3] - ox) * ix;
  let tmin = Math.min(t1, t2), tmax = Math.max(t1, t2);
  t1 = (c[1] - oy) * iy; t2 = (c[4] - oy) * iy;
  tmin = Math.max(tmin, Math.min(t1, t2)); tmax = Math.min(tmax, Math.max(t1, t2));
  t1 = (c[2] - oz) * iz; t2 = (c[5] - oz) * iz;
  tmin = Math.max(tmin, Math.min(t1, t2)); tmax = Math.min(tmax, Math.max(t1, t2));
  return tmax >= Math.max(tmin, 0) && tmin < alcance;
}
const inv = (d) => 1 / (Math.abs(d) < 1e-8 ? 1e-8 : d);

/**
 * Emissor retangular. `u` e `v` são os meios-lados; a face emissora segue `normal`.
 * @returns {{ centro:number[], u:number[], v:number[], normal:number[], cor:number[], area:number }}
 */
export function emissor(centro, u, v, normal, cor) {
  const cx = u[1] * v[2] - u[2] * v[1], cy = u[2] * v[0] - u[0] * v[2], cz = u[0] * v[1] - u[1] * v[0];
  return { centro, u, v, normal, cor, area: 4 * Math.hypot(cx, cy, cz) };
}

/**
 * @param {{
 *   caixa: { min:number[], max:number[] },
 *   resolucao: [number, number, number],
 *   obstaculos?: { min:number[], max:number[] }[],
 *   emissores: ReturnType<typeof emissor>[],
 *   preenchimento?: { cima:number[], lado:number[], baixo:number[] },
 *   alcanceOclusao?: number,
 *   rebote?: number,
 * }} cena
 *   preenchimento: luz difusa de múltiplos rebotes, somada em toda parte e modulada pela oclusão
 *   rebote: fração da luz recebida que volta pelo lado oposto (rebatimento das paredes)
 */
export function assarGradeLuz({ caixa, resolucao, obstaculos = [], emissores, preenchimento, alcanceOclusao = 4, rebote = 0.25 }) {
  const [nx, ny, nz] = resolucao;
  const n = nx * ny * nz;
  const passo = [0, 1, 2].map((k) => (caixa.max[k] - caixa.min[k]) / resolucao[k]);
  const caixas = obstaculos.map((o) => [...o.min, ...o.max]);
  const luz = new Float32Array(n * 18);
  const ao = new Float32Array(n);
  const cheia = new Uint8Array(n);
  const base = preenchimento ?? { cima: [0.3, 0.3, 0.3], lado: [0.3, 0.3, 0.3], baixo: [0.3, 0.3, 0.3] };
  const preen = [base.lado, base.lado, base.cima, base.baixo, base.lado, base.lado];

  const livre = (ox, oy, oz, dx, dy, dz, alcance) => {
    const ix = inv(dx), iy = inv(dy), iz = inv(dz);
    for (let i = 0; i < caixas.length; i += 1) if (cruza(caixas[i], ox, oy, oz, ix, iy, iz, alcance)) return false;
    return true;
  };

  /* Direções de oclusão: eixos e diagonais. */
  const dirs = [...LOBOS];
  for (const a of [-1, 1]) for (const b of [-1, 1]) for (const c of [-1, 1]) dirs.push([a * 0.577, b * 0.577, c * 0.577]);

  const acc = new Float32Array(18);
  for (let k = 0; k < nz; k += 1) for (let j = 0; j < ny; j += 1) for (let i = 0; i < nx; i += 1) {
    const c = i + nx * (j + ny * k);
    const x = caixa.min[0] + (i + 0.5) * passo[0];
    const y = caixa.min[1] + (j + 0.5) * passo[1];
    const z = caixa.min[2] + (k + 0.5) * passo[2];
    if (caixas.some((b) => x > b[0] && x < b[3] && y > b[1] && y < b[4] && z > b[2] && z < b[5])) {
      cheia[c] = 1;
      continue;
    }
    let aberto = 0;
    for (const d of dirs) {
      /* Distância até a casca da sala também oclui. */
      let t = alcanceOclusao;
      const o = [x, y, z];
      for (let e = 0; e < 3; e += 1) {
        if (d[e] > 1e-6) t = Math.min(t, (caixa.max[e] - o[e]) / d[e]);
        else if (d[e] < -1e-6) t = Math.min(t, (caixa.min[e] - o[e]) / d[e]);
      }
      if (livre(x, y, z, d[0], d[1], d[2], t)) aberto += 0.4 + 0.6 * (t / alcanceOclusao);
    }
    const oclusao = aberto / dirs.length;
    ao[c] = oclusao;

    acc.fill(0);
    for (const em of emissores) {
      let dx = em.centro[0] - x, dy = em.centro[1] - y, dz = em.centro[2] - z;
      const frente = -(dx * em.normal[0] + dy * em.normal[1] + dz * em.normal[2]);
      if (frente <= 0) continue;
      const d2 = dx * dx + dy * dy + dz * dz;
      const d = Math.sqrt(d2);
      dx /= d; dy /= d; dz /= d;
      if (caixas.length && !livre(x, y, z, dx, dy, dz, d - 0.05)) continue;
      const fator = (em.area * (frente / d)) / (d2 + em.area / Math.PI);
      for (let l = 0; l < 6; l += 1) {
        const L = LOBOS[l];
        /* Cosseno envolvente: emissores extensos alcançam além do horizonte do centro. */
        const cos = Math.max(0, (L[0] * dx + L[1] * dy + L[2] * dz + 0.25) / 1.25);
        if (cos <= 0) continue;
        acc[l * 3] += em.cor[0] * fator * cos;
        acc[l * 3 + 1] += em.cor[1] * fator * cos;
        acc[l * 3 + 2] += em.cor[2] * fator * cos;
      }
    }
    const f = 0.35 + 0.65 * oclusao;
    for (let l = 0; l < 6; l += 1) {
      const op = l ^ 1;
      for (let ch = 0; ch < 3; ch += 1) luz[c * 18 + l * 3 + ch] = acc[l * 3 + ch] + acc[op * 3 + ch] * rebote + preen[l][ch] * f;
    }
  }

  const idx = (i, j, k) => i + nx * (j + ny * k);
  const vizinhos = (c, fn) => {
    const i = c % nx, j = Math.floor(c / nx) % ny, k = Math.floor(c / (nx * ny));
    if (i > 0) fn(c - 1);
    if (i < nx - 1) fn(c + 1);
    if (j > 0) fn(c - nx);
    if (j < ny - 1) fn(c + nx);
    if (k > 0) fn(c - nx * ny);
    if (k < nz - 1) fn(c + nx * ny);
  };

  /* Suaviza o ruído da visibilidade binária. */
  const copia = luz.slice();
  for (let c = 0; c < n; c += 1) {
    if (cheia[c]) continue;
    for (let q = 0; q < 18; q += 1) acc[q] = copia[c * 18 + q] * 2;
    let peso = 2;
    vizinhos(c, (v) => {
      if (cheia[v]) return;
      peso += 1;
      for (let q = 0; q < 18; q += 1) acc[q] += copia[v * 18 + q];
    });
    for (let q = 0; q < 18; q += 1) luz[c * 18 + q] = acc[q] / peso;
  }

  /* Preenche as células dentro dos obstáculos com a vizinhança, para a filtragem não escurecer. */
  let pendentes = true;
  for (let it = 0; it < 8 && pendentes; it += 1) {
    pendentes = false;
    const feitas = [];
    for (let c = 0; c < n; c += 1) {
      if (!cheia[c]) continue;
      acc.fill(0);
      let peso = 0, soma = 0;
      vizinhos(c, (v) => {
        if (cheia[v]) return;
        peso += 1;
        soma += ao[v];
        for (let q = 0; q < 18; q += 1) acc[q] += luz[v * 18 + q];
      });
      if (!peso) { pendentes = true; continue; }
      for (let q = 0; q < 18; q += 1) luz[c * 18 + q] = acc[q] / peso;
      ao[c] = soma / peso;
      feitas.push(c);
    }
    for (const c of feitas) cheia[c] = 0;
    if (!feitas.length) break;
  }
  for (let c = 0; c < n; c += 1) {
    if (!cheia[c]) continue;
    ao[c] = 0.5;
    for (let l = 0; l < 6; l += 1) for (let ch = 0; ch < 3; ch += 1) luz[c * 18 + l * 3 + ch] = preen[l][ch] * 0.6;
  }

  return {
    caixa, resolucao, passo, luz, ao,
    /** Irradiância aproximada no ponto, para consultas na CPU. */
    amostrar(p, lobo = 2) {
      const [i, j, k] = [p[0], p[1], p[2]].map((v, e) => Math.min(resolucao[e] - 1, Math.max(0, Math.floor((v - caixa.min[e]) / passo[e]))));
      const c = idx(i, j, k);
      return { cor: [luz[c * 18 + lobo * 3], luz[c * 18 + lobo * 3 + 1], luz[c * 18 + lobo * 3 + 2]], ao: ao[c] };
    },
  };
}
