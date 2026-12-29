import { GOLPES, duracaoGolpe, instanteImpacto } from "../../../combate/corpo-a-corpo/golpes.js";

/** Golpes da Naya: preparo mais longo, para o jogador ler e desviar. */
const lento = (nome, extra) => ({ ...GOLPES[nome], nome, recuo: 0.5, volta: 0.45, ...extra });

export const ATAQUES_NAYA = {
  machadinha: lento("machadinha", { dano: 22, alcance: 2.0, cone: 0.5 }),
  talho: lento("talho", { dano: 18, alcance: 2.1, cone: 0.2, recuo: 0.45 }),
  chute: lento("chute", { dano: 16, alcance: 2.0, cone: 0.6, recuo: 0.45 }),
  rasteira: lento("rasteira", { dano: 20, alcance: 2.2, cone: 0, recuo: 0.55, baixo: true }),
  investida: lento("investida", { dano: 24, alcance: 2.1, cone: 0.5, recuo: 0.6, avanco: 0.35, volta: 0.6 }),
};

export const LUTA_NAYA = {
  vida: 420,
  distancia: 1.5,
  investida: [3.2, 9],
  pausa: [0.6, 1.3],
  atordoada: 0.35,
  /** Dano acumulado que interrompe o preparo de um golpe. */
  firmeza: 70,
  abertura: 0.8,
};

/** Decide o que a Naya faz na luta (sem Three.js). */
export function criarCerebroNaya({ sorteio = Math.random, dificuldade = { reacao: 1, pausa: 1 } } = {}) {
  let estado = "aproxima";
  let tempo = 0;
  let ataque = null;
  let espera = LUTA_NAYA.abertura;
  let ultimo = null;
  let acumulado = 0;
  const saida = { estado, ataque: null, tempo: 0, iniciou: false, golpeou: false, impactou: false, avanco: 0 };

  function escolher(distancia) {
    if (distancia >= LUTA_NAYA.investida[0]) return ATAQUES_NAYA.investida;
    const opcoes = ["machadinha", "talho", "chute", "rasteira"].filter((n) => n !== ultimo);
    return ATAQUES_NAYA[opcoes[Math.floor(sorteio() * opcoes.length)]];
  }

  return {
    get estado() {
      return estado;
    },
    get ataque() {
      return ataque;
    },
    reiniciar() {
      estado = "aproxima";
      tempo = 0;
      ataque = null;
      espera = LUTA_NAYA.abertura;
      ultimo = null;
      acumulado = 0;
    },
    /** Dano recebido: interrompe o preparo se passar da firmeza. */
    apanhar(dano) {
      acumulado += dano;
      if (acumulado < LUTA_NAYA.firmeza) return false;
      if (estado === "ataque" && tempo >= ataque.recuo) return false;
      acumulado = 0;
      estado = "atordoada";
      tempo = 0;
      ataque = null;
      return true;
    },
    atualizar(dt, distancia) {
      saida.iniciou = saida.golpeou = saida.impactou = false;
      saida.avanco = 0;
      acumulado = Math.max(0, acumulado - dt * 15);
      tempo += dt;
      if (estado === "atordoada") {
        if (tempo >= LUTA_NAYA.atordoada) {
          estado = "aproxima";
          espera = Math.max(espera, 0.3);
        }
      } else if (estado === "ataque") {
        const antes = tempo - dt;
        if (antes < ataque.recuo && tempo >= ataque.recuo) saida.golpeou = true;
        const impacto = instanteImpacto(ataque);
        if (antes < impacto && tempo >= impacto) saida.impactou = true;
        if (tempo >= ataque.recuo && tempo < impacto) saida.avanco = ataque.nome === "investida" ? 11 : 2.5;
        if (tempo >= duracaoGolpe(ataque)) {
          estado = "aproxima";
          ataque = null;
          const [a, b] = LUTA_NAYA.pausa;
          espera = (a + sorteio() * (b - a)) * dificuldade.pausa;
        }
      } else {
        espera -= dt;
        const perto = distancia <= LUTA_NAYA.distancia + 0.3;
        const longe = distancia >= LUTA_NAYA.investida[0] && distancia <= LUTA_NAYA.investida[1];
        if (espera <= 0 && (perto || (longe && sorteio() < dt * 1.5))) {
          const base = escolher(distancia);
          ataque = { ...base, recuo: base.recuo * dificuldade.reacao };
          ultimo = base.nome;
          estado = "ataque";
          tempo = 0;
          saida.iniciou = true;
        }
      }
      saida.estado = estado;
      saida.ataque = ataque;
      saida.tempo = tempo;
      return saida;
    },
  };
}

/** O golpe alcança o alvo? `altura` é quanto o alvo está acima do piso. */
export function golpeAlcanca(ataque, distancia, alinhamento, altura = 0) {
  if (distancia > ataque.alcance || alinhamento < ataque.cone) return false;
  if (ataque.baixo && altura > 0.35) return false;
  return altura < 1.5;
}
