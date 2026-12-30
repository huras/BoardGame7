import { criarAudioMenu } from "./nucleo/audio-menu.js";
import { criarEntradaMenu } from "./nucleo/entrada-menu.js";
import { criarEstadoMenu } from "./nucleo/estado-menu.js";
import { criarInterfaceMenu } from "./nucleo/interface-menu.js";
import { TELAS_PADRAO, proximoAjuste } from "./nucleo/itens-menu.js";
import { criarOpcoes } from "./nucleo/opcoes.js";
import { MENUS, MENU_PADRAO } from "./registro-menus.js";
import { criarPipelineMenu } from "./render/pipeline-menu.js";
import { obterQualidade } from "./render/qualidade.js";

const DESTINOS = { comecar: "terceira-pessoa.html", sair: "index.html" };

const pagina = document.querySelector("[data-menu-pagina]");
const canvas = document.querySelector("[data-menu-canvas]");
const painel = document.querySelector("[data-menu-painel]");
const cargaTexto = document.querySelector("[data-menu-carga-texto]");
const cargaBarra = document.querySelector("[data-menu-carga-barra]");
const seletor = document.querySelector("[data-menu-seletor]");
const caixaSeletor = document.querySelector("[data-menu-seletor-caixa]");
const seletorElenco = document.querySelector("[data-menu-elenco]");
const caixaElenco = document.querySelector("[data-menu-elenco-caixa]");

function armazenamento() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

const url = new URL(location.href);
let idMenu = Object.hasOwn(MENUS, url.searchParams.get("menu") ?? "") ? url.searchParams.get("menu") : MENU_PADRAO;
const ELENCOS_ABRIGO = { princesa: "Princesa", anteriores: "Anteriores" };
let idElenco = Object.hasOwn(ELENCOS_ABRIGO, url.searchParams.get("elenco") ?? "") ? url.searchParams.get("elenco") : "princesa";
const opcoes = criarOpcoes(armazenamento());
const estado = criarEstadoMenu(TELAS_PADRAO);
const audio = criarAudioMenu(opcoes.valores.volume);
const pipeline = criarPipelineMenu(canvas);
const ponteiro = { x: 0, y: 0 };

let cenaMenu = null;
let carregando = false;
let qualidadeMontada = null;
let ocultoDesde = 0;

const interfaceMenu = criarInterfaceMenu(painel, {
  aoApontar: (i) => tratar(estado.selecionar(i)),
  aoClicar: (i, passo) => {
    if (estado.modo !== "ativo") return;
    estado.selecionar(i);
    if (passo) tratar(estado.comando(passo < 0 ? "esquerda" : "direita"));
    else tratar(estado.comando("confirmar"));
  },
});

function desenhar() {
  interfaceMenu.desenhar(estado, opcoes.valores);
  pagina.classList.toggle("esta-sem-menu", estado.modo !== "ativo");
  pagina.classList.toggle("movimento-reduzido", opcoes.valores.movimentoReduzido);
}

function tratar(evento) {
  if (!evento) return;
  switch (evento.tipo) {
    case "selecao":
      audio.tocar("mover");
      cenaMenu?.aoSelecionar(estado.indice, estado.tela);
      break;
    case "tela":
      audio.tocar(evento.voltando ? "voltar" : "confirmar");
      cenaMenu?.aoSelecionar(estado.indice, estado.tela);
      if (evento.voltando) aplicarQualidade();
      break;
    case "ajuste": {
      const { ajuste } = evento.item;
      const atual = opcoes.valores[ajuste.chave];
      const novo = proximoAjuste(ajuste, atual, evento.passo, evento.circular);
      if (novo !== atual) {
        opcoes.definir(ajuste.chave, novo);
        audio.tocar("ajuste");
      }
      break;
    }
    case "oculto":
      audio.tocar("confirmar");
      ocultoDesde = performance.now();
      cenaMenu?.aoOcultar?.(true);
      break;
    case "visivel":
      audio.tocar("voltar");
      cenaMenu?.aoOcultar?.(false);
      break;
    case "acao":
      sairPara(evento.acao);
      break;
  }
  desenhar();
}

function sairPara(acao) {
  const destino = DESTINOS[acao];
  let duracao = 0.6;
  if (acao === "comecar") {
    audio.tocar("iniciar");
    duracao = cenaMenu?.aoIniciar() ?? 1.5;
  } else {
    audio.tocar("confirmar");
  }
  if (opcoes.valores.movimentoReduzido) duracao = Math.min(duracao, 0.5);
  pagina.classList.add("esta-saindo");
  setTimeout(() => location.assign(destino), duracao * 1000);
}

const entrada = criarEntradaMenu((comando) => {
  if (carregando || !cenaMenu) return;
  tratar(estado.comando(comando));
});

for (const [id, { rotulo }] of Object.entries(MENUS)) seletor.add(new Option(rotulo, id));
seletor.value = idMenu;
for (const [id, rotulo] of Object.entries(ELENCOS_ABRIGO)) seletorElenco.add(new Option(rotulo, id));
seletorElenco.value = idElenco;

function sincronizarSeletorElenco() {
  const visivel = idMenu === "abrigo-prata";
  caixaElenco.hidden = !visivel;
  seletorElenco.value = idElenco;
}

caixaSeletor.addEventListener("pointerdown", (e) => e.stopPropagation());
caixaElenco.addEventListener("pointerdown", (e) => e.stopPropagation());
seletor.addEventListener("keydown", (e) => {
  if (e.code === "Escape") seletor.blur();
});
seletorElenco.addEventListener("keydown", (e) => {
  if (e.code === "Escape") seletorElenco.blur();
});
seletor.addEventListener("change", () => {
  if (carregando || seletor.value === idMenu || !Object.hasOwn(MENUS, seletor.value)) return;
  idMenu = seletor.value;
  url.searchParams.set("menu", idMenu);
  history.replaceState(null, "", url);
  seletor.blur();
  sincronizarSeletorElenco();
  audio.tocar("ajuste");
  montarCena().catch(falhar);
});
seletorElenco.addEventListener("change", () => {
  if (carregando || idMenu !== "abrigo-prata" || seletorElenco.value === idElenco) return;
  if (!Object.hasOwn(ELENCOS_ABRIGO, seletorElenco.value) || !cenaMenu?.trocarElenco) return;
  idElenco = seletorElenco.value;
  url.searchParams.set("elenco", idElenco);
  history.replaceState(null, "", url);
  seletorElenco.blur();
  audio.tocar("ajuste");
  trocarElencoCena().catch(falhar);
});
sincronizarSeletorElenco();

// Qualquer clique fora do painel traz o menu oculto de volta.
pagina.addEventListener("pointerdown", () => {
  if (estado.modo === "oculto" && performance.now() - ocultoDesde > 150) tratar(estado.comando("qualquer"));
});
window.addEventListener("pointermove", (e) => {
  ponteiro.x = (e.clientX / window.innerWidth) * 2 - 1;
  ponteiro.y = (e.clientY / window.innerHeight) * 2 - 1;
});
document.addEventListener("pointerleave", () => {
  ponteiro.x = ponteiro.y = 0;
});

opcoes.ouvir((valores, chave) => {
  if (chave === "volume") audio.definirVolume(valores.volume);
});

const proximoQuadro = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));

async function progresso(fracao, texto) {
  cargaBarra.style.setProperty("--progresso", String(fracao));
  if (texto) cargaTexto.textContent = texto;
  await proximoQuadro();
}

async function trocarElencoCena() {
  carregando = true;
  seletor.disabled = true;
  seletorElenco.disabled = true;
  pagina.classList.remove("esta-pronto");
  painel.classList.add("esta-oculto");
  await progresso(0.2, "Trocando as personagens…");
  await cenaMenu.trocarElenco(idElenco);
  await progresso(1);
  carregando = false;
  seletor.disabled = false;
  seletorElenco.disabled = false;
  cenaMenu.aoSelecionar(estado.indice, estado.tela);
  pagina.classList.add("esta-pronto");
  desenhar();
}

async function montarCena() {
  carregando = true;
  seletor.disabled = true;
  seletorElenco.disabled = true;
  pagina.dataset.menu = idMenu;
  sincronizarSeletorElenco();
  pagina.classList.remove("esta-pronto");
  painel.classList.add("esta-oculto");
  const nivel = opcoes.valores.qualidade;
  const qualidade = obterQualidade(nivel);
  if (cenaMenu) {
    pipeline.desligar();
    cenaMenu.liberar();
    cenaMenu = null;
  }
  await progresso(0.02, "Carregando…");
  const criar = await MENUS[idMenu].carregar();
  pipeline.preparar(qualidade);
  cenaMenu = await criar({ renderer: pipeline.renderer, qualidade, progresso });
  qualidadeMontada = nivel;
  pipeline.ligar(cenaMenu);
  await progresso(0.97, "Preparando…");
  await pipeline.aquecer();
  await progresso(1);
  carregando = false;
  seletor.disabled = false;
  seletorElenco.disabled = false;
  cenaMenu.aoSelecionar(estado.indice, estado.tela);
  pagina.classList.add("esta-pronto");
  desenhar();
}

function aplicarQualidade() {
  if (carregando || opcoes.valores.qualidade === qualidadeMontada) return;
  montarCena().catch(falhar);
}

function falhar(erro) {
  console.error(erro);
  carregando = false;
  seletor.disabled = false;
  seletorElenco.disabled = false;
  pagina.classList.remove("esta-pronto");
  cargaTexto.textContent = "Não foi possível abrir o menu.";
}

let anterior = performance.now();
const quadro = { ponteiro, movimento: 1, reduzido: false };
function laco(agora) {
  const dt = Math.min(0.1, Math.max(0, (agora - anterior) / 1000));
  anterior = agora;
  entrada.atualizar(dt);
  if (cenaMenu && !carregando) {
    const o = opcoes.valores;
    quadro.reduzido = o.movimentoReduzido;
    quadro.movimento = o.movimentoCamera && !o.movimentoReduzido ? 1 : 0;
    cenaMenu.atualizar(dt, quadro);
    pipeline.renderizar(dt);
  }
  requestAnimationFrame(laco);
}

window.addEventListener("resize", () => pipeline.redimensionar());
window.addEventListener("pageshow", (e) => {
  if (e.persisted) location.reload();
});
window.addEventListener("pagehide", (e) => {
  if (e.persisted) return;
  entrada.liberar();
  interfaceMenu.liberar();
  audio.liberar();
  pipeline.desligar();
  cenaMenu?.liberar();
  cenaMenu = null;
  pipeline.liberar();
});

requestAnimationFrame(laco);
montarCena().catch(falhar);
