import { SLOTS_ITEM_MAX } from "../params.js";
import {
  TIPOS_ITEM,
  itemEhCura,
  itemPodeSerUsado,
  obterDefItem,
  obterSpriteItem,
} from "../dados/itens.js";

/**
 * Painel de mochila (4 slots): Usar / Equipar.
 * Só renderiza DOM quando aberto; callbacks não tocam o motor.
 *
 * @param {HTMLElement} host
 * @param {{
 *   aoUsar?: (indice: number) => void,
 *   aoEquipar?: (indice: number) => void,
 *   aoFechar?: () => void,
 * }} [callbacks]
 */
export function criarBagHud(host, callbacks = {}) {
  const painel = document.createElement("div");
  painel.className = "bt-bag";
  painel.hidden = true;
  painel.setAttribute("role", "dialog");
  painel.setAttribute("aria-modal", "true");
  painel.setAttribute("aria-label", "Mochila");
  painel.innerHTML = `
    <div class="bt-bag-cabeca">
      <p class="bt-bag-titulo">Mochila</p>
      <button type="button" class="bt-bag-fechar" data-bag-fechar aria-label="Fechar mochila">×</button>
    </div>
    <div class="bt-bag-grade" data-bag-grade></div>
    <p class="bt-bag-detalhe" data-bag-detalhe></p>
    <div class="bt-bag-acoes">
      <button type="button" class="bt-botao" data-bag-usar disabled>Usar</button>
      <button type="button" class="bt-botao" data-bag-equipar disabled>Equipar</button>
    </div>
  `;
  host.appendChild(painel);

  const el = {
    painel,
    grade: painel.querySelector("[data-bag-grade]"),
    detalhe: painel.querySelector("[data-bag-detalhe]"),
    btnUsar: painel.querySelector("[data-bag-usar]"),
    btnEquipar: painel.querySelector("[data-bag-equipar]"),
    btnFechar: painel.querySelector("[data-bag-fechar]"),
  };

  /** @type {null | { unidadeId: string, assinatura: string, slots: object[], selecionado: number, podeAgir: boolean, timelineDesbloqueada: boolean }} */
  let sessao = null;

  function assinaturaInventario(unidade, ctx) {
    const itens = Array.isArray(unidade?.itens) ? unidade.itens : [];
    const partes = itens.map(
      (i) => `${i.id}:${i.tipo}:${unidade.armaEquipada === i.tipo ? 1 : 0}`,
    );
    return `${unidade?.id || ""}|${itens.length}|${ctx.podeAgir ? 1 : 0}|${
      ctx.timelineDesbloqueada ? 1 : 0
    }|${unidade?.hp}/${unidade?.hpMax}|${partes.join(",")}`;
  }

  function fechar() {
    if (!sessao) return;
    sessao = null;
    painel.hidden = true;
    painel.classList.remove("esta-aberta");
    callbacks.aoFechar?.();
  }

  function atualizarDetalheEAcoes() {
    if (!sessao) return;
    const idx = sessao.selecionado;
    const slot = idx >= 0 ? sessao.slots[idx] : null;
    if (!slot || slot.vazio) {
      el.detalhe.textContent = "Selecione um item.";
      el.btnUsar.disabled = true;
      el.btnEquipar.disabled = true;
      return;
    }

    const meta = obterDefItem(slot.tipo);
    const desc = meta?.descricao || "";
    const badge = slot.equipado ? " · Equipado" : "";
    el.detalhe.textContent = `${slot.nome}${badge}${desc ? ` — ${desc}` : ""}`;

    const curaSemAlvo =
      itemEhCura(meta) &&
      slot.tipo === TIPOS_ITEM.ERVA_HP &&
      slot.hpCheio;
    const podeUsar =
      sessao.podeAgir &&
      itemPodeSerUsado(meta) &&
      !curaSemAlvo &&
      !(
        slot.tipo === TIPOS_ITEM.RELOGIO_TEMPORAL &&
        sessao.timelineDesbloqueada
      );
    const podeEquipar =
      meta?.categoria === "arma" && !slot.equipado;

    el.btnUsar.disabled = !podeUsar;
    el.btnEquipar.disabled = !podeEquipar;
    el.btnUsar.textContent =
      slot.tipo === TIPOS_ITEM.RELOGIO_TEMPORAL ? "Ativar" : "Usar";
  }

  function pintarGrade() {
    if (!sessao) return;
    el.grade.innerHTML = "";
    for (let i = 0; i < SLOTS_ITEM_MAX; i++) {
      const slot = sessao.slots[i] || { vazio: true, indice: i };
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "bt-bag-slot";
      btn.dataset.indice = String(i);
      if (slot.vazio) {
        btn.classList.add("esta-vazio");
        btn.disabled = true;
        btn.innerHTML = `<span class="bt-bag-slot-nome">—</span>`;
      } else {
        if (sessao.selecionado === i) btn.classList.add("esta-selecionado");
        if (slot.equipado) btn.classList.add("esta-equipado");
        if (slot.icone) btn.classList.add("tem-icone");
        const cat = slot.categoria || "";
        const iconeHtml = slot.icone
          ? `<img class="bt-bag-slot-icone" src="${slot.icone}" alt="" draggable="false" />`
          : "";
        btn.innerHTML = `
          ${iconeHtml}
          <span class="bt-bag-slot-cat">${cat}</span>
          <span class="bt-bag-slot-nome">${slot.nome}</span>
          ${slot.equipado ? '<span class="bt-bag-slot-badge">Eq</span>' : ""}
        `;
        btn.addEventListener("click", () => {
          if (!sessao) return;
          sessao.selecionado = i;
          pintarGrade();
          atualizarDetalheEAcoes();
        });
      }
      el.grade.appendChild(btn);
    }
    atualizarDetalheEAcoes();
  }

  /**
   * @param {object} unidade
   * @param {{ podeAgir?: boolean, timelineDesbloqueada?: boolean }} [ctx]
   */
  function montarSlots(unidade, ctx = {}) {
    const itens = Array.isArray(unidade?.itens) ? unidade.itens : [];
    /** @type {object[]} */
    const slots = [];
    for (let i = 0; i < SLOTS_ITEM_MAX; i++) {
      const inst = itens[i];
      if (!inst) {
        slots.push({ vazio: true, indice: i });
        continue;
      }
      const meta = obterDefItem(inst.tipo);
      const cat =
        meta?.categoria === "arma"
          ? "Arma"
          : meta?.categoria === "chave"
            ? "Chave"
            : meta?.categoria === "consumivel"
              ? "Usável"
              : "";
      slots.push({
        vazio: false,
        indice: i,
        id: inst.id,
        tipo: inst.tipo,
        nome: inst.nome || meta?.nome || "Item",
        categoria: cat,
        icone: obterSpriteItem(inst.tipo),
        equipado: Boolean(
          meta?.categoria === "arma" && unidade.armaEquipada === inst.tipo,
        ),
        hpCheio: unidade.hp >= unidade.hpMax,
      });
    }
    return slots;
  }

  /**
   * @param {object | null} unidade
   * @param {{ podeAgir?: boolean, timelineDesbloqueada?: boolean }} [ctx]
   */
  function abrir(unidade, ctx = {}) {
    if (!unidade?.viva || unidade.equipe !== "jogador") {
      fechar();
      return;
    }
    const podeAgir = Boolean(ctx.podeAgir);
    const timelineDesbloqueada = Boolean(ctx.timelineDesbloqueada);
    const assinatura = assinaturaInventario(unidade, {
      podeAgir,
      timelineDesbloqueada,
    });
    const mesma =
      sessao &&
      sessao.unidadeId === unidade.id &&
      sessao.assinatura === assinatura &&
      !painel.hidden;
    if (mesma) return;

    const slots = montarSlots(unidade, ctx);
    const selecionadoAntes = sessao?.selecionado ?? 0;
    sessao = {
      unidadeId: unidade.id,
      assinatura,
      slots,
      selecionado:
        selecionadoAntes >= 0 && selecionadoAntes < slots.length
          ? selecionadoAntes
          : 0,
      podeAgir,
      timelineDesbloqueada,
    };
    painel.hidden = false;
    requestAnimationFrame(() => painel.classList.add("esta-aberta"));
    pintarGrade();
  }

  /**
   * Atualiza se já estiver aberta (mesma unidade).
   * @param {object | null} unidade
   * @param {{ podeAgir?: boolean, timelineDesbloqueada?: boolean }} [ctx]
   */
  function sincronizar(unidade, ctx = {}) {
    if (painel.hidden || !sessao) return;
    if (!unidade?.viva || unidade.id !== sessao.unidadeId) {
      fechar();
      return;
    }
    abrir(unidade, ctx);
  }

  function estaAberta() {
    return Boolean(sessao) && !painel.hidden;
  }

  el.btnFechar.addEventListener("click", () => fechar());
  el.btnUsar.addEventListener("click", () => {
    if (!sessao || sessao.selecionado < 0) return;
    callbacks.aoUsar?.(sessao.selecionado);
  });
  el.btnEquipar.addEventListener("click", () => {
    if (!sessao || sessao.selecionado < 0) return;
    callbacks.aoEquipar?.(sessao.selecionado);
  });

  return {
    abrir,
    fechar,
    sincronizar,
    estaAberta,
    painel,
  };
}
