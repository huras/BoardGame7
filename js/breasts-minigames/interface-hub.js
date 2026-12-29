import {
  listarJogos,
  obterJogoPadrao,
  obterJogoPorId,
} from "./registro-jogos.js";

export function criarInterfaceHub(raiz = document) {
  const canvas = raiz.querySelector("[data-canvas-jogo]");
  const seletor = raiz.querySelector("[data-seletor-jogo]");
  const elInstrucao = raiz.querySelector("[data-instrucao]");
  const elTempo = raiz.querySelector("[data-tempo]");
  const elMelhor = raiz.querySelector("[data-melhor]");
  const elSeed = raiz.querySelector("[data-seed]");
  const elFeedback = raiz.querySelector("[data-feedback]");
  const btnReiniciar = raiz.querySelector("[data-reiniciar]");
  const btnNovaSeed = raiz.querySelector("[data-nova-seed]");

  const jogos = listarJogos();
  let jogoAtivo = null;
  let animacaoId = 0;
  let ultimoTempo = 0;

  function popularSeletor() {
    if (!seletor) return;
    seletor.innerHTML = "";
    for (const jogo of jogos) {
      const opt = document.createElement("option");
      opt.value = jogo.id;
      opt.textContent = jogo.nome;
      seletor.appendChild(opt);
    }
  }

  function montarContexto() {
    return {
      canvas,
      elTempo,
      elMelhor,
      elSeed,
      elFeedback,
    };
  }

  function trocarJogo(id) {
    const def = obterJogoPorId(id) ?? obterJogoPadrao();
    if (elInstrucao) elInstrucao.textContent = def.instrucao;
    if (seletor && seletor.value !== def.id) seletor.value = def.id;

    jogoAtivo?.destruir?.();
    jogoAtivo = def.criar(montarContexto());
    jogoAtivo.iniciar();
    jogoAtivo.redimensionar?.();
  }

  function laço(agoraMs) {
    const agora = agoraMs * 0.001;
    const dt = Math.min(0.05, Math.max(0, agora - (ultimoTempo || agora)));
    ultimoTempo = agora;
    jogoAtivo?.atualizar?.(dt);
    jogoAtivo?.desenhar?.();
    animacaoId = requestAnimationFrame(laço);
  }

  function iniciar() {
    popularSeletor();
    const inicial = obterJogoPadrao();
    if (seletor) seletor.value = inicial.id;
    trocarJogo(inicial.id);

    seletor?.addEventListener("change", () => {
      trocarJogo(seletor.value);
    });
    btnReiniciar?.addEventListener("click", () => jogoAtivo?.reiniciar?.());
    btnNovaSeed?.addEventListener("click", () => jogoAtivo?.novaSeed?.());

    ultimoTempo = 0;
    animacaoId = requestAnimationFrame(laço);
  }

  function destruir() {
    cancelAnimationFrame(animacaoId);
    jogoAtivo?.destruir?.();
    jogoAtivo = null;
  }

  return { iniciar, destruir, trocarJogo };
}
