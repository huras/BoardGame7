import { BLOCOS } from "./layout-prisao.js";

export const MISSOES = BLOCOS.map((b) => ({
  id: b.id,
  detenta: b.detenta,
  cela: b.cela,
  sabotagem: `Sabote o aparelho de ${b.id} na manutenção`,
  extracao: `Extraia ${b.detenta} da cela`,
  fuga: "Leve a detenta até a saída do pátio",
}));

export const ETAPAS_ASSALTO = ["planejamento", "infiltracao", "sabotagem", "extracao", "fuga", "livre"];

const PESOS_INICIAIS = () => Object.fromEntries(BLOCOS.map((b) => [b.id, 0]));

/** Estado do assalto: o diálogo escolhe uma missão e só ela avança. */
export function criarMaquinaAssalto() {
  let etapa = "planejamento";
  let missao = null;
  let pesos = PESOS_INICIAIS();
  const ouvintes = [];

  const avisar = () => {
    for (const f of ouvintes) f(etapa, missao);
  };

  return {
    get etapa() {
      return etapa;
    },
    get missao() {
      return missao;
    },
    get pesos() {
      return { ...pesos };
    },
    get atual() {
      return MISSOES.find((m) => m.id === missao) ?? null;
    },
    ponderar(bloco, valor = 1) {
      if (etapa !== "planejamento" || !(bloco in pesos)) return false;
      pesos[bloco] += valor;
      return true;
    },
    escolher(bloco) {
      if (etapa !== "planejamento" || !(bloco in pesos)) return false;
      missao = bloco;
      etapa = "infiltracao";
      avisar();
      return true;
    },
    sugerida() {
      return BLOCOS.map((b) => b.id).sort((a, b) => pesos[b] - pesos[a] || a.localeCompare(b))[0];
    },
    avancar(acao, bloco = null) {
      if (etapa === "infiltracao" && acao === "chegar") {
        etapa = "sabotagem";
        avisar();
        return true;
      }
      if (etapa === "sabotagem" && acao === "sabotar" && bloco === missao) {
        etapa = "extracao";
        avisar();
        return true;
      }
      if (etapa === "extracao" && acao === "extrair" && bloco === missao) {
        etapa = "fuga";
        avisar();
        return true;
      }
      if (etapa === "fuga" && acao === "escapar") {
        etapa = "livre";
        avisar();
        return true;
      }
      return false;
    },
    ouvir(f) {
      ouvintes.push(f);
    },
  };
}
