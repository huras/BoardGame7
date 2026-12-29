import { PERSONAGENS } from "../personagens.js";
import {
  ANCORAS_BOCA,
  ANCORA_BOCA_PADRAO,
  obterAncoraBoca,
  normalizarAncorasBoca,
  serializarAncorasBoca,
  pontoBocaNaTela,
  ancoraDeCliqueNoRetrato,
} from "./ancoras-boca.js";

const IDS_PRIORITARIOS = ["naya"];

const el = {
  meta: document.querySelector("[data-meta]"),
  palco: document.querySelector("[data-palco]"),
  retrato: document.querySelector("[data-retrato]"),
  marcador: document.querySelector("[data-marcador]"),
  balao: document.querySelector("[data-preview-balao]"),
  balaoNome: document.querySelector("[data-preview-nome]"),
  selectPersonagem: document.querySelector("[data-select-personagem]"),
  selectPose: document.querySelector("[data-select-pose]"),
  sliderX: document.querySelector('[data-slider="x"]'),
  sliderY: document.querySelector('[data-slider="y"]'),
  valorX: document.querySelector("[data-valor-x]"),
  valorY: document.querySelector("[data-valor-y]"),
  btnResetPose: document.querySelector('[data-acao="reset-pose"]'),
  btnResetPersonagem: document.querySelector('[data-acao="reset-personagem"]'),
  btnCopiar: document.querySelector('[data-acao="copiar"]'),
};

const estado = {
  mapa: normalizarAncorasBoca(ANCORAS_BOCA),
  id: IDS_PRIORITARIOS[0],
  pose: "frontal",
  frame: 0,
};

function listarIdsPersonagem() {
  const todos = Object.keys(PERSONAGENS);
  const prioritarios = IDS_PRIORITARIOS.filter((id) => PERSONAGENS[id]);
  const resto = todos
    .filter((id) => !prioritarios.includes(id))
    .sort((a, b) => {
      const na = PERSONAGENS[a]?.nomeCurto || PERSONAGENS[a]?.nome || a;
      const nb = PERSONAGENS[b]?.nomeCurto || PERSONAGENS[b]?.nome || b;
      return na.localeCompare(nb, "pt-BR");
    });
  return [...prioritarios, ...resto];
}

function posesDoPersonagem(id) {
  const p = PERSONAGENS[id];
  if (!p) return ["frontal"];
  const poses = p.poses ? Object.keys(p.poses) : [];
  if (!poses.length) return ["frontal"];
  if (!poses.includes("frontal") && p.retrato) {
    return ["frontal", ...poses];
  }
  return poses;
}

function urlPose(id, pose) {
  const p = PERSONAGENS[id];
  if (!p) return "";
  if (p.poses?.[pose]) return p.poses[pose];
  if (pose === "frontal") return p.retrato || "";
  return p.retrato || "";
}

function garantirEntrada(id, pose) {
  if (!estado.mapa[id]) estado.mapa[id] = {};
  if (!estado.mapa[id][pose]) {
    estado.mapa[id][pose] = { ...ANCORA_BOCA_PADRAO };
  }
  return estado.mapa[id][pose];
}

function preencherSelectPersonagem() {
  if (!el.selectPersonagem) return;
  const ids = listarIdsPersonagem();
  el.selectPersonagem.replaceChildren(
    ...ids.map((id) => {
      const opcao = document.createElement("option");
      opcao.value = id;
      opcao.textContent = PERSONAGENS[id]?.nomeCurto || PERSONAGENS[id]?.nome || id;
      if (id === estado.id) opcao.selected = true;
      return opcao;
    })
  );
}

function preencherSelectPose() {
  if (!el.selectPose) return;
  const poses = posesDoPersonagem(estado.id);
  if (!poses.includes(estado.pose)) {
    estado.pose = poses.includes("frontal") ? "frontal" : poses[0];
  }
  el.selectPose.replaceChildren(
    ...poses.map((pose) => {
      const opcao = document.createElement("option");
      opcao.value = pose;
      opcao.textContent = pose;
      if (pose === estado.pose) opcao.selected = true;
      return opcao;
    })
  );
}

function lerAncoraAtual() {
  return obterAncoraBoca(estado.id, estado.pose, estado.mapa);
}

function escreverAncora(x, y) {
  const ponto = garantirEntrada(estado.id, estado.pose);
  ponto.x = Math.min(1, Math.max(0, Number(x)));
  ponto.y = Math.min(1, Math.max(0, Number(y)));
}

function syncSliders() {
  const a = lerAncoraAtual();
  if (el.sliderX) el.sliderX.value = String(a.x);
  if (el.sliderY) el.sliderY.value = String(a.y);
  if (el.valorX) el.valorX.textContent = a.x.toFixed(3);
  if (el.valorY) el.valorY.textContent = a.y.toFixed(3);
}

function atualizarMeta() {
  const a = lerAncoraAtual();
  if (el.meta) {
    el.meta.textContent = `${estado.id} · ${estado.pose} · x=${a.x.toFixed(3)} y=${a.y.toFixed(3)}`;
  }
  if (el.balaoNome) {
    el.balaoNome.textContent =
      PERSONAGENS[estado.id]?.nomeCurto ||
      PERSONAGENS[estado.id]?.nome ||
      estado.id;
  }
}

function posicionarMarcadorEBalao() {
  if (!el.retrato || !el.marcador || !el.balao) return;
  const ancora = lerAncoraAtual();
  const boca = pontoBocaNaTela(el.retrato, ancora);
  const palcoRet = el.palco?.getBoundingClientRect();
  const figuraRet = el.retrato.parentElement?.getBoundingClientRect();
  if (!boca || !palcoRet || !figuraRet) return;

  el.marcador.style.left = `${boca.x - figuraRet.left}px`;
  el.marcador.style.top = `${boca.y - figuraRet.top}px`;

  const localX = boca.x - palcoRet.left;
  const localY = boca.y - palcoRet.top;

  el.balao.style.visibility = "hidden";
  el.balao.style.left = "0px";
  el.balao.style.top = "0px";
  const largura = el.balao.offsetWidth;
  const altura = el.balao.offsetHeight;
  const gap = 14;
  const margem = 8;

  let lado = "baixo";
  let left = localX - largura / 2;
  let top = localY - altura - gap;

  if (top < margem) {
    lado = "cima";
    top = localY + gap;
  }

  left = Math.min(
    Math.max(margem, left),
    Math.max(margem, palcoRet.width - largura - margem)
  );
  top = Math.min(
    Math.max(margem, top),
    Math.max(margem, palcoRet.height - altura - margem)
  );

  let setaX = ((localX - left) / Math.max(largura, 1)) * 100;
  setaX = Math.min(88, Math.max(12, setaX));

  el.balao.dataset.seta = lado;
  el.balao.style.setProperty("--balao-seta-x", `${setaX}%`);
  el.balao.style.left = `${Math.round(left)}px`;
  el.balao.style.top = `${Math.round(top)}px`;
  el.balao.style.visibility = "";
}

function agendarPreview() {
  if (estado.frame) return;
  estado.frame = requestAnimationFrame(() => {
    estado.frame = 0;
    posicionarMarcadorEBalao();
  });
}

function carregarRetrato() {
  const url = urlPose(estado.id, estado.pose);
  if (!el.retrato) return;
  garantirEntrada(estado.id, estado.pose);
  syncSliders();
  atualizarMeta();

  const aoCarregar = () => {
    el.retrato.removeEventListener("load", aoCarregar);
    agendarPreview();
  };
  el.retrato.addEventListener("load", aoCarregar);
  if (el.retrato.src.endsWith(url) || el.retrato.getAttribute("src") === url) {
    if (el.retrato.complete) aoCarregar();
  }
  el.retrato.src = url;
  el.retrato.alt = PERSONAGENS[estado.id]?.nome || estado.id;
  agendarPreview();
}

function aoMudarPersonagem() {
  estado.id = el.selectPersonagem?.value || estado.id;
  preencherSelectPose();
  carregarRetrato();
}

function aoMudarPose() {
  estado.pose = el.selectPose?.value || estado.pose;
  carregarRetrato();
}

function aoSlider() {
  const x = Number(el.sliderX?.value ?? 0.5);
  const y = Number(el.sliderY?.value ?? 0.22);
  escreverAncora(x, y);
  syncSliders();
  atualizarMeta();
  agendarPreview();
}

function aoCliqueRetrato(evento) {
  const ponto = ancoraDeCliqueNoRetrato(
    el.retrato,
    evento.clientX,
    evento.clientY
  );
  if (!ponto) return;
  escreverAncora(ponto.x, ponto.y);
  syncSliders();
  atualizarMeta();
  agendarPreview();
}

async function copiarJson() {
  const texto = serializarAncorasBoca(estado.mapa);
  try {
    await navigator.clipboard.writeText(texto);
    if (el.meta) el.meta.textContent = "JSON copiado — cole em ancoras-boca.js";
  } catch {
    console.log(texto);
    if (el.meta) el.meta.textContent = "Falha ao copiar — veja o console";
  }
}

function resetPose() {
  garantirEntrada(estado.id, estado.pose);
  estado.mapa[estado.id][estado.pose] = { ...ANCORA_BOCA_PADRAO };
  syncSliders();
  atualizarMeta();
  agendarPreview();
}

function resetPersonagem() {
  const poses = posesDoPersonagem(estado.id);
  estado.mapa[estado.id] = {};
  for (const pose of poses) {
    estado.mapa[estado.id][pose] = { ...ANCORA_BOCA_PADRAO };
  }
  syncSliders();
  atualizarMeta();
  agendarPreview();
}

function ligar() {
  preencherSelectPersonagem();
  preencherSelectPose();
  el.selectPersonagem?.addEventListener("change", aoMudarPersonagem);
  el.selectPose?.addEventListener("change", aoMudarPose);
  el.sliderX?.addEventListener("input", aoSlider);
  el.sliderY?.addEventListener("input", aoSlider);
  el.retrato?.addEventListener("click", aoCliqueRetrato);
  el.btnCopiar?.addEventListener("click", () => {
    void copiarJson();
  });
  el.btnResetPose?.addEventListener("click", resetPose);
  el.btnResetPersonagem?.addEventListener("click", resetPersonagem);
  window.addEventListener("resize", agendarPreview);
  carregarRetrato();
}

ligar();
