/** Etapas declarativas da sede · Guilda do Lote Negro */

export const IDS_ETAPAS_SEDE = Object.freeze([
  "fundacao",
  "estrutura",
  "balcao",
  "torre",
]);

export const ETAPAS_SEDE = Object.freeze([
  Object.freeze({
    id: "fundacao",
    nome: "Fundação",
    descricao: "Estacas, valas e base de pedra no lote.",
    energiaManual: 1,
    ganhoManualPct: 25,
    ganhoConstrutoresPct: 40,
    custoManual: Object.freeze({ madeira: 3, pedra: 2, ferro: 0 }),
    custoConstrutores: Object.freeze({
      madeira: 5,
      pedra: 3,
      ferro: 0,
      ouro: 20,
    }),
  }),
  Object.freeze({
    id: "estrutura",
    nome: "Estrutura",
    descricao: "Paredes, vigas e fechamento do casco.",
    energiaManual: 1,
    ganhoManualPct: 20,
    ganhoConstrutoresPct: 40,
    custoManual: Object.freeze({ madeira: 4, pedra: 2, ferro: 0 }),
    custoConstrutores: Object.freeze({
      madeira: 6,
      pedra: 3,
      ferro: 0,
      ouro: 24,
    }),
  }),
  Object.freeze({
    id: "balcao",
    nome: "Balcão e quadro",
    descricao: "Atendimento, quadro de missões e selo da guild.",
    energiaManual: 1,
    ganhoManualPct: 25,
    ganhoConstrutoresPct: 40,
    custoManual: Object.freeze({ madeira: 2, pedra: 1, ferro: 1 }),
    custoConstrutores: Object.freeze({
      madeira: 3,
      pedra: 2,
      ferro: 2,
      ouro: 28,
    }),
  }),
  Object.freeze({
    id: "torre",
    nome: "Torre de vigia",
    descricao: "Olho sobre o vale. Prestígio e medo.",
    energiaManual: 2,
    ganhoManualPct: 20,
    ganhoConstrutoresPct: 40,
    custoManual: Object.freeze({ madeira: 3, pedra: 3, ferro: 2 }),
    custoConstrutores: Object.freeze({
      madeira: 5,
      pedra: 5,
      ferro: 3,
      ouro: 36,
    }),
  }),
]);

export function criarSedeEtapasZeradas() {
  return {
    fundacao: 0,
    estrutura: 0,
    balcao: 0,
    torre: 0,
  };
}

export function obterDefEtapa(id) {
  return ETAPAS_SEDE.find((e) => e.id === id) || null;
}

export function progressoEtapa(estado, id) {
  const v = Number(estado?.sedeEtapas?.[id]);
  if (!Number.isFinite(v)) return 0;
  return Math.max(0, Math.min(100, v));
}

export function obterEtapaAtual(estado) {
  for (const etapa of ETAPAS_SEDE) {
    if (progressoEtapa(estado, etapa.id) < 100) return etapa;
  }
  return null;
}

export function progressoGlobalSede(estado) {
  const soma = IDS_ETAPAS_SEDE.reduce(
    (acc, id) => acc + progressoEtapa(estado, id),
    0
  );
  return Math.round(soma / IDS_ETAPAS_SEDE.length);
}

function faltasDeCusto(estado, custo) {
  const faltas = [];
  for (const [recurso, qtd] of Object.entries(custo || {})) {
    if (recurso === "ouro") {
      if ((estado.ouro || 0) < qtd) faltas.push(`${qtd - estado.ouro} ouro`);
      continue;
    }
    const tem = estado[recurso] || 0;
    if (tem < qtd) faltas.push(`${qtd - tem} ${recurso}`);
  }
  return faltas;
}

export function formatarCusto(custo) {
  const partes = [];
  if (custo.madeira) partes.push(`${custo.madeira} madeira`);
  if (custo.pedra) partes.push(`${custo.pedra} pedra`);
  if (custo.ferro) partes.push(`${custo.ferro} ferro`);
  if (custo.ouro) partes.push(`${custo.ouro} ouro`);
  return partes.join(" · ") || "—";
}

/**
 * @param {"manual"|"construtores"} modo
 */
export function inspecionarTrabalho(estado, modo = "manual") {
  const etapa = obterEtapaAtual(estado);
  if (!etapa) {
    return {
      ok: false,
      etapa: null,
      mensagem: "Sede concluída. Nada mais pra erguer.",
      faltas: [],
    };
  }
  const custo = modo === "construtores" ? etapa.custoConstrutores : etapa.custoManual;
  const faltas = faltasDeCusto(estado, custo);
  const energia =
    modo === "manual" ? etapa.energiaManual : 0;
  if (modo === "manual" && (estado.energia || 0) < energia) {
    faltas.push(`${energia - (estado.energia || 0)} energia`);
  }
  const pctAtual = progressoEtapa(estado, etapa.id);
  const ganho =
    modo === "construtores"
      ? etapa.ganhoConstrutoresPct
      : etapa.ganhoManualPct;
  const pctDepois = Math.min(100, pctAtual + ganho);
  return {
    ok: faltas.length === 0,
    etapa,
    custo,
    energia,
    ganho,
    pctAtual,
    pctDepois,
    faltas,
    mensagem:
      faltas.length > 0
        ? `Faltam ${faltas.join(", ")}.`
        : null,
  };
}

function debitarCusto(estado, custo) {
  if (custo.madeira) estado.madeira -= custo.madeira;
  if (custo.pedra) estado.pedra -= custo.pedra;
  if (custo.ferro) estado.ferro -= custo.ferro;
  if (custo.ouro) estado.ouro -= custo.ouro;
}

/**
 * @param {"manual"|"construtores"} modo
 */
export function aplicarTrabalho(estado, modo = "manual") {
  const info = inspecionarTrabalho(estado, modo);
  if (!info.ok) {
    return { ok: false, mensagem: info.mensagem, estado };
  }
  const { etapa, custo, energia, pctDepois } = info;
  debitarCusto(estado, custo);
  if (modo === "manual" && energia > 0) {
    estado.energia = Math.max(0, (estado.energia || 0) - energia);
  }
  if (!estado.sedeEtapas) estado.sedeEtapas = criarSedeEtapasZeradas();
  estado.sedeEtapas[etapa.id] = pctDepois;
  estado.notoriedade += modo === "construtores" ? 2 : 1;
  sincronizarFlagsSede(estado);
  return {
    ok: true,
    mensagem:
      pctDepois >= 100
        ? `${etapa.nome} concluída.`
        : `${etapa.nome} · ${pctDepois}% (era ${info.pctAtual}%).`,
    estado,
    etapaId: etapa.id,
    pct: pctDepois,
  };
}

export function sincronizarFlagsSede(estado) {
  const fund = progressoEtapa(estado, "fundacao");
  const estr = progressoEtapa(estado, "estrutura");
  const balcao = progressoEtapa(estado, "balcao");
  const torre = progressoEtapa(estado, "torre");

  estado.sede = progressoGlobalSede(estado);

  if (balcao >= 100) {
    estado.flags.sedeAberta = true;
    if (estado.sedeNivel < 1) estado.sedeNivel = 1;
    if (estado.arco === "obra") estado.arco = "guilda";
  }
  if (torre >= 100 && estado.sedeNivel < 2) {
    estado.sedeNivel = 2;
  }

  estado._progressoFundacao = fund;
  estado._progressoEstrutura = estr;
  return estado;
}

/**
 * Save antigo: sede 0–100 → reparte nas etapas.
 */
export function migrarSedeDeProgressoLegado(sedeNum) {
  const etapas = criarSedeEtapasZeradas();
  const n = Math.max(0, Math.min(100, Number(sedeNum) || 0));
  if (n <= 0) return etapas;
  // Nv1 era ~40: mapeia 0–40 → fundação+estrutura+balcão parcial; 40–100 → torre
  if (n < 40) {
    const t = n / 40;
    const total = t * 300;
    etapas.fundacao = Math.min(100, Math.round(total));
    etapas.estrutura = Math.min(100, Math.max(0, Math.round(total - 100)));
    etapas.balcao = Math.min(100, Math.max(0, Math.round(total - 200)));
  } else {
    etapas.fundacao = 100;
    etapas.estrutura = 100;
    etapas.balcao = 100;
    etapas.torre = Math.round(((n - 40) / 60) * 100);
  }
  return etapas;
}

export function etapasParaHud(estado) {
  const atual = obterEtapaAtual(estado);
  const manual = inspecionarTrabalho(estado, "manual");
  const construtores = inspecionarTrabalho(estado, "construtores");

  return ETAPAS_SEDE.map((etapa) => {
    const pct = progressoEtapa(estado, etapa.id);
    let status = "bloqueada";
    if (pct >= 100) status = "concluida";
    else if (atual && atual.id === etapa.id) status = "atual";
    else if (
      IDS_ETAPAS_SEDE.indexOf(etapa.id) <
      IDS_ETAPAS_SEDE.indexOf(atual?.id || "torre")
    ) {
      status = "concluida";
    }

    const ehAtual = status === "atual";
    return {
      id: etapa.id,
      nome: etapa.nome,
      descricao: etapa.descricao,
      pct,
      status,
      custoManualTexto: formatarCusto(etapa.custoManual),
      custoConstrutoresTexto: formatarCusto(etapa.custoConstrutores),
      energiaManual: etapa.energiaManual,
      ganhoManualPct: etapa.ganhoManualPct,
      ganhoConstrutoresPct: etapa.ganhoConstrutoresPct,
      previewManual: ehAtual ? manual.pctDepois : null,
      previewConstrutores: ehAtual ? construtores.pctDepois : null,
      faltasManual: ehAtual ? manual.faltas : [],
      faltasConstrutores: ehAtual ? construtores.faltas : [],
      podeManual: ehAtual && manual.ok,
      podeConstrutores: ehAtual && construtores.ok,
    };
  });
}
