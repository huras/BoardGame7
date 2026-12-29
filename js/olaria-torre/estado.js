import {
  ETAPAS,
  ETAPA_POR_ID,
  ESTOQUES,
  MOEDAS_INICIAIS,
  TETO_AUSENCIA_S,
  bonusAndar,
  custoContratar,
  proximaMaquina,
  tijolosDoAndar,
  unidadesPorClique,
  valorTijolo,
  vazaoEtapa,
} from "./economia.js";

const CHAVE_SAVE = "olaria-torre:save";
const VERSAO_SAVE = 1;

export function criarEstadoInicial() {
  return {
    moedas: MOEDAS_INICIAIS,
    estoques: Object.fromEntries(ESTOQUES.map((k) => [k, 0])),
    etapas: Object.fromEntries(ETAPAS.map((e) => [e.id, { funcionarios: 0, maquina: 0 }])),
    andar: 0,
    progressoAndar: 0,
    totalAssentado: 0,
    totalMoedas: 0,
    salvoEm: Date.now(),
  };
}

/**
 * Move uma quantidade pela etapa, limitada pelo estoque de entrada.
 * Devolve quanto realmente passou.
 */
function processar(estado, etapa, quantidade, eventos) {
  let q = quantidade;
  if (etapa.entrada) q = Math.min(q, estado.estoques[etapa.entrada]);
  if (q <= 0) return 0;
  if (etapa.entrada) estado.estoques[etapa.entrada] -= q;
  if (etapa.saida) {
    estado.estoques[etapa.saida] += q;
  } else {
    assentar(estado, q, eventos);
  }
  return q;
}

function assentar(estado, quantidade, eventos) {
  let resto = quantidade;
  while (resto > 0) {
    const falta = tijolosDoAndar(estado.andar) - estado.progressoAndar;
    const agora = Math.min(resto, falta);
    const ganho = agora * valorTijolo(estado.andar);
    estado.progressoAndar += agora;
    estado.totalAssentado += agora;
    estado.moedas += ganho;
    estado.totalMoedas += ganho;
    resto -= agora;
    if (estado.progressoAndar >= tijolosDoAndar(estado.andar) - 1e-9) {
      const bonus = bonusAndar(estado.andar);
      estado.moedas += bonus;
      estado.totalMoedas += bonus;
      estado.andar += 1;
      estado.progressoAndar = 0;
      eventos?.push({ tipo: "andar", andar: estado.andar, bonus });
    }
  }
}

/**
 * Avança a simulação. As etapas rodam de trás para frente para que um
 * tijolo não atravesse a linha inteira num único passo.
 */
export function avancar(estado, dt, eventos) {
  for (let i = ETAPAS.length - 1; i >= 0; i--) {
    const etapa = ETAPAS[i];
    const vazao = vazaoEtapa(etapa, estado.etapas[etapa.id]);
    if (vazao > 0) processar(estado, etapa, vazao * dt, eventos);
  }
}

export function produzirManual(estado, idEtapa, eventos) {
  const etapa = ETAPA_POR_ID[idEtapa];
  const q = unidadesPorClique(etapa, estado.etapas[idEtapa].maquina);
  return processar(estado, etapa, q, eventos);
}

export function contratar(estado, idEtapa) {
  const etapa = ETAPA_POR_ID[idEtapa];
  const dados = estado.etapas[idEtapa];
  const custo = custoContratar(etapa, dados.funcionarios);
  if (estado.moedas < custo) return false;
  estado.moedas -= custo;
  dados.funcionarios += 1;
  return true;
}

export function melhorarMaquina(estado, idEtapa) {
  const etapa = ETAPA_POR_ID[idEtapa];
  const dados = estado.etapas[idEtapa];
  const proxima = proximaMaquina(etapa, dados.maquina);
  if (!proxima || estado.moedas < proxima.custo) return false;
  estado.moedas -= proxima.custo;
  dados.maquina += 1;
  return true;
}

/** Vazão efetiva da linha: a etapa mais lenta manda. */
export function gargalo(estado) {
  let menor = null;
  for (const etapa of ETAPAS) {
    const v = vazaoEtapa(etapa, estado.etapas[etapa.id]);
    if (!menor || v < menor.vazao) menor = { id: etapa.id, vazao: v };
  }
  return menor;
}

export function simularAusencia(estado, segundos) {
  const total = Math.min(Math.max(0, segundos), TETO_AUSENCIA_S);
  if (total < 5) return null;
  const antes = { moedas: estado.moedas, assentado: estado.totalAssentado, andar: estado.andar };
  const eventos = [];
  const passo = 1;
  for (let t = 0; t < total; t += passo) avancar(estado, Math.min(passo, total - t), eventos);
  return {
    segundos: total,
    moedas: estado.moedas - antes.moedas,
    assentados: estado.totalAssentado - antes.assentado,
    andares: estado.andar - antes.andar,
  };
}

export function salvar(estado) {
  estado.salvoEm = Date.now();
  try {
    localStorage.setItem(CHAVE_SAVE, JSON.stringify({ versao: VERSAO_SAVE, estado }));
  } catch {
    // sem espaço ou modo privado: o jogo segue sem save
  }
}

export function carregar() {
  const base = criarEstadoInicial();
  try {
    const bruto = localStorage.getItem(CHAVE_SAVE);
    if (!bruto) return base;
    const dados = JSON.parse(bruto);
    if (dados?.versao !== VERSAO_SAVE || !dados.estado) return base;
    const s = dados.estado;
    return {
      ...base,
      ...s,
      estoques: { ...base.estoques, ...s.estoques },
      etapas: Object.fromEntries(
        ETAPAS.map((e) => [e.id, { ...base.etapas[e.id], ...s.etapas?.[e.id] }])
      ),
    };
  } catch {
    return base;
  }
}

export function apagarSave() {
  try {
    localStorage.removeItem(CHAVE_SAVE);
  } catch {
    // ignorado
  }
}
