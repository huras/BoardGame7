/**
 * Emoções = deslocamentos da pose neutra + modificadores de comportamento
 * (ritmo de piscar, para onde o olhar foge, quanto segue o cursor, postura da cabeça...).
 * A troca entre emoções usa uma mola criticamente amortecida por peso: chega rápido, sem passar do ponto.
 *
 * Cabeça: yaw > 0 vira para a esquerda dela, pitch > 0 olha para cima, roll > 0 inclina para a esquerda dela.
 */
import { somarDeslocamento } from "./pose-rosto.js";

const COMPORTAMENTO_PADRAO = {
  intervaloPiscar: 3.2,
  saccades: 1,
  desvioOlharX: 0,
  desvioOlharY: 0,
  pesoCursor: 1,
  falaAmplitude: 1,
  cabecaYaw: 0,
  cabecaPitch: 0,
  cabecaRoll: 0,
  /** Oscilação rítmica (riso): intensidade 0..1 e frequência em Hz. */
  oscilacao: 0,
  frequenciaOscilacao: 4.5,
};

export const EMOCOES = {
  neutra: {
    rotulo: "Neutra",
    pose: {},
    comportamento: {},
  },
  sorriso: {
    rotulo: "Sorriso",
    pose: {
      olhos: { apertoInferior: 0.2 },
      sobrancelhas: { altura: 0.08, curva: 0.25 },
      boca: { cantos: 0.8, largura: 0.15 },
      rubor: 0.12,
    },
    comportamento: {},
  },
  feliz: {
    rotulo: "Feliz",
    pose: {
      olhos: { apertoInferior: 0.25, abertura: -0.05 },
      sobrancelhas: { altura: 0.12, curva: 0.35 },
      boca: { cantos: 0.7, largura: 0.08 },
      rubor: 0.15,
    },
    comportamento: { intervaloPiscar: 2.8, falaAmplitude: 1.05, cabecaPitch: 0.03, cabecaRoll: 0.04 },
  },
  riso: {
    rotulo: "Rindo",
    pose: {
      olhos: { abertura: -0.62, apertoInferior: 0.95 },
      sobrancelhas: { altura: 0.2, curva: 0.5, inclinacaoInterna: 0.15 },
      boca: { abertura: 0.62, cantos: 0.95, largura: 0.15, dentesSup: 0.8, lingua: 0.55 },
      rubor: 0.35,
    },
    comportamento: {
      intervaloPiscar: 5,
      saccades: 0.3,
      pesoCursor: 0.6,
      falaAmplitude: 0.55,
      cabecaPitch: 0.08,
      oscilacao: 1,
      frequenciaOscilacao: 4.6,
    },
  },
  triste: {
    rotulo: "Triste",
    pose: {
      olhos: { abertura: -0.15 },
      sobrancelhas: { inclinacaoInterna: 0.85, altura: -0.05, curva: -0.1 },
      boca: { cantos: -0.7, largura: -0.08 },
    },
    comportamento: {
      intervaloPiscar: 2.4,
      saccades: 0.5,
      desvioOlharY: -0.35,
      pesoCursor: 0.55,
      falaAmplitude: 0.72,
      cabecaPitch: -0.1,
    },
  },
  raiva: {
    rotulo: "Brava",
    pose: {
      olhos: { abertura: -0.12, apertoInferior: 0.25 },
      sobrancelhas: { inclinacaoInterna: -0.9, altura: -0.3, curva: -0.15 },
      boca: { cantos: -0.45, largura: 0.05, abertura: 0.1, dentesSup: 0.6, dentesInf: 0.6 },
    },
    comportamento: { intervaloPiscar: 5.5, saccades: 0.4, falaAmplitude: 1.12, cabecaPitch: -0.07 },
  },
  surpresa: {
    rotulo: "Surpresa",
    pose: {
      olhos: { abertura: 0.25, pupila: -0.3 },
      sobrancelhas: { altura: 0.7, curva: 0.35 },
      boca: { abertura: 0.45, arredondar: 0.7, largura: -0.2 },
    },
    comportamento: { intervaloPiscar: 6, saccades: 0.2, falaAmplitude: 0.9, cabecaPitch: 0.06 },
  },
  timida: {
    rotulo: "Tímida",
    pose: {
      olhos: { abertura: -0.1, apertoInferior: 0.2 },
      sobrancelhas: { inclinacaoInterna: 0.4, altura: 0.05 },
      boca: { cantos: 0.25, largura: -0.12 },
      rubor: 0.85,
    },
    comportamento: {
      intervaloPiscar: 2.2,
      saccades: 1.4,
      desvioOlharX: 0.45,
      desvioOlharY: -0.4,
      pesoCursor: 0.35,
      falaAmplitude: 0.7,
      cabecaYaw: -0.12,
      cabecaPitch: -0.1,
      cabecaRoll: 0.08,
    },
  },
  pensativa: {
    rotulo: "Pensativa",
    pose: {
      olhos: { abertura: -0.08 },
      sobrancelhas: {
        esquerda: { altura: 0.35, curva: 0.2 },
        direita: { altura: -0.15, inclinacaoInterna: -0.2 },
      },
      boca: { assimetria: 0.5, cantos: -0.1, largura: -0.1 },
    },
    comportamento: {
      intervaloPiscar: 4,
      saccades: 0.5,
      desvioOlharX: -0.5,
      desvioOlharY: 0.55,
      pesoCursor: 0.2,
      falaAmplitude: 0.85,
      cabecaYaw: 0.1,
      cabecaPitch: 0.08,
      cabecaRoll: -0.06,
    },
  },
};

export const NOMES_EMOCOES = Object.keys(EMOCOES);

/** Expressão de repouso dos personagens com rosto desenhado. */
export const EMOCAO_REPOUSO = "sorriso";

/** Expressões de repouso próprias de cada personagem. */
export const PERSONALIDADES = {
  confiante: {
    rotulo: "Confiante",
    pose: {
      olhos: { abertura: -0.06 },
      sobrancelhas: { altura: -0.08, inclinacaoInterna: -0.15 },
      boca: { cantos: 0.45, assimetria: 0.35, largura: 0.05 },
    },
    comportamento: { intervaloPiscar: 3.6, cabecaPitch: 0.02 },
  },
  serena: {
    rotulo: "Serena",
    pose: {
      olhos: { abertura: -0.12, apertoInferior: 0.15 },
      sobrancelhas: { altura: 0.05, curva: 0.3, inclinacaoInterna: 0.12 },
      boca: { cantos: 0.65, largura: -0.05 },
      rubor: 0.18,
    },
    comportamento: { intervaloPiscar: 3.8, saccades: 0.6 },
  },
  determinada: {
    rotulo: "Determinada",
    pose: {
      olhos: { abertura: 0.04, apertoInferior: 0.12 },
      sobrancelhas: { altura: -0.18, inclinacaoInterna: -0.55, curva: -0.15 },
      boca: { cantos: 0.4, largura: 0.05 },
    },
    comportamento: { intervaloPiscar: 3.8 },
  },
  fofa: {
    rotulo: "Fofa",
    pose: {
      olhos: { abertura: 0.16, apertoInferior: 0.2, pupila: 0.25 },
      sobrancelhas: { altura: 0.22, curva: 0.5, inclinacaoInterna: 0.05 },
      boca: { cantos: 0.9, largura: -0.05, abertura: 0.2, arredondar: 0.15, lingua: 0.6 },
      rubor: 0.6,
    },
    comportamento: { intervaloPiscar: 2.6, cabecaRoll: 0.06 },
  },
  moleca: {
    rotulo: "Moleca",
    pose: {
      olhos: { abertura: -0.1, apertoInferior: 0.2 },
      sobrancelhas: {
        esquerda: { altura: 0.4, curva: 0.1, inclinacaoInterna: -0.25 },
        direita: { altura: -0.22, inclinacaoInterna: -0.6, curva: -0.2 },
      },
      boca: { cantos: 0.8, assimetria: 0.9, largura: 0.3, abertura: 0.26, dentesSup: 1, dentesInf: 0.4 },
    },
    comportamento: { intervaloPiscar: 3.4, cabecaPitch: 0.03, cabecaRoll: -0.04 },
  },
  seria: {
    rotulo: "Séria",
    pose: {
      olhos: { abertura: -0.2, apertoInferior: 0.08 },
      sobrancelhas: { altura: -0.22, inclinacaoInterna: -0.25, curva: -0.6 },
      boca: { cantos: -0.12, largura: -0.1 },
    },
    comportamento: { intervaloPiscar: 4.2, saccades: 0.5 },
  },
  irritada: {
    rotulo: "Irritada",
    pose: {
      olhos: { abertura: -0.1, apertoInferior: 0.28, pupila: -0.15 },
      sobrancelhas: { altura: -0.32, inclinacaoInterna: -1, curva: -0.2 },
      boca: { cantos: -0.9, largura: 0.15, abertura: 0.14, dentesSup: 0.9, dentesInf: 0.8 },
    },
    comportamento: { intervaloPiscar: 5, saccades: 0.4, cabecaPitch: -0.05 },
  },
};

const EXPRESSOES = { ...EMOCOES, ...PERSONALIDADES };

export const expressaoDe = (nome) => EXPRESSOES[nome];

const PASSO_MAXIMO = 1 / 60;

/**
 * Mantém um peso por emoção, cada um puxado por uma mola criticamente amortecida até o alvo.
 * @param {{ frequencia?: number, inicial?: string }} [opcoes] frequência natural da mola (rad/s); 9 ≈ 0,45 s para assentar.
 */
export function criarMisturadorEmocoes({ frequencia = 9, inicial = "neutra" } = {}) {
  let atual = EXPRESSOES[inicial] ? inicial : "neutra";
  const molas = {};
  for (const nome of Object.keys(EXPRESSOES)) molas[nome] = { valor: nome === atual ? 1 : 0, velocidade: 0, alvo: nome === atual ? 1 : 0 };
  const comportamento = { ...COMPORTAMENTO_PADRAO };

  function definir(nome, intensidade = 1) {
    if (!EXPRESSOES[nome]) return;
    atual = nome;
    const forca = Math.min(1, Math.max(0, intensidade));
    for (const [chave, mola] of Object.entries(molas)) {
      if (chave === nome) mola.alvo = forca;
      else if (chave === "neutra") mola.alvo = 1 - forca;
      else mola.alvo = 0;
    }
  }

  function integrar(dt) {
    const w = frequencia;
    for (const mola of Object.values(molas)) {
      let restante = dt;
      while (restante > 1e-6) {
        const h = Math.min(PASSO_MAXIMO, restante);
        mola.velocidade += (w * w * (mola.alvo - mola.valor) - 2 * w * mola.velocidade) * h;
        mola.valor += mola.velocidade * h;
        restante -= h;
      }
    }
  }

  /** Soma as emoções ativas na pose e devolve o comportamento misturado (objeto reutilizado). */
  function aplicar(dt, pose) {
    integrar(dt);
    let soma = 0;
    for (const mola of Object.values(molas)) soma += Math.max(0, mola.valor);
    soma = Math.max(1e-4, soma);

    for (const chave of Object.keys(COMPORTAMENTO_PADRAO)) comportamento[chave] = 0;
    for (const [nome, mola] of Object.entries(molas)) {
      const peso = Math.max(0, mola.valor);
      if (peso < 1e-4) continue;
      somarDeslocamento(pose, EXPRESSOES[nome].pose, mola.valor);
      const proprio = EXPRESSOES[nome].comportamento;
      for (const chave of Object.keys(COMPORTAMENTO_PADRAO)) {
        comportamento[chave] += (proprio[chave] ?? COMPORTAMENTO_PADRAO[chave]) * (peso / soma);
      }
    }
    return comportamento;
  }

  return {
    definir,
    aplicar,
    get atual() {
      return atual;
    },
    peso: (nome) => molas[nome]?.valor ?? 0,
  };
}
