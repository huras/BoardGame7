import { criarJogoTerceiraPessoa } from "./jogo-terceira-pessoa.js";
import { MAPAS, MAPA_PADRAO } from "./mapas.js";
import { CORPOS, corposPorGrupo } from "./corpos.js";
import { anexarLancaCaca } from "./personagem-jogavel.js";

const canvas = document.querySelector("[data-canvas-jogo]");
const elStatus = document.querySelector("[data-status]");
const elHud = document.querySelector("[data-hud]");
const elCorpo = document.querySelector("[data-corpo]");
const elMapa = document.querySelector("[data-mapa]");
const elPlacar = document.querySelector("[data-placar]");
const elementosCombate = {
  mira: document.querySelector("[data-mira]"),
  acerto: document.querySelector("[data-acerto]"),
  armas: document.querySelector("[data-armas]"),
  statusArma: document.querySelector("[data-arma-status]"),
  trava: document.querySelector("[data-trava]"),
  autoMira: document.querySelector("[data-auto-mira]"),
};

if (!canvas) {
  throw new Error("Canvas do jogo não encontrado.");
}

const CORPO_PADRAO = "manequim";

const avisar = (texto) => {
  if (elStatus) elStatus.textContent = texto;
};

/** Corpos já criados ficam guardados para a troca ser instantânea. */
const personagens = new Map();
/** Corpos ainda carregando, para não baixar o mesmo duas vezes. */
const carregando = new Map();
let pedido = 0;
let corpoAtual = null;
let licaoCaca = false;

function obterCorpo(id) {
  if (personagens.has(id)) return personagens.get(id);
  if (!carregando.has(id)) {
    const criado = CORPOS[id].criar();
    if (!(criado instanceof Promise)) {
      personagens.set(id, criado);
      return criado;
    }
    carregando.set(
      id,
      criado
        .then((personagem) => {
          personagens.set(id, personagem);
          return personagem;
        })
        .finally(() => carregando.delete(id)),
    );
  }
  return carregando.get(id);
}

/** Troca o corpo; devolve o id que ficou em uso. */
async function escolherCorpo(jogo, id) {
  pedido += 1;
  const meu = pedido;
  try {
    let personagem = obterCorpo(id);
    if (personagem instanceof Promise) {
      avisar(`Carregando ${CORPOS[id].rotulo}…`);
      personagem = await personagem;
    }
    if (meu !== pedido) return corpoAtual;
    if (licaoCaca && id === "brika") anexarLancaCaca(personagem);
    jogo.trocarPersonagem(personagem);
    corpoAtual = id;
    avisar("");
  } catch (erro) {
    console.error(erro);
    if (meu === pedido) avisar(erro.message);
  }
  return corpoAtual;
}

const CHAVE_AJUDA = "terceira-pessoa:ajuda-aberta";

/** Botão "?" mostra/esconde a lista de controles (fechada por padrão; lembra a escolha). */
function ligarAjuda() {
  const botao = document.querySelector("[data-ajuda-botao]");
  const dica = document.querySelector("[data-dica]");
  if (!botao || !dica) return;
  const aplicar = (aberta) => {
    dica.hidden = !aberta;
    botao.setAttribute("aria-expanded", String(aberta));
    botao.setAttribute("aria-label", aberta ? "Esconder controles" : "Mostrar controles");
  };
  aplicar(localStorage.getItem(CHAVE_AJUDA) === "1");
  botao.addEventListener("click", () => {
    const aberta = dica.hidden;
    aplicar(aberta);
    localStorage.setItem(CHAVE_AJUDA, aberta ? "1" : "0");
    // Sem isso o Espaço (pulo) apertaria o botão de novo.
    canvas.focus();
  });
}

/** Liga um seletor da página a um parâmetro da URL. */
function ligarSeletor(elemento, url, parametro, aoMudar) {
  elemento?.addEventListener("change", () => {
    aoMudar(elemento.value);
    url.searchParams.set(parametro, elemento.value);
    history.replaceState(null, "", url);
    canvas.focus();
  });
}

async function iniciar() {
  ligarAjuda();
  const url = new URL(location.href);
  const mapaInicial = MAPAS[url.searchParams.get("mapa")] ? url.searchParams.get("mapa") : MAPA_PADRAO;
  const cena = url.searchParams.get("cena") ?? "";
  licaoCaca = mapaInicial === "savana-cacada" && cena === "licao";
  const inicial = licaoCaca ? "brika" : (CORPOS[url.searchParams.get("corpo")] ? url.searchParams.get("corpo") : (MAPAS[mapaInicial].corpo ?? CORPO_PADRAO));
  for (const { rotulo, corpos } of corposPorGrupo()) {
    const grupo = document.createElement("optgroup");
    grupo.label = rotulo;
    grupo.append(...corpos.map((c) => new Option(c.rotulo, c.id)));
    elCorpo?.append(grupo);
  }
  for (const [id, { rotulo }] of Object.entries(MAPAS)) elMapa?.add(new Option(rotulo, id));
  if (elCorpo) elCorpo.value = inicial;
  if (elMapa) elMapa.value = mapaInicial;

  const jogo = await criarJogoTerceiraPessoa({
    canvas,
    hud: elHud,
    aoAvisar: avisar,
    mapa: mapaInicial,
    elementosCombate,
    placar: elPlacar,
    // ?inimigos=0 desliga as defensoras; ?dificuldade=facil|normal|dificil
    opcoesInimigos: {
      inimigos: url.searchParams.get("inimigos") !== "0",
      dificuldade: url.searchParams.get("dificuldade") ?? "normal",
      modo: url.searchParams.get("modo") ?? "fuga",
      cena,
    },
  });
  const mostrarCorpo = (id) => {
    if (!id || !elCorpo) return;
    elCorpo.value = id;
    if (url.searchParams.has("corpo")) {
      url.searchParams.set("corpo", id);
      history.replaceState(null, "", url);
    }
  };
  if (!(await escolherCorpo(jogo, inicial))) {
    const falha = elStatus?.textContent;
    mostrarCorpo(await escolherCorpo(jogo, CORPO_PADRAO));
    jogo.iniciar();
    avisar(falha);
  } else {
    jogo.iniciar();
    avisar("");
  }

  ligarSeletor(elCorpo, url, "corpo", async (id) => {
    const pedidoCorpo = licaoCaca ? "brika" : id;
    const emUso = await escolherCorpo(jogo, pedidoCorpo);
    if (elCorpo.value === id || licaoCaca) mostrarCorpo(emUso);
  });
  ligarSeletor(elMapa, url, "mapa", async (id) => {
    jogo.trocarMapa(id);
    const corpo = licaoCaca && id === "savana-cacada" ? "brika" : MAPAS[id]?.corpo;
    if (corpo && corpo !== corpoAtual) {
      if (elCorpo) elCorpo.value = corpo;
      mostrarCorpo(await escolherCorpo(jogo, corpo));
    }
  });

  window.addEventListener("pagehide", (evento) => {
    if (evento.persisted) return;
    jogo.liberar();
    for (const personagem of personagens.values()) {
      for (const d of personagem.disposaveis) d.dispose();
    }
  });
}

iniciar().catch((erro) => {
  avisar(erro.message);
  console.error(erro);
});
