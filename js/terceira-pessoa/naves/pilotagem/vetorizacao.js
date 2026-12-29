/**
 * Vetorização das nacelas da Estrela de Fogo (sem Three.js): cada nacela gira em volta do eixo
 * transversal (X da nave) e aponta o empuxo para onde a física pede.
 *
 * Ângulo da nacela: 0 = horizontal com o bocal para trás (empuxo para a frente, cruzeiro);
 * π/2 = vertical com o bocal para baixo (empuxo para cima, pairando e pousada); passa de π/2 o
 * bocal vira para a frente (freio). O giro é contínuo (360°), sem batente.
 *
 * Empuxo por massa pedido = aceleração − gravidade + arrasto − sustentação das asas, projetado
 * no plano YZ da nave (a inclinação lateral cuida do resto). Em velocidade as asas sustentam o
 * peso e as nacelas deitam; parando, elas levantam; freando forte, o bocal passa para a frente.
 * Giro do nariz vira diferencial: uma nacela empurra para a frente e a outra para trás.
 */

export const CONFIG_VETOR = Object.freeze({
  gravidade: 9.81,
  /** Arrasto linear (1/s): em cruzeiro precisa de empuxo para a frente. */
  arrasto: 0.08,
  /** Velocidade (m/s) para frente em que as asas já sustentam o peso todo (cresce com v²). */
  sustentacaoPlena: 42,
  /** Diferencial (rad) por rad/s de giro do nariz e o limite. */
  porGiro: 0.45,
  diferencialMaximo: 0.6,
  /** Servo: frequência natural (rad/s, amortecimento crítico) e velocidade máxima de giro (rad/s). */
  servo: Object.freeze({ frequencia: 7, velocidadeMaxima: 2.6 }),
});

export const NACELA_VERTICAL = Math.PI / 2;

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const anguloMaisCurto = (de, para) => Math.atan2(Math.sin(para - de), Math.cos(para - de));

/**
 * Empuxo no referencial da nave e ângulos-alvo das nacelas.
 * @param {{ aceleracao: { x: number, y: number, z: number }, velocidade: { x: number, y: number, z: number },
 *   rumo: number, arfagem?: number, giro?: number }} p
 *   rumo 0 = nariz para +z · arfagem > 0 nariz para cima · giro (rad/s) > 0 leva o nariz para +x
 * @param {typeof CONFIG_VETOR} [config]
 * @returns {{ angulo: number, alvos: [number, number], intensidade: number, frente: number, cima: number }}
 *   alvos[0]: nacela do lado +X · alvos[1]: lado −X · intensidade: empuxo em g
 */
export function empuxoNave({ aceleracao, velocidade, rumo, arfagem = 0, giro = 0 }, config = CONFIG_VETOR) {
  const sr = Math.sin(rumo);
  const cr = Math.cos(rumo);
  const sp = Math.sin(arfagem);
  const cp = Math.cos(arfagem);
  // Frente e cima da nave com a arfagem (a frente sobe com o nariz).
  const fx = sr * cp;
  const fy = sp;
  const fz = cr * cp;
  const ux = -sr * sp;
  const uy = cp;
  const uz = -cr * sp;

  const vFrente = velocidade.x * sr + velocidade.z * cr;
  const sust = config.gravidade * Math.min(1, (Math.max(0, vFrente) / config.sustentacaoPlena) ** 2);
  const tx = aceleracao.x + config.arrasto * velocidade.x;
  const ty = aceleracao.y + config.gravidade + config.arrasto * velocidade.y - sust;
  const tz = aceleracao.z + config.arrasto * velocidade.z;

  const frente = tx * fx + ty * fy + tz * fz;
  const cima = tx * ux + ty * uy + tz * uz;
  const intensidade = Math.hypot(frente, cima) / config.gravidade;
  // Sem empuxo pedido (planando), fica deitada.
  const angulo = intensidade < 0.02 ? 0 : Math.atan2(cima, frente);
  const d = clamp(giro * config.porGiro, -config.diferencialMaximo, config.diferencialMaximo);
  // Curva à esquerda (giro > 0): a nacela de fora (−X) empurra para a frente, a de dentro para trás.
  return { angulo, alvos: [angulo + d, angulo - d], intensidade, frente, cima };
}

/**
 * Servo das duas nacelas: mola com amortecimento crítico e limite de velocidade, seguindo o alvo
 * pelo caminho mais curto (o ângulo acumula voltas, nunca salta).
 * @param {typeof CONFIG_VETOR.servo} [config]
 */
export function criarServoNacelas(config = CONFIG_VETOR.servo) {
  const angulos = [NACELA_VERTICAL, NACELA_VERTICAL];
  const velocidades = [0, 0];
  const w = config.frequencia;
  return {
    angulos,
    velocidades,
    /** Põe as duas no ângulo, paradas. */
    colocar(angulo = NACELA_VERTICAL) {
      angulos[0] = angulos[1] = angulo;
      velocidades[0] = velocidades[1] = 0;
    },
    /**
     * @param {number} dt
     * @param {[number, number]} alvos
     */
    atualizar(dt, alvos) {
      for (let i = 0; i < 2; i += 1) {
        const erro = anguloMaisCurto(angulos[i], alvos[i]);
        const acel = w * w * erro - 2 * w * velocidades[i];
        velocidades[i] = clamp(velocidades[i] + acel * dt, -config.velocidadeMaxima, config.velocidadeMaxima);
        angulos[i] += velocidades[i] * dt;
      }
      return angulos;
    },
  };
}
