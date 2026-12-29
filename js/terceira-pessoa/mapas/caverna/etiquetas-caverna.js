import * as THREE from "three";
import { montarCatalogoEtiquetas, textoEtiqueta } from "./catalogo-etiquetas.js";

const tela = new THREE.Vector3();
const VAO = 3;
const DESVIOS_MAX = 5;

/**
 * Etiquetas de depuração da caverna: cada apoio, plataforma móvel e perigo ganha o id da planta.
 * Montadas na primeira vez que o depurador liga; depois só projetam e escondem o que está longe,
 * fora da sala visível ou coberto por uma etiqueta mais perto.
 *
 * @param {{
 *   pai: HTMLElement,
 *   plataformas: { posesEtiqueta: (saida: { id: string, x: number, y: number, z: number, estado: string }[]) => void },
 *   perigos: { estados: Map<string, { fase: string, altura: number }> },
 *   salaVisivel: (id: string) => boolean,
 * }} opcoes
 */
export function criarEtiquetasCaverna({ pai, plataformas, perigos, salaVisivel }) {
  const catalogo = montarCatalogoEtiquetas();
  const poses = [];
  let ligada = false;
  let montada = null;

  function montar() {
    const caixa = document.createElement("div");
    caixa.className = "terceira-pessoa__etiquetas-caverna";
    caixa.hidden = true;
    pai.append(caixa);
    const itens = catalogo.map((peca) => {
      const el = document.createElement("div");
      el.className = `terceira-pessoa__etiqueta-caverna terceira-pessoa__etiqueta-caverna--${peca.classe}`;
      el.dataset.id = peca.id;
      caixa.append(el);
      return { peca, el, texto: "", x: 0, y: 0, dist: 0, visivel: false };
    });
    return { caixa, itens };
  }

  function poseMovel(id) {
    for (let i = 0; i < poses.length; i += 1) if (poses[i].id === id) return poses[i];
    return null;
  }

  function detalhe(peca) {
    if (peca.classe === "geiser") {
      const e = perigos.estados.get(peca.id);
      if (!e || e.fase === "repouso") return "repouso";
      if (e.fase === "aviso") return "aviso";
      return `erupção ${e.altura.toFixed(1)} m`;
    }
    if (peca.classe === "movel") {
      const pose = poseMovel(peca.id);
      if (pose && pose.estado !== peca.tipo) return pose.estado;
    }
    return "";
  }

  function posicionar(item, camera, largura, altura) {
    const { peca } = item;
    item.visivel = false;
    if (!salaVisivel(peca.sala)) return;

    let x = peca.x;
    let y = peca.y;
    let z = peca.z;
    if (peca.classe === "movel") {
      const pose = poseMovel(peca.id);
      if (!pose) return;
      x = pose.x;
      y = pose.y + 0.42;
      z = pose.z;
    }

    const dx = x - camera.position.x;
    const dy = y - camera.position.y;
    const dz = z - camera.position.z;
    const dist = Math.hypot(dx, dy, dz);
    if (dist > peca.alcance) return;

    tela.set(x, y, z).project(camera);
    if (tela.z > 1 || Math.abs(tela.x) > 1.08 || Math.abs(tela.y) > 1.08) return;

    const texto = textoEtiqueta(peca, detalhe(peca));
    if (texto !== item.texto) {
      item.texto = texto;
      item.el.textContent = texto;
    }
    item.x = ((tela.x + 1) / 2) * largura;
    item.y = ((1 - tela.y) / 2) * altura;
    item.dist = dist;
    item.visivel = true;
  }

  function caixaDe(item) {
    const largura = item.el.offsetWidth || item.texto.length * 6.2 + 12;
    const altura = item.el.offsetHeight || 16;
    return { esq: item.x - largura / 2, dir: item.x + largura / 2, topo: item.y - altura, base: item.y, altura };
  }

  function cruza(a, b) {
    return a.esq < b.dir + VAO && a.dir > b.esq - VAO && a.topo < b.base + VAO && a.base > b.topo - VAO;
  }

  /** O painel do F1 fica por cima: a etiqueta sai para a direita dele e continua legível. */
  function afastarDoHud(itens, larguraTela) {
    const hud = document.querySelector("[data-hud]");
    if (!hud || hud.hidden) return;
    const caixaHud = hud.getBoundingClientRect();
    const caixaPai = montada.caixa.getBoundingClientRect();
    const hudLocal = {
      esq: caixaHud.left - caixaPai.left,
      dir: caixaHud.right - caixaPai.left,
      topo: caixaHud.top - caixaPai.top,
      base: caixaHud.bottom - caixaPai.top,
    };
    for (const item of itens) {
      if (!item.visivel) continue;
      const caixa = caixaDe(item);
      if (!cruza(caixa, hudLocal)) continue;
      const largura = caixa.dir - caixa.esq;
      item.x = Math.min(larguraTela - largura / 2 - 4, hudLocal.dir + largura / 2 + 6);
    }
  }

  /** A mais perto fica no lugar; a de trás sobe até caber, e some se não houver vão. */
  function resolverSobreposicao(itens) {
    const ordem = itens.filter((item) => item.visivel).sort((a, b) => a.dist - b.dist);
    const postos = [];
    for (const item of ordem) {
      let caixa = caixaDe(item);
      let coube = !postos.some((p) => cruza(caixa, p));
      for (let n = 0; !coube && n < DESVIOS_MAX; n += 1) {
        item.y -= caixa.altura + VAO;
        caixa = caixaDe(item);
        coube = !postos.some((p) => cruza(caixa, p));
      }
      if (!coube) item.visivel = false;
      else postos.push(caixa);
    }
  }

  return {
    definir(valor) {
      ligada = !!valor;
      if (ligada && !montada) montada = montar();
      if (montada) montada.caixa.hidden = !ligada;
    },
    get ligada() {
      return ligada;
    },
    /** @param {THREE.Camera} camera */
    atualizar(camera) {
      if (!ligada || !montada || !camera) return;
      plataformas.posesEtiqueta(poses);
      const ret = montada.caixa.getBoundingClientRect();
      for (const item of montada.itens) posicionar(item, camera, ret.width, ret.height);
      afastarDoHud(montada.itens, ret.width);
      resolverSobreposicao(montada.itens);
      for (const item of montada.itens) {
        item.el.hidden = !item.visivel;
        if (!item.visivel) continue;
        item.el.style.transform = `translate(${item.x}px, ${item.y}px) translate(-50%, -100%)`;
        item.el.style.zIndex = String(Math.max(1, 2000 - Math.round(item.dist)));
      }
    },
    liberar() {
      montada?.caixa.remove();
      montada = null;
    },
  };
}
