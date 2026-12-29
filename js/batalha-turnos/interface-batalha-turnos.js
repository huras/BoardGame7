import { CENARIO_ARENA, ORDEM_GUERREIRAS } from "./dados-golpes.js";
import { aplicarLayoutNaFigura } from "./layout-lutadores.js";
import {
  concederXpPorDerrota,
  criarBatalha,
  escolherGolpeInimigo,
  executarGolpe,
  recuperarMana,
  verificarFimEquipes,
} from "./motor-batalha.js";

const CLASSES_ANIMACAO = [
  "esta-atacando",
  "esta-arremessando",
  "esta-atingido",
  "esta-esquivando",
];

const CLASSES_DESTAQUE = [
  "esta-decidindo",
  "esta-agindo",
  "esta-alvo-hover",
];

const PAUSA_INVESTIDA = 470;
const PAUSA_PROJETIL = 560;
const PAUSA_MEDIA = 760;
const PAUSA_DERROTA = 980;
const ATB_CHEIO = 100;
const VELOCIDADE_ATB = 0.0018;
const LIMIAR_ALPHA_ALVO = 24;

const cacheAlphaArte = new Map();

function esperar(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function obterImageDataArte(img) {
  const chave = img.currentSrc || img.src;
  if (!chave || !img.naturalWidth || !img.naturalHeight) {
    return null;
  }
  if (cacheAlphaArte.has(chave)) {
    return cacheAlphaArte.get(chave);
  }

  const canvas = document.createElement("canvas");
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const contexto = canvas.getContext("2d", { willReadFrequently: true });
  contexto.drawImage(img, 0, 0);
  try {
    const dados = contexto.getImageData(0, 0, canvas.width, canvas.height);
    cacheAlphaArte.set(chave, dados);
    return dados;
  } catch {
    return null;
  }
}

function mapearPontoNaArte(img, clientX, clientY, espelhada) {
  const retangulo = img.getBoundingClientRect();
  if (
    clientX < retangulo.left ||
    clientX > retangulo.right ||
    clientY < retangulo.top ||
    clientY > retangulo.bottom
  ) {
    return null;
  }

  const larguraNatural = img.naturalWidth;
  const alturaNatural = img.naturalHeight;
  if (!larguraNatural || !alturaNatural) {
    return null;
  }

  let localX = clientX - retangulo.left;
  let localY = clientY - retangulo.top;
  if (espelhada) {
    localX = retangulo.width - localX;
  }

  const escala = Math.min(
    retangulo.width / larguraNatural,
    retangulo.height / alturaNatural,
  );
  const desenhadaLargura = larguraNatural * escala;
  const desenhadaAltura = alturaNatural * escala;
  const deslocamentoX = (retangulo.width - desenhadaLargura) / 2;
  const deslocamentoY = retangulo.height - desenhadaAltura;

  const xNaArte = localX - deslocamentoX;
  const yNaArte = localY - deslocamentoY;
  if (
    xNaArte < 0 ||
    yNaArte < 0 ||
    xNaArte >= desenhadaLargura ||
    yNaArte >= desenhadaAltura
  ) {
    return null;
  }

  return {
    x: Math.min(larguraNatural - 1, Math.floor(xNaArte / escala)),
    y: Math.min(alturaNatural - 1, Math.floor(yNaArte / escala)),
  };
}

function pixelOpacoNaFigura(figura, clientX, clientY) {
  if (figura.dataset.semArte === "true") {
    const retangulo = figura.getBoundingClientRect();
    return (
      clientX >= retangulo.left &&
      clientX <= retangulo.right &&
      clientY >= retangulo.top &&
      clientY <= retangulo.bottom
    );
  }

  const arte = figura.querySelector("[data-lutador-arte]");
  if (!arte?.complete) {
    return false;
  }

  const ponto = mapearPontoNaArte(
    arte,
    clientX,
    clientY,
    figura.classList.contains("lutador--inimigo"),
  );
  if (!ponto) {
    return false;
  }

  const dados = obterImageDataArte(arte);
  if (!dados) {
    return true;
  }

  const alpha = dados.data[(ponto.y * dados.width + ponto.x) * 4 + 3];
  return alpha > LIMIAR_ALPHA_ALVO;
}

function montarEstrutura(raiz) {
  raiz.innerHTML = `
    <main class="arena" data-arena>
      <div class="arena__cenario" aria-hidden="true">
        <img class="arena__fundo" src="${CENARIO_ARENA}" alt="" />
        <span class="arena__bruma"></span>
      </div>

      <section class="arena__palco">
        <div class="arena-equipe arena-equipe--jogador" data-equipe="jogador"></div>
        <span class="arena__impacto" data-impacto aria-hidden="true"></span>
        <span class="projetil" data-projetil aria-hidden="true"></span>
        <div class="danos" data-danos aria-hidden="true"></div>
        <div class="arena-equipe arena-equipe--inimigo" data-equipe="inimigo"></div>
      </section>

      <div class="arena-hud">
        <div class="faixa-golpe" data-faixa-golpe aria-hidden="true">
          <span class="faixa-golpe__autor" data-faixa-autor></span>
          <strong class="faixa-golpe__nome" data-faixa-nome></strong>
        </div>
        <div class="arena-hud__topo">
          <div class="fichas-equipe fichas-equipe--jogador" data-fichas="jogador"></div>

          <div class="arena-hud__centro">
            <span class="painel__turno" data-turno></span>
            <div class="selecao__lista" data-selecao></div>
            <button class="painel__reiniciar" type="button" data-reiniciar>
              Reiniciar
            </button>
          </div>

          <div class="fichas-equipe fichas-equipe--inimigo" data-fichas="inimigo"></div>
        </div>

        <footer class="painel">
          <p class="painel__mensagem" data-mensagem aria-live="polite"></p>
          <div class="alvos" data-alvos hidden></div>
          <div class="painel__golpes" data-golpes></div>
        </footer>
      </div>
    </main>
  `;

  return {
    arena: raiz.querySelector("[data-arena]"),
    mensagem: raiz.querySelector("[data-mensagem]"),
    golpes: raiz.querySelector("[data-golpes]"),
    alvos: raiz.querySelector("[data-alvos]"),
    turno: raiz.querySelector("[data-turno]"),
    reiniciar: raiz.querySelector("[data-reiniciar]"),
    impacto: raiz.querySelector("[data-impacto]"),
    projetil: raiz.querySelector("[data-projetil]"),
    danos: raiz.querySelector("[data-danos]"),
    faixaGolpe: raiz.querySelector("[data-faixa-golpe]"),
    faixaAutor: raiz.querySelector("[data-faixa-autor]"),
    faixaNome: raiz.querySelector("[data-faixa-nome]"),
    selecao: raiz.querySelector("[data-selecao]"),
    fundo: raiz.querySelector(".arena__fundo"),
    equipes: {
      jogador: raiz.querySelector('[data-equipe="jogador"]'),
      inimigo: raiz.querySelector('[data-equipe="inimigo"]'),
    },
    fichas: {
      jogador: raiz.querySelector('[data-fichas="jogador"]'),
      inimigo: raiz.querySelector('[data-fichas="inimigo"]'),
    },
  };
}

/**
 * @param {HTMLElement} raiz
 * @param {{
 *   idsJogadores?: string[],
 *   idsInimigos?: string[],
 *   fundo?: string,
 *   modoEmbutido?: boolean,
 *   layoutLutadores?: object,
 *   pausarCombate?: boolean,
 * }} [opcoes]
 * @returns {Promise<{ vencedor: "jogador" | "inimigo" | null }> | void}
 */
export function iniciarBatalhaTurnos(raiz, opcoes = {}) {
  const idsJogadores = opcoes.idsJogadores?.length
    ? opcoes.idsJogadores
    : ORDEM_GUERREIRAS;
  const idsInimigos = opcoes.idsInimigos?.length
    ? opcoes.idsInimigos
    : ORDEM_GUERREIRAS;
  const modoEmbutido = Boolean(opcoes.modoEmbutido);
  const pausarCombate = Boolean(opcoes.pausarCombate);
  const controlesLab = Boolean(opcoes.controlesLab);

  const elementos = montarEstrutura(raiz);
  if (opcoes.fundo) {
    elementos.fundo.src = opcoes.fundo;
  }
  let batalha = null;
  let aguardandoJogador = false;
  let relogioAtb = null;
  let ultimaAtualizacaoAtb = 0;
  let processandoAcao = false;
  let estadoProntoAnterior = false;
  let guerreiraSelecionada = null;
  let golpeSelecionado = null;
  let resolverEncerramento = null;
  const lutadoresVisual = new Map();
  const fichasVisual = new Map();

  function chaveVisual(lutador) {
    return `${lutador.papel}:${lutador.id}`;
  }

  function desenharFicha(lutador) {
    const ficha = fichasVisual.get(chaveVisual(lutador));
    if (!ficha) {
      return;
    }
    const proporcao = Math.round((lutador.hp / lutador.hpMaximo) * 100);
    const proporcaoMp = Math.round((lutador.mp / lutador.mpMaximo) * 100);
    const proporcaoAtb = Math.round(lutador.atb);

    ficha.dataset.armadura = lutador.armadura;
    ficha.querySelector("[data-ficha-nome]").textContent = lutador.nome;
    ficha.querySelector("[data-ficha-nivel]").textContent = `Nv ${lutador.nivel}`;
    ficha.querySelector("[data-ficha-hp]").textContent =
      `${lutador.hp} / ${lutador.hpMaximo} HP`;
    ficha.querySelector("[data-ficha-mp]").textContent =
      `${lutador.mp} / ${lutador.mpMaximo} MP`;
    const xpEl = ficha.querySelector("[data-ficha-xp]");
    if (xpEl) {
      xpEl.textContent = `${lutador.xp || 0} XP`;
    }

    const barra = ficha.querySelector("[data-ficha-barra]");
    barra.style.width = `${proporcao}%`;
    barra.dataset.faixa =
      proporcao <= 20 ? "critica" : proporcao <= 50 ? "atencao" : "estavel";

    const barraMp = ficha.querySelector("[data-ficha-barra-mp]");
    barraMp.style.width = `${proporcaoMp}%`;
    barraMp.dataset.faixa =
      proporcaoMp <= 20 ? "critica" : proporcaoMp <= 50 ? "atencao" : "estavel";

    const barraAtb = ficha.querySelector("[data-ficha-atb]");
    barraAtb.style.width = `${proporcaoAtb}%`;
    ficha.dataset.atbPronto = proporcaoAtb >= ATB_CHEIO ? "true" : "false";
    ficha.querySelector("[data-ficha-ataque]").textContent = lutador.ataque;
    ficha.querySelector("[data-ficha-defesa]").textContent = lutador.defesa;
    ficha.querySelector("[data-ficha-velocidade]").textContent =
      lutador.velocidadeAtual;
  }

  function sincronizarLayoutFigura(lutador, pose) {
    const figura = lutadoresVisual.get(chaveVisual(lutador));
    if (!figura) {
      return;
    }
    const poseAtiva = pose || figura.dataset.pose || "frontal";
    aplicarLayoutNaFigura(
      figura,
      lutador.id,
      poseAtiva,
      opcoes.layoutLutadores || null
    );
  }

  function desenharArte(lutador) {
    const figura = lutadoresVisual.get(chaveVisual(lutador));
    if (!figura) {
      return;
    }
    const arte = figura.querySelector("[data-lutador-arte]");
    figura.dataset.armadura = lutador.armadura;
    figura.querySelector("[data-lutador-vazio]").textContent = lutador.nome;
    delete figura.dataset.semArte;
    figura.dataset.pose = "frontal";
    sincronizarLayoutFigura(lutador, "frontal");
    arte.onerror = () => {
      if (figura.dataset.pose !== "frontal") {
        figura.dataset.pose = "frontal";
        sincronizarLayoutFigura(lutador, "frontal");
        arte.src = lutador.arte;
        return;
      }
      figura.dataset.semArte = "true";
    };
    arte.src = lutador.arte;
    arte.alt = `${lutador.nome}, ${lutador.titulo}`;
    [lutador.arteFerida, lutador.arteVitoria].forEach((caminho) => {
      if (!caminho) {
        return;
      }
      const previa = new Image();
      previa.src = caminho;
    });
  }

  function aplicarPose(lutador, pose) {
    const figura = lutadoresVisual.get(chaveVisual(lutador));
    if (!figura || figura.dataset.semArte === "true") {
      return;
    }

    const arte = figura.querySelector("[data-lutador-arte]");
    const caminho =
      pose === "ferida"
        ? lutador.arteFerida
        : pose === "vitoria"
          ? lutador.arteVitoria
          : lutador.arte;
    if (!caminho) {
      return;
    }

    figura.dataset.pose = pose;
    sincronizarLayoutFigura(lutador, pose);
    if (arte.getAttribute("src") !== caminho) {
      arte.src = caminho;
    }
  }

  function criarFicha(lutador) {
    const ficha = document.createElement("article");
    ficha.className = `ficha ficha--${lutador.papel}`;
    ficha.dataset.fichaId = lutador.id;
    ficha.dataset.armadura = lutador.armadura;
    ficha.innerHTML = `
      <header class="ficha__topo">
        <h2 class="ficha__nome" data-ficha-nome>${lutador.nome}</h2>
        <span class="ficha__nivel" data-ficha-nivel>Nv ${lutador.nivel}</span>
      </header>
      <div class="ficha__barra" title="HP">
        <span class="ficha__barra-preenchimento" data-ficha-barra></span>
      </div>
      <div class="ficha__barra ficha__barra--mp" title="MP">
        <span class="ficha__barra-preenchimento ficha__barra-preenchimento--mp" data-ficha-barra-mp></span>
      </div>
      <div class="ficha__atb">
        <span class="ficha__atb-rotulo">ATB</span>
        <span class="ficha__atb-barra">
          <span class="ficha__atb-preenchimento" data-ficha-atb></span>
        </span>
      </div>
      <p class="ficha__vitais">
        <span data-ficha-hp></span>
        <span data-ficha-mp></span>
      </p>
      <p class="ficha__xp" data-ficha-xp>${lutador.xp || 0} XP</p>
      <div class="ficha__atributos" aria-label="Atributos da guerreira">
        <span class="ficha__atributo" title="Ataque" aria-label="Ataque">
          ⚔️ <b data-ficha-ataque>${lutador.ataque}</b>
        </span>
        <span class="ficha__atributo" title="Defesa" aria-label="Defesa">
          🛡️ <b data-ficha-defesa>${lutador.defesa}</b>
        </span>
        <span class="ficha__atributo" title="Velocidade" aria-label="Velocidade">
          ⚡ <b data-ficha-velocidade>${lutador.velocidadeAtual}</b>
        </span>
      </div>
    `;
    fichasVisual.set(chaveVisual(lutador), ficha);
    elementos.fichas[lutador.papel].append(ficha);
  }

  function destacarAlvo(alvo, ativo) {
    lutadoresVisual
      .get(chaveVisual(alvo))
      ?.classList.toggle("esta-alvo-hover", ativo);
    fichasVisual
      .get(chaveVisual(alvo))
      ?.classList.toggle("esta-alvo-hover", ativo);
  }

  function limparMiraAlvos() {
    batalha.inimigos.forEach((lutador) => {
      destacarAlvo(lutador, false);
      const figura = lutadoresVisual.get(chaveVisual(lutador));
      if (figura) {
        figura.dataset.sobrePixel = "false";
      }
    });
  }

  function listarInimigosSelecionaveis() {
    return batalha.inimigos
      .filter((lutador) => lutador.hp > 0)
      .map((lutador) => ({
        lutador,
        figura: lutadoresVisual.get(chaveVisual(lutador)),
      }))
      .filter(({ figura }) => figura?.classList.contains("esta-selecionavel"))
      .sort((a, b) => {
        const zA = Number(getComputedStyle(a.figura).zIndex) || 0;
        const zB = Number(getComputedStyle(b.figura).zIndex) || 0;
        return zB - zA;
      });
  }

  function acharAlvoNoPonto(clientX, clientY) {
    for (const { lutador, figura } of listarInimigosSelecionaveis()) {
      if (pixelOpacoNaFigura(figura, clientX, clientY)) {
        return lutador;
      }
    }
    return null;
  }

  function atualizarMiraAlvos(clientX, clientY) {
    if (!golpeSelecionado) {
      limparMiraAlvos();
      return null;
    }

    const alvo = acharAlvoNoPonto(clientX, clientY);
    batalha.inimigos.forEach((lutador) => {
      const figura = lutadoresVisual.get(chaveVisual(lutador));
      const ativo = lutador === alvo;
      destacarAlvo(lutador, ativo);
      if (figura?.classList.contains("esta-selecionavel")) {
        figura.dataset.sobrePixel = ativo ? "true" : "false";
      }
    });
    return alvo;
  }

  function criarFigura(lutador) {
    const figura = document.createElement("figure");
    figura.className = `lutador lutador--${lutador.papel}`;
    figura.dataset.lutadorId = lutador.id;
    figura.innerHTML = `
      <img class="lutador__arte lutador__corpo" data-lutador-arte alt="" />
      <span class="lutador__vazio lutador__corpo" data-lutador-vazio></span>
    `;
    lutadoresVisual.set(chaveVisual(lutador), figura);
    elementos.equipes[lutador.papel].append(figura);
    desenharArte(lutador);

    if (lutador.papel === "inimigo") {
      figura.addEventListener("mousemove", (evento) => {
        if (!golpeSelecionado || lutador.hp <= 0) {
          return;
        }
        atualizarMiraAlvos(evento.clientX, evento.clientY);
      });
      figura.addEventListener("mouseleave", (evento) => {
        const destino = evento.relatedTarget;
        if (destino?.closest?.(".lutador.esta-selecionavel")) {
          return;
        }
        limparMiraAlvos();
      });
      figura.addEventListener("click", (evento) => {
        if (!golpeSelecionado || lutador.hp <= 0 || batalha.encerrada) {
          return;
        }
        const alvo = acharAlvoNoPonto(evento.clientX, evento.clientY);
        if (!alvo) {
          return;
        }
        jogarTurno(golpeSelecionado, alvo);
      });
      figura.addEventListener("keydown", (evento) => {
        if (evento.key !== "Enter" && evento.key !== " ") {
          return;
        }
        if (!golpeSelecionado || lutador.hp <= 0 || batalha.encerrada) {
          return;
        }
        evento.preventDefault();
        jogarTurno(golpeSelecionado, lutador);
      });
    }
  }

  function montarEquipesVisual() {
    lutadoresVisual.clear();
    fichasVisual.clear();
    Object.values(elementos.equipes).forEach((equipe) => {
      equipe.innerHTML = "";
    });
    Object.values(elementos.fichas).forEach((fichas) => {
      fichas.innerHTML = "";
    });

    batalha.jogadores.forEach((lutador) => {
      criarFicha(lutador);
      criarFigura(lutador);
    });
    batalha.inimigos.forEach((lutador) => {
      criarFicha(lutador);
      criarFigura(lutador);
    });
  }

  function desenharSelecao() {
    elementos.selecao.innerHTML = "";

    batalha.jogadores
      .filter((lutador) => lutador.hp > 0 && lutador.atb >= ATB_CHEIO)
      .forEach((guerreira) => {
        const botao = document.createElement("button");
        botao.type = "button";
        botao.className = "selecao__item";
        botao.dataset.armadura = guerreira.armadura;
        botao.title = guerreira.titulo;
        botao.setAttribute(
          "aria-pressed",
          guerreira === guerreiraSelecionada ? "true" : "false",
        );
        botao.textContent = guerreira.nome;
        botao.addEventListener("click", () => {
          guerreiraSelecionada = guerreira;
          golpeSelecionado = null;
          desenharSelecao();
          desenharGolpes();
          desenharAlvos();
          atualizarDestaqueDecisao();
        });
        elementos.selecao.append(botao);
      });
  }

  function desenharGolpes() {
    elementos.golpes.innerHTML = "";

    if (!guerreiraSelecionada) {
      return;
    }

    guerreiraSelecionada.golpes.forEach((golpe) => {
      const botao = document.createElement("button");
      botao.type = "button";
      botao.className = "golpe";
      botao.dataset.tipo = golpe.tipo;
      const semMp = guerreiraSelecionada.mp < (golpe.custoMp ?? 0);
      botao.disabled =
        !aguardandoJogador ||
        golpe.usos <= 0 ||
        semMp ||
        golpeSelecionado !== null;
      botao.title = semMp
        ? `${golpe.descricao} (MP insuficiente)`
        : golpe.descricao;
      botao.innerHTML = `
        <span class="golpe__nome">${golpe.nome}</span>
        <span class="golpe__meta">
          <span class="golpe__tipo">${golpe.tipo}</span>
          <span class="golpe__poder" title="Poder do golpe">POD ${golpe.poder}</span>
          <span class="golpe__mp" title="Custo de mana">MP ${golpe.custoMp ?? 0}</span>
          <span class="golpe__usos">${golpe.usos}/${golpe.usosMaximos}</span>
        </span>
      `;
      botao.addEventListener("click", () => {
        selecionarGolpe(golpe);
      });
      elementos.golpes.append(botao);
    });
  }

  function desenharAlvos() {
    elementos.alvos.innerHTML = "";
    elementos.alvos.hidden = !golpeSelecionado;
    limparMiraAlvos();
    batalha.inimigos.forEach((lutador) => {
      const figura = lutadoresVisual.get(chaveVisual(lutador));
      const selecionavel = Boolean(golpeSelecionado) && lutador.hp > 0;
      figura?.classList.toggle("esta-selecionavel", selecionavel);
      if (selecionavel) {
        figura?.setAttribute("role", "button");
        figura?.setAttribute("tabindex", "0");
        figura?.setAttribute("aria-label", `Atacar ${lutador.nome}`);
      } else {
        figura?.removeAttribute("role");
        figura?.removeAttribute("tabindex");
        figura?.removeAttribute("aria-label");
        if (figura) {
          delete figura.dataset.sobrePixel;
        }
      }
    });

    if (!golpeSelecionado) {
      return;
    }

    batalha.inimigos
      .filter((lutador) => lutador.hp > 0)
      .forEach((alvo) => {
        const botao = document.createElement("button");
        botao.type = "button";
        botao.className = "alvo";
        botao.dataset.alvoId = alvo.id;
        botao.dataset.armadura = alvo.armadura;
        botao.textContent = `Atacar ${alvo.nome}`;
        botao.addEventListener("mouseenter", () => destacarAlvo(alvo, true));
        botao.addEventListener("mouseleave", () => destacarAlvo(alvo, false));
        botao.addEventListener("focus", () => destacarAlvo(alvo, true));
        botao.addEventListener("blur", () => destacarAlvo(alvo, false));
        botao.addEventListener("click", () => jogarTurno(golpeSelecionado, alvo));
        elementos.alvos.append(botao);
      });
  }

  function selecionarGolpe(golpe) {
    golpeSelecionado = golpe;
    anunciar(
      `Escolha o alvo para ${guerreiraSelecionada.nome} usar ${golpe.nome} — clique na inimiga ou no botão.`,
    );
    desenharAlvos();
    desenharGolpes();
  }

  function desenharTudo() {
    batalha.jogadores.forEach(desenharFicha);
    batalha.inimigos.forEach(desenharFicha);
    elementos.turno.textContent = `ATB · Ação ${batalha.turno}`;
    desenharSelecao();
    desenharGolpes();
    desenharAlvos();
    atualizarDestaqueDecisao();
  }

  function anunciar(texto) {
    elementos.mensagem.textContent = texto;
  }

  function obterLutador(papel, id) {
    const equipe = papel === "jogador" ? batalha.jogadores : batalha.inimigos;
    return equipe.find((lutador) => lutador.id === id);
  }

  function animar(papel, id, classe) {
    const figura = lutadoresVisual.get(`${papel}:${id}`);
    if (!figura) {
      return;
    }
    figura.classList.remove(...CLASSES_ANIMACAO);
    void figura.offsetWidth;
    figura.classList.add(classe);
  }

  function definirDestaque(lutador, classe, ativo) {
    const figura = lutadoresVisual.get(chaveVisual(lutador));
    const ficha = fichasVisual.get(chaveVisual(lutador));
    figura?.classList.toggle(classe, ativo);
    ficha?.classList.toggle(classe, ativo);
  }

  function atualizarDestaqueDecisao() {
    batalha.jogadores.forEach((lutador) => {
      definirDestaque(lutador, "esta-decidindo", false);
    });

    if (aguardandoJogador && guerreiraSelecionada) {
      definirDestaque(guerreiraSelecionada, "esta-decidindo", true);
    }
  }

  function tocarImpacto(alvo, critico) {
    const impacto = elementos.impacto;
    const figura = lutadoresVisual.get(chaveVisual(alvo));
    const arenaRect = elementos.arena.getBoundingClientRect();
    const figuraRect = figura.getBoundingClientRect();
    impacto.classList.remove("esta-ativo");
    void impacto.offsetWidth;
    impacto.style.setProperty(
      "--impacto-x",
      `${figuraRect.left - arenaRect.left + figuraRect.width / 2}px`,
    );
    impacto.dataset.intensidade = critico ? "critica" : "normal";
    impacto.classList.add("esta-ativo");
  }

  function lancarProjetil(origem, forma) {
    const projetil = elementos.projetil;
    projetil.classList.remove("esta-voando");
    void projetil.offsetWidth;
    projetil.dataset.origem = origem;
    projetil.dataset.forma = forma;
    projetil.classList.add("esta-voando");
  }

  function mostrarFaixaGolpe(evento) {
    const faixa = elementos.faixaGolpe;
    const atacante = obterLutador(evento.atacante, evento.atacanteId);
    faixa.classList.remove("esta-ativa");
    void faixa.offsetWidth;
    faixa.dataset.lado = evento.atacante;
    faixa.dataset.armadura = atacante.armadura;
    faixa.dataset.tipo = evento.tipoGolpe;
    elementos.faixaAutor.textContent = atacante.nome;
    elementos.faixaNome.textContent = evento.golpe;
    faixa.classList.add("esta-ativa");
  }

  function mostrarNumeroDano(alvo, dano, critico) {
    const bloco = document.createElement("span");
    bloco.className = "dano";
    const figura = lutadoresVisual.get(chaveVisual(alvo));
    const arenaRect = elementos.arena.getBoundingClientRect();
    const figuraRect = figura.getBoundingClientRect();
    bloco.dataset.alvo = alvo.papel;
    bloco.style.setProperty(
      "--dano-x",
      `${figuraRect.left - arenaRect.left + figuraRect.width / 2}px`,
    );
    bloco.dataset.intensidade = critico ? "critica" : "normal";
    bloco.style.setProperty("--desvio", `${Math.round(Math.random() * 60 - 30)}px`);

    String(dano)
      .split("")
      .forEach((digito, indice) => {
        const numero = document.createElement("span");
        numero.className = "dano__digito";
        numero.style.setProperty("--atraso", `${indice * 60}ms`);
        numero.textContent = digito;
        bloco.append(numero);
      });

    bloco.addEventListener("animationend", (evento) => {
      if (evento.target === bloco) {
        bloco.remove();
      }
    });
    elementos.danos.append(bloco);
  }

  function mostrarNumeroXp(lutador, ganho, subiu) {
    const figura = lutadoresVisual.get(chaveVisual(lutador));
    if (!figura || ganho <= 0) {
      return;
    }

    const arenaRect = elementos.arena.getBoundingClientRect();
    const figuraRect = figura.getBoundingClientRect();
    const bloco = document.createElement("span");
    bloco.className = "dano dano--xp";
    bloco.dataset.alvo = lutador.papel;
    bloco.style.setProperty(
      "--dano-x",
      `${figuraRect.left - arenaRect.left + figuraRect.width / 2}px`,
    );
    bloco.style.setProperty("--desvio", `${Math.round(Math.random() * 40 - 20)}px`);
    bloco.textContent = subiu ? `+${ganho} XP ↑` : `+${ganho} XP`;

    bloco.addEventListener("animationend", (evento) => {
      if (evento.target === bloco) {
        bloco.remove();
      }
    });
    elementos.danos.append(bloco);
  }

  async function processarDerrota(derrotada) {
    if (!derrotada || derrotada.derrotado) {
      return;
    }

    const recompensa = concederXpPorDerrota(batalha, derrotada);
    const figura = lutadoresVisual.get(chaveVisual(derrotada));
    const ficha = fichasVisual.get(chaveVisual(derrotada));

    definirDestaque(derrotada, "esta-alvo-hover", false);
    definirDestaque(derrotada, "esta-decidindo", false);
    definirDestaque(derrotada, "esta-agindo", false);

    if (figura) {
      figura.classList.remove(...CLASSES_ANIMACAO);
      void figura.offsetWidth;
      figura.classList.add("esta-derrotado");
    }

    if (ficha) {
      ficha.classList.remove(...CLASSES_DESTAQUE);
      void ficha.offsetWidth;
      ficha.classList.add("esta-derrotado");
    }

    anunciar(`${derrotada.nome} foi derrotada!`);

    if (guerreiraSelecionada === derrotada) {
      guerreiraSelecionada = null;
      golpeSelecionado = null;
      desenharAlvos();
      desenharSelecao();
      desenharGolpes();
    }

    if (recompensa.xpTotal > 0) {
      const nomes = recompensa.ganhadores.map((item) => item.lutador.nome).join(", ");
      await esperar(320);
      anunciar(`${nomes} ganhou ${recompensa.xpTotal} XP!`);
      recompensa.ganhadores.forEach((item) => {
        mostrarNumeroXp(item.lutador, item.ganho, item.subiu);
        desenharFicha(item.lutador);
      });
    }

    await esperar(PAUSA_DERROTA);

    if (ficha) {
      ficha.hidden = true;
    }
  }

  async function reproduzirEventos(eventos) {
    let atacanteEmAcao = null;

    for (const evento of eventos) {
      if (evento.tipo === "mana" && evento.alvo) {
        desenharFicha(obterLutador(evento.alvo, evento.alvoId));
        continue;
      }

      anunciar(evento.texto);

      if (evento.tipo === "anuncio" && evento.atacante) {
        atacanteEmAcao = obterLutador(evento.atacante, evento.atacanteId);
        definirDestaque(atacanteEmAcao, "esta-agindo", true);
        mostrarFaixaGolpe(evento);

        if (evento.projetil) {
          animar(evento.atacante, evento.atacanteId, "esta-arremessando");
          lancarProjetil(evento.atacante, evento.projetil);
        } else {
          animar(evento.atacante, evento.atacanteId, "esta-atacando");
        }
      }

      if (evento.tipo === "erro" && evento.alvo) {
        animar(evento.alvo, evento.alvoId, "esta-esquivando");
      }

      let alvoDoDano = null;
      if (evento.tipo === "dano" && evento.alvo) {
        alvoDoDano = obterLutador(evento.alvo, evento.alvoId);
        aplicarPose(alvoDoDano, "ferida");
        animar(evento.alvo, evento.alvoId, "esta-atingido");
        tocarImpacto(alvoDoDano, evento.critico);
        mostrarNumeroDano(alvoDoDano, evento.dano, evento.critico);
        desenharFicha(alvoDoDano);

        if (alvoDoDano.hp <= 0 && !alvoDoDano.derrotado) {
          if (atacanteEmAcao) {
            definirDestaque(atacanteEmAcao, "esta-agindo", false);
          }
          await processarDerrota(alvoDoDano);
        }
      }

      if (evento.tipo === "efeito" && evento.alvo) {
        desenharFicha(obterLutador(evento.alvo, evento.alvoId));
      }

      if (evento.tipo === "anuncio") {
        await esperar(evento.projetil ? PAUSA_PROJETIL : PAUSA_INVESTIDA);
      } else if (evento.tipo !== "dano" || !alvoDoDano?.derrotado) {
        await esperar(PAUSA_MEDIA);
      }

      if (alvoDoDano && alvoDoDano.hp > 0 && !batalha.encerrada) {
        aplicarPose(alvoDoDano, "frontal");
      }
    }

    if (atacanteEmAcao && atacanteEmAcao.hp > 0) {
      definirDestaque(atacanteEmAcao, "esta-agindo", false);
    }
  }

  async function executarAcao(atacante, alvo, golpe) {
    if (processandoAcao || batalha.encerrada) {
      return;
    }

    processandoAcao = true;
    aguardandoJogador = false;
    guerreiraSelecionada = null;
    golpeSelecionado = null;
    desenharAlvos();
    atualizarDestaqueDecisao();
    atacante.atb = 0;
    desenharGolpes();

    await reproduzirEventos(executarGolpe(atacante, alvo, golpe));

    if (verificarFimEquipes(batalha)) {
      processandoAcao = false;
      finalizar();
      return;
    }

    batalha.turno += 1;
    processandoAcao = false;
    estadoProntoAnterior = false;
    anunciar("As barras ATB estão correndo novamente.");
    desenharTudo();
  }

  async function jogarTurno(golpeEscolhido, alvo) {
    if (
      !aguardandoJogador ||
      batalha.encerrada ||
      processandoAcao ||
      !guerreiraSelecionada ||
      guerreiraSelecionada.atb < ATB_CHEIO ||
      !alvo
    ) {
      return;
    }

    await executarAcao(guerreiraSelecionada, alvo, golpeEscolhido);
  }

  function atualizarRelogioAtb() {
    if (!batalha || batalha.encerrada || processandoAcao || aguardandoJogador) {
      return;
    }

    const agora = performance.now();
    const decorrido = ultimaAtualizacaoAtb
      ? Math.min(250, agora - ultimaAtualizacaoAtb)
      : 100;
    ultimaAtualizacaoAtb = agora;

    const todosLutadores = [...batalha.jogadores, ...batalha.inimigos];
    todosLutadores.forEach((lutador) => {
      if (lutador.hp > 0 && lutador.atb < ATB_CHEIO) {
        const atbAnterior = lutador.atb;
        lutador.atb = Math.min(
          ATB_CHEIO,
          lutador.atb + decorrido * lutador.velocidadeAtual * VELOCIDADE_ATB,
        );
        if (atbAnterior < ATB_CHEIO && lutador.atb >= ATB_CHEIO) {
          recuperarMana(lutador);
        }
      }
    });

    const jogadoresProntos = batalha.jogadores.filter(
      (lutador) => lutador.hp > 0 && lutador.atb >= ATB_CHEIO,
    );
    const inimigosProntos = batalha.inimigos.filter(
      (lutador) => lutador.hp > 0 && lutador.atb >= ATB_CHEIO,
    );
    const jogadorPronto = jogadoresProntos.length > 0;
    aguardandoJogador = jogadorPronto;
    if (!guerreiraSelecionada || !jogadoresProntos.includes(guerreiraSelecionada)) {
      guerreiraSelecionada = jogadoresProntos[0] ?? null;
      if (golpeSelecionado) {
        golpeSelecionado = null;
        desenharAlvos();
      }
    }
    batalha.jogadores.forEach(desenharFicha);
    batalha.inimigos.forEach(desenharFicha);
    elementos.turno.textContent = `ATB · Ação ${batalha.turno}`;

    if (jogadorPronto !== estadoProntoAnterior) {
      estadoProntoAnterior = jogadorPronto;
      desenharSelecao();
      desenharGolpes();
      atualizarDestaqueDecisao();
    }

    if (inimigosProntos.length > 0 && !jogadorPronto && !processandoAcao) {
      const atacante = inimigosProntos[0];
      const golpe = escolherGolpeInimigo(atacante);
      const alvos = batalha.jogadores.filter((lutador) => lutador.hp > 0);
      if (golpe) {
        const alvo = alvos[Math.floor(Math.random() * alvos.length)];
        executarAcao(atacante, alvo, golpe);
      } else {
        atacante.atb = 0;
      }
    } else if (jogadorPronto) {
      anunciar("Uma ou mais guerreiras estão prontas. Escolha quem vai agir!");
    }
  }

  function iniciarRelogioAtb() {
    if (pausarCombate) {
      if (relogioAtb) {
        clearInterval(relogioAtb);
        relogioAtb = null;
      }
      return;
    }
    if (relogioAtb) {
      clearInterval(relogioAtb);
    }
    ultimaAtualizacaoAtb = performance.now();
    relogioAtb = setInterval(atualizarRelogioAtb, 100);
  }

  function acharLutadorPorId(id) {
    return (
      batalha?.jogadores.find((item) => item.id === id) ||
      batalha?.inimigos.find((item) => item.id === id) ||
      null
    );
  }

  function atualizarLayoutsVisuais() {
    if (!batalha) return;
    [...batalha.jogadores, ...batalha.inimigos].forEach((lutador) => {
      sincronizarLayoutFigura(lutador);
    });
  }

  function forcarPoseLab(id, pose) {
    const lutador = acharLutadorPorId(id);
    if (!lutador) return;
    aplicarPose(lutador, pose || "frontal");
  }

  function finalizar() {
    const equipeDerrotada =
      batalha.vencedor === "jogador" ? batalha.inimigos : batalha.jogadores;
    anunciar(
      batalha.vencedor === "jogador"
        ? `Vitória! A equipe inimiga caiu na ação ${batalha.turno}.`
        : `Derrota! Sua equipe caiu na ação ${batalha.turno}.`,
    );
    elementos.arena.dataset.resultado = batalha.vencedor;
    const equipeVencedora =
      batalha.vencedor === "jogador" ? batalha.jogadores : batalha.inimigos;
    equipeVencedora.forEach((lutador) => {
      if (lutador.hp > 0) {
        aplicarPose(lutador, "vitoria");
      }
    });
    equipeDerrotada.forEach((lutador) => {
      if (!lutador.derrotado) {
        lutador.derrotado = true;
      }
      const figura = lutadoresVisual.get(chaveVisual(lutador));
      const ficha = fichasVisual.get(chaveVisual(lutador));
      figura?.classList.add("esta-derrotado");
      if (ficha && !ficha.hidden) {
        ficha.classList.add("esta-derrotado");
      }
    });
    if (relogioAtb) {
      clearInterval(relogioAtb);
      relogioAtb = null;
    }
    desenharTudo();

    if (modoEmbutido) {
      elementos.reiniciar.hidden = false;
      elementos.reiniciar.textContent = "Continuar";
    }
  }

  function encerrarEmbutido() {
    if (relogioAtb) {
      clearInterval(relogioAtb);
      relogioAtb = null;
    }
    const resultado = { vencedor: batalha?.vencedor || null };
    resolverEncerramento?.(resultado);
    resolverEncerramento = null;
  }

  function reiniciar() {
    if (modoEmbutido && batalha?.encerrada) {
      encerrarEmbutido();
      return;
    }

    batalha = criarBatalha({
      idsJogadores,
      idsInimigos,
    });
    delete elementos.arena.dataset.resultado;
    lutadoresVisual.forEach((figura) => {
      figura.classList.remove(
        "esta-derrotado",
        ...CLASSES_ANIMACAO,
        ...CLASSES_DESTAQUE,
      );
    });
    fichasVisual.forEach((ficha) => {
      ficha.classList.remove(...CLASSES_DESTAQUE, "esta-derrotado");
      ficha.hidden = false;
    });
    elementos.impacto.classList.remove("esta-ativo");
    elementos.projetil.classList.remove("esta-voando");
    elementos.danos.innerHTML = "";
    elementos.faixaGolpe.classList.remove("esta-ativa");
    processandoAcao = false;
    estadoProntoAnterior = false;
    guerreiraSelecionada = null;
    golpeSelecionado = null;
    montarEquipesVisual();
    aguardandoJogador = false;
    if (modoEmbutido) {
      elementos.reiniciar.hidden = true;
      elementos.reiniciar.textContent = "Continuar";
    }
    anunciar(
      pausarCombate
        ? "Lab de layout · ajuste escala, offset e slot das poses."
        : "As barras ATB estão carregando. Aguarde sua vez.",
    );
    desenharSelecao();
    desenharTudo();
    iniciarRelogioAtb();
  }

  elementos.reiniciar.addEventListener("click", reiniciar);
  elementos.fundo.addEventListener("error", () => {
    elementos.arena.dataset.semFundo = "true";
  });
  if (pausarCombate || controlesLab) {
    elementos.reiniciar.hidden = true;
  }
  reiniciar();

  if (controlesLab) {
    return {
      atualizarLayouts: atualizarLayoutsVisuais,
      forcarPose: forcarPoseLab,
      listarLutadores: () =>
        batalha
          ? [...batalha.jogadores, ...batalha.inimigos].map((l) => ({
              id: l.id,
              nome: l.nome,
              papel: l.papel,
            }))
          : [],
      reiniciar,
    };
  }

  if (modoEmbutido) {
    return new Promise((resolve) => {
      resolverEncerramento = resolve;
    });
  }
}
