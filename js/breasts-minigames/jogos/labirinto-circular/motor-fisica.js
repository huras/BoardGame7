import { limitar } from "../../utilitarios.js";
import { resolverColisoes } from "./motor-colisao.js";

export function integrarFisica(jogador, entrada, dt, labirinto, params) {
  let { r, theta, vr, vt } = jogador;

  // Gravidade radial para o centro (r diminui)
  vr -= params.gravidade * dt;

  // Steering angular
  const dir = entrada.esquerda ? -1 : entrada.direita ? 1 : 0;
  if (dir !== 0) {
    vt += dir * params.aceleracaoAngular * dt;
  } else {
    // atrito angular quando solto
    const sinal = Math.sign(vt);
    const mag = Math.max(0, Math.abs(vt) - params.atritoAngular * dt);
    vt = sinal * mag;
  }

  // Atrito radial leve
  vr *= Math.max(0, 1 - params.atritoRadial * dt);

  vr = limitar(vr, -params.velocidadeRadialMax, params.velocidadeRadialMax);
  vt = limitar(vt, -params.velocidadeAngularMax, params.velocidadeAngularMax);

  // Integração polar: dθ/dt = vt / r  (vt = velocidade tangencial)
  r += vr * dt;
  const rSeguro = Math.max(r, 1e-4);
  theta += (vt / rSeguro) * dt;

  const resolvido = resolverColisoes(
    { r, theta, vr, vt },
    labirinto.paredes,
    params
  );

  return resolvido;
}

export function chegouNoCentro(jogador, params) {
  return jogador.r <= params.raioCentroMeta + params.raioJogador * 0.35;
}
