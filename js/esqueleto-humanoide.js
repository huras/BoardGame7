import {
  ROTULOS_ARTICULACAO,
  ROTULOS_SEGMENTO,
  criarPoseRepouso,
  medirComprimentos,
} from "./esqueleto-humanoide/dados.js";
import {
  aplicarArrasteArticulacao,
  arrastarOssoFk,
} from "./esqueleto-humanoide/cinematica.js";
import { cursorParaHit, testarHit } from "./esqueleto-humanoide/entrada.js";
import {
  criarCameraPadrao,
  renderizarCena,
} from "./esqueleto-humanoide/renderizador.js";

const canvas = document.querySelector("[data-canvas-esqueleto]");
const ctx = canvas.getContext("2d", { alpha: false, desynchronized: true });
const elModoIk = document.querySelector("[data-modo-ik]");
const elGrade = document.querySelector("[data-mostrar-grade]");
const elSelecao = document.querySelector("[data-selecao]");
const botaoReset = document.querySelector("[data-reset]");

const estado = {
  dpr: 1,
  largura: 1,
  altura: 1,
  cam: { ox: 0, oy: 0, escala: 1 },
  pose: criarPoseRepouso(),
  comprimentos: null,
  modoIk: true,
  mostrarGrade: true,
  hoverJunta: null,
  hoverOsso: null,
  ativoJunta: null,
  ativoOsso: null,
  arraste: null,
  rotuloHover: null,
  sujo: true,
  pan: null,
  raf: 0,
};

estado.comprimentos = medirComprimentos(estado.pose);

function rotuloDeSelecao(chaveOuOsso, tipo) {
  if (!chaveOuOsso) return "—";
  if (tipo === "osso") return ROTULOS_SEGMENTO[chaveOuOsso] || chaveOuOsso;
  return ROTULOS_ARTICULACAO[chaveOuOsso] || chaveOuOsso;
}

function atualizarRotuloSelecao() {
  if (!elSelecao) return;
  if (estado.ativoJunta) {
    elSelecao.textContent = rotuloDeSelecao(estado.ativoJunta, "junta");
  } else if (estado.ativoOsso) {
    elSelecao.textContent = rotuloDeSelecao(estado.ativoOsso, "osso");
  } else if (estado.hoverJunta) {
    elSelecao.textContent = rotuloDeSelecao(estado.hoverJunta, "junta");
  } else if (estado.hoverOsso) {
    elSelecao.textContent = rotuloDeSelecao(estado.hoverOsso, "osso");
  } else {
    elSelecao.textContent = "—";
  }
}

function marcarSujo() {
  estado.sujo = true;
}

function telaParaMundo(telaX, telaY) {
  return {
    x: (telaX - estado.cam.ox) / estado.cam.escala,
    y: (telaY - estado.cam.oy) / estado.cam.escala,
  };
}

function coordenadaNaTela(evento) {
  const ret = canvas.getBoundingClientRect();
  return {
    x: ((evento.clientX - ret.left) / ret.width) * estado.largura,
    y: ((evento.clientY - ret.top) / ret.height) * estado.altura,
  };
}

function desenhar() {
  const hitHover =
    estado.hoverJunta || estado.hoverOsso
      ? {
          x: estado.rotuloHover?.x ?? 0,
          y: estado.rotuloHover?.y ?? 0,
          texto: estado.rotuloHover?.texto ?? "",
        }
      : null;

  renderizarCena(
    ctx,
    {
      pose: estado.pose,
      hoverJunta: estado.hoverJunta,
      hoverOsso: estado.hoverOsso,
      ativoJunta: estado.ativoJunta,
      ativoOsso: estado.ativoOsso,
      rotuloHover: hitHover?.texto ? estado.rotuloHover : null,
      mostrarGrade: estado.mostrarGrade,
      modoIk: estado.modoIk,
    },
    {
      ...estado.cam,
      largura: estado.largura,
      altura: estado.altura,
      dpr: estado.dpr,
    }
  );
  estado.sujo = false;
}

function laço() {
  estado.raf = requestAnimationFrame(laço);
  if (estado.sujo) desenhar();
}

function redimensionar() {
  const pai = canvas.parentElement;
  const ret = pai.getBoundingClientRect();
  estado.dpr = Math.min(window.devicePixelRatio || 1, 2);
  estado.largura = Math.max(1, Math.floor(ret.width));
  estado.altura = Math.max(1, Math.floor(ret.height));
  canvas.width = Math.floor(estado.largura * estado.dpr);
  canvas.height = Math.floor(estado.altura * estado.dpr);
  canvas.style.width = `${estado.largura}px`;
  canvas.style.height = `${estado.altura}px`;

  const cam = criarCameraPadrao(estado.largura, estado.altura);
  estado.cam.ox = cam.ox;
  estado.cam.oy = cam.oy;
  estado.cam.escala = cam.escala;
  marcarSujo();
}

function atualizarHover(mundo) {
  if (estado.arraste) return;
  const hit = testarHit(estado.pose, mundo.x, mundo.y, estado.cam.escala);
  const junta = hit?.tipo === "junta" ? hit.id : null;
  const osso = hit?.tipo === "osso" ? hit.id : null;
  const mudou = junta !== estado.hoverJunta || osso !== estado.hoverOsso;
  estado.hoverJunta = junta;
  estado.hoverOsso = osso;
  if (hit) {
    estado.rotuloHover = {
      x: hit.ponto.x,
      y: hit.ponto.y,
      texto: hit.rotulo,
    };
  } else {
    estado.rotuloHover = null;
  }
  canvas.style.cursor = cursorParaHit(hit, false);
  if (mudou) {
    atualizarRotuloSelecao();
    marcarSujo();
  }
}

function aoPonteiroBaixo(evento) {
  if (evento.button === 1 || evento.button === 2 || evento.altKey) {
    const tela = coordenadaNaTela(evento);
    estado.pan = {
      id: evento.pointerId,
      x: tela.x,
      y: tela.y,
      ox: estado.cam.ox,
      oy: estado.cam.oy,
    };
    canvas.setPointerCapture(evento.pointerId);
    canvas.style.cursor = "move";
    evento.preventDefault();
    return;
  }
  if (evento.button !== 0) return;

  const tela = coordenadaNaTela(evento);
  const mundo = telaParaMundo(tela.x, tela.y);
  const hit = testarHit(estado.pose, mundo.x, mundo.y, estado.cam.escala);
  if (!hit) {
    estado.ativoJunta = null;
    estado.ativoOsso = null;
    atualizarRotuloSelecao();
    marcarSujo();
    return;
  }

  if (hit.tipo === "junta") {
    estado.ativoJunta = hit.id;
    estado.ativoOsso = null;
    estado.arraste = {
      tipo: "junta",
      id: hit.id,
      pointerId: evento.pointerId,
    };
  } else {
    estado.ativoOsso = hit.id;
    estado.ativoJunta = null;
    estado.arraste = {
      tipo: "osso",
      id: hit.id,
      chaveFilho: hit.chaveFilho,
      pointerId: evento.pointerId,
    };
  }

  canvas.classList.add("esta-arrastando");
  canvas.style.cursor = "grabbing";
  canvas.setPointerCapture(evento.pointerId);
  atualizarRotuloSelecao();
  marcarSujo();
  evento.preventDefault();
}

function aoPonteiroMove(evento) {
  const tela = coordenadaNaTela(evento);

  if (estado.pan && estado.pan.id === evento.pointerId) {
    estado.cam.ox = estado.pan.ox + (tela.x - estado.pan.x);
    estado.cam.oy = estado.pan.oy + (tela.y - estado.pan.y);
    marcarSujo();
    return;
  }

  const mundo = telaParaMundo(tela.x, tela.y);

  if (!estado.arraste) {
    atualizarHover(mundo);
    return;
  }
  if (estado.arraste.pointerId !== evento.pointerId) return;

  if (estado.arraste.tipo === "junta") {
    aplicarArrasteArticulacao(
      estado.pose,
      estado.comprimentos,
      estado.arraste.id,
      mundo.x,
      mundo.y,
      estado.modoIk
    );
  } else {
    arrastarOssoFk(
      estado.pose,
      estado.comprimentos,
      estado.arraste.chaveFilho,
      mundo.x,
      mundo.y
    );
  }
  marcarSujo();
}

function aoPonteiroCima(evento) {
  if (estado.pan && estado.pan.id === evento.pointerId) {
    estado.pan = null;
    canvas.style.cursor = "default";
  }
  if (estado.arraste && estado.arraste.pointerId === evento.pointerId) {
    estado.arraste = null;
    canvas.classList.remove("esta-arrastando");
  }
  const tela = coordenadaNaTela(evento);
  atualizarHover(telaParaMundo(tela.x, tela.y));
  marcarSujo();
}

function aoWheel(evento) {
  evento.preventDefault();
  const tela = coordenadaNaTela(evento);
  const antes = telaParaMundo(tela.x, tela.y);
  const fator = evento.deltaY < 0 ? 1.08 : 1 / 1.08;
  const nova = Math.min(4, Math.max(0.25, estado.cam.escala * fator));
  estado.cam.escala = nova;
  estado.cam.ox = tela.x - antes.x * nova;
  estado.cam.oy = tela.y - antes.y * nova;
  marcarSujo();
}

function resetarPose() {
  estado.pose = criarPoseRepouso();
  estado.comprimentos = medirComprimentos(estado.pose);
  estado.ativoJunta = null;
  estado.ativoOsso = null;
  estado.arraste = null;
  redimensionar();
  atualizarRotuloSelecao();
}

elModoIk?.addEventListener("change", () => {
  estado.modoIk = Boolean(elModoIk.checked);
  marcarSujo();
});

elGrade?.addEventListener("change", () => {
  estado.mostrarGrade = Boolean(elGrade.checked);
  marcarSujo();
});

botaoReset?.addEventListener("click", resetarPose);

canvas.addEventListener("pointerdown", aoPonteiroBaixo);
canvas.addEventListener("pointermove", aoPonteiroMove);
canvas.addEventListener("pointerup", aoPonteiroCima);
canvas.addEventListener("pointercancel", aoPonteiroCima);
canvas.addEventListener("wheel", aoWheel, { passive: false });
canvas.addEventListener("contextmenu", (e) => e.preventDefault());

window.addEventListener("resize", redimensionar);

if (elModoIk) estado.modoIk = elModoIk.checked;
if (elGrade) estado.mostrarGrade = elGrade.checked;

redimensionar();
laço();
