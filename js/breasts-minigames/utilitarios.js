export function limitar(valor, min, max) {
  return Math.min(max, Math.max(min, valor));
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function smoothstep(t) {
  const x = limitar(t, 0, 1);
  return x * x * (3 - 2 * x);
}

export function normalizarAngulo(rad) {
  let a = rad % (Math.PI * 2);
  if (a <= -Math.PI) a += Math.PI * 2;
  if (a > Math.PI) a -= Math.PI * 2;
  return a;
}

export function distancia(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

export function polarParaCartesiano(r, theta, cx, cy) {
  return {
    x: cx + Math.cos(theta) * r,
    y: cy + Math.sin(theta) * r,
  };
}

export function cartesianoParaPolar(x, y, cx, cy) {
  const dx = x - cx;
  const dy = y - cy;
  return {
    r: Math.hypot(dx, dy),
    theta: Math.atan2(dy, dx),
  };
}

/** RNG mulberry32 a partir de seed inteira. */
export function criarRng(seed) {
  let estado = seed >>> 0;
  return function aleatorio() {
    estado = (estado + 0x6d2b79f5) >>> 0;
    let t = estado;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function escolherSeed() {
  return (Math.random() * 0xffffffff) >>> 0;
}

export function misturarArray(lista, aleatorio) {
  const arr = lista.slice();
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(aleatorio() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

export function formatarTempo(segundos) {
  if (!Number.isFinite(segundos) || segundos < 0) return "—";
  return segundos.toFixed(2);
}
