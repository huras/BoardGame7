import * as THREE from "three";
import {
  CATALOGO_VEGETACAO,
  CATEGORIAS,
  itemPorId,
} from "./catalogo.js";
import { criarCenaPreview } from "./cena.js";
import {
  criarMateriaisVegetacao,
  gerarThumbnails,
  montarArvore,
  montarGaleriaArquetipos,
  montarGaleriaAtlas,
  montarPatchGrama,
  montarPlanoCasca,
  montarPlanoTile,
  obterAtlas,
  obterCasca,
} from "./visualizadores.js";

const canvas = /** @type {HTMLCanvasElement} */ (
  document.querySelector("[data-canvas]")
);
const elLista = document.querySelector("[data-lista]");
const elBusca = /** @type {HTMLInputElement | null} */ (
  document.querySelector("[data-busca]")
);
const elTitulo = document.querySelector("[data-titulo-item]");
const elSub = document.querySelector("[data-sub-item]");
const elDesc = document.querySelector("[data-desc-item]");
const elStats = document.querySelector("[data-stats]");
const elFps = document.querySelector("[data-fps]");
const elStatus = document.querySelector("[data-status]");

const elGrade = /** @type {HTMLInputElement | null} */ (
  document.querySelector("[data-grade]")
);
const elChao = /** @type {HTMLInputElement | null} */ (
  document.querySelector("[data-chao]")
);
const elAuto = /** @type {HTMLInputElement | null} */ (
  document.querySelector("[data-auto-girar]")
);
const elCasca = /** @type {HTMLInputElement | null} */ (
  document.querySelector("[data-mostrar-casca]")
);
const elFolha = /** @type {HTMLInputElement | null} */ (
  document.querySelector("[data-mostrar-folha]")
);
const elEscala = /** @type {HTMLInputElement | null} */ (
  document.querySelector("[data-escala]")
);
const elEscalaOut = document.querySelector("[data-escala-valor]");
const elVento = /** @type {HTMLInputElement | null} */ (
  document.querySelector("[data-vento]")
);
const elVentoOut = document.querySelector("[data-vento-valor]");
const elWire = /** @type {HTMLInputElement | null} */ (
  document.querySelector("[data-wireframe]")
);

if (!canvas || !elLista) {
  throw new Error("Markup do preview-vegetacao incompleto.");
}

const cenaApi = criarCenaPreview(canvas);
const mats = criarMateriaisVegetacao();
const thumbs = gerarThumbnails();

const refsGrama = {
  tempo: { value: 0 },
  vento: { value: new THREE.Vector2(0.55, 0.25) },
  camPos: { value: new THREE.Vector3() },
};

/** @type {string} */
let idAtivo = "arq-0";
/** @type {{ verts?: number, tris?: number, [k: string]: unknown } | null} */
let statsAtuais = null;
let precisaEnquadrar = true;

const filtro = { texto: "", categoria: "todas", bioma: "todos" };

function itensFiltrados() {
  const q = filtro.texto.trim().toLowerCase();
  return CATALOGO_VEGETACAO.filter((item) => {
    if (filtro.categoria !== "todas" && item.categoria !== filtro.categoria) {
      return false;
    }
    if (
      filtro.bioma !== "todos" &&
      item.bioma !== filtro.bioma &&
      item.bioma !== "comum"
    ) {
      return false;
    }
    if (!q) return true;
    const blob = `${item.nome} ${item.subtitulo} ${item.descricao} ${item.tags.join(" ")} ${item.id} ${item.bioma}`.toLowerCase();
    return blob.includes(q);
  });
}

/**
 * @param {string} id
 */
function thumbDoItem(id) {
  const item = itemPorId(id);
  if (!item) return null;
  if (item.tile != null) return thumbs.get(`tile-${item.tile}`) || null;
  if (item.textura === "casca") return thumbs.get("casca") || null;
  if (item.categoria === "arquetipo" && item.tipo != null) {
    const mapSelva = [0, 1, 6, 2, 0, 7];
    const mapSavana = [8, 8, 11, 10, 10, 9];
    const map = item.conjunto === "savana" ? mapSavana : mapSelva;
    return thumbs.get(`tile-${map[item.tipo] ?? 0}`) || null;
  }
  if (item.modoGrama === "seca") return thumbs.get("tile-9") || null;
  if (item.modoGrama) return thumbs.get("tile-5") || null;
  if (item.id === "galeria-atlas") return thumbs.get("tile-0") || null;
  if (item.id === "galeria-arquetipos") return thumbs.get("tile-1") || null;
  if (item.id === "galeria-savana") return thumbs.get("tile-8") || null;
  return null;
}

function montarListaUi() {
  const frag = document.createDocumentFragment();
  /** @type {CategoriaVegetacao | null} */
  let catAtual = null;
  const itens = itensFiltrados();

  if (!itens.length) {
    const vazio = document.createElement("p");
    vazio.className = "prev-veg__vazio";
    vazio.textContent = "Nenhum item com esse filtro.";
    elLista.replaceChildren(vazio);
    return;
  }

  for (const item of itens) {
    if (item.categoria !== catAtual) {
      catAtual = item.categoria;
      const meta = CATEGORIAS.find((c) => c.id === catAtual);
      const h = document.createElement("h3");
      h.className = "prev-veg__cat";
      h.textContent = meta?.rotulo || catAtual;
      frag.appendChild(h);
    }

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "prev-veg__item";
    btn.dataset.id = item.id;
    btn.setAttribute("aria-pressed", item.id === idAtivo ? "true" : "false");
    if (item.id === idAtivo) btn.classList.add("esta-ativo");

    const thumb = thumbDoItem(item.id);
    const imgHtml = thumb
      ? `<img class="prev-veg__thumb" src="${thumb}" alt="" width="40" height="40" loading="lazy" />`
      : `<span class="prev-veg__thumb prev-veg__thumb--vazio" aria-hidden="true"></span>`;

    btn.innerHTML = `
      ${imgHtml}
      <span class="prev-veg__item-texto">
        <span class="prev-veg__item-nome">${item.nome}</span>
        <span class="prev-veg__item-sub">${item.subtitulo}</span>
      </span>
    `;
    btn.addEventListener("click", () => selecionar(item.id));
    frag.appendChild(btn);
  }

  elLista.replaceChildren(frag);
}

/**
 * @typedef {import("./catalogo.js").CategoriaVegetacao} CategoriaVegetacao
 */

/**
 * @param {string} id
 * @param {{ enquadrar?: boolean }} [opts]
 */
function selecionar(id, opts = {}) {
  const item = itemPorId(id);
  if (!item) return;
  idAtivo = id;
  precisaEnquadrar = opts.enquadrar !== false;

  if (elTitulo) elTitulo.textContent = item.nome;
  if (elSub) elSub.textContent = item.subtitulo;
  if (elDesc) elDesc.textContent = item.descricao;
  if (elStatus) elStatus.textContent = item.id;

  elLista.querySelectorAll(".prev-veg__item").forEach((el) => {
    const ativo = el.getAttribute("data-id") === id;
    el.classList.toggle("esta-ativo", ativo);
    el.setAttribute("aria-pressed", ativo ? "true" : "false");
  });

  montarCenaDoItem(item);
  history.replaceState(null, "", `#${id}`);
}

/**
 * @param {import("./catalogo.js").ItemCatalogo} item
 */
function montarCenaDoItem(item) {
  cenaApi.limparConteudo();
  const mostrarCasca = elCasca?.checked !== false;
  const mostrarFolha = elFolha?.checked !== false;
  const escala = Number(elEscala?.value || 1);

  // Chão / névoa acompanham o bioma
  const savana = item.bioma === "savana";
  if (cenaApi.chao?.material?.color) {
    cenaApi.chao.material.color.setHex(savana ? 0x8a7a48 : 0x2f4a34);
  }
  if (cenaApi.cena.fog) {
    cenaApi.cena.fog.color.setHex(savana ? 0x1a1810 : 0x0a1210);
    cenaApi.renderer.setClearColor(savana ? 0x1a1810 : 0x0a1210, 1);
  }
  if ("color" in mats.matFolha) {
    mats.matFolha.color.setHex(savana ? 0xd0c070 : 0xb8e088);
  }

  let resultado = { grupo: new THREE.Group(), stats: {} };

  if (item.categoria === "arquetipo" && item.tipo != null) {
    resultado = montarArvore(item.tipo, mats, {
      mostrarCasca,
      mostrarFolha,
      escala,
      conjunto: item.conjunto || "selva",
    });
  } else if (item.id === "galeria-arquetipos" || item.id === "galeria-savana") {
    resultado = montarGaleriaArquetipos(mats, {
      mostrarCasca,
      mostrarFolha,
      escala,
      conjunto: item.conjunto || (item.id === "galeria-savana" ? "savana" : "selva"),
    });
  } else if (item.id === "galeria-atlas") {
    resultado = montarGaleriaAtlas(obterAtlas());
  } else if (item.tile != null) {
    resultado = montarPlanoTile(item.tile, obterAtlas());
  } else if (item.textura === "casca") {
    resultado = montarPlanoCasca(obterCasca());
  } else if (item.modoGrama) {
    resultado = montarPatchGrama(item.modoGrama, obterAtlas(), refsGrama);
  }

  const wire = Boolean(elWire?.checked);
  if ("wireframe" in mats.matCasca) mats.matCasca.wireframe = wire;
  if ("wireframe" in mats.matFolha) mats.matFolha.wireframe = wire;
  aplicarWireframe(resultado.grupo, wire);
  cenaApi.conteudo.add(resultado.grupo);
  statsAtuais = resultado.stats;
  atualizarStatsUi();
  if (precisaEnquadrar) {
    cenaApi.enquadrar(item.categoria === "grama" ? 1.35 : 1.55);
    precisaEnquadrar = false;
  }
}

function aplicarWireframe(raiz, ligado) {
  raiz.traverse((o) => {
    if (!o.isMesh) return;
    const matsArr = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of matsArr) {
      if (m && "wireframe" in m) m.wireframe = ligado;
    }
  });
}

function atualizarStatsUi() {
  if (!elStats || !statsAtuais) return;
  const partes = [];
  if (statsAtuais.verts != null) partes.push(`${statsAtuais.verts} verts`);
  if (statsAtuais.tris != null) partes.push(`${statsAtuais.tris} tris`);
  if (statsAtuais.laminas) partes.push(`${statsAtuais.laminas} lâminas`);
  if (statsAtuais.cards) partes.push(`${statsAtuais.cards} cards`);
  if (statsAtuais.resolucao) partes.push(String(statsAtuais.resolucao));
  if (statsAtuais.atlas) partes.push(`atlas ${statsAtuais.atlas}`);
  if (statsAtuais.tipo != null) partes.push(`tipo ${statsAtuais.tipo}`);
  const info = cenaApi.renderer.info.render;
  partes.push(`${info.calls} draws`);
  elStats.textContent = partes.join(" · ");
}

function remontarMantendoEnquadramento() {
  const item = itemPorId(idAtivo);
  if (!item) return;
  precisaEnquadrar = false;
  montarCenaDoItem(item);
}

function navegar(delta) {
  const itens = itensFiltrados();
  if (!itens.length) return;
  let idx = itens.findIndex((i) => i.id === idAtivo);
  if (idx < 0) idx = 0;
  else idx = (idx + delta + itens.length) % itens.length;
  selecionar(itens[idx].id);
}

// —— Controles UI ——
elBusca?.addEventListener("input", () => {
  filtro.texto = elBusca.value;
  montarListaUi();
});

document.querySelectorAll("[data-filtro-cat]").forEach((btn) => {
  btn.addEventListener("click", () => {
    filtro.categoria = btn.getAttribute("data-filtro-cat") || "todas";
    document.querySelectorAll("[data-filtro-cat]").forEach((b) => {
      b.classList.toggle(
        "esta-ativo",
        b.getAttribute("data-filtro-cat") === filtro.categoria,
      );
    });
    montarListaUi();
  });
});

document.querySelectorAll("[data-filtro-bioma]").forEach((btn) => {
  btn.addEventListener("click", () => {
    filtro.bioma = btn.getAttribute("data-filtro-bioma") || "todos";
    document.querySelectorAll("[data-filtro-bioma]").forEach((b) => {
      b.classList.toggle(
        "esta-ativo",
        b.getAttribute("data-filtro-bioma") === filtro.bioma,
      );
    });
    montarListaUi();
  });
});

elGrade?.addEventListener("change", () => {
  cenaApi.definirGrade(Boolean(elGrade.checked));
});
elChao?.addEventListener("change", () => {
  cenaApi.definirChao(Boolean(elChao.checked));
});
elCasca?.addEventListener("change", remontarMantendoEnquadramento);
elFolha?.addEventListener("change", remontarMantendoEnquadramento);
elWire?.addEventListener("change", remontarMantendoEnquadramento);

elEscala?.addEventListener("input", () => {
  if (elEscalaOut) elEscalaOut.textContent = Number(elEscala.value).toFixed(2);
  remontarMantendoEnquadramento();
});

elVento?.addEventListener("input", () => {
  const v = Number(elVento.value);
  if (elVentoOut) elVentoOut.textContent = v.toFixed(2);
  const base = 0.55 * v;
  refsGrama.vento.value.set(base, 0.25 * v);
});

document.querySelector("[data-acao='anterior']")?.addEventListener("click", () => {
  navegar(-1);
});
document.querySelector("[data-acao='proximo']")?.addEventListener("click", () => {
  navegar(1);
});
document.querySelector("[data-acao='reframe']")?.addEventListener("click", () => {
  cenaApi.enquadrar();
});

window.addEventListener("keydown", (ev) => {
  if (ev.target instanceof HTMLInputElement || ev.target instanceof HTMLTextAreaElement) {
    return;
  }
  if (ev.key === "ArrowDown" || ev.key === "ArrowRight") {
    ev.preventDefault();
    navegar(1);
  } else if (ev.key === "ArrowUp" || ev.key === "ArrowLeft") {
    ev.preventDefault();
    navegar(-1);
  } else if (ev.key === "f" || ev.key === "F") {
    cenaApi.enquadrar();
  }
});

// —— Loop / resize / visibility ——
const ro = new ResizeObserver(() => cenaApi.redimensionar());
ro.observe(canvas.parentElement || canvas);

let ultimo = performance.now();
let frames = 0;
let accFps = 0;
let animando = document.visibilityState !== "hidden";
/** @type {number} */
let rafId = 0;

document.addEventListener("visibilitychange", () => {
  const visivel = document.visibilityState !== "hidden";
  if (visivel && !animando) {
    animando = true;
    ultimo = performance.now();
    rafId = requestAnimationFrame(loop);
  } else if (!visivel) {
    animando = false;
    if (rafId) cancelAnimationFrame(rafId);
    rafId = 0;
  }
});

function loop(agora) {
  if (!animando) return;
  rafId = requestAnimationFrame(loop);

  const dt = Math.min(0.05, (agora - ultimo) / 1000);
  ultimo = agora;
  frames++;
  accFps += dt;
  if (accFps >= 0.5) {
    const fps = Math.round(frames / accFps);
    if (elFps) elFps.textContent = `${fps} fps`;
    frames = 0;
    accFps = 0;
    atualizarStatsUi();
  }

  refsGrama.tempo.value = agora * 0.001;
  refsGrama.camPos.value.copy(cenaApi.camera.position);

  if (elAuto?.checked) {
    cenaApi.conteudo.rotation.y += dt * 0.35;
  }

  cenaApi.controles.update();
  cenaApi.renderer.render(cenaApi.cena, cenaApi.camera);
}

// —— Boot ——
montarListaUi();
const hash = decodeURIComponent((location.hash || "").replace(/^#/, ""));
const inicial = itemPorId(hash) ? hash : "arq-0";
selecionar(inicial);
cenaApi.redimensionar();
if (elEscalaOut && elEscala) {
  elEscalaOut.textContent = Number(elEscala.value).toFixed(2);
}
if (elVentoOut && elVento) {
  elVentoOut.textContent = Number(elVento.value).toFixed(2);
}
requestAnimationFrame(loop);
