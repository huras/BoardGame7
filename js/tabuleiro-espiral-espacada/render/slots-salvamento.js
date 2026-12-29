/**
 * Lista de slots Save/Load dentro do menu sanduíche.
 */

import { QUANTIDADE_SLOTS, lerTodosSlots } from "../dados/salvamento.js";

const FORMATO_DATA = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
});

/**
 * @param {import("../dados/salvamento.js").DadosSave} dados
 */
function resumoDoSave(dados) {
  const j = dados.jogador;
  const data = FORMATO_DATA.format(new Date(dados.salvoEm));
  return `Lv.${j.nivel} · HP ${j.hp}/${j.hpMax} · turno ${j.turnos ?? 0} · ${data}`;
}

/**
 * @param {HTMLElement | null} container
 * @param {{
 *   aoSalvar: (slot: number) => Promise<void> | void,
 *   aoCarregar: (slot: number) => Promise<void> | void,
 *   podeAgir: () => boolean,
 * }} opcoes
 */
export function criarSlotsSalvamento(container, { aoSalvar, aoCarregar, podeAgir }) {
  if (!container) return Object.freeze({ atualizar() {} });

  const elLista = document.createElement("ul");
  elLista.className = "slots-save";
  const elAviso = document.createElement("p");
  elAviso.className = "slots-save__aviso";
  elAviso.textContent = "Salvar/carregar só entre turnos (antes de rolar).";
  container.replaceChildren(elLista, elAviso);

  function atualizar() {
    const slots = lerTodosSlots();
    const liberado = podeAgir();
    elAviso.hidden = liberado;
    elLista.replaceChildren();
    for (let i = 0; i < QUANTIDADE_SLOTS; i += 1) {
      const slot = i + 1;
      const dados = slots[i];
      const li = document.createElement("li");
      li.className = "slots-save__item";

      const info = document.createElement("div");
      info.className = "slots-save__info";
      const nome = document.createElement("span");
      nome.className = "slots-save__nome";
      nome.textContent = `Slot ${slot}`;
      const resumo = document.createElement("span");
      resumo.className = "slots-save__resumo";
      resumo.textContent = dados ? resumoDoSave(dados) : "Vazio";
      info.append(nome, resumo);

      const btnSalvar = document.createElement("button");
      btnSalvar.type = "button";
      btnSalvar.className = "slots-save__botao";
      btnSalvar.textContent = "Save";
      btnSalvar.disabled = !liberado;
      btnSalvar.addEventListener("click", async () => {
        if (dados && !window.confirm(`Sobrescrever o slot ${slot}?`)) return;
        await aoSalvar(slot);
        atualizar();
      });

      const btnCarregar = document.createElement("button");
      btnCarregar.type = "button";
      btnCarregar.className = "slots-save__botao slots-save__botao--carregar";
      btnCarregar.textContent = "Load";
      btnCarregar.disabled = !liberado || !dados;
      btnCarregar.addEventListener("click", async () => {
        if (!window.confirm(`Carregar o slot ${slot}? O progresso atual não salvo será perdido.`)) {
          return;
        }
        await aoCarregar(slot);
        atualizar();
      });

      li.append(info, btnSalvar, btnCarregar);
      elLista.appendChild(li);
    }
  }

  atualizar();
  return Object.freeze({ atualizar });
}
