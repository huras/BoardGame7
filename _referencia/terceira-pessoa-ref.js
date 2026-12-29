import * as THREE from "three";
import { criarJogoTerceiraPessoa } from "../js/terceira-pessoa/jogo-terceira-pessoa.js";
import { MAPAS, MAPA_PADRAO } from "../js/terceira-pessoa/mapas.js";
import { criarPersonagemAndroide, criarPersonagemAndroideFoguete, criarPersonagemAndroideHacker, criarPersonagemAndroidePrata, criarPersonagemAndroideRosa, criarPersonagemManequim } from "../js/terceira-pessoa/personagem-jogavel.js";
import { criarManequimLowPoly } from "../js/manequim-lowpoly/malha-manequim.js";
import { criarOlharCabeca } from "../js/manequim-lowpoly/expressao/olhar-cabeca.js";
import { CORPOS, carregarCorpo, encaixarCabeca } from "./corpos-referencia.js";

const canvas = document.querySelector("[data-canvas-jogo]");
const elStatus = document.querySelector("[data-status]");
const elHud = document.querySelector("[data-hud]");
const elCorpo = document.querySelector("[data-corpo]");
const elPecas = document.querySelector("[data-pecas]");
const elMapa = document.querySelector("[data-mapa]");

const COR_PELE_MANEQUIM = new THREE.Color(0xe3c0aa);
const avisar = (texto) => {
  elStatus.textContent = texto;
};

/** A nossa cabeça vem de um manequim só para isso; vai para o osso da cabeça do corpo escolhido. */
const doador = criarManequimLowPoly();
const cabeca = doador.articulacoes.Head;
const olharDoador = criarOlharCabeca({ Head: cabeca });
let matPele = null;
cabeca.traverse((o) => {
  if (!o.isMesh) return;
  o.castShadow = true;
  if (!matPele && o.material.vertexColors && !o.material.transparent) matPele = o.material;
});

/** Corpo de referência como personagem jogável (mesma interface do manequim). */
function personagemDeReferencia(corpo) {
  return {
    nome: corpo.id,
    grupo: corpo.grupo,
    articulacoes: corpo.articulacoes,
    opcoesRetarget: { manterRepouso: corpo.manterRepouso },
    antesDaPose: () => olharDoador.desfazer(),
    depoisDaPose(dt, { olharPara }) {
      corpo.fisicaSeios?.atualizar(dt);
      corpo.fisicaGluteos?.atualizar(dt);
      corpo.atualizarExtras(dt);
      doador.rosto.definirAlvoOlhar(olharPara ? olharDoador.medirAlvo(olharPara) : null);
      const estado = doador.rosto.atualizar(dt);
      olharDoador.aplicar(estado.cabeca);
    },
    disposaveis: [],
  };
}

/** Uma caixa por peça opcional (e orelhas/cauda); o estado fica guardado no corpo. */
function montarPecas(corpo) {
  elPecas.replaceChildren();
  const caixa = (rotulo, marcado, aoMudar) => {
    const entrada = document.createElement("input");
    entrada.type = "checkbox";
    entrada.checked = marcado;
    entrada.addEventListener("change", () => aoMudar(entrada.checked));
    const rotuloEl = document.createElement("label");
    rotuloEl.className = "terceira-pessoa__opcao";
    rotuloEl.append(entrada, ` ${rotulo}`);
    elPecas.append(rotuloEl);
  };
  if (!corpo) return;
  if (corpo.cauda) {
    corpo.caudaVisivel ??= true;
    caixa("Cauda", corpo.caudaVisivel, (v) => {
      corpo.caudaVisivel = v;
      corpo.cauda.definir(v ? "fisica" : "removida");
    });
  }
  if (corpo.malhasOrelhas.length) {
    caixa("Orelhas", corpo.malhasOrelhas[0].visible, (v) => {
      for (const m of corpo.malhasOrelhas) m.visible = v;
    });
  }
  for (const peca of corpo.pecas) {
    peca.visivel ??= true;
    caixa(peca.rotulo, peca.visivel, (v) => {
      peca.visivel = v;
      corpo.recortes.definir(peca.id, v);
    });
  }
}

const personagens = new Map();

async function escolherCorpo(jogo, id) {
  elCorpo.value = id;
  elCorpo.disabled = true;
  try {
    if (!personagens.has(id)) {
      if (id === "manequim") {
        personagens.set(id, { personagem: criarPersonagemManequim(), corpo: null });
      } else if (id === "androide") {
        personagens.set(id, { personagem: criarPersonagemAndroide(), corpo: null });
      } else if (id === "prata") {
        personagens.set(id, { personagem: criarPersonagemAndroidePrata(), corpo: null });
      } else if (id === "rosa") {
        personagens.set(id, { personagem: criarPersonagemAndroideRosa(), corpo: null });
      } else if (id === "foguete") {
        personagens.set(id, { personagem: criarPersonagemAndroideFoguete(), corpo: null });
      } else if (id === "hacker") {
        personagens.set(id, { personagem: criarPersonagemAndroideHacker(), corpo: null });
      } else {
        avisar(`Carregando ${CORPOS[id].rotulo}…`);
        const corpo = await carregarCorpo(id, { corPeleBase: COR_PELE_MANEQUIM });
        personagens.set(id, { personagem: personagemDeReferencia(corpo), corpo });
      }
    }
    const { personagem, corpo } = personagens.get(id);
    if (corpo) {
      encaixarCabeca(cabeca, corpo.ossoCabeca, corpo.encaixe);
      matPele?.color.copy(corpo.tom);
      corpo.cauda?.definir(corpo.caudaVisivel === false ? "removida" : "fisica");
    }
    jogo.trocarPersonagem(personagem);
    montarPecas(corpo);
    avisar("");
  } catch (erro) {
    avisar(erro.message);
    console.error(erro);
  } finally {
    elCorpo.disabled = false;
    canvas.focus();
  }
}

async function iniciar() {
  elCorpo.add(new Option("Manequim", "manequim"));
  elCorpo.add(new Option("Androide", "androide"));
  elCorpo.add(new Option("Androide Prata", "prata"));
  elCorpo.add(new Option("Androide Rosa", "rosa"));
  elCorpo.add(new Option("Androide Foguete", "foguete"));
  elCorpo.add(new Option("Androide Hacker", "hacker"));
  for (const [id, { rotulo }] of Object.entries(CORPOS)) elCorpo.add(new Option(rotulo, id));
  for (const [id, { rotulo }] of Object.entries(MAPAS)) elMapa.add(new Option(rotulo, id));
  const url = new URL(location.href);
  elMapa.value = MAPAS[url.searchParams.get("mapa")] ? url.searchParams.get("mapa") : MAPA_PADRAO;

  const jogo = await criarJogoTerceiraPessoa({
    canvas,
    hud: elHud,
    aoAvisar: avisar,
    mapa: elMapa.value,
    elementosCombate: {
      mira: document.querySelector("[data-mira]"),
      acerto: document.querySelector("[data-acerto]"),
      armas: document.querySelector("[data-armas]"),
      statusArma: document.querySelector("[data-arma-status]"),
      trava: document.querySelector("[data-trava]"),
    },
    placar: document.querySelector("[data-placar]"),
  });
  await escolherCorpo(jogo, elCorpo.value);
  jogo.iniciar();
  elCorpo.addEventListener("change", () => escolherCorpo(jogo, elCorpo.value));
  elMapa.addEventListener("change", () => {
    jogo.trocarMapa(elMapa.value);
    url.searchParams.set("mapa", elMapa.value);
    history.replaceState(null, "", url);
    canvas.focus();
  });
  window.__terceiraPessoaRef = { jogo, personagens, escolherCorpo: (id) => escolherCorpo(jogo, id) };
}

iniciar().catch((erro) => {
  avisar(erro.message);
  console.error(erro);
});
