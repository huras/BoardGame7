import {
  TAREFAS_TRABALHO,
  LIMITE_COMIDA,
  contarColetores,
  contarComida,
  rotuloTarefa,
  sincronizarTrabalhadoresComParty,
} from "../aldeia/trabalhadores.js";
import {
  filtrarPartyParaMissao,
  listarMissoesAldeia,
  validarSelecaoMissao,
} from "../aldeia/missoes.js";
import { msRestantesDiaAldeia } from "../aldeia/acoes-aldeia.js";

/**
 * HUD de gestão da aldeia (modo cidade).
 * @param {HTMLElement} raiz
 * @param {{
 *   obterEstadoAldeia: () => import("../aldeia/estado-aldeia.js").EstadoAldeia | null,
 *   obterParty: () => object[],
 *   aoAtribuir: (trabalhadorId: string, tarefa: string) => void,
 *   aoPassarDia: () => void,
 *   aoIniciarMissao: (missaoId: string, unidades: object[]) => void,
 *   aoAbrirMapa?: () => void,
 * }} callbacks
 */
export function criarHudAldeia(raiz, callbacks) {
  const painel = document.createElement("aside");
  painel.className = "bt-aldeia";
  painel.hidden = true;
  painel.setAttribute("aria-hidden", "true");
  painel.innerHTML = `
    <div class="bt-aldeia-cabecalho">
      <h2 class="bt-aldeia-titulo">Aldeia</h2>
      <p class="bt-aldeia-dia" data-aldeia-dia>Dia 1</p>
      <button type="button" class="bt-botao bt-aldeia-mapa-btn" data-abrir-mapa title="Tabuleiro">
        Tabuleiro
      </button>
    </div>
    <div class="bt-aldeia-recursos" data-aldeia-recursos>
      <span class="bt-aldeia-chip" data-chip-madeira>Madeira <strong>0</strong></span>
      <span class="bt-aldeia-chip" data-chip-comida>Comida <strong>0</strong></span>
    </div>
    <div class="bt-aldeia-abas">
      <button type="button" class="bt-botao bt-aldeia-aba esta-ativa" data-aba="trabalho">Trabalho</button>
      <button type="button" class="bt-botao bt-aldeia-aba" data-aba="missoes">Missões</button>
    </div>
    <div class="bt-aldeia-corpo" data-painel-trabalho>
      <p class="bt-aldeia-sub">Gerencie a party: madeira (galpão fora do portão), nabos (2 fazendas) ou combate.</p>
      <div class="bt-aldeia-lista" data-lista-trabalhadores></div>
      <button type="button" class="bt-botao primario bt-aldeia-dia-btn" data-passar-dia>
        Passar o dia <span data-dia-countdown></span>
      </button>
      <div class="bt-aldeia-confirmacao" data-confirmacao-dia hidden>
        <p class="bt-aldeia-confirmacao-texto" data-confirmacao-texto></p>
        <div class="bt-aldeia-confirmacao-acoes">
          <button type="button" class="bt-botao" data-confirmacao-nao>Cancelar</button>
          <button type="button" class="bt-botao primario" data-confirmacao-sim>Passar mesmo assim</button>
        </div>
      </div>
    </div>
    <div class="bt-aldeia-corpo" data-painel-missoes hidden>
      <p class="bt-aldeia-sub">Só quem está na Party do herói combate. Máx. 6.</p>
      <div class="bt-aldeia-lista" data-lista-missoes></div>
      <div class="bt-aldeia-deploy" data-deploy hidden>
        <p class="bt-aldeia-sub" data-deploy-titulo>Escolha o grupo</p>
        <div class="bt-aldeia-lista" data-lista-party></div>
        <p class="bt-aldeia-aviso" data-deploy-aviso></p>
        <div class="bt-aldeia-deploy-acoes">
          <button type="button" class="bt-botao" data-deploy-voltar>Voltar</button>
          <button type="button" class="bt-botao primario" data-deploy-confirmar disabled>
            Partir
          </button>
        </div>
      </div>
    </div>
  `;
  raiz.appendChild(painel);

  const elDia = painel.querySelector("[data-aldeia-dia]");
  const elMadeira = painel.querySelector("[data-chip-madeira] strong");
  const elComida = painel.querySelector("[data-chip-comida] strong");
  const listaTrab = painel.querySelector("[data-lista-trabalhadores]");
  const listaMissoes = painel.querySelector("[data-lista-missoes]");
  const painelTrabalho = painel.querySelector("[data-painel-trabalho]");
  const painelMissoes = painel.querySelector("[data-painel-missoes]");
  const blocoDeploy = painel.querySelector("[data-deploy]");
  const listaParty = painel.querySelector("[data-lista-party]");
  const elDeployTitulo = painel.querySelector("[data-deploy-titulo]");
  const elDeployAviso = painel.querySelector("[data-deploy-aviso]");
  const botaoConfirmar = painel.querySelector("[data-deploy-confirmar]");
  const botaoVoltar = painel.querySelector("[data-deploy-voltar]");
  const botaoPassarDia = painel.querySelector("[data-passar-dia]");
  const elDiaCountdown = painel.querySelector("[data-dia-countdown]");
  const blocoConfirmacao = painel.querySelector("[data-confirmacao-dia]");
  const elConfirmacaoTexto = painel.querySelector("[data-confirmacao-texto]");
  const botaoConfirmacaoNao = painel.querySelector("[data-confirmacao-nao]");
  const botaoConfirmacaoSim = painel.querySelector("[data-confirmacao-sim]");

  /** @type {string | null} */
  let missaoDeployId = null;
  /** @type {Set<string>} */
  let idsSelecionados = new Set();
  let abaAtual = "trabalho";

  /**
   * @param {number} ms
   */
  function formatarCountdown(ms) {
    const totalSeg = Math.max(0, Math.ceil(ms / 1000));
    const min = Math.floor(totalSeg / 60);
    const seg = totalSeg % 60;
    return `${min}:${String(seg).padStart(2, "0")}`;
  }

  function atualizarRelogioDia() {
    const est = estadoAldeia();
    if (!est) return;
    const restante = msRestantesDiaAldeia(est);
    const texto = formatarCountdown(restante);
    if (elDia) elDia.textContent = `Dia ${est.dia} · ${texto}`;
    if (elDiaCountdown) elDiaCountdown.textContent = `(${texto})`;
  }

  function ocultarConfirmacaoDia() {
    if (blocoConfirmacao) blocoConfirmacao.hidden = true;
  }

  function mostrarConfirmacaoDia(texto) {
    if (elConfirmacaoTexto) elConfirmacaoTexto.textContent = texto;
    if (blocoConfirmacao) blocoConfirmacao.hidden = false;
  }

  function executarPassarDia() {
    ocultarConfirmacaoDia();
    callbacks.aoPassarDia?.();
    sincronizar();
  }

  function tentarPassarDia() {
    const est = estadoAldeia();
    const coletores = contarColetores(est?.trabalhadores);
    if (coletores <= 0 && (est?.trabalhadores || []).length) {
      mostrarConfirmacaoDia(
        "Ninguém está coletando madeira ou comida. Passar o dia mesmo assim?",
      );
      return;
    }
    executarPassarDia();
  }

  function estadoAldeia() {
    return callbacks.obterEstadoAldeia?.() || null;
  }

  function mostrarAba(aba) {
    abaAtual = aba;
    painel.querySelectorAll("[data-aba]").forEach((b) => {
      b.classList.toggle("esta-ativa", b.getAttribute("data-aba") === aba);
    });
    const missoes = aba === "missoes";
    if (painelTrabalho) painelTrabalho.hidden = missoes;
    if (painelMissoes) painelMissoes.hidden = !missoes;
    if (!missoes) fecharDeploy();
    else ocultarConfirmacaoDia();
  }

  function fecharDeploy() {
    missaoDeployId = null;
    idsSelecionados = new Set();
    if (blocoDeploy) blocoDeploy.hidden = true;
    if (listaMissoes) listaMissoes.hidden = false;
  }

  function renderTrabalhadores() {
    const est = estadoAldeia();
    if (!listaTrab || !est) return;
    sincronizarTrabalhadoresComParty(est, callbacks.obterParty?.() || []);
    listaTrab.innerHTML = "";
    const comidaOcupada = contarComida(est.trabalhadores);
    for (const t of est.trabalhadores || []) {
      const item = document.createElement("div");
      item.className = "bt-aldeia-item bt-aldeia-item-trabalho";
      const sprite = t.sprite || "";
      const naParty = t.tarefa === TAREFAS_TRABALHO.PARTY;
      const naComida = t.tarefa === TAREFAS_TRABALHO.COMIDA;
      if (naParty) item.classList.add("esta-na-party");
      else if (
        t.tarefa !== TAREFAS_TRABALHO.MADEIRA &&
        t.tarefa !== TAREFAS_TRABALHO.COMIDA
      ) {
        item.classList.add("esta-ocioso");
      }
      const comidaCheia = !naComida && comidaOcupada >= LIMITE_COMIDA;
      const retrato = sprite
        ? `<img class="bt-aldeia-retrato" src="${sprite}" alt="" width="48" height="48" loading="lazy" decoding="async" />`
        : `<div class="bt-aldeia-retrato bt-aldeia-retrato-vazio" aria-hidden="true"></div>`;
      item.innerHTML = `
        <div class="bt-aldeia-item-linha">
          ${retrato}
          <div class="bt-aldeia-item-corpo">
            <div class="bt-aldeia-item-topo">
              <strong>${t.nome}</strong>
              <span class="bt-aldeia-item-meta">${rotuloTarefa(t.tarefa)}</span>
            </div>
            <div class="bt-aldeia-item-acoes">
              <button type="button" class="bt-botao${t.tarefa === TAREFAS_TRABALHO.MADEIRA ? " esta-ativo" : ""}" data-trab="${t.id}" data-tarefa="${TAREFAS_TRABALHO.MADEIRA}">Madeira</button>
              <button type="button" class="bt-botao${naComida ? " esta-ativo" : ""}" data-trab="${t.id}" data-tarefa="${TAREFAS_TRABALHO.COMIDA}"${comidaCheia ? " disabled title=\"As duas fazendas já estão ocupadas\"" : ""}>Nabos (${comidaOcupada}/${LIMITE_COMIDA})</button>
              <button type="button" class="bt-botao${naParty ? " esta-ativo" : ""}" data-trab="${t.id}" data-tarefa="${TAREFAS_TRABALHO.PARTY}">Party</button>
            </div>
          </div>
        </div>
      `;
      listaTrab.appendChild(item);
    }
  }

  function renderMissoes() {
    if (!listaMissoes) return;
    listaMissoes.innerHTML = "";
    for (const m of listarMissoesAldeia()) {
      const card = document.createElement("div");
      card.className = "bt-aldeia-item";
      card.innerHTML = `
        <div class="bt-aldeia-item-topo">
          <strong>${m.nome}</strong>
          <span class="bt-aldeia-item-meta">até ${m.maxUnidades}</span>
        </div>
        <p class="bt-aldeia-item-desc">${m.descricao}</p>
        <button type="button" class="bt-botao primario" data-abrir-missao="${m.id}">
          Preparar
        </button>
      `;
      listaMissoes.appendChild(card);
    }
  }

  function partyDisponivel() {
    const est = estadoAldeia();
    const party = callbacks.obterParty?.() || [];
    if (est) sincronizarTrabalhadoresComParty(est, party);
    return filtrarPartyParaMissao(party, est);
  }

  function atualizarDeploy() {
    const missoes = listarMissoesAldeia();
    const missao = missoes.find((m) => m.id === missaoDeployId);
    if (!missao || !listaParty || !botaoConfirmar) return;
    if (elDeployTitulo) {
      elDeployTitulo.textContent = `${missao.nome} — escolha até ${missao.maxUnidades}`;
    }
    const party = partyDisponivel();
    listaParty.innerHTML = "";
    for (const u of party) {
      const id = u.id;
      const marcado = idsSelecionados.has(id);
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `bt-aldeia-party-btn${marcado ? " esta-selecionado" : ""}`;
      btn.dataset.unitId = id;
      btn.innerHTML = `<strong>${u.nome || id}</strong><span>HP ${u.hp}/${u.hpMax}</span>`;
      btn.addEventListener("click", () => {
        if (idsSelecionados.has(id)) idsSelecionados.delete(id);
        else if (idsSelecionados.size < missao.maxUnidades) {
          idsSelecionados.add(id);
        }
        atualizarDeploy();
      });
      listaParty.appendChild(btn);
    }
    const selecionadas = party.filter((u) => idsSelecionados.has(u.id));
    const validacao = validarSelecaoMissao(missao, selecionadas);
    botaoConfirmar.disabled = !validacao.ok;
    if (elDeployAviso) {
      elDeployAviso.textContent = validacao.ok
        ? `${selecionadas.length}/${missao.maxUnidades} selecionadas`
        : validacao.mensagem || "";
    }
  }

  function abrirDeploy(missaoId) {
    missaoDeployId = missaoId;
    idsSelecionados = new Set();
    if (listaMissoes) listaMissoes.hidden = true;
    if (blocoDeploy) blocoDeploy.hidden = false;
    atualizarDeploy();
  }

  function sincronizar() {
    const est = estadoAldeia();
    if (!est) return;
    atualizarRelogioDia();
    if (elMadeira) elMadeira.textContent = String(est.madeira);
    if (elComida) elComida.textContent = String(est.comida);
    renderTrabalhadores();
    if (abaAtual === "missoes") {
      if (missaoDeployId) atualizarDeploy();
      else renderMissoes();
    }
  }

  painel.querySelectorAll("[data-aba]").forEach((b) => {
    b.addEventListener("click", () => {
      mostrarAba(b.getAttribute("data-aba") || "trabalho");
      sincronizar();
    });
  });

  listaTrab?.addEventListener("click", (ev) => {
    const alvo = ev.target;
    if (!(alvo instanceof HTMLElement)) return;
    const id = alvo.getAttribute("data-trab");
    const tarefa = alvo.getAttribute("data-tarefa");
    if (!id || !tarefa) return;
    callbacks.aoAtribuir?.(id, tarefa);
    sincronizar();
  });

  botaoPassarDia?.addEventListener("click", () => {
    tentarPassarDia();
  });

  botaoConfirmacaoNao?.addEventListener("click", () => {
    ocultarConfirmacaoDia();
  });

  botaoConfirmacaoSim?.addEventListener("click", () => {
    executarPassarDia();
  });

  painel.querySelector("[data-abrir-mapa]")?.addEventListener("click", () => {
    callbacks.aoAbrirMapa?.();
  });

  listaMissoes?.addEventListener("click", (ev) => {
    const alvo = ev.target;
    if (!(alvo instanceof HTMLElement)) return;
    const id = alvo.getAttribute("data-abrir-missao");
    if (!id) return;
    abrirDeploy(id);
  });

  botaoVoltar?.addEventListener("click", () => {
    fecharDeploy();
    renderMissoes();
  });

  botaoConfirmar?.addEventListener("click", () => {
    const missao = listarMissoesAldeia().find((m) => m.id === missaoDeployId);
    if (!missao) return;
    const party = partyDisponivel().filter((u) => idsSelecionados.has(u.id));
    const validacao = validarSelecaoMissao(missao, party);
    if (!validacao.ok) return;
    callbacks.aoIniciarMissao?.(missao.id, party);
  });

  function definirVisivel(visivel) {
    painel.hidden = !visivel;
    painel.setAttribute("aria-hidden", visivel ? "false" : "true");
    painel.classList.toggle("esta-visivel", visivel);
    if (visivel) {
      mostrarAba(abaAtual);
      sincronizar();
    } else {
      fecharDeploy();
      ocultarConfirmacaoDia();
    }
  }

  /**
   * @param {"trabalho" | "missoes"} [aba]
   */
  function abrir(aba) {
    definirVisivel(true);
    if (aba) mostrarAba(aba);
    sincronizar();
  }

  return {
    sincronizar,
    atualizarRelogioDia,
    definirVisivel,
    abrir,
    abrirTrabalho: () => abrir("trabalho"),
    abrirMissoes: () => abrir("missoes"),
    estaVisivel: () => !painel.hidden,
  };
}
