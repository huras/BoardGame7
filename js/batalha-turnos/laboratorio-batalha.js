import { CENARIO_ARENA, COMBATENTES } from "./dados-golpes.js";
import { iniciarBatalhaTurnos } from "./interface-batalha-turnos.js";
import {
  LAYOUT_LUTADORES,
  LAYOUT_POSE_PADRAO,
  LAYOUT_LUTADOR_PADRAO,
  POSES_LAYOUT,
  normalizarLayoutLutadores,
  serializarLayoutLutadores,
} from "./layout-lutadores.js";

const IDS = Object.keys(COMBATENTES);

const el = {
  arena: document.querySelector("[data-app-batalha-lab]"),
  cena: document.querySelector(".laboratorio-batalha__cena"),
  painel: document.querySelector("[data-painel]"),
  meta: document.querySelector("[data-meta]"),
  selectJogador: document.querySelector("[data-select-jogador]"),
  selectInimigo: document.querySelector("[data-select-inimigo]"),
  selectAtivo: document.querySelector("[data-select-ativo]"),
  outline: document.querySelector("[data-outline]"),
  poses: Array.from(document.querySelectorAll("[data-pose]")),
  sliders: {
    escala: document.querySelector('[data-slider="escala"]'),
    offsetX: document.querySelector('[data-slider="offsetX"]'),
    offsetY: document.querySelector('[data-slider="offsetY"]'),
    slotX: document.querySelector('[data-slider="slotX"]'),
    slotY: document.querySelector('[data-slider="slotY"]'),
  },
  valores: {
    escala: document.querySelector("[data-valor-escala]"),
    offsetX: document.querySelector("[data-valor-offset-x]"),
    offsetY: document.querySelector("[data-valor-offset-y]"),
    slotX: document.querySelector("[data-valor-slot-x]"),
    slotY: document.querySelector("[data-valor-slot-y]"),
  },
};

const estado = {
  layout: normalizarLayoutLutadores(LAYOUT_LUTADORES),
  idJogador: "amina",
  idInimigo: "naya",
  idAtivo: "amina",
  pose: "frontal",
  controles: null,
  arrasto: null,
};

function garantirEntrada(id) {
  if (!estado.layout[id]) {
    estado.layout[id] = {
      slotX: LAYOUT_LUTADOR_PADRAO.slotX,
      slotY: LAYOUT_LUTADOR_PADRAO.slotY,
      poses: {
        frontal: { ...LAYOUT_POSE_PADRAO },
        ferida: { ...LAYOUT_POSE_PADRAO },
        vitoria: { ...LAYOUT_POSE_PADRAO },
      },
    };
  }
  if (!estado.layout[id].poses) {
    estado.layout[id].poses = {
      frontal: { ...LAYOUT_POSE_PADRAO },
      ferida: { ...LAYOUT_POSE_PADRAO },
      vitoria: { ...LAYOUT_POSE_PADRAO },
    };
  }
  for (const pose of POSES_LAYOUT) {
    estado.layout[id].poses[pose] = {
      ...LAYOUT_POSE_PADRAO,
      ...(estado.layout[id].poses[pose] || {}),
    };
  }
  return estado.layout[id];
}

function preencherSelect(select, selecionado) {
  if (!select) return;
  select.replaceChildren(
    ...IDS.map((id) => {
      const opcao = document.createElement("option");
      opcao.value = id;
      opcao.textContent = COMBATENTES[id]?.nome || id;
      if (id === selecionado) opcao.selected = true;
      return opcao;
    })
  );
}

function atualizarSelectAtivo() {
  if (!el.selectAtivo) return;
  const pares = [
    { id: estado.idJogador, rotulo: `${COMBATENTES[estado.idJogador]?.nome || estado.idJogador} (jogadora)` },
    { id: estado.idInimigo, rotulo: `${COMBATENTES[estado.idInimigo]?.nome || estado.idInimigo} (inimiga)` },
  ];
  el.selectAtivo.replaceChildren(
    ...pares.map((item) => {
      const opcao = document.createElement("option");
      opcao.value = item.id;
      opcao.textContent = item.rotulo;
      if (item.id === estado.idAtivo) opcao.selected = true;
      return opcao;
    })
  );
}

function lerPoseAtiva() {
  const entrada = garantirEntrada(estado.idAtivo);
  return entrada.poses[estado.pose] || { ...LAYOUT_POSE_PADRAO };
}

function sincronizarSliders() {
  const entrada = garantirEntrada(estado.idAtivo);
  const pose = lerPoseAtiva();
  el.sliders.escala.value = String(pose.escala);
  el.sliders.offsetX.value = String(pose.offsetX);
  el.sliders.offsetY.value = String(pose.offsetY);
  el.sliders.slotX.value = String(entrada.slotX);
  el.sliders.slotY.value = String(entrada.slotY);
  el.valores.escala.textContent = Number(pose.escala).toFixed(2);
  el.valores.offsetX.textContent = String(Math.round(pose.offsetX));
  el.valores.offsetY.textContent = String(Math.round(pose.offsetY));
  el.valores.slotX.textContent = String(entrada.slotX);
  el.valores.slotY.textContent = String(entrada.slotY);
  el.poses.forEach((botao) => {
    botao.classList.toggle("esta-ativa", botao.dataset.pose === estado.pose);
  });
  el.meta.textContent = `${COMBATENTES[estado.idAtivo]?.nome || estado.idAtivo} · ${estado.pose}`;
}

function aplicarNoPreview() {
  estado.controles?.atualizarLayouts?.();
  estado.controles?.forcarPose?.(estado.idAtivo, estado.pose);
}

function gravarSlider(chave, valor) {
  const entrada = garantirEntrada(estado.idAtivo);
  if (chave === "slotX" || chave === "slotY") {
    entrada[chave] = valor;
  } else {
    entrada.poses[estado.pose][chave] = valor;
  }
  sincronizarSliders();
  aplicarNoPreview();
}

async function reiniciarArena() {
  if (!el.arena) return;
  el.arena.replaceChildren();
  estado.controles = iniciarBatalhaTurnos(el.arena, {
    idsJogadores: [estado.idJogador],
    idsInimigos: [estado.idInimigo],
    fundo: CENARIO_ARENA,
    modoEmbutido: true,
    pausarCombate: true,
    controlesLab: true,
    layoutLutadores: estado.layout,
  });
  ligarInteracoesArena();
  sincronizarSliders();
  aplicarNoPreview();
}

function ligarInteracoesArena() {
  const arena = el.arena;
  if (!arena) return;

  arena.addEventListener("click", (evento) => {
    const figura = evento.target.closest?.(".lutador");
    if (!figura) return;
    const id = figura.dataset.lutadorId;
    if (!id) return;
    estado.idAtivo = id;
    atualizarSelectAtivo();
    sincronizarSliders();
    aplicarNoPreview();
  });

  arena.addEventListener("pointerdown", (evento) => {
    const arte = evento.target.closest?.(".lutador__arte");
    if (!arte) return;
    const figura = arte.closest(".lutador");
    const id = figura?.dataset.lutadorId;
    if (!id) return;

    estado.idAtivo = id;
    atualizarSelectAtivo();
    sincronizarSliders();

    const pose = lerPoseAtiva();
    estado.arrasto = {
      pointerId: evento.pointerId,
      origemX: evento.clientX,
      origemY: evento.clientY,
      offsetX: pose.offsetX,
      offsetY: pose.offsetY,
      arte,
    };
    arte.classList.add("esta-arrastando");
    arte.setPointerCapture?.(evento.pointerId);
    evento.preventDefault();
  });

  arena.addEventListener("pointermove", (evento) => {
    const arrasto = estado.arrasto;
    if (!arrasto || arrasto.pointerId !== evento.pointerId) return;
    const dx = evento.clientX - arrasto.origemX;
    const dy = evento.clientY - arrasto.origemY;
    const entrada = garantirEntrada(estado.idAtivo);
    entrada.poses[estado.pose].offsetX = Math.round(arrasto.offsetX + dx);
    entrada.poses[estado.pose].offsetY = Math.round(arrasto.offsetY + dy);
    sincronizarSliders();
    aplicarNoPreview();
  });

  const encerrarArrasto = (evento) => {
    const arrasto = estado.arrasto;
    if (!arrasto || arrasto.pointerId !== evento.pointerId) return;
    arrasto.arte.classList.remove("esta-arrastando");
    estado.arrasto = null;
  };
  arena.addEventListener("pointerup", encerrarArrasto);
  arena.addEventListener("pointercancel", encerrarArrasto);
}

function montarPainel() {
  preencherSelect(el.selectJogador, estado.idJogador);
  preencherSelect(el.selectInimigo, estado.idInimigo);
  atualizarSelectAtivo();

  el.selectJogador?.addEventListener("change", async () => {
    estado.idJogador = el.selectJogador.value;
    if (estado.idAtivo !== estado.idInimigo) {
      estado.idAtivo = estado.idJogador;
    }
    atualizarSelectAtivo();
    await reiniciarArena();
  });

  el.selectInimigo?.addEventListener("change", async () => {
    estado.idInimigo = el.selectInimigo.value;
    if (estado.idAtivo !== estado.idJogador) {
      estado.idAtivo = estado.idInimigo;
    }
    atualizarSelectAtivo();
    await reiniciarArena();
  });

  el.selectAtivo?.addEventListener("change", () => {
    estado.idAtivo = el.selectAtivo.value;
    sincronizarSliders();
    aplicarNoPreview();
  });

  el.poses.forEach((botao) => {
    botao.addEventListener("click", () => {
      estado.pose = botao.dataset.pose || "frontal";
      sincronizarSliders();
      aplicarNoPreview();
    });
  });

  Object.entries(el.sliders).forEach(([chave, input]) => {
    input?.addEventListener("input", () => {
      gravarSlider(chave, Number(input.value));
    });
  });

  el.outline?.addEventListener("change", () => {
    el.cena?.classList.toggle("esta-outline", Boolean(el.outline.checked));
  });

  el.painel?.querySelector('[data-acao="reset-pose"]')?.addEventListener(
    "click",
    () => {
      const entrada = garantirEntrada(estado.idAtivo);
      entrada.poses[estado.pose] = { ...LAYOUT_POSE_PADRAO };
      sincronizarSliders();
      aplicarNoPreview();
      el.meta.textContent = `Pose ${estado.pose} resetada`;
    }
  );

  el.painel
    ?.querySelector('[data-acao="reset-personagem"]')
    ?.addEventListener("click", () => {
      estado.layout[estado.idAtivo] = {
        slotX: LAYOUT_LUTADOR_PADRAO.slotX,
        slotY: LAYOUT_LUTADOR_PADRAO.slotY,
        poses: {
          frontal: { ...LAYOUT_POSE_PADRAO },
          ferida: { ...LAYOUT_POSE_PADRAO },
          vitoria: { ...LAYOUT_POSE_PADRAO },
        },
      };
      sincronizarSliders();
      aplicarNoPreview();
      el.meta.textContent = `${COMBATENTES[estado.idAtivo]?.nome || estado.idAtivo} resetada`;
    });

  el.painel?.querySelector('[data-acao="copiar"]')?.addEventListener(
    "click",
    async () => {
      const texto = serializarLayoutLutadores(estado.layout);
      try {
        await navigator.clipboard.writeText(texto);
        el.meta.textContent = "JSON copiado — cole em layout-lutadores.js";
      } catch {
        el.meta.textContent = "Falha ao copiar — veja o console";
        console.log(texto);
      }
    }
  );
}

montarPainel();
reiniciarArena();
