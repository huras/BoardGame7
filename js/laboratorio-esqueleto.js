import {
  CAMINHO_LAYER_TPOSE,
  CHAVES_ARTICULACAO,
  ROTULOS_SEGMENTO,
  SEGMENTOS_OSSO,
  clonarEspessuras,
  clonarPose,
  criarEspessurasPadrao,
  criarPoseAlvoNeutro,
  criarPoseBindPadrao,
  interpolarPose,
  normalizarEspessura,
} from "./laboratorio-esqueleto/dados-esqueleto.js";
import {
  criarMotorDeformacaoCorpo,
  easeInOut,
} from "./laboratorio-esqueleto/motor-deformacao-corpo.js";
import {
  criarMotorCutout,
  folgaJuntaDeEspessura,
  tracarMascaraOsso,
} from "./laboratorio-esqueleto/motor-cutout.js";
import {
  distanciaPontoSegmento,
  pontoNoCirculo,
} from "./minigame-penetracao/utilitarios.js";

const canvas = document.querySelector("[data-canvas-esqueleto]");
const ctx = canvas.getContext("2d");
const elAviso = document.querySelector("[data-aviso]");
const elConfig = document.querySelector("[data-config]");
const elModoDica = document.querySelector("[data-modo-dica]");
const elDuracao = document.querySelector("[data-duracao]");
const elDuracaoValor = document.querySelector("[data-duracao-valor]");
const elLoop = document.querySelector("[data-loop]");
const elMostrarOssos = document.querySelector("[data-mostrar-ossos]");
const elModoRender = document.querySelector("[data-modo-render]");
const elMostrarAreas = document.querySelector("[data-mostrar-areas]");
const elEstirarCutout = document.querySelector("[data-estirar-cutout]");
const elSelectOsso = document.querySelector("[data-osso-espessura]");
const elEspessura = document.querySelector("[data-espessura]");
const elEspessuraValor = document.querySelector("[data-espessura-valor]");
const botaoPlay = document.querySelector("[data-play]");
const botaoParar = document.querySelector("[data-parar]");
const botaoRecortar = document.querySelector("[data-recortar]");

const motorMesh = criarMotorDeformacaoCorpo();
const motorCutout = criarMotorCutout();

const estado = {
  dpr: 1,
  largura: 1,
  altura: 1,
  escala: 1,
  origemX: 0,
  origemY: 0,
  img: null,
  imgPronta: false,
  modo: "bind",
  modoRender: "cutout",
  poseBind: criarPoseBindPadrao(),
  poseAlvo: criarPoseAlvoNeutro(),
  espessuras: criarEspessurasPadrao(),
  ossoSelecionado: "bracoE",
  malhaSuja: true,
  cutoutSujo: true,
  arrastando: null,
  deslocamentoX: 0,
  deslocamentoY: 0,
  reproduzindo: false,
  tempoAnim: 0,
  duracao: 1.2,
  loop: true,
  mostrarOssos: true,
  mostrarAreas: true,
  estirarCutout: true,
  ultimoTempo: 0,
};

function poseEdicao() {
  return estado.modo === "alvo" ? estado.poseAlvo : estado.poseBind;
}

function montarExport() {
  return {
    caminhoLayer: CAMINHO_LAYER_TPOSE,
    modoRender: estado.modoRender,
    poseBind: clonarPose(estado.poseBind),
    poseAlvo: clonarPose(estado.poseAlvo),
    espessuras: clonarEspessuras(estado.espessuras),
    duracao: estado.duracao,
  };
}

function popularSelectOssos() {
  elSelectOsso.innerHTML = "";
  for (const seg of SEGMENTOS_OSSO) {
    const opt = document.createElement("option");
    opt.value = seg.id;
    opt.textContent = ROTULOS_SEGMENTO[seg.id] || seg.id;
    elSelectOsso.appendChild(opt);
  }
  elSelectOsso.value = estado.ossoSelecionado;
}

function sincronizarSliderEspessura() {
  const id = estado.ossoSelecionado;
  const v = normalizarEspessura(estado.espessuras[id], 55);
  estado.espessuras[id] = v;
  elEspessura.value = String(v);
  elEspessuraValor.textContent = `${v}px`;
  if (elSelectOsso.value !== id) elSelectOsso.value = id;
}

function selecionarOsso(id) {
  if (!SEGMENTOS_OSSO.some((s) => s.id === id)) return;
  estado.ossoSelecionado = id;
  sincronizarSliderEspessura();
  desenhar();
}

function atualizarPainelJson() {
  elConfig.textContent = JSON.stringify(montarExport(), null, 2);
}

function atualizarDicaModo() {
  if (estado.modo === "alvo") {
    elModoDica.textContent =
      "Arraste articulações da pose alvo. Play interpola bind → alvo.";
  } else if (estado.modoRender === "cutout") {
    elModoDica.textContent =
      "Bind na T-pose + espessura = crop de cada peça. Ajuste e dê play.";
  } else {
    elModoDica.textContent =
      "Arraste articulações pra casar com a arte em T-pose (bind).";
  }
  for (const btn of document.querySelectorAll("[data-modo]")) {
    btn.classList.toggle("esta-ativo", btn.dataset.modo === estado.modo);
  }
  botaoPlay.textContent = estado.reproduzindo ? "Pausar" : "Play";
}

function atualizarAviso() {
  elAviso.hidden = estado.imgPronta;
}

function encaixarImagem() {
  if (!estado.img) return;
  const iw = estado.img.naturalWidth;
  const ih = estado.img.naturalHeight;
  const escala = Math.min(estado.largura / iw, estado.altura / ih);
  estado.escala = escala;
  estado.origemX = (estado.largura - iw * escala) / 2;
  estado.origemY = (estado.altura - ih * escala) / 2;
}

function paraDesign(tela) {
  return {
    x: (tela.x - estado.origemX) / estado.escala,
    y: (tela.y - estado.origemY) / estado.escala,
  };
}

function coordenadaNaTela(evento) {
  const ret = canvas.getBoundingClientRect();
  return {
    x: ((evento.clientX - ret.left) / ret.width) * estado.largura,
    y: ((evento.clientY - ret.top) / ret.height) * estado.altura,
  };
}

function raioHitDesign() {
  return 16 / Math.max(0.0001, estado.escala);
}

function hitArticulacao(ponto) {
  const pose = poseEdicao();
  const raio = raioHitDesign();
  for (const chave of CHAVES_ARTICULACAO) {
    const p = pose[chave];
    if (!p) continue;
    if (pontoNoCirculo(ponto.x, ponto.y, p.x, p.y, raio)) return chave;
  }
  return null;
}

function hitOsso(ponto) {
  const pose = poseEdicao();
  let melhor = null;
  let melhorDist = Infinity;
  for (const seg of SEGMENTOS_OSSO) {
    const a = pose[seg.a];
    const b = pose[seg.b];
    if (!a || !b) continue;
    const esp = normalizarEspessura(estado.espessuras[seg.id], 40);
    const folga = folgaJuntaDeEspessura(esp);
    const d = distanciaPontoSegmento(ponto.x, ponto.y, a.x, a.y, b.x, b.y);
    const limiar = Math.max(esp * 0.55 + folga * 0.15, raioHitDesign());
    if (d <= limiar && d < melhorDist) {
      melhorDist = d;
      melhor = seg.id;
    }
  }
  return melhor;
}

function garantirMalha() {
  if (!estado.imgPronta) return;
  if (estado.modoRender === "cutout") {
    if (!estado.cutoutSujo && motorCutout.pronto) return;
    motorCutout.reconstruir(
      estado.img,
      estado.poseBind,
      estado.espessuras
    );
    estado.cutoutSujo = false;
    return;
  }
  if (estado.modoRender !== "mesh") return;
  if (!estado.malhaSuja && motorMesh.pronto) return;
  motorMesh.reconstruir(
    estado.img,
    0,
    0,
    1,
    estado.poseBind,
    estado.espessuras
  );
  estado.malhaSuja = false;
}

function marcarRecorteSujo() {
  estado.malhaSuja = true;
  estado.cutoutSujo = true;
}

function poseAtualAnimacao() {
  if (!estado.reproduzindo) {
    return estado.modo === "alvo" ? estado.poseAlvo : estado.poseBind;
  }
  const ciclo = estado.duracao > 0 ? estado.tempoAnim / estado.duracao : 1;
  let t = ciclo;
  if (estado.loop) {
    const idaVolta = ciclo % 2;
    t = idaVolta <= 1 ? idaVolta : 2 - idaVolta;
  } else {
    t = Math.min(1, ciclo);
    if (t >= 1) estado.reproduzindo = false;
  }
  return interpolarPose(estado.poseBind, estado.poseAlvo, easeInOut(t));
}

function desenharAreasInfluencia(ctxLocal, pose) {
  if (!estado.mostrarAreas) return;
  for (const seg of SEGMENTOS_OSSO) {
    const a = pose[seg.a];
    const b = pose[seg.b];
    if (!a || !b) continue;
    const esp = normalizarEspessura(estado.espessuras[seg.id], 40);
    const folga = folgaJuntaDeEspessura(esp);
    const ativo = seg.id === estado.ossoSelecionado;
    ctxLocal.beginPath();
    tracarMascaraOsso(ctxLocal, a, b, esp, folga);
    ctxLocal.fillStyle = ativo
      ? "rgba(90, 200, 255, 0.16)"
      : "rgba(255, 214, 120, 0.05)";
    ctxLocal.fill();
    ctxLocal.strokeStyle = ativo
      ? "rgba(120, 220, 255, 0.9)"
      : "rgba(255, 214, 120, 0.28)";
    ctxLocal.lineWidth = Math.max(1, 1.5 / estado.escala);
    ctxLocal.stroke();
  }
}

function desenharOssos(ctxLocal, pose) {
  desenharAreasInfluencia(ctxLocal, pose);
  if (!estado.mostrarOssos) return;
  const espLinha = Math.max(1.2, 2 / estado.escala);

  for (const seg of SEGMENTOS_OSSO) {
    const a = pose[seg.a];
    const b = pose[seg.b];
    if (!a || !b) continue;
    const ativo = seg.id === estado.ossoSelecionado;
    ctxLocal.strokeStyle = ativo
      ? "rgba(120, 220, 255, 1)"
      : "rgba(255, 214, 120, 0.9)";
    ctxLocal.lineWidth = ativo ? espLinha * 1.6 : espLinha;
    ctxLocal.beginPath();
    ctxLocal.moveTo(a.x, a.y);
    ctxLocal.lineTo(b.x, b.y);
    ctxLocal.stroke();
  }

  const raio = Math.max(4, 7 / estado.escala);
  for (const chave of CHAVES_ARTICULACAO) {
    const p = pose[chave];
    if (!p) continue;
    const ativo = estado.arrastando === chave;
    ctxLocal.beginPath();
    ctxLocal.arc(p.x, p.y, ativo ? raio * 1.25 : raio, 0, Math.PI * 2);
    ctxLocal.fillStyle = ativo ? "#ffd678" : "#f0a060";
    ctxLocal.fill();
    ctxLocal.strokeStyle = "#0a1628";
    ctxLocal.lineWidth = Math.max(1, 1.2 / estado.escala);
    ctxLocal.stroke();
  }
}

function desenhar() {
  ctx.setTransform(estado.dpr, 0, 0, estado.dpr, 0, 0);
  ctx.clearRect(0, 0, estado.largura, estado.altura);
  ctx.fillStyle = "#0a1628";
  ctx.fillRect(0, 0, estado.largura, estado.altura);

  if (!estado.imgPronta) return;

  encaixarImagem();
  garantirMalha();

  const poseAnim = poseAtualAnimacao();
  ctx.save();
  ctx.translate(estado.origemX, estado.origemY);
  ctx.scale(estado.escala, estado.escala);

  if (estado.modoRender === "cru") {
    ctx.drawImage(estado.img, 0, 0);
  } else if (estado.modoRender === "cutout") {
    motorCutout.desenhar(ctx, poseAnim, { esticar: estado.estirarCutout });
  } else {
    motorMesh.atualizarVertices(poseAnim);
    motorMesh.desenhar(ctx, estado.img);
  }

  desenharOssos(ctx, poseAnim);
  ctx.restore();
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
  desenhar();
}

function aoPonteiroBaixo(evento) {
  if (estado.reproduzindo) return;
  const design = paraDesign(coordenadaNaTela(evento));
  const chave = hitArticulacao(design);
  if (chave) {
    const pose = poseEdicao();
    estado.arrastando = chave;
    estado.deslocamentoX = design.x - pose[chave].x;
    estado.deslocamentoY = design.y - pose[chave].y;
    canvas.classList.add("arrastando");
    canvas.setPointerCapture(evento.pointerId);
    return;
  }
  const osso = hitOsso(design);
  if (osso) selecionarOsso(osso);
}

function aoPonteiroMove(evento) {
  if (!estado.arrastando) return;
  const design = paraDesign(coordenadaNaTela(evento));
  const pose = poseEdicao();
  pose[estado.arrastando].x = design.x - estado.deslocamentoX;
  pose[estado.arrastando].y = design.y - estado.deslocamentoY;
  if (estado.modo === "bind") {
    marcarRecorteSujo();
  }
  atualizarPainelJson();
  desenhar();
}

function aoPonteiroCima() {
  if (!estado.arrastando) return;
  estado.arrastando = null;
  canvas.classList.remove("arrastando");
  atualizarPainelJson();
}

function laço(agoraMs) {
  const agora = agoraMs / 1000;
  const dt = Math.min(0.05, Math.max(0, agora - (estado.ultimoTempo || agora)));
  estado.ultimoTempo = agora;
  if (estado.reproduzindo) {
    estado.tempoAnim += dt;
    atualizarDicaModo();
  }
  desenhar();
  requestAnimationFrame(laço);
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

async function iniciar() {
  popularSelectOssos();
  sincronizarSliderEspessura();
  atualizarDicaModo();
  atualizarPainelJson();
  try {
    estado.img = await carregarImagem(CAMINHO_LAYER_TPOSE);
    estado.imgPronta = true;
    estado.malhaSuja = true;
  } catch (erro) {
    console.error(erro);
    elAviso.innerHTML =
      `Não carregou <code>${CAMINHO_LAYER_TPOSE}</code>. ` +
      `Abra com <code>npm run dev</code>.`;
  }
  atualizarAviso();
  redimensionar();
}

for (const btn of document.querySelectorAll("[data-modo]")) {
  btn.addEventListener("click", () => {
    estado.modo = btn.dataset.modo;
    estado.reproduzindo = false;
    estado.tempoAnim = 0;
    atualizarDicaModo();
    desenhar();
  });
}

elDuracao.addEventListener("input", () => {
  estado.duracao = Number(elDuracao.value) || 1.2;
  elDuracaoValor.textContent = `${estado.duracao.toFixed(1)}s`;
  atualizarPainelJson();
});

elLoop.addEventListener("change", () => {
  estado.loop = elLoop.checked;
});

elMostrarOssos.addEventListener("change", () => {
  estado.mostrarOssos = elMostrarOssos.checked;
  desenhar();
});

elModoRender.addEventListener("change", () => {
  estado.modoRender = elModoRender.value || "cutout";
  marcarRecorteSujo();
  atualizarDicaModo();
  desenhar();
});

elMostrarAreas.addEventListener("change", () => {
  estado.mostrarAreas = elMostrarAreas.checked;
  desenhar();
});

elEstirarCutout.addEventListener("change", () => {
  estado.estirarCutout = elEstirarCutout.checked;
  desenhar();
});

elSelectOsso.addEventListener("change", () => {
  selecionarOsso(elSelectOsso.value);
});

elEspessura.addEventListener("input", () => {
  const v = normalizarEspessura(elEspessura.value, 55);
  estado.espessuras[estado.ossoSelecionado] = v;
  elEspessuraValor.textContent = `${v}px`;
  marcarRecorteSujo();
  atualizarPainelJson();
  desenhar();
});

botaoRecortar.addEventListener("click", () => {
  marcarRecorteSujo();
  garantirMalha();
  desenhar();
});

botaoPlay.addEventListener("click", () => {
  if (estado.reproduzindo) {
    estado.reproduzindo = false;
  } else {
    estado.reproduzindo = true;
    estado.tempoAnim = 0;
    garantirMalha();
  }
  atualizarDicaModo();
});

botaoParar.addEventListener("click", () => {
  estado.reproduzindo = false;
  estado.tempoAnim = 0;
  atualizarDicaModo();
  desenhar();
});

document.querySelector("[data-alvo-neutro]").addEventListener("click", () => {
  estado.poseAlvo = criarPoseAlvoNeutro(estado.poseBind);
  estado.modo = "alvo";
  estado.reproduzindo = false;
  estado.tempoAnim = 0;
  atualizarDicaModo();
  atualizarPainelJson();
  desenhar();
});

document
  .querySelector("[data-copiar-alvo-do-bind]")
  .addEventListener("click", () => {
    estado.poseAlvo = clonarPose(estado.poseBind);
    estado.modo = "alvo";
    estado.reproduzindo = false;
    atualizarDicaModo();
    atualizarPainelJson();
    desenhar();
  });

document.querySelector("[data-copiar]").addEventListener("click", async () => {
  const botao = document.querySelector("[data-copiar]");
  const texto = JSON.stringify(montarExport(), null, 2);
  try {
    await navigator.clipboard.writeText(texto);
    botao.textContent = "Copiado!";
    setTimeout(() => {
      botao.textContent = "Copiar JSON";
    }, 1200);
  } catch {
    botao.textContent = "Falha ao copiar";
    setTimeout(() => {
      botao.textContent = "Copiar JSON";
    }, 1200);
  }
});

canvas.addEventListener("pointerdown", aoPonteiroBaixo);
canvas.addEventListener("pointermove", aoPonteiroMove);
canvas.addEventListener("pointerup", aoPonteiroCima);
canvas.addEventListener("pointercancel", aoPonteiroCima);
window.addEventListener("resize", redimensionar);

iniciar();
requestAnimationFrame(laço);
