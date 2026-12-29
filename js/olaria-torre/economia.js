/**
 * Dados puros da olaria: etapas da linha de produção, máquinas, custos e
 * fórmulas. Nada aqui depende do Three.js nem do DOM.
 */

/** Estoques intermediários, na ordem em que o tijolo percorre a linha. */
export const ESTOQUES = ["barro", "cru", "seco", "queimado", "entregue"];

export const ROTULO_ESTOQUE = {
  barro: "barro",
  cru: "tijolos crus",
  seco: "tijolos secos",
  queimado: "tijolos queimados",
  entregue: "tijolos na obra",
};

/**
 * Cada etapa tira 1 unidade de `entrada` e põe 1 em `saida`.
 * O barreiro não tem entrada; a torre não tem saída (assenta e paga).
 */
export const ETAPAS = [
  {
    id: "barreiro",
    nome: "Barreiro",
    verbo: "Cavar barro",
    funcionario: "cavador",
    funcionarios: "cavadores",
    entrada: null,
    saida: "barro",
    custoContratar: 10,
    maquinas: [
      { nome: "Pá e balde", custo: 0, mult: 1 },
      { nome: "Carrinho de barro", custo: 150, mult: 2.2 },
      { nome: "Guincho de poço", custo: 7000, mult: 5 },
      { nome: "Escavadeira a vapor", custo: 220000, mult: 12 },
    ],
  },
  {
    id: "moldagem",
    nome: "Moldagem",
    verbo: "Moldar tijolo",
    funcionario: "oleiro",
    funcionarios: "oleiros",
    entrada: "barro",
    saida: "cru",
    custoContratar: 15,
    maquinas: [
      { nome: "Na mão", custo: 0, mult: 1 },
      { nome: "Fôrma de madeira", custo: 200, mult: 2.2 },
      { nome: "Prensa manual", custo: 9500, mult: 5 },
      { nome: "Extrusora", custo: 300000, mult: 12 },
    ],
  },
  {
    id: "secagem",
    nome: "Secagem",
    verbo: "Virar tijolos",
    funcionario: "virador",
    funcionarios: "viradores",
    entrada: "cru",
    saida: "seco",
    custoContratar: 25,
    maquinas: [
      { nome: "Chão ao sol", custo: 0, mult: 1 },
      { nome: "Estrados", custo: 280, mult: 2.2 },
      { nome: "Galpão coberto", custo: 13000, mult: 5 },
      { nome: "Estufa de ar quente", custo: 400000, mult: 12 },
    ],
  },
  {
    id: "forno",
    nome: "Forno",
    verbo: "Queimar tijolos",
    funcionario: "forneiro",
    funcionarios: "forneiros",
    entrada: "seco",
    saida: "queimado",
    custoContratar: 40,
    maquinas: [
      { nome: "Fogueira", custo: 0, mult: 1 },
      { nome: "Forno de barro", custo: 380, mult: 2.2 },
      { nome: "Forno Hoffmann", custo: 18000, mult: 5 },
      { nome: "Forno túnel", custo: 540000, mult: 12 },
    ],
  },
  {
    id: "carroca",
    nome: "Transporte",
    verbo: "Levar à torre",
    funcionario: "carreteiro",
    funcionarios: "carreteiros",
    entrada: "queimado",
    saida: "entregue",
    custoContratar: 60,
    maquinas: [
      { nome: "Carrinho de mão", custo: 0, mult: 1 },
      { nome: "Carroça de burro", custo: 500, mult: 2.2 },
      { nome: "Carroção de bois", custo: 24000, mult: 5 },
      { nome: "Esteira a vapor", custo: 720000, mult: 12 },
    ],
  },
  {
    id: "torre",
    nome: "Torre",
    verbo: "Assentar tijolos",
    funcionario: "pedreiro",
    funcionarios: "pedreiros",
    entrada: "entregue",
    saida: null,
    custoContratar: 80,
    maquinas: [
      { nome: "Escada de mão", custo: 0, mult: 1 },
      { nome: "Roldana", custo: 650, mult: 2.2 },
      { nome: "Guindaste de madeira", custo: 30000, mult: 5 },
      { nome: "Guindaste a vapor", custo: 900000, mult: 12 },
    ],
  },
];

export const ETAPA_POR_ID = Object.fromEntries(ETAPAS.map((e) => [e.id, e]));

/** Unidades por segundo de um funcionário com a primeira máquina. */
const VAZAO_FUNCIONARIO = 0.6;
/** Unidades por clique na primeira máquina. */
const UNIDADES_CLIQUE = 3;
const CRESCIMENTO_CONTRATO = 1.15;

export const MOEDAS_INICIAIS = 15;
export const TETO_AUSENCIA_S = 2 * 60 * 60;

export function custoContratar(etapa, funcionarios) {
  return Math.ceil(etapa.custoContratar * CRESCIMENTO_CONTRATO ** funcionarios);
}

export function proximaMaquina(etapa, nivel) {
  return etapa.maquinas[nivel + 1] ?? null;
}

export function vazaoEtapa(etapa, { funcionarios, maquina }) {
  return funcionarios * VAZAO_FUNCIONARIO * etapa.maquinas[maquina].mult;
}

export function unidadesPorClique(etapa, maquina) {
  return Math.round(UNIDADES_CLIQUE * Math.sqrt(etapa.maquinas[maquina].mult));
}

/** Tijolos necessários para completar o andar `n` (o primeiro é o 0). */
export function tijolosDoAndar(n) {
  return Math.floor(40 * 1.16 ** n);
}

/** Moedas pagas por tijolo assentado: andares mais altos pagam mais. */
export function valorTijolo(andar) {
  return 1 + andar * 0.12;
}

export function bonusAndar(n) {
  return Math.ceil(tijolosDoAndar(n) * valorTijolo(n) * 1.5);
}

const SUFIXOS = ["", " mil", " mi", " bi", " tri"];
const formatoInteiro = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 0 });
const formatoCurto = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });

export function formatarNumero(valor) {
  const v = Math.floor(valor);
  if (Math.abs(v) < 10000) return formatoInteiro.format(v);
  let i = 0;
  let r = v;
  while (Math.abs(r) >= 1000 && i < SUFIXOS.length - 1) {
    r /= 1000;
    i++;
  }
  return formatoCurto.format(r) + SUFIXOS[i];
}

export function formatarVazao(valor) {
  if (valor <= 0) return "0/s";
  if (valor < 10) return `${formatoCurto.format(valor)}/s`;
  return `${formatarNumero(valor)}/s`;
}
