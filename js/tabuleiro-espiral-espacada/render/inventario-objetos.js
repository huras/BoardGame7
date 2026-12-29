/**
 * Inventário de objetos + descarte forçado no tile.
 */

import { progressoMissao } from "../dados/missoes.js";
import { LIMITE_OBJETOS } from "../dados/objetos.js";

/**
 * Painel Items (lista do inventário).
 * @param {ParentNode} raiz
 * @param {() => { objetos?: object[] }} obterJogador
 */
export function criarPainelInventario(raiz, obterJogador) {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "items-botao";
  btn.textContent = "Items";
  btn.setAttribute("aria-expanded", "false");
  btn.setAttribute("aria-controls", "painel-items");

  const painel = document.createElement("div");
  painel.id = "painel-items";
  painel.className = "items-painel";
  painel.hidden = true;
  painel.setAttribute("role", "dialog");
  painel.setAttribute("aria-label", "Items");
  painel.innerHTML = `
    <header class="items-painel__cabeca">
      <h2 class="items-painel__titulo">Items</h2>
      <span class="items-painel__contador" data-items-contador>0/${LIMITE_OBJETOS}</span>
      <button type="button" class="items-painel__fechar" data-items-fechar aria-label="Fechar">×</button>
    </header>
    <ul class="items-painel__lista" data-items-lista></ul>
    <p class="items-painel__vazio" data-items-vazio>Nenhum objeto.</p>
    <h3 class="items-painel__secao">Missões</h3>
    <ul class="items-painel__lista" data-missoes-lista></ul>
    <p class="items-painel__vazio" data-missoes-vazio>Nenhuma missão.</p>
  `;

  const elLista = painel.querySelector("[data-items-lista]");
  const elVazio = painel.querySelector("[data-items-vazio]");
  const elContador = painel.querySelector("[data-items-contador]");
  const elFechar = painel.querySelector("[data-items-fechar]");
  const elMissoes = painel.querySelector("[data-missoes-lista]");
  const elMissoesVazio = painel.querySelector("[data-missoes-vazio]");

  function atualizarMissoes() {
    const missoes = obterJogador().missoes ?? [];
    elMissoes?.replaceChildren();
    if (elMissoesVazio) elMissoesVazio.hidden = missoes.length > 0;
    for (const missao of missoes) {
      const li = document.createElement("li");
      li.className = `items-painel__item items-painel__item--${missao.estado}`;
      const estado =
        missao.estado === "concluida"
          ? "Concluída"
          : missao.estado === "falhou"
            ? "Falhou"
            : progressoMissao(missao);
      const nome = document.createElement("span");
      nome.className = "items-painel__nome";
      nome.textContent = `${missao.titulo} · ${estado}`;
      const desc = document.createElement("span");
      desc.className = "items-painel__efeito";
      desc.textContent = missao.descricao;
      li.append(nome, desc);
      elMissoes?.appendChild(li);
    }
  }

  function atualizar() {
    atualizarMissoes();
    const objs = obterJogador().objetos ?? [];
    if (elContador) {
      elContador.textContent = `${objs.length}/${LIMITE_OBJETOS}`;
    }
    if (elLista) elLista.replaceChildren();
    if (elVazio) elVazio.hidden = objs.length > 0;
    for (const carta of objs) {
      const li = document.createElement("li");
      li.className = "items-painel__item";
      li.innerHTML = `
        <span class="items-painel__nome">${carta.nome ?? "Objeto"}</span>
        <span class="items-painel__efeito">${carta.efeito === "caca-arremesso-extra" ? `Hunt: +1 arremesso${carta.bonusStr ? ` · +${carta.bonusStr} STR` : ""}` : (carta.texto ?? "")}</span>
      `;
      elLista?.appendChild(li);
    }
  }

  function abrir() {
    atualizar();
    painel.hidden = false;
    btn.setAttribute("aria-expanded", "true");
  }

  function fechar() {
    painel.hidden = true;
    btn.setAttribute("aria-expanded", "false");
  }

  btn.addEventListener("click", () => {
    if (painel.hidden) abrir();
    else fechar();
  });
  elFechar?.addEventListener("click", fechar);

  raiz.appendChild(btn);
  raiz.appendChild(painel);

  return Object.freeze({ atualizar, abrir, fechar, botao: btn, painel });
}

/**
 * Escolhe qual objeto deixar no tile (inventário cheio).
 * Resolve por índice para não confundir cópias com o mesmo id.
 * @param {ParentNode} raiz
 * @param {object[]} candidatos
 * @returns {Promise<{ descartada: object, indice: number }>}
 */
export function aguardarDescarteObjeto(raiz, candidatos) {
  return new Promise((resolve) => {
    const el = document.createElement("div");
    el.className = "descarte-objetos";
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-modal", "true");
    el.setAttribute("aria-label", "Descartar objeto");
    el.innerHTML = `
      <div class="descarte-objetos__painel">
        <p class="descarte-objetos__titulo">Inventário cheio (${LIMITE_OBJETOS})</p>
        <p class="descarte-objetos__sub">Escolha um objeto para deixar neste tile.</p>
        <div class="descarte-objetos__lista" data-descarte-lista></div>
      </div>
    `;
    const lista = el.querySelector("[data-descarte-lista]");
    candidatos.forEach((carta, indice) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "descarte-objetos__botao";
      btn.textContent = carta.nome ?? `Objeto ${indice + 1}`;
      btn.addEventListener("click", () => {
        el.remove();
        resolve({ descartada: carta, indice });
      });
      lista?.appendChild(btn);
    });
    raiz.appendChild(el);
    lista?.querySelector("button")?.focus();
  });
}
