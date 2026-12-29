export function suave(x) {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
}

/** Vai e vem com pausa de giro nas pontas; tudo derivado do tempo, sem estado. */
const percurso = { d: 0, giro: 0, andado: 0, amplitude: 0, trecho: 0 };

export function percursoVaiVem(t, comprimento, velocidade, pausa, defasagem) {
  const L = Math.max(0.01, comprimento);
  const tv = L / velocidade;
  const T = 2 * (tv + pausa);
  const tt = t + defasagem * T;
  const ciclo = Math.floor(tt / T);
  const tau = tt - ciclo * T;
  let d;
  let giro;
  let andado;
  let amplitude = 0;
  let trecho;
  if (tau < tv) {
    d = velocidade * tau;
    giro = 0;
    andado = d;
    amplitude = Math.min(1, tau / 0.35, (tv - tau) / 0.35);
    trecho = 0;
  } else if (tau < tv + pausa) {
    d = L;
    giro = suave((tau - tv) / pausa);
    andado = L;
    trecho = 1;
  } else if (tau < 2 * tv + pausa) {
    const k = tau - tv - pausa;
    d = L - velocidade * k;
    giro = 1;
    andado = L + velocidade * k;
    amplitude = Math.min(1, k / 0.35, (tv - k) / 0.35);
    trecho = 2;
  } else {
    d = 0;
    giro = 1 + suave((tau - 2 * tv - pausa) / pausa);
    andado = 2 * L;
    trecho = 3;
  }
  percurso.d = d;
  percurso.giro = giro;
  percurso.andado = ciclo * 2 * L + andado;
  percurso.amplitude = amplitude;
  percurso.trecho = trecho;
  return percurso;
}
