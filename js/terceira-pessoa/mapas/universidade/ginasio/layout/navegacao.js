import { BARREIRAS, GRADES, LAJES, RAMPAS, SALAO, alturaRampa } from "./layout-ginasio.js";

/**
 * Grade de navegação derivada das primitivas da planta. Serve para conferir que toda área é
 * alcançável a pé e que nenhuma beirada alta fica sem proteção.
 */

export const DEGRAU_MAXIMO = 0.35;

export function criarNavegacao(celula = 0.2) {
  const nx = Math.round((SALAO.x * 2) / celula), nz = Math.round((SALAO.z * 2) / celula);
  const cx = (i) => -SALAO.x + (i + 0.5) * celula;
  const cz = (k) => -SALAO.z + (k + 0.5) * celula;
  const volumes = Array.from({ length: nx * nz }, () => []);
  const cobrir = (r, fn) => {
    const i0 = Math.max(0, Math.ceil((r.x[0] + SALAO.x) / celula - 0.5)), i1 = Math.min(nx - 1, Math.floor((r.x[1] + SALAO.x) / celula - 0.5));
    const k0 = Math.max(0, Math.ceil((r.z[0] + SALAO.z) / celula - 0.5)), k1 = Math.min(nz - 1, Math.floor((r.z[1] + SALAO.z) / celula - 0.5));
    for (let k = k0; k <= k1; k += 1) for (let i = i0; i <= i1; i += 1) fn(i + k * nx, cx(i), cz(k));
  };
  for (const l of LAJES) cobrir(l, (c) => volumes[c].push([l.base, l.y, true]));
  for (const r of RAMPAS) cobrir(r, (c, x, z) => volumes[c].push([r.base, alturaRampa(r, x, z), true]));
  for (const b of BARREIRAS) cobrir(b, (c) => volumes[c].push([b.y0, b.y1, false]));

  const nos = [];
  const porCelula = volumes.map((vs, c) => {
    const lista = [];
    const candidatos = [0, ...vs.filter((v) => v[2]).map((v) => v[1])].sort((a, b) => a - b);
    for (const y of candidatos) {
      if (lista.length && y - nos[lista[lista.length - 1]].y < 1e-4) continue;
      if (vs.some((v) => v[1] > y + 1e-4 && v[0] < y + 1.7)) continue;
      lista.push(nos.length);
      nos.push({ c, x: cx(c % nx), y, z: cz(Math.floor(c / nx)) });
    }
    return lista;
  });

  /* Marca as passagens entre células vizinhas cortadas por guarda-corpos. */
  const bloqueios = new Map();
  for (const g of GRADES) {
    const comp = Math.hypot(g.b[0] - g.a[0], g.b[2] - g.a[2]);
    const n = Math.ceil(comp / (celula / 4));
    for (let t = 0; t <= n; t += 1) {
      const f = t / n;
      const x = g.a[0] + (g.b[0] - g.a[0]) * f, y = g.a[1] + (g.b[1] - g.a[1]) * f, z = g.a[2] + (g.b[2] - g.a[2]) * f;
      const c = Math.floor((x + SALAO.x) / celula) + Math.floor((z + SALAO.z) / celula) * nx;
      if (!bloqueios.has(c)) bloqueios.set(c, []);
      bloqueios.get(c).push(y);
    }
  }
  const barrado = (c, y) => bloqueios.get(c)?.some((g) => y > g - 0.7 && y < g + 1) ?? false;

  const vizinhos = (c) => {
    const i = c % nx, k = Math.floor(c / nx), r = [];
    if (i > 0) r.push(c - 1);
    if (i < nx - 1) r.push(c + 1);
    if (k > 0) r.push(c - nx);
    if (k < nz - 1) r.push(c + nx);
    return r;
  };
  const noEm = ([x, y, z]) => {
    const c = Math.floor((x + SALAO.x) / celula) + Math.floor((z + SALAO.z) / celula) * nx;
    let melhor = -1;
    for (const n of porCelula[c] ?? []) if (melhor < 0 || Math.abs(nos[n].y - y) < Math.abs(nos[melhor].y - y)) melhor = n;
    return melhor >= 0 && Math.abs(nos[melhor].y - y) < 0.4 ? melhor : -1;
  };

  return {
    nos,
    noEm,
    alcancaveis(origem) {
      const visto = new Uint8Array(nos.length);
      const ini = noEm(origem);
      const fila = [ini];
      visto[ini] = 1;
      while (fila.length) {
        const a = nos[fila.pop()];
        for (const c of vizinhos(a.c)) {
          for (const n of porCelula[c]) {
            if (visto[n]) continue;
            const b = nos[n];
            if (Math.abs(b.y - a.y) > DEGRAU_MAXIMO || barrado(c, b.y)) continue;
            visto[n] = 1;
            fila.push(n);
          }
        }
      }
      return (p) => {
        const n = noEm(p);
        return n >= 0 && visto[n] === 1;
      };
    },
    /** Beiradas alcançáveis com queda maior que `queda` e sem guarda-corpo por perto. */
    beiradasLivres(origem, queda = 0.8) {
      const visto = new Uint8Array(nos.length);
      const fila = [noEm(origem)];
      visto[fila[0]] = 1;
      const livres = [];
      const protegido = (p) => GRADES.some((g) => {
        const dx = g.b[0] - g.a[0], dz = g.b[2] - g.a[2];
        const t = Math.min(1, Math.max(0, ((p.x - g.a[0]) * dx + (p.z - g.a[2]) * dz) / (dx * dx + dz * dz)));
        const y = g.a[1] + (g.b[1] - g.a[1]) * t;
        return Math.abs(y - p.y) < 0.8 && Math.hypot(p.x - g.a[0] - dx * t, p.z - g.a[2] - dz * t) < 0.5;
      });
      while (fila.length) {
        const a = nos[fila.pop()];
        for (const c of vizinhos(a.c)) {
          let apoio = false;
          for (const n of porCelula[c]) {
            const b = nos[n];
            if (Math.abs(b.y - a.y) > DEGRAU_MAXIMO) continue;
            apoio = true;
            if (visto[n] || barrado(c, b.y)) continue;
            visto[n] = 1;
            fila.push(n);
          }
          if (apoio || a.y <= queda || volumes[c].some((v) => v[1] >= a.y - queda && v[0] < a.y + 1)) continue;
          if (!protegido(a)) livres.push([a.x, a.y, a.z]);
        }
      }
      return livres;
    },
  };
}
