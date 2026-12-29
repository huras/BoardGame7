import * as THREE from "three";
import { ativarMapaHud } from "../compartilhado/mapa-hud.js";
import { criarAnimador } from "../vitrine-tabuleiro/nucleo/animador.js";
import { gerarSemente, lerSementeDaUrl } from "../vitrine-tabuleiro/nucleo/aleatorio.js";
import { criarCena } from "../vitrine-tabuleiro/render/cena.js";
import { ativarTeclado } from "../vitrine-tabuleiro/interacao/teclado.js";
import { BIOMAS, montarCatalogoDeBiomas } from "./dados/biomas.js";
import { PARAMETROS as P } from "./dados/parametros.js";
import { contarBiomas, gerarMapa } from "./nucleo/gerador-mapa.js";
import {
  casaNoPonto,
  criarGrade,
  limitesDoMundo,
  posicaoDaCasa,
} from "./nucleo/grade-deslocada.js";
import { sortearVariantes } from "./nucleo/variantes.js";
import { ativarPonteiroMapa } from "./interacao/ponteiro-mapa.js";
import { carregarTexturasReduzidas } from "./render/carregador-reduzido.js";
import { montarMapa3d } from "./render/mapa3d.js";

const elCanvas = document.querySelector("[data-canvas]");
const elCarregando = document.querySelector("[data-carregando]");
const elGerar = document.querySelector('[data-acao="gerar"]');
const elTamanho = document.querySelector("[data-tamanho]");
const elSemente = document.querySelector("[data-semente]");
const elSementeMenu = document.querySelector("[data-semente-menu]");
const elLegenda = document.querySelector("[data-legenda]");
const elInfo = document.querySelector("[data-info]");
const elAnuncio = document.querySelector("[data-anuncio]");

const TEXTO_INFO_PADRAO = "Passe o mouse para ver o bioma · Setas movem a câmera";

const SETAS_PAN = new Set(["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"]);

const movimentoReduzido = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function anunciar(texto) {
  elAnuncio.textContent = texto;
}

function atualizarSementes(valor) {
  const texto = String(valor);
  if (elSemente) elSemente.textContent = texto;
  if (elSementeMenu) elSementeMenu.textContent = texto;
}

function lerTamanhoDaUrl(parametros) {
  const bruto = Number.parseInt(parametros.get("tamanho") ?? "", 10);
  return P.tamanhos.includes(bruto) ? bruto : P.tamanhoInicial;
}

function sincronizarUrl(tamanho, semente) {
  const url = new URL(window.location.href);
  url.searchParams.set("tamanho", String(tamanho));
  url.searchParams.set("semente", String(semente));
  window.history.replaceState(null, "", url);
}

function enquadramentoDoMapa(grade) {
  const { metadeX, metadeZ } = limitesDoMundo(grade);
  return {
    raio: Math.max(metadeX, metadeZ) * P.folgaEnquadramento,
    limiteSombra: 4,
    limitePan: { x: metadeX * P.limitePanFracao, z: metadeZ * P.limitePanFracao },
  };
}

function montarLegenda(catalogo, biomaPorCasa) {
  const contagem = contarBiomas(biomaPorCasa);
  const itens = BIOMAS.filter((bioma) => contagem.has(bioma.id))
    .sort((a, b) => contagem.get(b.id) - contagem.get(a.id))
    .map((bioma) => {
      const dados = catalogo.get(bioma.id);
      const item = document.createElement("li");
      item.className = "biomas__legenda-item";

      const marca = document.createElement("span");
      marca.className = "biomas__legenda-cor";
      marca.style.setProperty("--cor-bioma", `#${bioma.cor.toString(16).padStart(6, "0")}`);

      let sufixo = "";
      if (dados.provisorio) sufixo = " (sem imagens)";
      else if (dados.emprestado) sufixo = " (imagens de reserva)";
      const nome = document.createElement("span");
      nome.textContent = `${bioma.nome}${sufixo}`;

      const total = document.createElement("strong");
      total.textContent = String(contagem.get(bioma.id));

      item.append(marca, nome, total);
      return item;
    });
  elLegenda.replaceChildren(...itens);
}

async function iniciar() {
  const parametros = new URLSearchParams(window.location.search);
  let tamanho = lerTamanhoDaUrl(parametros);
  const sementeInicial = lerSementeDaUrl(parametros) ?? gerarSemente();

  for (const lado of P.tamanhos) {
    const opcao = document.createElement("option");
    opcao.value = String(lado);
    opcao.textContent = `${lado}x${lado}`;
    elTamanho.append(opcao);
  }
  elTamanho.value = String(tamanho);

  /** @type {{ menuAberto: () => boolean, definirMenuAberto: (aberto: boolean) => void }} */
  let hud = { menuAberto: () => false, definirMenuAberto: () => {} };

  const palco = criarCena(elCanvas, {
    raioEnquadramento: 20,
    permitirPan: true,
    azimuteLivre: true,
    faixaZoom: P.faixaZoom,
    sombras: false,
  });
  const animador = criarAnimador(palco.pedirQuadro);
  /** Texturas já enviadas à GPU, por id de imagem; só baixa o que ainda falta. */
  const texturas = new Map();
  async function garantirTexturas(imagens) {
    const faltantes = imagens.filter((imagem) => !texturas.has(imagem.id));
    if (faltantes.length === 0) return;
    const novas = await carregarTexturasReduzidas(faltantes, palco.renderer);
    for (const [id, resultado] of novas) texturas.set(id, resultado);
  }

  let grade = criarGrade(tamanho);
  let catalogo = montarCatalogoDeBiomas();
  let biomaPorCasa = [];
  let mapa = null;
  let destaque = -1;
  let foco = -1;
  let selecionada = -1;
  let ocupado = true;
  let semente = sementeInicial;

  /** @type {Set<string>} */
  const teclasPan = new Set();
  const eixoFrente = new THREE.Vector3();
  const eixoDireita = new THREE.Vector3();
  const eixoCima = new THREE.Vector3(0, 1, 0);

  palco.aoQuadro((dt) => {
    const animando = animador.atualizar();
    const movendo = mapa ? mapa.atualizar(dt) : false;
    let paneando = false;

    if (teclasPan.size && !ocupado && !hud.menuAberto()) {
      let mx = 0;
      let mz = 0;
      if (teclasPan.has("ArrowLeft")) mx -= 1;
      if (teclasPan.has("ArrowRight")) mx += 1;
      if (teclasPan.has("ArrowUp")) mz += 1;
      if (teclasPan.has("ArrowDown")) mz -= 1;
      if (mx || mz) {
        palco.camera.getWorldDirection(eixoFrente);
        eixoFrente.y = 0;
        if (eixoFrente.lengthSq() < 1e-6) eixoFrente.set(0, 0, -1);
        else eixoFrente.normalize();
        eixoDireita.crossVectors(eixoFrente, eixoCima).normalize();
        const vel = palco.controles.getDistance() * P.velocidadePanSetas * dt;
        const len = Math.hypot(mx, mz) || 1;
        palco.panar(
          ((eixoDireita.x * mx + eixoFrente.x * mz) / len) * vel,
          ((eixoDireita.z * mx + eixoFrente.z * mz) / len) * vel,
        );
        paneando = true;
      }
    }

    return animando || movendo || paneando || teclasPan.size > 0;
  });

  function textoDaCasa(casa) {
    const { linha, coluna } = posicaoDaCasa(grade, casa);
    return `${catalogo.get(biomaPorCasa[casa]).nome}, coluna ${coluna + 1}, linha ${linha + 1}`;
  }

  /** O painel mostra a casa sob o mouse ou em foco; sem nenhuma, a selecionada. */
  function atualizarInfo() {
    const casa = destaque >= 0 ? destaque : foco >= 0 ? foco : selecionada;
    elInfo.textContent = casa >= 0 ? textoDaCasa(casa) : TEXTO_INFO_PADRAO;
  }

  function sincronizar() {
    mapa.definirDestaque(destaque);
    mapa.definirFoco(foco);
    mapa.definirSelecionada(selecionada);
    atualizarInfo();
    palco.pedirQuadro();
  }

  function definirControlesOcupados(valor) {
    ocupado = valor;
    elGerar.disabled = valor;
    elTamanho.disabled = valor;
  }

  /** Gera o mapa da semente, monta a cena e roda a entrada animada. */
  async function construir(novoTamanho, novaSemente) {
    definirControlesOcupados(true);
    destaque = -1;
    foco = -1;
    selecionada = -1;

    mapa?.destruir();
    mapa = null;

    tamanho = novoTamanho;
    semente = novaSemente;
    grade = criarGrade(tamanho);
    catalogo = montarCatalogoDeBiomas();

    biomaPorCasa = gerarMapa(grade, semente).biomaPorCasa;
    const variante = sortearVariantes(grade, biomaPorCasa, catalogo, semente);

    // Só baixa as imagens que o mapa gerado de fato usa
    const usadas = new Map();
    biomaPorCasa.forEach((idBioma, casa) => {
      const imagem = catalogo.get(idBioma).imagens[variante[casa]];
      if (imagem) usadas.set(imagem.id, imagem);
    });
    await garantirTexturas([...usadas.values()]);

    mapa = montarMapa3d(palco.cena, { grade, catalogo, biomaPorCasa, variante, texturas });
    palco.definirEnquadramento(enquadramentoDoMapa(grade));
    montarLegenda(catalogo, biomaPorCasa);
    atualizarSementes(semente);
    elTamanho.value = String(tamanho);
    sincronizarUrl(tamanho, semente);
    sincronizar();

    if (!movimentoReduzido()) {
      const entrada = mapa.iniciarEntrada();
      palco.pedirQuadro();
      await entrada;
    }
    palco.pedirQuadro();

    anunciar(`Mapa ${tamanho} por ${tamanho} gerado.`);
    definirControlesOcupados(false);
  }

  await construir(tamanho, sementeInicial);
  elCarregando.remove();
  elCanvas.setAttribute("aria-busy", "false");

  ativarPonteiroMapa({
    canvas: elCanvas,
    camera: palco.camera,
    casaNoPonto: (x, z) => casaNoPonto(grade, x, z),
    alturaPlano: () => mapa?.alturaDeSelecao ?? 0,
    aoDestacar: (casa) => {
      destaque = casa;
      if (mapa) sincronizar();
    },
    aoClicar: (casa) => {
      if (ocupado) return;
      foco = -1;
      selecionada = casa >= 0 && casa !== selecionada ? casa : -1;
      sincronizar();
      if (selecionada >= 0) anunciar(textoDaCasa(selecionada));
    },
  });

  ativarTeclado(elCanvas, {
    ignorarSetas: true,
    aoFocar: (ativo = true) => {
      if (ocupado) return;
      // Setas panam a câmera; o anel de foco por Tab ainda aponta uma casa
      if (!ativo) {
        foco = -1;
        sincronizar();
        return;
      }
      if (!elCanvas.matches(":focus-visible")) return;
      foco = foco >= 0 ? foco : Math.floor(grade.total / 2);
      sincronizar();
      if (foco >= 0) anunciar(textoDaCasa(foco));
    },
    aoMover: () => {},
    aoAtivar: () => {
      if (ocupado || foco < 0) return;
      selecionada = foco === selecionada ? -1 : foco;
      sincronizar();
      anunciar(textoDaCasa(foco));
    },
    aoLimpar: () => {
      if (ocupado) return;
      selecionada = -1;
      sincronizar();
    },
  });

  function alvoTecladoEhCampo(alvo) {
    return (
      alvo instanceof HTMLInputElement ||
      alvo instanceof HTMLTextAreaElement ||
      alvo instanceof HTMLSelectElement ||
      (alvo instanceof HTMLElement && alvo.isContentEditable)
    );
  }

  hud = ativarMapaHud({
    aoEscapar: () => {
      teclasPan.clear();
      if (ocupado) return;
      selecionada = -1;
      sincronizar();
    },
    aoMudarMenu: (aberto) => {
      if (aberto) teclasPan.clear();
    },
  });

  window.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape") return;
    if (!SETAS_PAN.has(ev.key) || alvoTecladoEhCampo(ev.target) || hud.menuAberto()) {
      return;
    }
    ev.preventDefault();
    if (!teclasPan.has(ev.key)) {
      teclasPan.add(ev.key);
      palco.pedirQuadro();
    }
  });

  window.addEventListener("keyup", (ev) => {
    if (SETAS_PAN.has(ev.key)) teclasPan.delete(ev.key);
  });

  window.addEventListener("blur", () => teclasPan.clear());

  elGerar.addEventListener("click", () => {
    if (!ocupado) construir(tamanho, gerarSemente());
  });

  elTamanho.addEventListener("change", () => {
    if (ocupado) return;
    const novo = Number.parseInt(elTamanho.value, 10);
    if (P.tamanhos.includes(novo)) construir(novo, gerarSemente());
  });
}

iniciar().catch((erro) => {
  console.error("Falha ao iniciar o mapa de biomas", erro);
  elCarregando.hidden = false;
  elCarregando.textContent = "Não foi possível iniciar o mapa 3D (WebGL indisponível?).";
});
