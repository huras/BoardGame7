/**
 * Modelo de erro da mira das inimigas (sem Three.js). O ponto mirado é o peito do jogador mais:
 * - adiantamento parcial pela velocidade dele × tempo de voo (ela "lê" o movimento, não perfeito);
 * - espalhamento que cresce com a distância e com a velocidade do jogador e cai com o tempo de
 *   alvo travado (quanto mais ela acompanha, melhor acerta);
 * - nos primeiros tiros de um contato o erro é proposital: passa perto, de lado (o jogador ouve o
 *   tiro zunindo e tem tempo de reagir — justo e cinematográfico).
 */
export const ERRO_MIRA = {
  /** Espalhamento (m, raio) a 10 m de um alvo parado, sem tempo de alvo. */
  base: 0.55,
  /** Quanto cresce por metro além de 10 m e por m/s de velocidade do alvo. */
  porMetro: 0.035,
  porVelocidade: 0.11,
  /** Tempo de alvo (s) para o espalhamento cair à metade e mínimo dele (fração). */
  meiaVidaFoco: 1.6,
  focoMinimo: 0.3,
  /** Fração do adiantamento ideal que ela usa. */
  adiantamento: 0.65,
  /** Tiros iniciais de cada contato que passam de raspão, e a distância lateral deles (m). */
  tirosDeAviso: 2,
  raspao: [0.55, 0.95],
};

/**
 * Raio de espalhamento (m) para a situação.
 * @param {{ distancia: number, velocidadeAlvo: number, tempoNoAlvo: number, multiplicador?: number }} s
 */
export function raioEspalhamento({ distancia, velocidadeAlvo, tempoNoAlvo, multiplicador = 1 }, c = ERRO_MIRA) {
  const longe = Math.max(0, distancia - 10) * c.porMetro;
  const foco = Math.max(c.focoMinimo, Math.pow(0.5, tempoNoAlvo / c.meiaVidaFoco));
  return (c.base + longe + velocidadeAlvo * c.porVelocidade) * foco * multiplicador;
}

/**
 * Ponto mirado para um disparo.
 * @param {{
 *   atirador: {x:number,y:number,z:number}, alvo: {x:number,y:number,z:number}, velocidade: {x:number,y:number,z:number},
 *   velocidadeTiro: number, tempoNoAlvo: number, tiroNoContato: number, multiplicador?: number,
 *   sorteio: () => number,
 * }} e
 *   tiroNoContato: índice do disparo desde que ela começou a atirar neste contato (0 = primeiro)
 * @param {{x:number,y:number,z:number}} saida
 * @returns {{ raspao: boolean }}
 */
export function pontoMirado(e, saida, c = ERRO_MIRA) {
  const dx = e.alvo.x - e.atirador.x;
  const dy = e.alvo.y - e.atirador.y;
  const dz = e.alvo.z - e.atirador.z;
  const distancia = Math.hypot(dx, dy, dz);
  const voo = distancia / Math.max(1, e.velocidadeTiro);
  const adiantar = voo * c.adiantamento;
  saida.x = e.alvo.x + e.velocidade.x * adiantar;
  saida.y = e.alvo.y + e.velocidade.y * adiantar * 0.3;
  saida.z = e.alvo.z + e.velocidade.z * adiantar;

  // Lateral da linha de tiro (no plano do chão).
  const horizontal = Math.hypot(dx, dz) || 1;
  const lx = -dz / horizontal;
  const lz = dx / horizontal;

  if (e.tiroNoContato < c.tirosDeAviso) {
    const lado = e.sorteio() < 0.5 ? -1 : 1;
    const desvio = c.raspao[0] + (c.raspao[1] - c.raspao[0]) * e.sorteio();
    saida.x += lx * desvio * lado;
    saida.z += lz * desvio * lado;
    saida.y += (e.sorteio() - 0.3) * 0.4;
    return { raspao: true };
  }

  const velocidadeAlvo = Math.hypot(e.velocidade.x, e.velocidade.z);
  const raio = raioEspalhamento({ distancia, velocidadeAlvo, tempoNoAlvo: e.tempoNoAlvo, multiplicador: e.multiplicador }, c);
  // Disco uniforme perpendicular ao tiro (lateral + vertical).
  const r = raio * Math.sqrt(e.sorteio());
  const a = e.sorteio() * Math.PI * 2;
  saida.x += lx * Math.cos(a) * r;
  saida.z += lz * Math.cos(a) * r;
  saida.y += Math.sin(a) * r * 0.7;
  return { raspao: false };
}
