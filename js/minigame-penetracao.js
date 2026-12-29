import {
  completarPontosTronco,
  normalizarListaMulheres,
  obterCenarioPadrao,
  obterCenarioPorId,
  normalizarEscalaMulher,
  redimensionarMulherNaOrigem,
} from "./minigame-penetracao/dados-cenarios.js";
import { obterPresetPadrao } from "./minigame-penetracao/dados-presets-estocada.js";
import { criarMotorEstocada } from "./minigame-penetracao/motor-estocada.js";
import { normalizarMascara } from "./minigame-penetracao/dados-presets-mascara.js";
import {
  desenharCenaParallax,
  desenharGuias,
  desenharPenisComMascara,
  obterRetanguloMulher,
} from "./minigame-penetracao/renderizador-camadas.js";
import { criarEditorPontos } from "./minigame-penetracao/editor-pontos.js";
import { criarInterfacePainel } from "./minigame-penetracao/interface-painel.js";
import { calcularContatoEstocada } from "./minigame-penetracao/motor-contato-penis.js";
import {
  aplicarRotacaoAteSairDoCirculo,
  aplicarTorqueParaAlvo,
  avaliarEntradaBuceta,
  calcularAlvoTorqueEntrada,
  completarBuceta,
  completarPivoProfundidade,
  aplicarProfundidadePct,
  fracaoPenisDentroBuceta,
  obterBucetaAnim,
  obterEntradaEfetivaGraus,
  obterPivoProfundidadeAnim,
  sincronizarEntradaDoPivoProfundidade,
} from "./minigame-penetracao/motor-entrada-buceta.js";
import {
  aplicarTransformMundo,
  atualizarCameraEstado,
  calcularLimitesMundoHorizontal,
  criarCamera,
  FATOR_PARALLAX_FUNDO,
  normalizarLayoutCenario,
  normalizarPaddingInferiorPct,
  VIEWPORT_LARGURA_MAX,
} from "./minigame-penetracao/espaco-cena.js";
import {
  alvoAoAlcance,
  diffAnguloGraus,
  grausParaRadianos,
} from "./minigame-penetracao/utilitarios.js";
import {
  criarPersonagemMulher,
  ordenarPersonagensPorZ,
} from "./minigame-penetracao/personagem-mulher.js";
import {
  criarSistemaSplashBuceta,
  medirProfundidadeNormContato,
  LIMIAR_PROFUNDIDADE_PARTICULAS,
} from "./minigame-penetracao/motor-particulas-splash.js";
import { criarOstLoop } from "./minigame-penetracao/ost-loop.js";

const canvas = document.querySelector("[data-canvas-penetracao]");
const ctx = canvas.getContext("2d");
const elAviso = document.querySelector("[data-aviso]");
const botaoOstMudo = document.querySelector("[data-ost-mudo]");
const rotuloOstMudo = document.querySelector("[data-ost-mudo-rotulo]");

const motorEstocada = criarMotorEstocada();
const splashBuceta = criarSistemaSplashBuceta();
const ost = criarOstLoop({
  caminho: "assets/minigame-penetracao/Beco Quente.mp3",
  aoMudar: atualizarBotaoOst,
});

/** Histerese da troca idle ↔ layer molhada. */
const LIMIAR_LAYER_MOLHADA_ON = LIMIAR_PROFUNDIDADE_PARTICULAS;
const LIMIAR_LAYER_MOLHADA_OFF = LIMIAR_PROFUNDIDADE_PARTICULAS * 0.55;

function atualizarBotaoOst(estadoOst = ost.estado()) {
  if (!botaoOstMudo) return;
  const mudo = Boolean(estadoOst.mudo);
  botaoOstMudo.setAttribute("aria-pressed", mudo ? "true" : "false");
  botaoOstMudo.setAttribute(
    "aria-label",
    mudo ? "Ativar OST (Beco Quente)" : "Silenciar OST (Beco Quente)"
  );
  botaoOstMudo.title = mudo
    ? "Beco Quente — unmute"
    : "Beco Quente — mute";
  if (rotuloOstMudo) rotuloOstMudo.textContent = mudo ? "✕♪" : "♪";
}

botaoOstMudo?.addEventListener("click", (evento) => {
  evento.stopPropagation();
  ost.alternarMudo();
});

function desbloquearOst() {
  ost.desbloquearComGesto();
}
window.addEventListener("pointerdown", desbloquearOst, { once: true });
window.addEventListener("keydown", desbloquearOst, { once: true });
atualizarBotaoOst();
/** @type {ReturnType<typeof criarPersonagemMulher>[]} */
const personagens = [];
/** Cache de layers por caminho (compartilhado entre personagens). */
const cacheLayers = new Map();

const estado = {
  largura: 0,
  altura: 0,
  dpr: 1,
  cenarioId: null,
  caminhoCenaAtual: null,
  caminhoPenisAtual: null,
  cena: null,
  penisImg: null,
  cenaPronta: false,
  penisPronto: false,
  personagemAtivoId: null,
  alvoPenetracaoId: null,
  mostrarGuias: false,
  arrastando: null,
  editandoEsqueleto: false,
  forcarPoseBind: false,
  deslocamentoArrasteX: 0,
  deslocamentoArrasteY: 0,
  arrasteMulherOrigem: null,
  encaixeCena: { x: 0, y: 0, largura: 0, altura: 0, escala: 1 },
  designLargura: 1728,
  designAltura: 1152,
  panX: 0,
  /** true = scrollbar manda; false = câmera segue a mulher ativa. */
  panManual: false,
  paddingInferiorPct: 0.05,
  limitesMundo: { minX: 0, maxX: 1728 },
  basePenisVisual: { x: 0, y: 0 },
  camera: criarCamera(
    { x: 0, y: 0, largura: 1728, altura: 1152, escala: 1 },
    1728,
    1152
  ),
  poseAnim: null,
  mirandoBuceta: false,
  /** Pau engatado na buceta (deslize / compressão / snap). */
  penetrado: false,
};

const mascara = {
  ativa: true,
  presetId: "circulo",
  x: 280,
  y: 360,
  raio: 42,
  rotacaoGraus: 0,
  raioA: 40,
  raioB: 40,
  distancia: 80,
};
const penis = {
  x: 280,
  y: 520,
  largura: 28,
  comprimento: 160,
  /** Rotação editável no painel (usada só fora do alcance). */
  rotacaoManualGraus: -90,
  /** Rotação efetiva neste frame (mira ou manual). */
  rotacaoGraus: -90,
  velAngular: 0,
  avancoMax: 90,
  velocidade: 1.4,
  cor: "#f3c6a8",
  contorno: "#c48a6a",
};

let ultimoTempo = 0;

function obterPersonagem(id) {
  if (id == null) return null;
  return personagens.find((p) => p.dados.id === id) || null;
}

function obterPersonagemAtivo() {
  return (
    obterPersonagem(estado.personagemAtivoId) || personagens[0] || null
  );
}

function obterPersonagemAlvo() {
  return (
    obterPersonagem(estado.alvoPenetracaoId) ||
    personagens.find((p) => p.dados.alvoPenetracao) ||
    obterPersonagemAtivo()
  );
}

function sincronizarFlagsAlvoPenetracao(id) {
  for (const p of personagens) {
    const eh = p.dados.id === id;
    p.dados.alvoPenetracao = eh;
    p.personagem.alvoPenetracao = eh;
  }
}

function obterDadosAtivos() {
  return obterPersonagemAtivo()?.dados || null;
}

function camadasProntas() {
  return (
    estado.cenaPronta &&
    estado.penisPronto &&
    personagens.length > 0 &&
    personagens.every((p) => p.personagem.imgPronta)
  );
}

function atualizarAviso() {
  if (camadasProntas()) {
    elAviso.hidden = true;
    return;
  }
  elAviso.hidden = false;
  const faltando = [];
  if (!estado.cenaPronta) faltando.push("cena");
  if (!estado.penisPronto) faltando.push("layer-cartoon-penis");
  if (
    personagens.length === 0 ||
    !personagens.every((p) => p.personagem.imgPronta)
  ) {
    faltando.push("layers-mulher");
  }
  elAviso.innerHTML =
    `Não carregou <code>${faltando.join("</code> + <code>")}</code>. ` +
    `Abra com <code>npm run dev</code> → ` +
    `<code>http://localhost:8029/minigame-penetracao.html</code>.`;
}

function obterSnapshot() {
  const ativo = obterPersonagemAtivo();
  return {
    cenarioId: estado.cenarioId,
    presetId: motorEstocada.obterPresetId(),
    modoPoseId: ativo?.motorPose.obterModoId() || "idle",
    espacoLayout: "cena",
    designLargura: estado.designLargura,
    designAltura: estado.designAltura,
    mascara,
    penis: {
      ...penis,
      // Painel edita a rotação manual; a efetiva pode estar sob mira.
      rotacaoGraus: penis.rotacaoManualGraus,
      rotacaoEfetivaGraus: penis.rotacaoGraus,
      mirandoBuceta: estado.mirandoBuceta,
    },
    mulheres: personagens.map((p) => p.exportarDef()),
    personagemAtivoId: estado.personagemAtivoId,
    alvoPenetracaoId: estado.alvoPenetracaoId,
    paddingInferiorPct: estado.paddingInferiorPct,
    viewportLarguraMax: VIEWPORT_LARGURA_MAX,
    /** Compat painel: personagem ativo. */
    mulher: ativo?.dados || null,
    estocadaAtiva: motorEstocada.estaAtivo(),
    mostrarGuias: estado.mostrarGuias,
  };
}

function aplicarDoPainel(dados) {
  Object.assign(mascara, normalizarMascara(dados.mascara));
  penis.x = dados.penis.x;
  penis.y = dados.penis.y;
  penis.largura = dados.penis.largura;
  penis.comprimento = dados.penis.comprimento;
  penis.rotacaoManualGraus = dados.penis.rotacaoGraus;
  penis.velAngular = 0;
  penis.avancoMax = dados.penis.avancoMax;
  penis.velocidade = dados.penis.velocidade;

  if (dados.personagemAtivoId != null && obterPersonagem(dados.personagemAtivoId)) {
    estado.personagemAtivoId = dados.personagemAtivoId;
  }
  if (dados.alvoPenetracaoId != null && obterPersonagem(dados.alvoPenetracaoId)) {
    estado.alvoPenetracaoId = dados.alvoPenetracaoId;
  }
  if (dados.paddingInferiorPct != null) {
    estado.paddingInferiorPct = normalizarPaddingInferiorPct(
      dados.paddingInferiorPct
    );
  }
  // dados.mulheres: replace completo opcional — ainda não suportado.

  const mulher = obterDadosAtivos();
  if (!mulher || !dados.mulher) {
    obterPersonagemAtivo()?.marcarMalhaSuja();
    return;
  }

  const dxOrigem = dados.mulher.x - mulher.x;
  const dyOrigem = dados.mulher.y - mulher.y;
  const escalaAntiga = normalizarEscalaMulher(mulher.escala, 1);
  const escalaNova = normalizarEscalaMulher(
    dados.mulher.escala ?? escalaAntiga,
    escalaAntiga
  );
  const esqueletoVeioDoPainel =
    dados.mulher.pivo &&
    (dados.mulher.pivo.x !== mulher.pivo.x ||
      dados.mulher.pivo.y !== mulher.pivo.y ||
      dados.mulher.cintura.x !== mulher.cintura.x ||
      dados.mulher.cintura.y !== mulher.cintura.y ||
      dados.mulher.coluna?.x !== mulher.coluna.x ||
      dados.mulher.pescoco?.x !== mulher.pescoco.x ||
      dados.mulher.peEsquerdo.x !== mulher.peEsquerdo.x ||
      dados.mulher.peDireito.x !== mulher.peDireito.x ||
      dados.mulher.joelhoEsquerdo.x !== mulher.joelhoEsquerdo.x ||
      dados.mulher.joelhoDireito.x !== mulher.joelhoDireito.x);

  Object.assign(mulher.pivo, dados.mulher.pivo);
  if (dados.mulher.coluna) Object.assign(mulher.coluna, dados.mulher.coluna);
  if (dados.mulher.pescoco) Object.assign(mulher.pescoco, dados.mulher.pescoco);
  Object.assign(mulher.peEsquerdo, dados.mulher.peEsquerdo);
  Object.assign(mulher.peDireito, dados.mulher.peDireito);
  Object.assign(mulher.joelhoEsquerdo, dados.mulher.joelhoEsquerdo);
  Object.assign(mulher.joelhoDireito, dados.mulher.joelhoDireito);
  Object.assign(mulher.cintura, dados.mulher.cintura);
  completarPontosTronco(mulher);
  if (dados.mulher.buceta) {
    mulher.buceta = {
      x: Number(dados.mulher.buceta.x) || 0,
      y: Number(dados.mulher.buceta.y) || 0,
    };
  } else {
    completarBuceta(mulher);
  }
  if (dados.mulher.entradaGraus != null) {
    mulher.entradaGraus = Number(dados.mulher.entradaGraus);
  }
  const profundidadePctPainel =
    dados.mulher.profundidadePct != null
      ? Number(dados.mulher.profundidadePct)
      : mulher.profundidadePct;
  if (dados.mulher.profundidadePct != null) {
    aplicarProfundidadePct(
      mulher,
      dados.mulher.profundidadePct,
      penis.comprimento
    );
  } else if (dados.mulher.pivoProfundidade) {
    mulher.pivoProfundidade = {
      x: Number(dados.mulher.pivoProfundidade.x) || 0,
      y: Number(dados.mulher.pivoProfundidade.y) || 0,
    };
    sincronizarEntradaDoPivoProfundidade(mulher, penis.comprimento);
  } else {
    completarPivoProfundidade(mulher);
    sincronizarEntradaDoPivoProfundidade(mulher, penis.comprimento);
  }
  if (dados.mulher.raioBuceta != null) {
    mulher.raioBuceta = Number(dados.mulher.raioBuceta) || mulher.raioBuceta;
  }
  if (dados.mulher.aceitacaoGraus != null) {
    mulher.aceitacaoGraus = Number(dados.mulher.aceitacaoGraus) || 28;
  }

  if ((dxOrigem !== 0 || dyOrigem !== 0) && !esqueletoVeioDoPainel) {
    mulher.pivo.x += dxOrigem;
    mulher.pivo.y += dyOrigem;
    mulher.coluna.x += dxOrigem;
    mulher.coluna.y += dyOrigem;
    mulher.pescoco.x += dxOrigem;
    mulher.pescoco.y += dyOrigem;
    mulher.peEsquerdo.x += dxOrigem;
    mulher.peEsquerdo.y += dyOrigem;
    mulher.peDireito.x += dxOrigem;
    mulher.peDireito.y += dyOrigem;
    mulher.joelhoEsquerdo.x += dxOrigem;
    mulher.joelhoEsquerdo.y += dyOrigem;
    mulher.joelhoDireito.x += dxOrigem;
    mulher.joelhoDireito.y += dyOrigem;
    mulher.cintura.x += dxOrigem;
    mulher.cintura.y += dyOrigem;
    if (mulher.buceta) {
      mulher.buceta.x += dxOrigem;
      mulher.buceta.y += dyOrigem;
    }
    if (mulher.pivoProfundidade) {
      mulher.pivoProfundidade.x += dxOrigem;
      mulher.pivoProfundidade.y += dyOrigem;
    }
  }

  mulher.x = dados.mulher.x;
  mulher.y = dados.mulher.y;

  const mudouEscala = Math.abs(escalaNova - escalaAntiga) > 1e-4;
  if (mudouEscala) {
    // Painel ainda tem ossos na escala antiga; redimensiona em torno da origem.
    redimensionarMulherNaOrigem(mulher, escalaAntiga, escalaNova);
    if (profundidadePctPainel != null) {
      aplicarProfundidadePct(mulher, profundidadePctPainel, penis.comprimento);
    }
  } else {
    mulher.escala = escalaNova;
  }

  if (
    esqueletoVeioDoPainel ||
    dxOrigem !== 0 ||
    dyOrigem !== 0 ||
    mudouEscala
  ) {
    completarPontosTronco(mulher);
    marcarEdicaoEsqueletoPainel();
  }
  obterPersonagemAtivo()?.marcarMalhaSuja();
}

function aplicarLayoutCenario(cenarioBruto) {
  const cenario = normalizarLayoutCenario(cenarioBruto);
  Object.assign(mascara, normalizarMascara(cenario.mascara));
  penis.x = cenario.penis.x;
  penis.y = cenario.penis.y;
  penis.largura = cenario.penis.largura;
  penis.comprimento = cenario.penis.comprimento;
  penis.rotacaoManualGraus = cenario.penis.rotacaoGraus;
  penis.rotacaoGraus = cenario.penis.rotacaoGraus;
  penis.avancoMax = cenario.penis.avancoMax;
  penis.velocidade = cenario.penis.velocidade;

  personagens.length = 0;
  const defs = normalizarListaMulheres(cenario);
  for (const def of defs) {
    personagens.push(criarPersonagemMulher(def, penis.comprimento));
  }

  estado.personagemAtivoId =
    (cenario.personagemAtivoId &&
      obterPersonagem(cenario.personagemAtivoId)?.dados.id) ||
    personagens[0]?.dados.id ||
    null;
  const marcada = personagens.find((p) => p.dados.alvoPenetracao);
  estado.alvoPenetracaoId =
    (cenario.alvoPenetracaoId &&
      obterPersonagem(cenario.alvoPenetracaoId)?.dados.id) ||
    marcada?.dados.id ||
    estado.personagemAtivoId;

  estado.penetrado = false;
  estado.mirandoBuceta = false;
  estado.panManual = false;
  estado.paddingInferiorPct = normalizarPaddingInferiorPct(
    cenario.paddingInferiorPct,
    estado.paddingInferiorPct ?? 0.05
  );
  estado.panX = Number.isFinite(cenario.panX) ? cenario.panX : estado.panX;
  splashBuceta.limpar();
}

/** Atualiza limites do mundo + câmera panorâmica (opcionalmente seguindo um foco). */
function atualizarCameraCena(dt = 0, focoX = null) {
  const cenaW = estado.cena?.naturalWidth || estado.designLargura || 1;
  estado.limitesMundo = calcularLimitesMundoHorizontal({
    cenaLargura: cenaW,
    personagens,
    penis,
  });
  return atualizarCameraEstado(estado, estado.cena, { focoX, dt });
}

/** Foco horizontal: mulher (buceta/cintura/origem) — nunca o pênis. */
function obterFocoCameraX(mulher, poseAnim = null) {
  if (mulher) {
    const buc = obterAlvoBuceta(mulher, poseAnim);
    if (buc && Number.isFinite(buc.x)) return buc.x;
    if (mulher.cintura && Number.isFinite(mulher.cintura.x)) {
      return mulher.cintura.x;
    }
    if (Number.isFinite(mulher.x)) return mulher.x;
  }
  if (personagens.length === 0) return 0;
  let soma = 0;
  for (const fab of personagens) {
    const b = fab.dados.buceta || fab.dados.cintura;
    soma += b?.x ?? fab.dados.x;
  }
  return soma / personagens.length;
}

function seguirMulherNaCamera(id = null) {
  estado.panManual = false;
  if (id && obterPersonagem(id)) {
    estado.personagemAtivoId = id;
  }
}

const PAN_SLIDER_MAX = 1000;

function lerPanDoSlider(valorSlider) {
  const cam = estado.camera;
  const panMin = cam?.panMin ?? 0;
  const panMax = cam?.panMax ?? panMin;
  const t = Math.min(1, Math.max(0, Number(valorSlider) / PAN_SLIDER_MAX));
  return panMin + t * Math.max(0, panMax - panMin);
}

function valorSliderDoPan(panX) {
  const cam = estado.camera;
  const panMin = cam?.panMin ?? 0;
  const panMax = cam?.panMax ?? panMin;
  const span = panMax - panMin;
  if (span <= 1e-6) return 0;
  return Math.round(
    (Math.min(panMax, Math.max(panMin, panX)) - panMin) * (PAN_SLIDER_MAX / span)
  );
}

function sincronizarSlidersPan() {
  if (estado.panManual && document.activeElement?.matches?.("[data-pan-camera]")) {
    return;
  }
  const v = String(valorSliderDoPan(estado.panX));
  for (const el of document.querySelectorAll("[data-pan-camera]")) {
    if (el === document.activeElement) continue;
    if (el.value !== v) el.value = v;
  }
}

function ligarControlesPan() {
  for (const el of document.querySelectorAll("[data-pan-camera]")) {
    const aoPan = () => {
      estado.panManual = true;
      estado.panX = lerPanDoSlider(el.value);
      atualizarCameraCena(0);
      sincronizarSlidersPan();
    };
    el.addEventListener("input", aoPan);
    el.addEventListener("change", aoPan);
  }
}

function ligarAjudaModal() {
  const modal = document.querySelector("[data-ajuda-modal]");
  const botao = document.querySelector("[data-abrir-ajuda]");
  if (!modal || !botao || typeof modal.showModal !== "function") return;
  botao.addEventListener("click", () => {
    if (!modal.open) modal.showModal();
  });
  modal.addEventListener("click", (evento) => {
    if (evento.target === modal) modal.close();
  });
}

const estadoEditor = {
  get largura() {
    return estado.largura;
  },
  get altura() {
    return estado.altura;
  },
  get camera() {
    return estado.camera;
  },
  get basePenisVisual() {
    return estado.basePenisVisual;
  },
  mascara,
  penis,
  get mulher() {
    return obterDadosAtivos();
  },
  set mulher(v) {
    const ativo = obterDadosAtivos();
    if (!ativo || !v || v === ativo) return;
    Object.assign(ativo, v);
  },
  get retMulher() {
    const fab = obterPersonagemAtivo();
    if (!fab) return { x: 0, y: 0, largura: 0, altura: 0 };
    return obterRetanguloMulher(
      fab.personagem.img,
      fab.dados,
      fab.dados.escala ?? 1
    );
  },
  get personagemAtivoId() {
    return estado.personagemAtivoId;
  },
  get alvosHitMulher() {
    return personagens.map((fab) => ({
      id: fab.dados.id,
      mulher: fab.dados,
      ret: obterRetanguloMulher(
        fab.personagem.img,
        fab.dados,
        fab.dados.escala ?? 1
      ),
      z: fab.dados.z ?? 0,
    }));
  },
  get arrastando() {
    return estado.arrastando;
  },
  set arrastando(v) {
    estado.arrastando = v;
  },
  get editandoEsqueleto() {
    return estado.editandoEsqueleto;
  },
  set editandoEsqueleto(v) {
    estado.editandoEsqueleto = Boolean(v);
  },
  get forcarPoseBind() {
    return estado.forcarPoseBind;
  },
  set forcarPoseBind(v) {
    estado.forcarPoseBind = Boolean(v);
  },
  get deslocamentoArrasteX() {
    return estado.deslocamentoArrasteX;
  },
  set deslocamentoArrasteX(v) {
    estado.deslocamentoArrasteX = v;
  },
  get deslocamentoArrasteY() {
    return estado.deslocamentoArrasteY;
  },
  set deslocamentoArrasteY(v) {
    estado.deslocamentoArrasteY = v;
  },
  get arrasteMulherOrigem() {
    return estado.arrasteMulherOrigem;
  },
  set arrasteMulherOrigem(v) {
    estado.arrasteMulherOrigem = v;
  },
  get malhaSuja() {
    return obterPersonagemAtivo()?.personagem.malhaSuja ?? false;
  },
  set malhaSuja(v) {
    if (v) obterPersonagemAtivo()?.marcarMalhaSuja();
  },
};

function obterEstadoEditor() {
  return estadoEditor;
}

const painel = criarInterfacePainel({
  obterSnapshot,
  aplicarDoPainel,
  aoMudarCenario: (id) => selecionarCenario(id),
  aoMudarPreset: (id) => {
    motorEstocada.selecionarPreset(id);
    painel.atualizarPainel();
  },
  aoMudarModoPose: (id) => {
    obterPersonagemAtivo()?.definirModoPose(id);
  },
  aoMudarPersonagemAtivo: (id) => {
    if (!obterPersonagem(id)) return;
    seguirMulherNaCamera(id);
    painel.atualizarPainel();
  },
  aoAlternarEstocada: () => {
    motorEstocada.alternarAtivo();
  },
  aoAlternarGuias: () => {
    estado.mostrarGuias = !estado.mostrarGuias;
  },
});

criarEditorPontos({
  canvas,
  obterEstado: obterEstadoEditor,
  aoMudar: () => painel.atualizarPainel(),
  aoSelecionarPersonagem: (id) => {
    if (!obterPersonagem(id) || estado.personagemAtivoId === id) return;
    seguirMulherNaCamera(id);
    painel.atualizarPainel();
  },
  aoSoltarEsqueleto: () => {
    const ativo = obterPersonagemAtivo();
    ativo?.sincronizarPoseBind();
    estado.forcarPoseBind = false;
    estado.editandoEsqueleto = false;
    ativo?.marcarMalhaSuja();
  },
});

function estaEditandoEsqueleto() {
  const tipo = estado.arrastando?.tipo;
  const chave = estado.arrastando?.chave;
  // Cintura / pivô de profundidade: simulação continua (deslize / compressão / snap).
  if (
    tipo === "esqueleto" &&
    (chave === "buceta" || chave === "pivoProfundidade")
  ) {
    return false;
  }
  return (
    estado.editandoEsqueleto ||
    estado.forcarPoseBind ||
    tipo === "esqueleto" ||
    tipo === "mulher"
  );
}

/** Pausa o relógio da estocada (fase congela). */
function estaPausandoFaseEstocada() {
  const tipo = estado.arrastando?.tipo;
  return (
    estaEditandoEsqueleto() || tipo === "penis" || tipo === "mascara"
  );
}

/**
 * Avanço da estocada automática ao longo da rotação atual.
 * penis.x/y = repouso (editável); base efetiva = repouso + direção × avanço.
 * zerarAvanco: edição de esqueleto (pose bind limpa).
 */
function obterBaseEstocada(zerarAvanco = false) {
  const avanco = zerarAvanco ? 0 : motorEstocada.obterAvanco(penis.avancoMax);
  const ang = grausParaRadianos(penis.rotacaoGraus);
  const dirX = Math.cos(ang);
  const dirY = Math.sin(ang);
  return {
    avanco,
    dirX,
    dirY,
    baseX: penis.x + dirX * avanco,
    baseY: penis.y + dirY * avanco,
    avancoMaxEfetivo:
      penis.avancoMax * (motorEstocada.obterParams().multAvanco || 1),
  };
}

let timerPoseBindPainel = 0;
function marcarEdicaoEsqueletoPainel() {
  estado.forcarPoseBind = true;
  obterPersonagemAtivo()?.sincronizarPoseBind();
  window.clearTimeout(timerPoseBindPainel);
  timerPoseBindPainel = window.setTimeout(() => {
    estado.forcarPoseBind = false;
    obterPersonagemAtivo()?.sincronizarPoseBind();
  }, 1400);
}

function obterAlvoBuceta(mulher, poseAnim = null) {
  if (!mulher) return { x: 0, y: 0 };
  return obterBucetaAnim(mulher, poseAnim?.cintura || mulher.cintura);
}

/**
 * Alvo = buceta mais próxima da base do pênis.
 * Trava enquanto penetrado; histerese leve evita flicker entre duas próximas.
 */
function atualizarAlvoPenetracaoMaisProxima() {
  if (personagens.length === 0) {
    estado.alvoPenetracaoId = null;
    return;
  }

  if (estado.penetrado && obterPersonagem(estado.alvoPenetracaoId)) {
    return;
  }

  let melhor = null;
  let melhorDist = Infinity;
  for (const fab of personagens) {
    const buc = obterAlvoBuceta(fab.dados, fab.personagem.poseAnim);
    const dist = Math.hypot(buc.x - penis.x, buc.y - penis.y);
    if (dist < melhorDist) {
      melhorDist = dist;
      melhor = fab;
    }
  }

  const atual = obterPersonagem(estado.alvoPenetracaoId);
  if (atual && melhor && atual !== melhor) {
    const bucAtual = obterAlvoBuceta(atual.dados, atual.personagem.poseAnim);
    const distAtual = Math.hypot(bucAtual.x - penis.x, bucAtual.y - penis.y);
    if (distAtual <= melhorDist + 28) {
      melhor = atual;
    }
  }

  const id = melhor?.dados.id ?? null;
  if (id === estado.alvoPenetracaoId) return;

  estado.alvoPenetracaoId = id;
  sincronizarFlagsAlvoPenetracao(id);
  estado.mirandoBuceta = false;
  painel.atualizarPainel();
}

function avaliarEngajamento(mulher, multAvanco, poseAnim = null) {
  if (!mulher) {
    return {
      engajado: false,
      aoAlcance: false,
      alinhado: false,
      entradaEfetiva: -90,
      alvo: { x: 0, y: 0 },
    };
  }
  const raioBuceta = mulher.raioBuceta ?? 40;
  const alvo = obterAlvoBuceta(mulher, poseAnim);
  const { aoAlcance } = alvoAoAlcance(penis, alvo, multAvanco, raioBuceta);
  const entradaEfetiva = obterEntradaEfetivaGraus(
    mulher,
    mulher.cintura,
    poseAnim
  );
  const entrada = avaliarEntradaBuceta({
    baseX: penis.x,
    baseY: penis.y,
    alvoX: alvo.x,
    alvoY: alvo.y,
    entradaGraus: entradaEfetiva,
    aceitacaoGraus: mulher.aceitacaoGraus ?? 28,
  });
  return {
    engajado: aoAlcance && entrada.alinhado,
    aoAlcance,
    alinhado: entrada.alinhado,
    entradaEfetiva,
    alvo,
  };
}

function atualizarMiraEEntrada(mulher, multAvanco, poseAnim, dt, baseX, baseY) {
  const bx = Number.isFinite(baseX) ? baseX : penis.x;
  const by = Number.isFinite(baseY) ? baseY : penis.y;
  const raioBuceta = mulher.raioBuceta ?? 40;
  const alvo = obterAlvoBuceta(mulher, poseAnim);
  // Alcance usa repouso + avancoMax (consigo chegar se estocar).
  const { aoAlcance, raio } = alvoAoAlcance(
    penis,
    alvo,
    multAvanco,
    raioBuceta
  );

  const entradaEfetiva = obterEntradaEfetivaGraus(
    mulher,
    poseAnim?.cintura || mulher.cintura,
    poseAnim
  );
  const aceitacaoBase = mulher.aceitacaoGraus ?? 28;
  const aceitacao = aceitacaoBase * (estado.penetrado ? 1.35 : 1);
  const entrada = avaliarEntradaBuceta({
    baseX: bx,
    baseY: by,
    alvoX: alvo.x,
    alvoY: alvo.y,
    entradaGraus: entradaEfetiva,
    aceitacaoGraus: aceitacao,
  });

  const deltaParaEixo = Math.abs(
    diffAnguloGraus(entrada.dirAbordagem, entradaEfetiva)
  );
  const alinhamentoPossivel =
    aoAlcance &&
    (estado.penetrado || deltaParaEixo <= aceitacaoBase * 2.35);

  const rotBase = estado.mirandoBuceta
    ? penis.rotacaoGraus
    : penis.rotacaoManualGraus;

  let alvoTorque = null;
  const antes = estado.mirandoBuceta;
  let podeEntrar = false;

  if (alinhamentoPossivel) {
    alvoTorque = calcularAlvoTorqueEntrada({
      baseX: bx,
      baseY: by,
      rotacaoGraus: rotBase,
      comprimentoNatural: penis.comprimento,
      centroX: alvo.x,
      centroY: alvo.y,
      raioBuceta,
      entradaGraus: entradaEfetiva,
    });

    const fracDentro = fracaoPenisDentroBuceta({
      baseX: bx,
      baseY: by,
      rotacaoGraus: rotBase,
      comprimentoNatural: penis.comprimento,
      centroX: alvo.x,
      centroY: alvo.y,
      raioBuceta,
    });
    const multTorque = fracDentro >= 0.1 ? 5 : 1;

    const torque = aplicarTorqueParaAlvo({
      rotacaoGraus: rotBase,
      velAngular: penis.velAngular || 0,
      baseX: bx,
      baseY: by,
      alvoX: alvoTorque.x,
      alvoY: alvoTorque.y,
      dt,
      multVel: multTorque,
    });

    penis.rotacaoGraus = torque.rotacaoGraus;
    penis.rotacaoManualGraus = torque.rotacaoGraus;
    penis.velAngular = torque.velAngular;
    estado.mirandoBuceta = true;

    const deltaTorque = Math.abs(
      diffAnguloGraus(torque.anguloDesejado, torque.rotacaoGraus)
    );
    podeEntrar =
      (entrada.alinhado || deltaTorque < 12) &&
      (torque.alinhadoFino || deltaTorque < aceitacaoBase);
  } else {
    const limpeza = aplicarRotacaoAteSairDoCirculo({
      rotacaoGraus: penis.rotacaoManualGraus,
      velAngular: penis.velAngular || 0,
      alinhado: false,
      baseX: bx,
      baseY: by,
      comprimento: penis.comprimento,
      alvoX: alvo.x,
      alvoY: alvo.y,
      raioBuceta,
      dt,
    });
    penis.rotacaoManualGraus = limpeza.rotacaoGraus;
    penis.velAngular = limpeza.velAngular;
    penis.rotacaoGraus = limpeza.rotacaoGraus;
    estado.mirandoBuceta = false;
    podeEntrar = false;
  }

  if (antes !== estado.mirandoBuceta) {
    painel.atualizarPainel();
  }

  return {
    raioAlcance: raio,
    mirandoBuceta: estado.mirandoBuceta,
    alinhado: entrada.alinhado || podeEntrar,
    podeEntrar: podeEntrar || (estado.penetrado && alinhamentoPossivel),
    entrada,
    entradaEfetiva,
    alvoTorque,
    alvoBuceta: alvo,
  };
}

function montarMulherGuias(ativoDados, alvoDados) {
  // Esqueleto/sexo editáveis = mulher ativa. Contato/mira usam o alvo à parte.
  return ativoDados || alvoDados || { x: 0, y: 0 };
}

function desenhar(dt = 0) {
  ctx.setTransform(estado.dpr, 0, 0, estado.dpr, 0, 0);
  ctx.clearRect(0, 0, estado.largura, estado.altura);
  ctx.fillStyle = "#0a1628";
  ctx.fillRect(0, 0, estado.largura, estado.altura);

  const editandoOsso = estaEditandoEsqueleto();
  const params = motorEstocada.obterParams();
  const fase = editandoOsso ? 0 : motorEstocada.obterFase();

  atualizarAlvoPenetracaoMaisProxima();
  const fabAlvo = obterPersonagemAlvo();
  const fabAtivo = obterPersonagemAtivo();
  const mulherAlvo = fabAlvo?.dados || null;
  const mulherAtivo = fabAtivo?.dados || null;

  let estocada = obterBaseEstocada(editandoOsso);
  estado.basePenisVisual = { x: estocada.baseX, y: estocada.baseY };
  const penisPose = {
    ...penis,
    x: estocada.baseX,
    y: estocada.baseY,
  };

  /** @type {Map<string, { tronco: object, pose: object }>} */
  const resultadoPose = new Map();

  for (const fab of personagens) {
    const ehAlvo = fab.dados.id === (fabAlvo?.dados.id ?? null);
    let engajado = false;
    if (!editandoOsso && ehAlvo && mulherAlvo) {
      const probe = avaliarEngajamento(mulherAlvo, params.multAvanco);
      engajado =
        estado.penetrado || probe.engajado || estado.mirandoBuceta;
    }
    const resultado = fab.atualizarPose(
      dt,
      {
        penis: penisPose,
        faseEstocada: fase,
        paramsEstocada: params,
        engajado,
      },
      editandoOsso
    );
    resultadoPose.set(fab.dados.id, resultado);
  }

  const poseAlvo =
    (fabAlvo && resultadoPose.get(fabAlvo.dados.id)?.pose) || null;
  const poseAtivo =
    (fabAtivo && resultadoPose.get(fabAtivo.dados.id)?.pose) || poseAlvo;

  const mira =
    editandoOsso || !mulherAlvo
      ? {
          raioAlcance: 0,
          mirandoBuceta: false,
          alinhado: false,
          podeEntrar: false,
          entrada: null,
          entradaEfetiva: mulherAlvo?.entradaGraus ?? -90,
          alvoTorque: null,
          alvoBuceta: obterAlvoBuceta(mulherAlvo),
        }
      : atualizarMiraEEntrada(
          mulherAlvo,
          params.multAvanco,
          poseAlvo,
          dt,
          estocada.baseX,
          estocada.baseY
        );

  // Após mira, recalcula base na rotação atualizada.
  estocada = obterBaseEstocada(editandoOsso);
  estado.basePenisVisual = { x: estocada.baseX, y: estocada.baseY };

  const bucetaAnim =
    mira.alvoBuceta || obterAlvoBuceta(mulherAlvo, poseAlvo);
  const profAnim = mulherAlvo
    ? obterPivoProfundidadeAnim(mulherAlvo, bucetaAnim)
    : null;
  const contatoArgs = {
    baseX: estocada.baseX,
    baseY: estocada.baseY,
    alvoX: bucetaAnim.x,
    alvoY: bucetaAnim.y,
    comprimentoNatural: penis.comprimento,
    larguraNatural: penis.largura,
    raioBuceta: mulherAlvo?.raioBuceta ?? 40,
    rotacaoGraus: penis.rotacaoGraus,
    alinhado: !editandoOsso && mira.alinhado,
    penetrado: estado.penetrado,
    profundidadeX: profAnim?.x,
    profundidadeY: profAnim?.y,
  };

  let contato = calcularContatoEstocada(contatoArgs);
  if (!editandoOsso && mulherAlvo) {
    const antesPenetrado = estado.penetrado;
    if (!estado.penetrado && contato.podeEngatar) {
      estado.penetrado = true;
    } else if (estado.penetrado && contato.deveSnap) {
      estado.penetrado = false;
    }
    if (antesPenetrado !== estado.penetrado) {
      contato = calcularContatoEstocada({
        ...contatoArgs,
        penetrado: estado.penetrado,
      });
    }
  }

  contato = { ...contato, penetrado: estado.penetrado };
  estado.poseAnim = poseAtivo;

  const profundidadeNorm = medirProfundidadeNormContato(contato);
  const entradaSplash =
    mira.entradaEfetiva ?? mulherAlvo?.entradaGraus ?? -90;
  splashBuceta.atualizar(dt, {
    ativo: !editandoOsso,
    penetrado: Boolean(estado.penetrado && mulherAlvo),
    profundidadeNorm,
    cx: bucetaAnim.x,
    cy: bucetaAnim.y,
    entradaGraus: entradaSplash,
    raioBuceta: mulherAlvo?.raioBuceta ?? 40,
  });

  const idAlvoLayers = fabAlvo?.dados.id ?? null;
  for (const fab of personagens) {
    const ehAlvo = fab.dados.id === idAlvoLayers;
    let molhada = fab.personagem.layerMolhada;
    if (!ehAlvo) {
      molhada = false;
    } else {
      const profunda =
        estado.penetrado && profundidadeNorm >= LIMIAR_LAYER_MOLHADA_ON;
      const aindaSplash = splashBuceta.quantidade > 0;
      if (profunda || aindaSplash) {
        molhada = true;
      } else if (
        !estado.penetrado ||
        profundidadeNorm <= LIMIAR_LAYER_MOLHADA_OFF
      ) {
        molhada = false;
      }
    }
    fab.definirLayerMolhada(molhada);
  }

  const mulherGuias = montarMulherGuias(mulherAtivo, mulherAlvo);
  const retAtivo = fabAtivo
    ? obterRetanguloMulher(
        fabAtivo.personagem.img,
        fabAtivo.dados,
        fabAtivo.dados.escala ?? 1
      )
    : { x: 0, y: 0, largura: 0, altura: 0 };

  const penisGuia = {
    ...penis,
    x: estocada.baseX,
    y: estocada.baseY,
  };

  if (camadasProntas()) {
    const focoX = estado.panManual
      ? null
      : obterFocoCameraX(mulherAtivo, poseAtivo);
    atualizarCameraCena(dt, focoX);
    sincronizarSlidersPan();
  } else {
    atualizarCameraCena(dt);
  }

  const optsGuias = {
    mostrar: estado.mostrarGuias,
    mascara,
    penis: penisGuia,
    mulher: mulherGuias || { x: 0, y: 0 },
    retMulher: retAtivo,
    poseAnim: poseAtivo,
    raioAlcance: mira.raioAlcance,
    mirandoBuceta: !editandoOsso && mira.podeEntrar,
    alinhadoEntrada: mira.alinhado,
    entradaEfetivaGraus: mira.entradaEfetiva,
    alvoTorque: editandoOsso ? null : mira.alvoTorque,
    alvoBuceta: editandoOsso ? null : mira.alvoBuceta,
    contato,
    camera: estado.camera,
    baseRepouso: { x: penis.x, y: penis.y },
    avanco: estocada.avanco,
    avancoMaxEfetivo: estocada.avancoMaxEfetivo,
  };

  if (!camadasProntas()) {
    if (estado.camera) {
      aplicarTransformMundo(ctx, estado.camera, estado.dpr);
    }
    desenharGuias(ctx, {
      ...optsGuias,
      retMulher: { x: 0, y: 0, largura: 0, altura: 0 },
    });
    return;
  }

  for (const fab of personagens) {
    const res = resultadoPose.get(fab.dados.id);
    if (!res) continue;
    fab.reconstruirMalhaSePreciso();
    fab.atualizarVertices(res.pose, res.tronco?.tiltRad || 0, editandoOsso);
  }

  aplicarTransformMundo(ctx, estado.camera, estado.dpr);
  desenharCenaParallax(
    ctx,
    estado.cena,
    estado.camera,
    FATOR_PARALLAX_FUNDO
  );

  const idAlvo = fabAlvo?.dados.id;
  const ordemZ = ordenarPersonagensPorZ(
    personagens.map((p) => p.personagem)
  );
  for (const pers of ordemZ) {
    if (pers.id === idAlvo) continue;
    obterPersonagem(pers.id)?.desenhar(
      ctx,
      estado.designLargura,
      estado.designAltura,
      estado.dpr,
      estado.camera
    );
  }

  const usarContato = contato.aoAlcance;
  desenharPenisComMascara(ctx, estado, penis, mascara, estado.penisImg, {
    x: estocada.baseX,
    y: estocada.baseY,
    comprimento: usarContato ? contato.comprimento : penis.comprimento,
    largura: usarContato ? contato.largura : penis.largura,
  });

  // Splash atrás da mulher-alvo (visível nas bordas / sob a layer).
  splashBuceta.desenhar(ctx);

  if (fabAlvo) {
    fabAlvo.desenhar(
      ctx,
      estado.designLargura,
      estado.designAltura,
      estado.dpr,
      estado.camera
    );
  }

  desenharGuias(ctx, optsGuias);
}

function redimensionar() {
  const ret = canvas.parentElement.getBoundingClientRect();
  estado.dpr = Math.min(window.devicePixelRatio || 1, 2);
  estado.largura = Math.max(1, Math.floor(ret.width));
  estado.altura = Math.max(1, Math.floor(ret.height));
  canvas.width = Math.floor(estado.largura * estado.dpr);
  canvas.height = Math.floor(estado.altura * estado.dpr);
  canvas.style.width = `${estado.largura}px`;
  canvas.style.height = `${estado.altura}px`;
  if (estado.cena) {
    atualizarCameraCena(0);
  }
  // Layout em design: resize só muda a câmera — sem rebuild de malha.
  desenhar();
}

function carregarImagem(url) {
  return new Promise((resolver, rejeitar) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => resolver(img);
    img.onerror = () => rejeitar(new Error(`Falha ao carregar: ${url}`));
    img.src = new URL(url, window.location.href).href;
  });
}

async function carregarImagemOpcional(url) {
  if (!url) return null;
  try {
    return await carregarImagem(url);
  } catch {
    return null;
  }
}

async function garantirLayerNoCache(caminho) {
  if (!caminho) return null;
  if (cacheLayers.has(caminho)) return cacheLayers.get(caminho);
  const img = await carregarImagemOpcional(caminho);
  if (img) cacheLayers.set(caminho, img);
  return img;
}

async function carregarArteCenario(cenario) {
  const precisaCena = estado.caminhoCenaAtual !== cenario.caminhoCena;
  const caminhoPenis =
    cenario.caminhoPenis ||
    "assets/minigame-penetracao/layer-cartoon-penis.png";
  const precisaPenis = estado.caminhoPenisAtual !== caminhoPenis;

  if (precisaCena) {
    estado.cenaPronta = false;
    atualizarAviso();
    estado.cena = await carregarImagem(cenario.caminhoCena);
    estado.caminhoCenaAtual = cenario.caminhoCena;
    estado.cenaPronta = true;
  }

  if (precisaPenis) {
    estado.penisPronto = false;
    atualizarAviso();
    estado.penisImg = await carregarImagem(caminhoPenis);
    estado.caminhoPenisAtual = caminhoPenis;
    estado.penisPronto = true;
  }

  const caminhos = [];
  for (const fab of personagens) {
    if (fab.dados.caminhoLayer) caminhos.push(fab.dados.caminhoLayer);
    if (fab.dados.caminhoLayerIdle) caminhos.push(fab.dados.caminhoLayerIdle);
  }
  const caminhosUnicos = [...new Set(caminhos.filter(Boolean))];
  const faltando = caminhosUnicos.filter((c) => !cacheLayers.has(c));
  if (faltando.length > 0) {
    atualizarAviso();
    await Promise.all(faltando.map((c) => garantirLayerNoCache(c)));
  }

  for (const fab of personagens) {
    const ativa = cacheLayers.get(fab.dados.caminhoLayer) || null;
    const idle =
      cacheLayers.get(fab.dados.caminhoLayerIdle) || ativa || null;
    fab.definirImagensLayers({ ativa, idle });
    fab.definirLayerMolhada(false);
  }

  atualizarAviso();
  atualizarCameraCena(0);
}

async function selecionarCenario(id) {
  const cenario = obterCenarioPorId(id) || obterCenarioPadrao();
  if (!cenario) return;

  estado.cenarioId = cenario.id;
  aplicarLayoutCenario(cenario);
  if (cenario.presetPadrao) {
    motorEstocada.selecionarPreset(cenario.presetPadrao);
  }
  painel.atualizarPainel();

  try {
    await carregarArteCenario(cenario);
  } catch (erro) {
    console.error(erro);
    atualizarAviso();
  }
  desenhar();
}

function laço(agoraMs) {
  const agora = agoraMs / 1000;
  const dt = Math.min(0.05, Math.max(0, agora - (ultimoTempo || agora)));
  ultimoTempo = agora;
  if (!estaPausandoFaseEstocada()) {
    motorEstocada.atualizar(dt, penis.velocidade);
  }
  desenhar(dt);
  requestAnimationFrame(laço);
}

window.addEventListener("resize", redimensionar);

ligarControlesPan();
ligarAjudaModal();
atualizarAviso();
painel.atualizarPainel();
redimensionar();
motorEstocada.selecionarPreset(
  obterCenarioPadrao()?.presetPadrao || obterPresetPadrao().id
);
selecionarCenario(obterCenarioPadrao()?.id);
requestAnimationFrame(laço);
