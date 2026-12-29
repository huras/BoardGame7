import { normalizarAngulo } from "../../utilitarios.js";

/**
 * Resolve colisão de um círculo (polar) contra paredes radiais e arcos.
 * Remove só a componente normal da velocidade para permitir deslize.
 */
export function resolverColisoes(jogador, paredes, params) {
  let { r, theta, vr, vt } = jogador;
  const raio = params.raioJogador;
  const rest = params.restituicao;
  const atrito = params.atritoParede ?? 0.1;

  // múltiplas iterações evitam atravessar cantos
  for (let iter = 0; iter < 4; iter += 1) {
    let houve = false;
    for (let i = 0; i < paredes.length; i += 1) {
      const parede = paredes[i];
      const hit =
        parede.tipo === "radial"
          ? colidirRadial(r, theta, vr, vt, raio, parede, rest, atrito)
          : colidirArco(r, theta, vr, vt, raio, parede, rest, atrito);
      if (hit) {
        r = hit.r;
        theta = hit.theta;
        vr = hit.vr;
        vt = hit.vt;
        houve = true;
      }
    }
    if (!houve) break;
  }

  const rMin = raio * 0.35;
  if (r < rMin) {
    r = rMin;
    if (vr < 0) vr = -vr * rest;
  }

  return { r, theta: normalizarAngulo(theta), vr, vt };
}

function colidirRadial(r, theta, vr, vt, raioJogador, parede, rest, atrito) {
  const { theta: thParede, r0, r1, espessura } = parede;
  const meioEsp = espessura * 0.5 + raioJogador;

  if (r < r0 - raioJogador * 0.5 || r > r1 + raioJogador * 0.5) return null;

  const dTheta = normalizarAngulo(theta - thParede);
  const distArc = Math.abs(dTheta) * Math.max(r, 1e-4);
  if (distArc > meioEsp) return null;

  const sinal = dTheta >= 0 ? 1 : -1;
  const thetaCorr = thParede + sinal * (meioEsp / Math.max(r, 1e-4));

  // normal aponta na direção +theta (tangencial unitária no espaço polar ~ vt)
  // se estamos do lado + e vt aponta para a parede (vt < 0), remove penetração
  let vtNovo = vt;
  const aproximando = sinal > 0 ? vt < 0 : vt > 0;
  if (aproximando) {
    vtNovo = -vt * rest;
  }
  vtNovo *= Math.max(0, 1 - atrito);
  // atrito radial leve ao roçar
  const vrNovo = vr * Math.max(0, 1 - atrito * 0.5);

  return {
    r,
    theta: thetaCorr,
    vr: vrNovo,
    vt: vtNovo,
  };
}

function colidirArco(r, theta, vr, vt, raioJogador, parede, rest, atrito) {
  const { r: rParede, theta0, theta1, espessura } = parede;
  const meioEsp = espessura * 0.5 + raioJogador;

  if (!anguloNoArco(theta, theta0, theta1)) return null;

  const dist = r - rParede;
  if (Math.abs(dist) > meioEsp) return null;

  const sinal = dist >= 0 ? 1 : -1;
  const rCorr = rParede + sinal * meioEsp;

  let vrNovo = vr;
  const aproximando = sinal > 0 ? vr < 0 : vr > 0;
  if (aproximando) {
    vrNovo = -vr * rest;
  }
  // deslize tangencial: mantém vt com atrito leve
  const vtNovo = vt * Math.max(0, 1 - atrito);

  return {
    r: rCorr,
    theta,
    vr: vrNovo,
    vt: vtNovo,
  };
}

function anguloNoArco(theta, theta0, theta1) {
  const t = ((theta % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  let a0 = ((theta0 % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  let a1 = ((theta1 % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);

  // folga pequena só para não falhar no endpoint
  const folga = 0.008;
  a0 = (a0 - folga + Math.PI * 2) % (Math.PI * 2);
  a1 = (a1 + folga) % (Math.PI * 2);

  if (a0 <= a1) return t >= a0 && t <= a1;
  return t >= a0 || t <= a1;
}
