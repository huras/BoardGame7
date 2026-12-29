import { obterEscalaTempo } from "./tempo-escala.js";

export function clonarProfundo(valor) {
  return structuredClone(valor);
}

export function chaveCelula(x, y) {
  return `${x},${y}`;
}

export function limitar(valor, min, max) {
  return Math.min(max, Math.max(min, valor));
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function suavizar(t) {
  const x = limitar(t, 0, 1);
  return x * x * (3 - 2 * x);
}

export function suavizarEntradaSaida(t) {
  const x = limitar(t, 0, 1);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

/**
 * @param {number} ms
 * @param {(t: number) => void} [emTick]
 * @param {() => boolean} [foiCancelado]
 */
export function aguardarMs(ms, emTick, foiCancelado) {
  return new Promise((resolver) => {
    let decorrido = 0;
    let ultimo = performance.now();
    function passo(agora) {
      if (foiCancelado?.()) {
        resolver(false);
        return;
      }
      decorrido += (agora - ultimo) * obterEscalaTempo();
      ultimo = agora;
      const t = ms <= 0 ? 1 : limitar(decorrido / ms, 0, 1);
      emTick?.(t);
      if (t >= 1) {
        resolver(true);
        return;
      }
      requestAnimationFrame(passo);
    }
    requestAnimationFrame(passo);
  });
}

export function distanciaManhattan(ax, ay, bx, by) {
  return Math.abs(ax - bx) + Math.abs(ay - by);
}

/** Distância do rei no xadrez (adjacente ortogonal + diagonal). */
export function distanciaChebyshev(ax, ay, bx, by) {
  return Math.max(Math.abs(ax - bx), Math.abs(ay - by));
}

export function iniciais(nome) {
  const partes = String(nome || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!partes.length) return "?";
  if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
  return (partes[0][0] + partes[1][0]).toUpperCase();
}
