/**
 * Máquina de interação da cena: Pose / Osso / Peça.
 * Isola pointer events do loop principal.
 */

import {
  deslocarPecaOsso,
  deslocarPivoOsso,
  ossoSobCursor,
} from "./edicao-osso.js";
import {
  FERRAMENTAS,
  MAPA_FERRAMENTAS,
  ehFerramenta,
} from "./ferramentas.js";

/**
 * @typedef {import("./ferramentas.js").IdFerramenta} IdFerramenta
 * @typedef {import("./edicao-osso.js").DefOssoArraste} DefOssoArraste
 * @typedef {import("./params.js").ParamsLaboratorioSeios} Params
 * @typedef {import("./hierarquia.js").PoseResolvida} Pose
 * @typedef {import("./recursos.js").PacoteTexturas} PacoteTexturas
 */

/**
 * @typedef {Object} SessaoArraste
 * @property {"cena-pan" | "pose-seio" | "pose-osso" | "osso" | "peca"} tipo
 * @property {number} id
 * @property {number} x
 * @property {number} y
 * @property {number} t
 * @property {number} vx
 * @property {number} vy
 * @property {number} [clientX]
 * @property {number} [clientY]
 * @property {"esquerdo" | "direito" | null} [lado]
 * @property {DefOssoArraste | null} [def]
 */

const CHAVES_PE = new Set(["peD", "peE"]);
const CHAVES_JOELHO = new Set(["pernaInfD", "pernaInfE"]);
const CHAVES_MAO = new Set(["maoD", "maoE"]);
const CHAVES_COTOVELO = new Set(["bracoInfD", "bracoInfE"]);

/**
 * @param {string} chave
 * @returns {"pe" | "joelho" | "mao" | "cotovelo" | "fk"}
 */
function classificarPoseOsso(chave) {
  if (CHAVES_PE.has(chave)) return "pe";
  if (CHAVES_JOELHO.has(chave)) return "joelho";
  if (CHAVES_MAO.has(chave)) return "mao";
  if (CHAVES_COTOVELO.has(chave)) return "cotovelo";
  return "fk";
}

/**
 * @param {Object} deps
 * @param {HTMLCanvasElement} deps.canvas
 * @param {HTMLElement} deps.barra
 * @param {() => Params} deps.obterParams
 * @param {(p: Params) => void} deps.definirParams
 * @param {() => Pose} deps.obterPose
 * @param {() => PacoteTexturas | null} deps.obterTexturas
 * @param {(chave: string, valor: unknown) => void} deps.aoMudarParam
 * @param {() => void} deps.aoSyncControles
 * @param {(dx: number, dy: number) => void} deps.panCena
 * @param {(lado: "esquerdo" | "direito", dx: number, dy: number) => void} deps.empurrarSeio
 * @param {(vx: number, vy: number, dx: number, dy: number) => void} deps.aoFisicaPose
 * @param {(vx: number, vy: number) => void} deps.aoSoltarPose
 * @param {() => void} deps.aoSoltarEdicao
 * @param {(chave: string, dx: number, dy: number) => void} deps.aoPoseOsso
 * @param {(chave: string) => void} deps.aoSoltarPoseOsso
 * @param {(clientX: number, clientY: number) => { x: number, y: number }} deps.coordsCena
 * @param {() => boolean} [deps.estaPronto]
 */
export function criarInteracaoCena(deps) {
  const {
    canvas,
    barra,
    obterParams,
    definirParams,
    obterPose,
    obterTexturas,
    aoMudarParam,
    aoSyncControles,
    panCena,
    empurrarSeio,
    aoFisicaPose,
    aoSoltarPose,
    aoSoltarEdicao,
    aoPoseOsso,
    aoSoltarPoseOsso,
    coordsCena,
    estaPronto = () => true,
  } = deps;

  /** @type {IdFerramenta} */
  let ferramenta = "pose";
  /** @type {SessaoArraste | null} */
  let sessao = null;
  /** @type {string | null} */
  let hoverChave = null;
  /** @type {string | null} */
  let ativoChave = null;
  let mouseCena = /** @type {{ x: number, y: number } | null} */ (null);

  /** @type {Map<IdFerramenta, HTMLButtonElement>} */
  const botoes = new Map();

  function montarBarra() {
    barra.replaceChildren();
    barra.className = "laboratorio-seios__ferramentas";
    barra.setAttribute("role", "toolbar");
    barra.setAttribute("aria-label", "Ferramentas de cena");

    for (const f of FERRAMENTAS) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "laboratorio-seios__ferramenta";
      btn.dataset.ferramenta = f.id;
      btn.setAttribute("aria-pressed", f.id === ferramenta ? "true" : "false");
      btn.title = `${f.dica} (${f.atalho})`;

      const nome = document.createElement("span");
      nome.className = "laboratorio-seios__ferramenta-nome";
      nome.textContent = f.rotulo;

      const tecla = document.createElement("kbd");
      tecla.className = "laboratorio-seios__ferramenta-atalho";
      tecla.textContent = f.atalho;

      btn.append(nome, tecla);
      btn.addEventListener("click", () => definirFerramenta(f.id));
      barra.appendChild(btn);
      botoes.set(f.id, btn);
    }

    const dica = document.createElement("p");
    dica.className = "laboratorio-seios__ferramenta-dica";
    dica.dataset.ferramentaDica = "1";
    barra.appendChild(dica);
    sincronizarBarra();
  }

  function sincronizarBarra() {
    const def = MAPA_FERRAMENTAS.get(ferramenta);
    for (const [id, btn] of botoes) {
      const on = id === ferramenta;
      btn.setAttribute("aria-pressed", on ? "true" : "false");
      btn.classList.toggle("laboratorio-seios__ferramenta--ativa", on);
    }
    const elDica = barra.querySelector("[data-ferramenta-dica]");
    if (elDica && def) elDica.textContent = def.dica;
    atualizarCursor();
  }

  function atualizarCursor(hover = false) {
    const def = MAPA_FERRAMENTAS.get(ferramenta);
    if (!def) return;
    if (sessao) {
      if (sessao.tipo === "peca") canvas.style.cursor = "move";
      else if (sessao.tipo === "pose-osso") canvas.style.cursor = "crosshair";
      else if (sessao.tipo === "cena-pan") canvas.style.cursor = "grabbing";
      else canvas.style.cursor = "grabbing";
      return;
    }
    canvas.style.cursor = hover ? def.cursorHover : def.cursor;
  }

  function estaEditandoEstrutura() {
    return (
      sessao?.tipo === "osso" ||
      sessao?.tipo === "peca" ||
      ferramenta === "osso" ||
      ferramenta === "peca"
    );
  }

  /**
   * @param {IdFerramenta} id
   */
  function definirFerramenta(id) {
    if (!ehFerramenta(id) || id === ferramenta) {
      sincronizarBarra();
      return;
    }
    ferramenta = id;
    const def = MAPA_FERRAMENTAS.get(id);
    if (def?.exigeGuias && !obterParams().guias) {
      aoMudarParam("guias", true);
    }
    hoverChave = null;
    ativoChave = null;
    sincronizarBarra();
  }

  function obterFerramenta() {
    return ferramenta;
  }

  function obterDestaque() {
    return ativoChave || hoverChave;
  }

  function estaEditandoOsso() {
    return estaEditandoEstrutura();
  }

  function ikAtivoNaSessao() {
    if (ferramenta === "osso" || ferramenta === "peca") return false;
    if (sessao?.tipo === "osso" || sessao?.tipo === "peca") return false;
    return MAPA_FERRAMENTAS.get(ferramenta)?.usaIk !== false;
  }

  /**
   * @param {number} x
   * @param {number} y
   * @returns {"esquerdo" | "direito" | null}
   */
  function seioMaisProximo(x, y) {
    const pose = obterPose();
    const dE = Math.hypot(x - pose.seioE.x, y - pose.seioE.y);
    const dD = Math.hypot(x - pose.seioD.x, y - pose.seioD.y);
    if (dE < dD && dE < 100) return "esquerdo";
    if (dD < 100) return "direito";
    return null;
  }

  /**
   * @param {number} clientX
   * @param {number} clientY
   * @param {number} pointerId
   * @param {number} agora
   * @param {{ x: number, y: number }} pt
   */
  function iniciarPan(clientX, clientY, pointerId, agora, pt) {
    sessao = {
      tipo: "cena-pan",
      lado: null,
      def: null,
      id: pointerId,
      x: pt.x,
      y: pt.y,
      clientX,
      clientY,
      t: agora,
      vx: 0,
      vy: 0,
    };
    canvas.setPointerCapture(pointerId);
    canvas.classList.add("arrastando");
    atualizarCursor();
  }

  /**
   * @param {PointerEvent} ev
   */
  function onPointerDown(ev) {
    if (!estaPronto()) return;
    if (ev.button != null && ev.button !== 0) return;
    const pt = coordsCena(ev.clientX, ev.clientY);
    mouseCena = pt;
    const agora = performance.now();
    const pose = obterPose();

    if (ferramenta === "osso" || ferramenta === "peca") {
      const osso = ossoSobCursor(pose, pt.x, pt.y);
      if (!osso) {
        iniciarPan(ev.clientX, ev.clientY, ev.pointerId, agora, pt);
        return;
      }
      sessao = {
        tipo: ferramenta === "osso" ? "osso" : "peca",
        def: osso,
        id: ev.pointerId,
        x: pt.x,
        y: pt.y,
        t: agora,
        vx: 0,
        vy: 0,
        lado: null,
      };
      ativoChave = osso.chave;
      hoverChave = osso.chave;
      canvas.setPointerCapture(ev.pointerId);
      canvas.classList.add("arrastando");
      atualizarCursor();
      return;
    }

    // Pose: seio → física; osso → pose (raiz move o corpo); vazio → pan
    const lado = seioMaisProximo(pt.x, pt.y);
    if (lado) {
      sessao = {
        tipo: "pose-seio",
        lado,
        def: null,
        id: ev.pointerId,
        x: pt.x,
        y: pt.y,
        t: agora,
        vx: 0,
        vy: 0,
      };
      canvas.setPointerCapture(ev.pointerId);
      canvas.classList.add("arrastando");
      atualizarCursor();
      return;
    }

    const ossoPose = ossoSobCursor(pose, pt.x, pt.y);
    if (ossoPose) {
      sessao = {
        tipo: "pose-osso",
        def: ossoPose,
        id: ev.pointerId,
        x: pt.x,
        y: pt.y,
        t: agora,
        vx: 0,
        vy: 0,
        lado: null,
      };
      ativoChave = ossoPose.chave;
      hoverChave = ossoPose.chave;
      canvas.setPointerCapture(ev.pointerId);
      canvas.classList.add("arrastando");
      atualizarCursor();
      return;
    }

    iniciarPan(ev.clientX, ev.clientY, ev.pointerId, agora, pt);
  }

  /**
   * @param {PointerEvent} ev
   */
  function onPointerMove(ev) {
    const pt = coordsCena(ev.clientX, ev.clientY);
    mouseCena = pt;

    if (!sessao) {
      if (
        ferramenta === "osso" ||
        ferramenta === "peca" ||
        ferramenta === "pose"
      ) {
        const osso = ossoSobCursor(obterPose(), pt.x, pt.y);
        const nova = osso?.chave ?? null;
        if (nova !== hoverChave) hoverChave = nova;
        atualizarCursor(Boolean(osso));
      } else {
        hoverChave = null;
        atualizarCursor(false);
      }
      return;
    }

    if (sessao.id !== ev.pointerId) return;

    const dx = pt.x - sessao.x;
    const dy = pt.y - sessao.y;
    const agora = performance.now();
    const dt = Math.max(0.001, (agora - sessao.t) / 1000);

    if (sessao.tipo === "osso" && sessao.def) {
      definirParams(
        deslocarPivoOsso(
          obterParams(),
          sessao.def,
          obterPose(),
          dx,
          dy,
          obterTexturas(),
        ),
      );
    } else if (sessao.tipo === "peca" && sessao.def) {
      definirParams(
        deslocarPecaOsso(obterParams(), sessao.def, obterPose(), dx, dy),
      );
    } else if (sessao.tipo === "pose-osso" && sessao.def) {
      const tipo = classificarPoseOsso(sessao.def.chave);
      const p = obterParams();
      const ikPerna =
        p.ikPernasAtivo && (tipo === "pe" || tipo === "joelho");
      const ikBraco =
        p.ikBracosAtivo && (tipo === "mao" || tipo === "cotovelo");
      if (ikPerna || ikBraco) {
        aoPoseOsso(sessao.def.chave, dx, dy);
      } else {
        definirParams(
          deslocarPecaOsso(obterParams(), sessao.def, obterPose(), dx, dy),
        );
        if (sessao.def.chave === "ossoCentral") {
          const vx = dx / dt;
          const vy = dy / dt;
          aoFisicaPose(vx, vy, dx, dy);
          sessao.vx = vx;
          sessao.vy = vy;
        }
      }
    } else if (sessao.tipo === "pose-seio" && sessao.lado) {
      empurrarSeio(sessao.lado, dx * 0.35, dy * 0.35);
    } else if (sessao.tipo === "cena-pan") {
      const dxTela = ev.clientX - (sessao.clientX ?? ev.clientX);
      const dyTela = ev.clientY - (sessao.clientY ?? ev.clientY);
      panCena(dxTela, dyTela);
      sessao.clientX = ev.clientX;
      sessao.clientY = ev.clientY;
    }

    sessao.x = pt.x;
    sessao.y = pt.y;
    sessao.t = agora;
  }

  /**
   * @param {PointerEvent} ev
   */
  function onPointerUp(ev) {
    if (!sessao || sessao.id !== ev.pointerId) return;

    if (sessao.tipo === "cena-pan") {
      aoSyncControles();
    } else if (sessao.tipo === "pose-osso" && sessao.def) {
      if (sessao.def.chave === "ossoCentral") {
        aoSoltarPose(sessao.vx, sessao.vy);
      }
      aoSyncControles();
      aoSoltarPoseOsso(sessao.def.chave);
    } else if (sessao.tipo === "osso" || sessao.tipo === "peca") {
      aoSyncControles();
      aoSoltarEdicao();
    }

    sessao = null;
    ativoChave = null;
    canvas.classList.remove("arrastando");
    try {
      canvas.releasePointerCapture(ev.pointerId);
    } catch {
      /* noop */
    }
    atualizarCursor(Boolean(hoverChave));
  }

  /**
   * @param {KeyboardEvent} ev
   */
  function onKeyDown(ev) {
    if (ev.target instanceof HTMLInputElement || ev.target instanceof HTMLTextAreaElement) {
      return;
    }
    const id = FERRAMENTAS.find((f) => f.atalho === ev.key)?.id;
    if (id) {
      ev.preventDefault();
      definirFerramenta(id);
    }
  }

  function obterMouseCena() {
    return mouseCena;
  }

  function obterSessao() {
    return sessao;
  }

  montarBarra();

  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("pointermove", onPointerMove);
  canvas.addEventListener("pointerup", onPointerUp);
  canvas.addEventListener("pointercancel", onPointerUp);
  canvas.addEventListener("pointerleave", () => {
    if (!sessao) {
      mouseCena = null;
      hoverChave = null;
      atualizarCursor(false);
    }
  });
  canvas.addEventListener("pointerenter", (ev) => {
    mouseCena = coordsCena(ev.clientX, ev.clientY);
  });
  window.addEventListener("keydown", onKeyDown);

  return {
    definirFerramenta,
    obterFerramenta,
    obterDestaque,
    estaEditandoOsso,
    ikAtivoNaSessao,
    obterMouseCena,
    obterSessao,
    destruir() {
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerup", onPointerUp);
      canvas.removeEventListener("pointercancel", onPointerUp);
      window.removeEventListener("keydown", onKeyDown);
    },
  };
}
