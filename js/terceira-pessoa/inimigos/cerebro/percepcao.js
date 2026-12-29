/**
 * Percepção de uma inimiga (sem Three.js): medidor de consciência 0..1 alimentado por visão e som.
 * - Visão: cone de 110° até 35 m (visão periférica mais lenta, perto quase instantâneo, alvo
 *   correndo chama mais atenção); a linha de visada vem de fora (raio com orçamento por quadro).
 * - Som: tiros, impactos e explosões dentro do raio de cada um sobem a consciência e deixam um
 *   ponto para investigar.
 * - Memória: sem estímulo, segura um pouco e cai devagar; a última posição conhecida fica.
 * Limiares: suspeita a partir de 0.35; avistado em 1 (só desce de "avistado" depois de perder
 * de vista por `esquecer` segundos).
 */
export const PERCEPCAO = {
  alcance: 35,
  /** Meio ângulo do cone (rad): 55° para cada lado. */
  meioCone: (55 * Math.PI) / 180,
  /** Fora do cone ainda percebe muito perto (m): "sentiu alguém atrás". */
  proximidade: 2.2,
  /** Jogador agachado: sente de perto só a essa distância (m) e é visto com esse fator. */
  proximidadeAgachado: 1.2,
  fatorAgachado: 0.6,
  /** Ganho por segundo no centro do cone a 10 m; cai com a distância ao quadrado relativo. */
  ganho: 1.9,
  /** Distância (m) em que a visão é instantânea dentro do cone. */
  instantaneo: 4,
  /** Fator na periferia do cone e por m/s do alvo. */
  periferia: 0.35,
  porVelocidade: 0.12,
  /** Segura a consciência sem estímulo (s) e depois cai por segundo. */
  segurar: 2.5,
  queda: 0.12,
  /** Limiares. */
  suspeita: 0.35,
  /** Avistado e perdido de vista por mais que isso (s): volta a "procurar". */
  esquecer: 6,
};

/**
 * Força (0..1) com que o jogador é visto deste quadro, antes da linha de visada.
 * @param {{ dx: number, dz: number, dy: number, frenteX: number, frenteZ: number, agachado?: boolean }} g
 *   dx/dz/dy: do olho da inimiga ao jogador; frente: para onde ela olha (unitária no chão);
 *   agachado: o jogador está agachado (mais difícil de notar)
 * @param {typeof PERCEPCAO} [c]
 * @param {{ noCone: boolean, distancia: number, fator: number }} [saida] reaproveitado (sem alocar por quadro)
 * @returns {{ noCone: boolean, distancia: number, fator: number }}
 */
export function avaliarVisao({ dx, dz, dy, frenteX, frenteZ, agachado = false }, c = PERCEPCAO, saida = { noCone: false, distancia: 0, fator: 0 }) {
  const distancia = Math.hypot(dx, dy, dz);
  saida.distancia = distancia;
  saida.noCone = false;
  saida.fator = 0;
  if (distancia > c.alcance) return saida;
  const horizontal = Math.hypot(dx, dz) || 1e-6;
  const cos = (dx * frenteX + dz * frenteZ) / horizontal;
  const angulo = Math.acos(Math.max(-1, Math.min(1, cos)));
  const postura = agachado ? c.fatorAgachado : 1;
  saida.instantaneo = c.instantaneo * postura;
  if (angulo > c.meioCone) {
    if (distancia < (agachado ? c.proximidadeAgachado : c.proximidade)) {
      saida.noCone = true;
      saida.fator = 0.6 * postura;
    }
    return saida;
  }
  // Centro 1 → borda `periferia`, suave.
  const t = angulo / c.meioCone;
  saida.noCone = true;
  saida.fator = (1 - (1 - c.periferia) * t * t) * postura;
  return saida;
}

/**
 * Medidor de consciência e memória de uma inimiga.
 * @param {{ percepcao: number }} dificuldade multiplicador do ganho
 */
export function criarPercepcao(dificuldade, c = PERCEPCAO) {
  let consciencia = 0;
  let semEstimulo = 0;
  let avistado = false;
  let tempoSemVer = Infinity;
  let vendo = false;
  /** Última posição conhecida do jogador (vista ou ouvida) e quando (s de jogo). */
  const conhecida = { x: 0, y: 0, z: 0, valida: false, idade: Infinity, vista: false };
  /** Ponto do último som que chamou atenção (para investigar). */
  const som = { x: 0, z: 0, valido: false, forca: 0 };
  const eventos = { avistou: false, perdeu: false, suspeitou: false, ouviu: false, esqueceu: false };

  function limparEventos() {
    eventos.avistou = false;
    eventos.perdeu = false;
    eventos.suspeitou = false;
    eventos.ouviu = false;
    eventos.esqueceu = false;
  }

  function subir(valor) {
    const antes = consciencia;
    consciencia = Math.min(1, consciencia + valor);
    semEstimulo = 0;
    if (antes < c.suspeita && consciencia >= c.suspeita) eventos.suspeitou = true;
    if (!avistado && consciencia >= 1) {
      avistado = true;
      eventos.avistou = true;
    }
  }

  /**
   * @param {number} dt
   * @param {{ visao: { noCone: boolean, distancia: number, fator: number }, linhaLivre: boolean,
   *   alvo: { x: number, y: number, z: number }, velocidadeAlvo: number }} e
   */
  function atualizar(dt, { visao, linhaLivre, alvo, velocidadeAlvo }) {
    vendo = visao.noCone && linhaLivre && visao.fator > 0;
    conhecida.idade += dt;
    if (vendo) {
      tempoSemVer = 0;
      conhecida.x = alvo.x;
      conhecida.y = alvo.y;
      conhecida.z = alvo.z;
      conhecida.valida = true;
      conhecida.idade = 0;
      conhecida.vista = true;
      if (visao.distancia < (visao.instantaneo ?? c.instantaneo)) subir(1);
      else {
        const perto = Math.min(3, (10 / Math.max(1, visao.distancia)) ** 2);
        const movendo = 1 + velocidadeAlvo * c.porVelocidade;
        subir(c.ganho * perto * visao.fator * movendo * dificuldade.percepcao * dt);
      }
    } else {
      const perdeuAgora = tempoSemVer === 0;
      tempoSemVer += dt;
      if (perdeuAgora && avistado) eventos.perdeu = true;
      semEstimulo += dt;
      if (avistado && tempoSemVer > c.esquecer) {
        avistado = false;
        consciencia = Math.min(consciencia, 0.9);
        eventos.esqueceu = true;
      }
      if (!avistado && semEstimulo > c.segurar) consciencia = Math.max(0, consciencia - c.queda * dt);
    }
    som.forca = Math.max(0, som.forca - dt * 0.2);
  }

  /**
   * Som ouvido em (x, z): sobe a consciência pela força (0..1) e marca o ponto.
   * @param {number} forca 0..1 já atenuada pela distância
   * @param {boolean} [revelaJogador] o som sai do próprio jogador (tiro dele): vira posição conhecida
   */
  function ouvir(x, y, z, forca, revelaJogador = false) {
    if (forca <= 0) return;
    eventos.ouviu = true;
    if (forca >= som.forca || !som.valido) {
      som.x = x;
      som.z = z;
      som.valido = true;
      som.forca = forca;
    }
    if (revelaJogador && !vendo) {
      conhecida.x = x;
      conhecida.y = y;
      conhecida.z = z;
      conhecida.valida = true;
      conhecida.idade = 0;
      conhecida.vista = false;
    }
    subir(forca * 0.6);
  }

  /** Aviso de uma companheira pelo rádio: sabe onde o jogador está sem ter visto. */
  function informar(x, y, z, idade) {
    if (vendo || (conhecida.valida && conhecida.idade <= idade)) return;
    conhecida.x = x;
    conhecida.y = y;
    conhecida.z = z;
    conhecida.valida = true;
    conhecida.idade = idade;
    conhecida.vista = false;
    semEstimulo = 0;
    if (consciencia < c.suspeita) {
      consciencia = c.suspeita;
      eventos.suspeitou = true;
    }
  }

  /** Levou tiro: sabe na hora que há alguém (avistado), mesmo sem ver de onde. */
  function alarmar(x, y, z) {
    informar(x, y, z, 0);
    subir(1);
  }

  return {
    atualizar,
    ouvir,
    informar,
    alarmar,
    limparEventos,
    eventos,
    conhecida,
    som,
    get consciencia() {
      return consciencia;
    },
    get avistado() {
      return avistado;
    },
    get vendo() {
      return vendo;
    },
    get tempoSemVer() {
      return tempoSemVer;
    },
    get suspeita() {
      return consciencia >= c.suspeita;
    },
    reiniciar() {
      consciencia = 0;
      semEstimulo = 0;
      avistado = false;
      vendo = false;
      tempoSemVer = Infinity;
      conhecida.valida = false;
      conhecida.idade = Infinity;
      som.valido = false;
      som.forca = 0;
      limparEventos();
    },
  };
}
