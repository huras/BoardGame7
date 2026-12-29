import { formatarPorcento, formatarTempo } from "./utilitarios.js";
import { NIVEIS } from "./niveis.js";

/**
 * @param {Document | HTMLElement} raiz
 */
export function criarHud(raiz) {
  const elTempo = raiz.querySelector("[data-tempo]");
  const elMalha = raiz.querySelector("[data-malha]");
  const elEstado = raiz.querySelector("[data-estado]");
  const elTorque = raiz.querySelector("[data-torque]");
  const elInstrucao = raiz.querySelector("[data-instrucao]");
  const elFeedback = raiz.querySelector("[data-feedback]");
  const elSeletor = raiz.querySelector("[data-seletor-nivel]");
  const btnCorda = raiz.querySelector("[data-corda]");
  const btnReiniciar = raiz.querySelector("[data-reiniciar]");
  const btnProximo = raiz.querySelector("[data-proximo]");

  function popularNiveis(indiceAtual) {
    if (!elSeletor) return;
    elSeletor.innerHTML = "";
    NIVEIS.forEach((n, i) => {
      const opt = document.createElement("option");
      opt.value = String(i);
      opt.textContent = n.nome;
      if (i === indiceAtual) opt.selected = true;
      elSeletor.appendChild(opt);
    });
  }

  function definirInstrucao(texto) {
    if (elInstrucao) elInstrucao.textContent = texto;
  }

  /**
   * @param {object} s
   */
  function atualizar(s) {
    if (elTempo) elTempo.textContent = formatarTempo(s.tempo ?? 0);
    if (elMalha) elMalha.textContent = formatarPorcento(s.precisaoMedia);
    if (elTorque) {
      elTorque.textContent =
        s.torqueResidual > 0.01 ? s.torqueResidual.toFixed(2) : "—";
    }
    if (elEstado) {
      if (s.venceu) elEstado.textContent = "Aprovado";
      else if (s.falhou) elEstado.textContent = "Emperrado";
      else if (s.rodando) elEstado.textContent = "Em marcha";
      else elEstado.textContent = "Montagem";
    }
    if (btnCorda) {
      btnCorda.disabled = Boolean(s.venceu);
      btnCorda.textContent = s.rodando ? "Parar" : "Dar corda";
    }
    if (btnProximo) {
      btnProximo.hidden = !s.venceu;
    }
  }

  /**
   * @param {string} texto
   * @param {"sucesso"|"erro"|"info"} [tipo]
   */
  function mostrarFeedback(texto, tipo = "info") {
    if (!elFeedback) return;
    elFeedback.hidden = false;
    elFeedback.textContent = texto;
    elFeedback.dataset.tipo = tipo;
  }

  function ocultarFeedback() {
    if (!elFeedback) return;
    elFeedback.hidden = true;
    elFeedback.textContent = "";
    delete elFeedback.dataset.tipo;
  }

  function onCorda(handler) {
    btnCorda?.addEventListener("click", handler);
  }

  function onReiniciar(handler) {
    btnReiniciar?.addEventListener("click", handler);
  }

  function onProximo(handler) {
    btnProximo?.addEventListener("click", handler);
  }

  function onNivel(handler) {
    elSeletor?.addEventListener("change", () => {
      handler(Number(elSeletor.value) || 0);
    });
  }

  return {
    popularNiveis,
    definirInstrucao,
    atualizar,
    mostrarFeedback,
    ocultarFeedback,
    onCorda,
    onReiniciar,
    onProximo,
    onNivel,
  };
}
