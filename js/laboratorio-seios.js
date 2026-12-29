import {
  ALTURA_CENA,
  LARGURA_CENA,
  clamparParams,
  criarParamsPadrao,
  definirValorParam,
} from "./laboratorio-seios/params.js";
import { montarControles, sincronizarControles } from "./laboratorio-seios/controles.js";
import { criarMotorFisicaSeios } from "./laboratorio-seios/fisica-seios.js";
import { criarMotorFisicaCabelo } from "./laboratorio-seios/fisica-cabelo.js";
import { criarRenderizadorCanvas } from "./laboratorio-seios/renderizador-canvas.js";
import { resolverHierarquia } from "./laboratorio-seios/hierarquia.js";
import { criarBindIkPernas, deslocarAlvoPeIk, deslocarPoloIk, recriarBindPreservandoPes } from "./laboratorio-seios/ik-pernas.js";
import {
  criarBindIkBracos,
  deslocarAlvoMaoIk,
  deslocarPoloBracoIk,
  recriarBindPreservandoMaos,
} from "./laboratorio-seios/ik-bracos.js";
import {
  carregarBancoTexturas,
  listarCaminhosTexturas,
} from "./laboratorio-seios/recursos.js";
import { criarMotorTingimento } from "./laboratorio-seios/tingimento.js";
import {
  aplicarLayoutPersonagem,
  mesclarOlhosDoLayout,
  CHAVES_ART_FLA,
} from "./laboratorio-seios/layout-fla.js";
import { criarMotorOlho } from "./laboratorio-seios/animacao-olho.js";
import { criarInteracaoCena } from "./laboratorio-seios/interacao-cena.js";
import { MAPA_FERRAMENTAS } from "./laboratorio-seios/ferramentas.js";
import {
  aplicarConfigJson,
  sanitizarConfigExport,
} from "./laboratorio-seios/config-json.js";
import {
  PERSONAGEM_PADRAO,
  PERSONAGENS,
  obterPersonagem,
  ocultarNosPersonagem,
} from "./laboratorio-seios/personagens.js";

const URL_CONFIG =
  "assets/laboratorio-seios/laboratorio-seios-config.json";
const canvas = document.querySelector("[data-canvas-seios]");
const painel = document.querySelector("[data-painel-controles]");
const barraFerramentas = document.querySelector("[data-ferramentas-cena]");
const elAviso = document.querySelector("[data-aviso]");
const elMeta = document.querySelector("[data-meta]");
const elSeletorPersonagem = document.querySelector(
  "[data-seletor-personagem]",
);
const elBadgePersonagem = document.querySelector("[data-badge-personagem]");

if (
  !(canvas instanceof HTMLCanvasElement) ||
  !painel ||
  !(barraFerramentas instanceof HTMLElement)
) {
  throw new Error("Elementos do laboratório de seios não encontrados.");
}

const renderizador = criarRenderizadorCanvas(canvas);
const motorFisica = criarMotorFisicaSeios();
const motorCabelo = criarMotorFisicaCabelo();
const motorOlho = criarMotorOlho();

const estado = {
  /** @type {import("./laboratorio-seios/personagens.js").IdPersonagem} */
  personagemId: PERSONAGEM_PADRAO,
  params: criarParamsPadrao(),
  texturas: null,
  pronto: false,
  trocando: false,
  ultimoTempo: 0,
  raf: 0,
  fpsAcum: 0,
  fpsQuadros: 0,
  fpsValor: 0,
  syncArrastePendente: false,
  /** @type {import("./laboratorio-seios/ik-pernas.js").BindIkPernas | null} */
  bindIkPernas: null,
  /** @type {import("./laboratorio-seios/ik-bracos.js").BindIkBracos | null} */
  bindIkBracos: null,
  /** @type {ReturnType<typeof criarMotorTingimento> | null} */
  tingimento: null,
};

function perfilAtual() {
  return obterPersonagem(estado.personagemId);
}

function atualizarUiPersonagem() {
  const perfil = perfilAtual();
  if (elBadgePersonagem) {
    elBadgePersonagem.textContent = perfil.completo
      ? perfil.rotulo
      : `${perfil.rotulo} · WIP`;
    elBadgePersonagem.dataset.completo = perfil.completo ? "1" : "0";
    elBadgePersonagem.title = perfil.dica;
  }
  if (elSeletorPersonagem instanceof HTMLElement) {
    for (const btn of elSeletorPersonagem.querySelectorAll(
      "[data-personagem-id]",
    )) {
      const id = btn.getAttribute("data-personagem-id");
      const on = id === estado.personagemId;
      btn.classList.toggle("laboratorio-seios__personagem--ativo", on);
      btn.setAttribute("aria-pressed", on ? "true" : "false");
    }
  }
  if (elMeta) {
    elMeta.textContent = `${perfil.rotulo} · ${perfil.dica}`;
  }
}

function montarSeletorPersonagem() {
  if (!(elSeletorPersonagem instanceof HTMLElement)) return;
  elSeletorPersonagem.replaceChildren();
  elSeletorPersonagem.setAttribute("role", "radiogroup");
  elSeletorPersonagem.setAttribute("aria-label", "Personagem ativo");

  for (const perfil of PERSONAGENS) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "laboratorio-seios__personagem";
    btn.setAttribute("data-personagem-id", perfil.id);
    btn.setAttribute("role", "radio");
    btn.title = perfil.dica;

    const nome = document.createElement("span");
    nome.className = "laboratorio-seios__personagem-nome";
    nome.textContent = perfil.rotulo;

    const tag = document.createElement("span");
    tag.className = perfil.completo
      ? "laboratorio-seios__personagem-tag"
      : "laboratorio-seios__personagem-tag laboratorio-seios__personagem-tag--wip";
    tag.textContent = perfil.completo ? "completa" : "em construção";

    btn.append(nome, tag);
    btn.addEventListener("click", () => {
      void trocarPersonagem(perfil.id);
    });
    elSeletorPersonagem.append(btn);
  }
  atualizarUiPersonagem();
}

function aplicarCoresAtuais(forcar = false) {
  if (!estado.tingimento) return Promise.resolve();
  return estado.tingimento.aplicar(
    {
      pele: estado.params.corPele,
      cabelo: estado.params.corCabelo,
      olho: estado.params.corOlho,
      mamilo: estado.params.corMamilo,
    },
    { forcar },
  );
}

function atualizarBindIk(resetarChao = false, preservarPes = false) {
  const pose = resolverHierarquia(estado.params, {
    respiracaoEscala: 1,
    balancoDeg: 0,
  });
  const tex = estado.texturas
    ? { peD: estado.texturas.peD, peE: estado.texturas.peE }
    : null;
  if (preservarPes && estado.bindIkPernas) {
    estado.bindIkPernas = recriarBindPreservandoPes(
      pose,
      estado.bindIkPernas,
      tex,
    );
  } else {
    estado.bindIkPernas = criarBindIkPernas(pose, tex);
  }
  if (preservarPes && estado.bindIkBracos) {
    estado.bindIkBracos = recriarBindPreservandoMaos(
      pose,
      estado.bindIkBracos,
    );
  } else {
    estado.bindIkBracos = criarBindIkBracos(pose);
  }
  if (resetarChao) {
    estado.params.chaoY = estado.bindIkPernas.chaoY;
    estado.params = clamparParams(estado.params);
  }
}

function redimensionarCanvas() {
  const pai = canvas.parentElement;
  if (!pai) return;
  const rect = pai.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  renderizador.redimensionar(rect.width, rect.height, dpr);
}

function coordsCena(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const escalaViewport =
    Math.min(rect.width / LARGURA_CENA, rect.height / ALTURA_CENA) *
    estado.params.zoomCena;
  const panX = estado.params.panCenaX || 0;
  const panY = estado.params.panCenaY || 0;
  return {
    x:
      (clientX - rect.left - rect.width * 0.5) / escalaViewport +
      LARGURA_CENA * 0.5 -
      panX,
    y:
      (clientY - rect.top - rect.height * 0.5) / escalaViewport +
      ALTURA_CENA * 0.5 -
      panY,
  };
}

function poseAtual() {
  return (
    renderizador.obterUltimaPose() ||
    resolverHierarquia(estado.params, {
      fisica: motorFisica.obterEstado(),
    })
  );
}

const interacao = criarInteracaoCena({
  canvas,
  barra: barraFerramentas,
  obterParams: () => estado.params,
  definirParams: (p) => {
    estado.params = clamparParams(p);
    estado.syncArrastePendente = true;
  },
  obterPose: poseAtual,
  obterTexturas: () => estado.texturas,
  aoMudarParam: (chave, valor) => {
    if (typeof valor === "boolean") {
      estado.params = clamparParams({ ...estado.params, [chave]: valor });
      sincronizarControles(painel, estado.params);
    }
  },
  aoSyncControles: () => {
    sincronizarControles(painel, estado.params);
    estado.syncArrastePendente = false;
  },
  panCena: (dxTela, dyTela) => {
    const rect = canvas.getBoundingClientRect();
    const escalaViewport =
      Math.min(rect.width / LARGURA_CENA, rect.height / ALTURA_CENA) *
      estado.params.zoomCena;
    if (escalaViewport <= 0) return;
    estado.params = clamparParams({
      ...estado.params,
      panCenaX: (estado.params.panCenaX || 0) + dxTela / escalaViewport,
      panCenaY: (estado.params.panCenaY || 0) + dyTela / escalaViewport,
    });
    estado.syncArrastePendente = true;
  },
  empurrarSeio: (lado, dx, dy) => {
    motorFisica.empurrar(lado, dx, dy);
  },
  aoFisicaPose: (vx, vy, dx, dy) => {
    const inercia = estado.params.inerciaCorpo;
    motorFisica.atrasarComCorpo(dx, dy, inercia);
    motorFisica.aplicarAceleracaoCorpo(vx * 0.35, vy * 0.55, inercia);
  },
  aoSoltarPose: (vx, vy) => {
    const inercia = estado.params.inerciaCorpo;
    motorFisica.aplicarAceleracaoCorpo(vx * 18, vy * 28, inercia * 1.2);
    motorFisica.atrasarComCorpo(vx * 0.008, vy * 0.012, inercia);
  },
  aoSoltarEdicao: () => {
    atualizarBindIk(true);
  },
  aoPoseOsso: (chave, dx, dy) => {
    const lado =
      chave.endsWith("D") ||
      chave === "peD" ||
      chave === "pernaInfD" ||
      chave === "maoD" ||
      chave === "bracoInfD"
        ? "d"
        : "e";
    if (
      estado.bindIkPernas &&
      estado.params.ikPernasAtivo &&
      (chave === "peD" ||
        chave === "peE" ||
        chave === "pernaInfD" ||
        chave === "pernaInfE")
    ) {
      if (chave === "peD" || chave === "peE") {
        deslocarAlvoPeIk(estado.bindIkPernas, lado, dx, dy);
      } else {
        deslocarPoloIk(estado.bindIkPernas, lado, dx, dy);
      }
      return;
    }
    if (
      estado.bindIkBracos &&
      estado.params.ikBracosAtivo &&
      (chave === "maoD" ||
        chave === "maoE" ||
        chave === "bracoInfD" ||
        chave === "bracoInfE")
    ) {
      if (chave === "maoD" || chave === "maoE") {
        deslocarAlvoMaoIk(estado.bindIkBracos, lado, dx, dy);
      } else {
        deslocarPoloBracoIk(estado.bindIkBracos, lado, dx, dy);
      }
    }
  },
  aoSoltarPoseOsso: (chave) => {
    const chaveIkPerna =
      chave === "peD" ||
      chave === "peE" ||
      chave === "pernaInfD" ||
      chave === "pernaInfE";
    const chaveIkBraco =
      chave === "maoD" ||
      chave === "maoE" ||
      chave === "bracoInfD" ||
      chave === "bracoInfE";
    if (chaveIkPerna && estado.params.ikPernasAtivo) return;
    if (chaveIkBraco && estado.params.ikBracosAtivo) return;
    atualizarBindIk(
      !estado.params.ikPernasAtivo,
      estado.params.ikPernasAtivo || estado.params.ikBracosAtivo,
    );
  },
  coordsCena,
  estaPronto: () => estado.pronto,
});

function calcularProcedural(tempo) {
  const p = estado.params;
  const tau = tempo * Math.PI * 2;
  const onda = p.respiracaoAtiva
    ? Math.sin(tau * p.respiracaoFreq)
    : 0;
  const respiracaoEscala = 1 + onda * (p.respiracaoAmplitude || 0);
  const balanco = Math.sin(tau * 0.28) * p.balancoCorpo;

  // Idle na raiz: camadas fora de fase (não altera params — só offset de pose)
  const sessao = interacao.obterSessao();
  const editando =
    sessao?.tipo === "pose-osso" ||
    sessao?.tipo === "osso" ||
    sessao?.tipo === "peca";
  const fade = editando ? 0 : 1;
  const ax = (p.idleRaizAmpX || 0) * fade;
  const ay = (p.idleRaizAmpY || 0) * fade;
  const idleOx =
    Math.sin(tau * 0.19) * ax + Math.sin(tau * 0.41 + 1.3) * ax * 0.4;
  const idleOy =
    Math.sin(tau * (p.respiracaoFreq || 0.22) + 0.4) * ay * 0.55 +
    Math.sin(tau * 0.15 + 0.9) * ay;

  return {
    respiracaoEscala,
    balancoDeg: balanco,
    idleOx,
    idleOy,
    ondaRespiracao: onda,
  };
}

function renderizarFrame(tempoAnim, olhoAnim) {
  if (!estado.texturas) return;
  const proc = calcularProcedural(tempoAnim);
  const t0 = performance.now();
  const usaIk = interacao.ikAtivoNaSessao();
  renderizador.renderizar({
    texturas: estado.texturas,
    params: estado.params,
    fisica: motorFisica.obterEstado(),
    fisicaCabelo: motorCabelo.obterEstado(),
    respiracaoEscala: proc.respiracaoEscala,
    balancoDeg: proc.balancoDeg,
    idleOx: proc.idleOx,
    idleOy: proc.idleOy,
    olhoAnim,
    bindIkPernas:
      usaIk && estado.params.ikPernasAtivo ? estado.bindIkPernas : null,
    bindIkBracos:
      usaIk && estado.params.ikBracosAtivo ? estado.bindIkBracos : null,
    destaqueOsso: interacao.obterDestaque(),
  });
  const ms = performance.now() - t0;
  if (elMeta) {
    const ferr = MAPA_FERRAMENTAS.get(interacao.obterFerramenta());
    const ikP =
      estado.params.ikPernasAtivo && usaIk ? "P" : "";
    const ikB =
      estado.params.ikBracosAtivo && usaIk ? "B" : "";
    const ik = ikP || ikB ? `IK ${ikP}${ikB}` : "IK off";
    elMeta.textContent = `${ms.toFixed(2)} ms · ${estado.fpsValor.toFixed(0)} fps · ${ferr?.rotulo ?? "—"} · ${ik}`;
  }
}

function laço(tempo) {
  estado.raf = requestAnimationFrame(laço);
  const dt = estado.ultimoTempo ? (tempo - estado.ultimoTempo) / 1000 : 0;
  estado.ultimoTempo = tempo;

  estado.fpsAcum += dt;
  estado.fpsQuadros += 1;
  if (estado.fpsAcum >= 0.4) {
    estado.fpsValor = estado.fpsQuadros / estado.fpsAcum;
    estado.fpsAcum = 0;
    estado.fpsQuadros = 0;
  }

  if (!estado.pronto) return;

  const dtSafe = Math.min(dt, 0.05);
  motorFisica.integrar(estado.params, dtSafe);

  const tempoAnim = motorFisica.obterEstado().tempoAnim;
  const procPre = calcularProcedural(tempoAnim);
  const ultima = renderizador.obterUltimaPose();
  motorCabelo.integrar(estado.params, dtSafe, {
    ondaRespiracao: procPre.ondaRespiracao,
    cabecaMundo: ultima?.cabeca
      ? { x: ultima.cabeca.x, y: ultima.cabeca.y }
      : null,
  });

  const olhoAnim = motorOlho.atualizar({
    dt: dtSafe,
    mouseCena: interacao.obterMouseCena(),
    olhoMundoE: ultima?.olhoE ?? null,
    olhoMundoD: ultima?.olhoD ?? null,
    params: estado.params,
  });

  if (estado.syncArrastePendente) {
    sincronizarControles(painel, estado.params);
    estado.syncArrastePendente = false;
  }
  renderizarFrame(tempoAnim, olhoAnim);
}

function espelharSeioDireito() {
  const p = estado.params;
  estado.params = clamparParams({
    ...p,
    seioD: {
      ...p.seioD,
      x: -p.seioE.x,
      y: p.seioE.y,
      escala: p.seioE.escala,
      rotacao: -p.seioE.rotacao,
      pivoX: 1 - p.seioE.pivoX,
      pivoY: p.seioE.pivoY,
      aberturaMax: p.seioE.aberturaMax,
    },
    mamiloD: {
      ...p.mamiloD,
      x: -p.mamiloE.x,
      y: p.mamiloE.y,
      escala: p.mamiloE.escala,
      rotacao: -p.mamiloE.rotacao,
      pivoX: 1 - p.mamiloE.pivoX,
      pivoY: p.mamiloE.pivoY,
    },
  });
  sincronizarControles(painel, estado.params);
}

function exportarJson() {
  const limpo = sanitizarConfigExport(estado.params);
  const blob = new Blob([JSON.stringify(limpo, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "laboratorio-seios-config.json";
  a.click();
  URL.revokeObjectURL(url);
}

async function carregarConfigSalva(avisar = false, { preservarArtFla = false } = {}) {
  try {
    const res = await fetch(`${URL_CONFIG}?t=${Date.now()}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    estado.params = aplicarConfigJson(
      estado.params,
      json,
      preservarArtFla ? { pularChaves: CHAVES_ART_FLA } : undefined,
    );
    sincronizarControles(painel, estado.params);
    atualizarBindIk(true);
    void aplicarCoresAtuais(true);
    if (avisar && elMeta) {
      elMeta.textContent = "Config salva aplicada · laboratorio-seios-config.json";
    }
    return json;
  } catch (err) {
    console.warn("Config salva:", err);
    if (avisar && elAviso) {
      elAviso.hidden = false;
      elAviso.textContent =
        "Não achei assets/laboratorio-seios/laboratorio-seios-config.json";
    }
    return null;
  }
}

function aplicarMudanca(chave, valor) {
  if (chave === "__acao") {
    switch (valor) {
      case "impulso":
        motorFisica.impulso(1.2);
        break;
      case "boing":
        motorFisica.impulsoBoing(1.25);
        break;
      case "rajada":
        motorCabelo.impulsionarRajada(1.2);
        break;
      case "piscar":
        motorOlho.piscarAgora();
        break;
      case "reset-fisica":
        motorFisica.resetar();
        motorCabelo.resetar();
        motorOlho.resetar();
        break;
      case "espelhar-d":
        espelharSeioDireito();
        break;
      case "exportar":
        exportarJson();
        break;
      case "layout-fla":
        void carregarLayoutFla(true);
        break;
      case "defaults":
        void (async () => {
          estado.params = clamparParams(criarParamsPadrao());
          await carregarLayoutFla(false);
          const ok = await carregarConfigSalva(false);
          sincronizarControles(painel, estado.params);
          motorFisica.resetar();
          motorCabelo.resetar();
          motorOlho.resetar();
          atualizarBindIk(true);
          await aplicarCoresAtuais(true);
          if (elMeta) {
            elMeta.textContent = ok
              ? "Defaults · config salva"
              : "Defaults · params base";
          }
        })();
        break;
      default:
        break;
    }
    return;
  }

  if (typeof valor === "boolean") {
    estado.params = clamparParams({ ...estado.params, [chave]: valor });
    return;
  }

  if (
    (chave === "corPele" ||
      chave === "corCabelo" ||
      chave === "corOlho" ||
      chave === "corMamilo") &&
    typeof valor === "string"
  ) {
    estado.params = clamparParams({ ...estado.params, [chave]: valor });
    const cores = {
      pele: estado.params.corPele,
      cabelo: estado.params.corCabelo,
      olho: estado.params.corOlho,
      mamilo: estado.params.corMamilo,
    };
    if (estado.tingimento) {
      if (chave === "corOlho" || chave === "corMamilo") {
        void estado.tingimento.aplicar(cores);
      } else {
        estado.tingimento.aplicarDebounced(cores, 48);
      }
    }
    return;
  }

  if (typeof valor === "number") {
    const escalaSobrancelha =
      chave === "sombrancelhaE.escalaX" ||
      chave === "sombrancelhaE.escalaY" ||
      chave === "sombrancelhaD.escalaX" ||
      chave === "sombrancelhaD.escalaY";
    if (escalaSobrancelha) {
      const eixo = chave.endsWith("escalaX") ? "escalaX" : "escalaY";
      let proximo = definirValorParam(
        estado.params,
        `sombrancelhaE.${eixo}`,
        valor,
      );
      proximo = definirValorParam(proximo, `sombrancelhaD.${eixo}`, valor);
      estado.params = clamparParams(proximo);
      sincronizarControles(painel, estado.params);
      return;
    }
    estado.params = clamparParams(
      definirValorParam(estado.params, chave, valor),
    );
  }
}

async function carregarLayoutFla(avisar = false) {
  const perfil = perfilAtual();
  try {
    const res = await fetch(`${perfil.urlLayout}?t=${Date.now()}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const layout = await res.json();
    let comLayout = aplicarLayoutPersonagem(
      criarParamsPadrao(),
      layout,
      perfil.layoutKind,
    );
    comLayout = ocultarNosPersonagem(comLayout, perfil);
    estado.params = clamparParams(comLayout);
    sincronizarControles(painel, estado.params);
    motorFisica.resetar();
    motorCabelo.resetar();
    motorOlho.resetar();
    atualizarBindIk(true);

    // Girl-1: config salva pode sobrescrever pose; girl-2 parcial → só física/cores
    const forcarArtFla = avisar || perfil.layoutKind === "girl2";
    const config = await carregarConfigSalva(false, {
      preservarArtFla: forcarArtFla,
    });
    if (!forcarArtFla && perfil.layoutKind === "girl1") {
      estado.params = clamparParams(
        mesclarOlhosDoLayout(estado.params, comLayout, config),
      );
      sincronizarControles(painel, estado.params);
    }
    if (avisar && elMeta) {
      elMeta.textContent = `Layout FLA · ${perfil.rotulo} · ${layout.fonte || "character-body.fla"}`;
    }
  } catch (err) {
    console.warn("Layout FLA:", err);
    if (avisar && elAviso) {
      elAviso.hidden = false;
      elAviso.innerHTML = [
        "Rode <code>npm run fla:svg</code> pra gerar SVG + layout a partir do FLA.",
        `<span class="laboratorio-seios__erro">${err instanceof Error ? err.message : "Erro"}</span>`,
      ].join("<br />");
    }
  }
}

/**
 * @param {import("./laboratorio-seios/personagens.js").IdPersonagem} id
 */
async function trocarPersonagem(id) {
  if (estado.trocando || id === estado.personagemId) return;
  const perfil = obterPersonagem(id);
  estado.trocando = true;
  estado.pronto = false;
  estado.personagemId = perfil.id;
  atualizarUiPersonagem();
  if (elAviso) {
    elAviso.hidden = false;
    elAviso.textContent = `Carregando ${perfil.rotulo}…`;
  }
  try {
    await carregarLayoutFla(false);
    const banco = await carregarBancoTexturas(perfil.caminhosTex);
    estado.texturas = banco.pacote;
    estado.tingimento = criarMotorTingimento(banco.pacote, banco.fontesSvg);
    await aplicarCoresAtuais(true);
    atualizarBindIk(true);
    estado.pronto = true;
    if (elAviso) elAviso.hidden = true;
    if (elMeta) {
      elMeta.textContent = `${perfil.rotulo} · ${perfil.dica}`;
    }
  } catch (err) {
    console.error(err);
    if (elAviso) {
      elAviso.hidden = false;
      elAviso.innerHTML = [
        `Falha ao carregar <strong>${perfil.rotulo}</strong>.`,
        ...listarCaminhosTexturas(perfil.caminhosTex).map(
          (c) => `<code>${c.split("/").pop()}</code>`,
        ),
        `<span class="laboratorio-seios__erro">${err instanceof Error ? err.message : "Erro"}</span>`,
      ].join("<br />");
    }
  } finally {
    estado.trocando = false;
    atualizarUiPersonagem();
  }
}

async function iniciar() {
  montarSeletorPersonagem();
  montarControles(painel, () => estado.params, aplicarMudanca);
  redimensionarCanvas();

  try {
    const perfil = perfilAtual();
    await carregarLayoutFla(false);
    const banco = await carregarBancoTexturas(perfil.caminhosTex);
    estado.texturas = banco.pacote;
    estado.tingimento = criarMotorTingimento(banco.pacote, banco.fontesSvg);
    await aplicarCoresAtuais(true);
    atualizarBindIk(true);
    estado.pronto = true;
    if (elAviso) elAviso.hidden = true;
    atualizarUiPersonagem();
  } catch (err) {
    const perfil = perfilAtual();
    if (elAviso) {
      elAviso.hidden = false;
      elAviso.innerHTML = [
        "Gere os SVG com <code>npm run fla:svg</code> (a partir do <code>character-body.fla</code>).",
        ...listarCaminhosTexturas(perfil.caminhosTex).map(
          (c) => `<code>${c.split("/").pop()}</code>`,
        ),
        `<span class="laboratorio-seios__erro">${err instanceof Error ? err.message : "Erro"}</span>`,
      ].join("<br />");
    }
  }

  estado.raf = requestAnimationFrame(laço);
}

canvas.addEventListener(
  "wheel",
  (ev) => {
    if (!estado.pronto) return;
    ev.preventDefault();
    const fator = ev.deltaY < 0 ? 1.08 : 1 / 1.08;
    const novo = Math.min(25, Math.max(0.25, estado.params.zoomCena * fator));
    estado.params = clamparParams({ ...estado.params, zoomCena: novo });
    sincronizarControles(painel, estado.params);
  },
  { passive: false },
);
window.addEventListener("resize", redimensionarCanvas);
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") estado.ultimoTempo = 0;
});

iniciar();
