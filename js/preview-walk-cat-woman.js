const CAMINHO_BASE = "assets/fire-emblem/cat-womans/walk-animation";
const NOMES_FRAMES = ["frame 0.png", "frame 1.png", "frame 2.png", "frame 3.png"];
/** Sequência de walk: 2 → 3 → 2 → 0 (loop). */
const SEQUENCIA_WALK = [2, 3, 2, 0];

const estado = {
  frames: [],
  indiceSequencia: 0,
  tocando: false,
  fps: 3,
  escala: 0.45,
  idAnimacao: null,
  ultimoTempo: 0,
  acumulado: 0,
};

const elQuadro = document.querySelector("[data-quadro]");
const elPalco = document.querySelector("[data-palco]");
const elStatus = document.querySelector("[data-status]");
const elFrameAtual = document.querySelector("[data-frame-atual]");
const elPassoAtual = document.querySelector("[data-passo-atual]");
const elFrameTotal = document.querySelector("[data-frame-total]");
const elMiniaturas = document.querySelector("[data-miniaturas]");
const elFps = document.querySelector("[data-fps]");
const elFpsValor = document.querySelector("[data-fps-valor]");
const elEscala = document.querySelector("[data-escala]");
const elEscalaValor = document.querySelector("[data-escala-valor]");
const elBotaoPlay = document.querySelector('[data-acao="play"]');

function montarUrlFrame(nome) {
  return `${CAMINHO_BASE}/${encodeURIComponent(nome)}`;
}

function carregarImagem(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Falha ao carregar ${url}`));
    img.src = url;
  });
}

function indiceFrameAtual() {
  return SEQUENCIA_WALK[estado.indiceSequencia];
}

async function carregarFrames() {
  elFrameTotal.textContent = String(SEQUENCIA_WALK.length);
  const carregadas = await Promise.all(
    NOMES_FRAMES.map((nome) => carregarImagem(montarUrlFrame(nome)))
  );
  estado.frames = carregadas.map((img, i) => ({
    nome: NOMES_FRAMES[i],
    url: montarUrlFrame(NOMES_FRAMES[i]),
    img,
  }));
  montarMiniaturas();
  atualizarQuadro();
  aplicarEscala();
  elStatus.textContent = `loop 2→3→2→0 · ${estado.fps} FPS`;
}

function montarMiniaturas() {
  elMiniaturas.replaceChildren();
  SEQUENCIA_WALK.forEach((indiceFrame, passo) => {
    const frame = estado.frames[indiceFrame];
    const botao = document.createElement("button");
    botao.type = "button";
    botao.className = "preview-walk__miniatura";
    botao.title = `${passo + 1}. ${frame.nome}`;
    botao.setAttribute("aria-label", `Ir para passo ${passo + 1}: ${frame.nome}`);
    const img = document.createElement("img");
    img.src = frame.url;
    img.alt = frame.nome;
    botao.appendChild(img);
    botao.addEventListener("click", () => {
      estado.indiceSequencia = passo;
      atualizarQuadro();
      aplicarEscala();
    });
    elMiniaturas.appendChild(botao);
  });
}

function atualizarQuadro() {
  const indiceFrame = indiceFrameAtual();
  const frame = estado.frames[indiceFrame];
  if (!frame) return;
  elQuadro.src = frame.url;
  elFrameAtual.textContent = String(indiceFrame);
  if (elPassoAtual) elPassoAtual.textContent = String(estado.indiceSequencia + 1);
  elStatus.textContent = `${frame.nome} · passo ${estado.indiceSequencia + 1}/${SEQUENCIA_WALK.length} · ${estado.fps} FPS`;
  elMiniaturas.querySelectorAll(".preview-walk__miniatura").forEach((btn, i) => {
    btn.classList.toggle("esta-ativa", i === estado.indiceSequencia);
  });
}

function aplicarEscala() {
  const frame = estado.frames[indiceFrameAtual()];
  if (!frame) return;
  const largura = frame.img.naturalWidth * estado.escala;
  elQuadro.style.width = `${largura}px`;
  elQuadro.style.height = "auto";
}

function avancarFrame(delta = 1) {
  if (!estado.frames.length) return;
  const total = SEQUENCIA_WALK.length;
  estado.indiceSequencia = (estado.indiceSequencia + delta + total) % total;
  atualizarQuadro();
  aplicarEscala();
}

function atualizarBotaoPlay() {
  elBotaoPlay.textContent = estado.tocando ? "Pause" : "Play";
}

function loopAnimacao(agora) {
  if (!estado.tocando) return;
  if (!estado.ultimoTempo) estado.ultimoTempo = agora;
  const delta = agora - estado.ultimoTempo;
  estado.ultimoTempo = agora;
  estado.acumulado += delta;
  const intervalo = 1000 / estado.fps;
  while (estado.acumulado >= intervalo) {
    estado.acumulado -= intervalo;
    avancarFrame(1);
  }
  estado.idAnimacao = requestAnimationFrame(loopAnimacao);
}

function iniciarPlay() {
  if (estado.tocando) return;
  estado.tocando = true;
  estado.ultimoTempo = 0;
  estado.acumulado = 0;
  atualizarBotaoPlay();
  estado.idAnimacao = requestAnimationFrame(loopAnimacao);
}

function pausarPlay() {
  estado.tocando = false;
  if (estado.idAnimacao != null) {
    cancelAnimationFrame(estado.idAnimacao);
    estado.idAnimacao = null;
  }
  atualizarBotaoPlay();
}

function alternarPlay() {
  if (estado.tocando) pausarPlay();
  else iniciarPlay();
}

function definirFundo(tipo) {
  elPalco.dataset.fundo = tipo;
  document.querySelectorAll("[data-fundo]").forEach((btn) => {
    btn.classList.toggle("esta-ativo", btn.dataset.fundo === tipo);
  });
}

function ligarControles() {
  document.querySelector('[data-acao="anterior"]').addEventListener("click", () => {
    pausarPlay();
    avancarFrame(-1);
  });
  document.querySelector('[data-acao="proximo"]').addEventListener("click", () => {
    pausarPlay();
    avancarFrame(1);
  });
  elBotaoPlay.addEventListener("click", alternarPlay);

  elFps.addEventListener("input", () => {
    estado.fps = Number(elFps.value);
    elFpsValor.textContent = String(estado.fps);
    atualizarQuadro();
  });

  elEscala.addEventListener("input", () => {
    estado.escala = Number(elEscala.value) / 100;
    elEscalaValor.textContent = `${elEscala.value}%`;
    aplicarEscala();
  });

  document.querySelectorAll("[data-fundo]").forEach((btn) => {
    btn.addEventListener("click", () => definirFundo(btn.dataset.fundo));
  });

  window.addEventListener("keydown", (evento) => {
    if (evento.code === "Space") {
      evento.preventDefault();
      alternarPlay();
    } else if (evento.code === "ArrowLeft") {
      evento.preventDefault();
      pausarPlay();
      avancarFrame(-1);
    } else if (evento.code === "ArrowRight") {
      evento.preventDefault();
      pausarPlay();
      avancarFrame(1);
    }
  });
}

async function iniciar() {
  ligarControles();
  definirFundo("preto");
  try {
    await carregarFrames();
    iniciarPlay();
  } catch (erro) {
    console.error(erro);
    elStatus.textContent = "Erro ao carregar frames da animação.";
  }
}

iniciar();
