import { ativarMapaHud } from "../compartilhado/mapa-hud.js";
import { CENARIOS } from "./dados/imagens.js";
import { criarAnimador } from "./nucleo/animador.js";
import { gerarSemente, lerSementeDaUrl } from "./nucleo/aleatorio.js";
import {
  alternarSelecao,
  criarEstado,
  limparSelecao,
  redistribuir,
} from "./nucleo/estado.js";
import { vizinhaOcupada } from "./nucleo/grade.js";
import { carregarTexturas } from "./render/carregador.js";
import { criarCena } from "./render/cena.js";
import { montarTabuleiro3d } from "./render/tabuleiro3d.js";
import { animarEmbaralhamento, animarEntrada } from "./interacao/embaralhar.js";
import { ativarPonteiro } from "./interacao/ponteiro.js";
import { ativarTeclado } from "./interacao/teclado.js";

const elCanvas = document.querySelector("[data-canvas]");
const elCarregando = document.querySelector("[data-carregando]");
const elBotao = document.querySelector('[data-acao="embaralhar"]');
const elSemente = document.querySelector("[data-semente]");
const elAnuncio = document.querySelector("[data-anuncio]");

const movimentoReduzido = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function anunciar(texto) {
  elAnuncio.textContent = texto;
}

function mostrarSemente(semente) {
  elSemente.textContent = String(semente);
  const url = new URL(window.location.href);
  url.searchParams.set("semente", String(semente));
  url.searchParams.delete("seed");
  window.history.replaceState(null, "", url);
}

async function iniciar() {
  const parametros = new URLSearchParams(window.location.search);
  const semente = lerSementeDaUrl(parametros) ?? gerarSemente();
  const hud = ativarMapaHud();

  const palco = criarCena(elCanvas);
  const texturas = await carregarTexturas(CENARIOS, palco.renderer);

  let estado = criarEstado(CENARIOS, semente);
  const tabuleiro = montarTabuleiro3d(palco.cena, estado, texturas);
  const animador = criarAnimador(palco.pedirQuadro);

  palco.aoQuadro((dt) => {
    const animando = animador.atualizar();
    const movendo = tabuleiro.atualizar(dt);
    return animando || movendo;
  });
  palco.redimensionar();

  elCarregando.remove();
  elCanvas.setAttribute("aria-busy", "false");
  mostrarSemente(estado.semente);

  let destaqueId = null;
  let focoId = null;
  let ocupado = true;

  function descricaoDaPeca(id) {
    const peca = tabuleiro.pecas.get(id);
    const casa = estado.casas[id] + 1;
    const selecionada = estado.selecionado === id ? ", selecionado" : "";
    return `${peca.cenario.descricao}, casa ${casa}${selecionada}`;
  }

  function sincronizar() {
    tabuleiro.definirAlvos({
      destaqueId,
      focoId,
      selecionadoId: estado.selecionado,
    });
    palco.pedirQuadro();
  }

  function pecaNaCasa(casa) {
    for (const [id] of tabuleiro.pecas) {
      if (estado.casas[id] === casa) return id;
    }
    return null;
  }

  function atualizarEstado(novo) {
    estado = novo;
    sincronizar();
  }

  ativarPonteiro({
    canvas: elCanvas,
    camera: palco.camera,
    malhas: tabuleiro.malhas,
    aoDestacar: (id) => {
      destaqueId = id;
      sincronizar();
    },
    aoClicar: (id) => {
      if (ocupado) return;
      focoId = null;
      atualizarEstado(id ? alternarSelecao(estado, id) : limparSelecao(estado));
      if (id) anunciar(descricaoDaPeca(id));
    },
  });

  ativarTeclado(elCanvas, {
    aoFocar: (ativo = true) => {
      focoId = ativo ? (focoId ?? pecaNaCasa(0)) : null;
      sincronizar();
      if (focoId) anunciar(descricaoDaPeca(focoId));
    },
    aoMover: (deltaLinha, deltaColuna) => {
      if (ocupado) return;
      const atual = focoId ? estado.casas[focoId] : 0;
      const destino = focoId ? vizinhaOcupada(atual, deltaLinha, deltaColuna) : 0;
      focoId = pecaNaCasa(destino);
      sincronizar();
      anunciar(descricaoDaPeca(focoId));
    },
    aoAtivar: () => {
      if (ocupado || !focoId) return;
      atualizarEstado(alternarSelecao(estado, focoId));
      anunciar(descricaoDaPeca(focoId));
    },
    aoLimpar: () => {
      if (hud.menuAberto()) return;
      atualizarEstado(limparSelecao(estado));
    },
  });

  elBotao.addEventListener("click", async () => {
    if (ocupado) return;
    ocupado = true;
    elBotao.disabled = true;
    destaqueId = null;

    const proximo = redistribuir(limparSelecao(estado), gerarSemente());
    atualizarEstado(proximo);
    if (movimentoReduzido()) {
      tabuleiro.posicionar(proximo);
    } else {
      await animarEmbaralhamento(tabuleiro, animador, proximo);
    }
    mostrarSemente(estado.semente);
    anunciar("Cenários embaralhados.");

    palco.pedirQuadro();
    elBotao.disabled = false;
    ocupado = false;
  });

  if (movimentoReduzido()) {
    tabuleiro.posicionar(estado);
    palco.pedirQuadro();
  } else {
    await animarEntrada(tabuleiro, animador);
  }
  elBotao.disabled = false;
  ocupado = false;
}

iniciar().catch((erro) => {
  console.error("Falha ao iniciar a vitrine do tabuleiro", erro);
  elCarregando.hidden = false;
  elCarregando.textContent =
    "Não foi possível iniciar o tabuleiro 3D (WebGL indisponível?).";
});
