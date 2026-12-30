import { AREA, GRADES, LAJES, RAMPAS, alturaRampa, barreirasComPortas } from "./layout-palacio.js";

/**
 * Grade de navegação derivada das primitivas da planta. Confere alcance a pé e bordas altas.
 */

export const DEGRAU_MAXIMO = 0.35;

export function criarNavegacao(celula = 0.25, abertas = new Set()) {
  const BARREIRAS = barreirasComPortas(abertas);
  const nx = Math.round((AREA.x1 - AREA.x0) / celula);
  const nz = Math.round((AREA.z1 - AREA.z0) / celula);
  const cx = (i) => AREA.x0 + (i + 0.5) * celula;
  const cz = (k) => AREA.z0 + (k + 0.5) * celula;
  const volumes = Array.from({ length: nx * nz }, () => []);
  const cobrir = (r, fn) => {
    const i0 = Math.max(0, Math.ceil((r.x[0] - AREA.x0) / celula - 0.5));
    const i1 = Math.min(nx - 1, Math.floor((r.x[1] - AREA.x0) / celula - 0.5));
    const k0 = Math.max(0, Math.ceil((r.z[0] - AREA.z0) / celula - 0.5));
    const k1 = Math.min(nz - 1, Math.floor((r.z[1] - AREA.z0) / celula - 0.5));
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

  const bloqueios = new Map();
  for (const g of GRADES) {
    const comp = Math.hypot(g.b[0] - g.a[0], g.b[2] - g.a[2]);
    const n = Math.ceil(comp / (celula / 4));
    for (let t = 0; t <= n; t += 1) {
      const f = t / n;
      const x = g.a[0] + (g.b[0] - g.a[0]) * f;
      const y = g.a[1] + (g.b[1] - g.a[1]) * t;
      const z = g.a[2] + (g.b[2] - g.a[2]) * f;
      const c = Math.floor((x - AREA.x0) / celula) + Math.floor((z - AREA.z0) / celula) * nx;
      if (!bloqueios.has(c)) bloqueios.set(c, []);
      bloqueios.get(c).push(y);
    }
  }
  const barrado = (c, y) => bloqueios.get(c)?.some((g) => y > g - 0.7 && y < g + 1) ?? false;

  const vizinhos = (c) => {
    const i = c % nx;
    const k = Math.floor(c / nx);
    const r = [];
    if (i > 0) r.push(c - 1);
    if (i < nx - 1) r.push(c + 1);
    if (k > 0) r.push(c - nx);
    if (k < nz - 1) r.push(c + nx);
    return r;
  };
  const noEm = ([x, y, z]) => {
    const i = Math.floor((x - AREA.x0) / celula);
    const k = Math.floor((z - AREA.z0) / celula);
    if (i < 0 || k < 0 || i >= nx || k >= nz) return -1;
    const c = i + k * nx;
    let melhor = -1;
    for (const n of porCelula[c] ?? []) if (melhor < 0 || Math.abs(nos[n].y - y) < Math.abs(nos[melhor].y - y)) melhor = n;
    return melhor >= 0 && Math.abs(nos[melhor].y - y) < 0.45 ? melhor : -1;
  };

  return {
    nos,
    noEm,
    alcancaveis(origem) {
      const visto = new Uint8Array(nos.length);
      const ini = noEm(origem);
      if (ini < 0) return () => false;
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
  };
}
