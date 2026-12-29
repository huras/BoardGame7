import {
  SPRITE_SPARKLE,
  TIPOS_ITEM,
  obterDefItem,
  obterSpriteItem,
} from "../dados/itens.js";
import { coresBarraHp } from "./cores-barra-hp.js";
import {
  CELULAS_POR_TELA,
  LERP_MOVIMENTO,
  FRACAO_Y_FOCO_DIALOGO,
  MARGEM_MAPA_VISUAL_MIN,
  MS_CAMERA_CENA_MAX,
  MS_CAMERA_CENA_MIN,
  MS_CAMERA_CENA_POR_TILE,
  MS_ZOOM_CENA,
  ESCALA_UNIDADE_EXPLORACAO,
  RAIO_UNIDADE,
  ZOOM_FATOR_RODA,
  ZOOM_MAX,
  ZOOM_MIN,
} from "../params.js";
import { obterEscalaTempo } from "../tempo-escala.js";
import {
  chaveCelula,
  iniciais,
  lerp,
  limitar,
  suavizarEntradaSaida,
} from "../utilitarios.js";
import {
  grupoEstaAgido,
  indiceNoGrupo,
  listarGrupoDaUnidade,
  offsetSlotGrupo,
} from "../motor/grupos.js";
import { obterSprite } from "./cache-sprites.js";
import { obterFacingUnidade } from "./facing-unidade.js";
import { resolverSpriteDaUnidade } from "./sprites-direcionais.js";
import { deveMostrarHpEstrutura } from "./hud-estrutura.js";
import {
  assarMapa,
  desenharAguaAnimada,
  desenharHighlightTiles,
} from "./desenhar-mapa.js";
import {
  desenharPerimetroTiles,
  subtrairTiles,
  unirTiles,
} from "./util-perimetro-tiles.js";

/**
 * Canvas 2D DPR-aware para a grade tática.
 * @param {HTMLCanvasElement} canvas
 */
export function criarRenderizador2d(canvas) {
  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) throw new Error("Canvas 2D indisponível");
  /** @type {Map<string, { x: number, y: number, escala: number, alpha: number, sprite?: string | null, offsetY?: number, rotacao?: number }>} */
  const visual = new Map();
  /**
   * Props cinemáticos flutuantes (ex.: espada no spit).
   * @type {Map<string, { sprite: string, x: number, y: number, escala: number, alpha: number, rotacao: number, offsetY: number }>}
   */
  const propsCena = new Map();
  const travas = new Set();
  /** @type {object[]} */
  let efeitos = [];
  /**
   * Portal cinemático persistente (não é one-shot).
   * @type {null | {
   *   x: number,
   *   y: number,
   *   fase: "nascendo" | "aberto" | "cuspir" | "colapsando",
   *   inicio: number,
   *   progresso: number,
   *   spitVx?: number,
   *   spitVy?: number,
   * }}
   */
  let portalCena = null;
  /** Pool fixo de partículas do portal (sem alloc no hot path). */
  const portalParticulas = Array.from({ length: 24 }, () => ({
    ativa: false,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    vida: 0,
    vidaMax: 1,
    r: 1,
  }));
  let tremorAmp = 0;
  let tremorRestante = 0;
  let tremorInicio = 0;

  let larguraCss = 0;
  let alturaCss = 0;
  let dpr = 1;
  let tamanhoBase = 32;
  let tamanhoCelula = 32;
  let zoom = 1;
  let offsetX = 0;
  let offsetY = 0;
  let cameraX = 0;
  let cameraY = 0;
  let colunas = 12;
  let linhas = 10;
  let cameraInicializada = false;
  let ultimoFrame = performance.now();
  /**
   * Tween de câmera (atualizado em desenhar).
   * @type {null | {
   *   deX: number, deY: number, paraX: number, paraY: number,
   *   inicio: number, duracao: number,
   *   resolver: (ok: boolean) => void,
   * }}
   */
  let cameraTween = null;
  /**
   * Enquadramento cinemático: zoom + câmera mantendo ponto do mundo numa fração da tela.
   * @type {null | {
   *   deZoom: number, paraZoom: number,
   *   deCamX: number, deCamY: number,
   *   mundoX: number, mundoY: number,
   *   fracaoX: number, fracaoY: number,
   *   inicio: number, duracao: number,
   *   resolver: (ok: boolean) => void,
   * }}
   */
  let enquadroTween = null;
  /** @type {((z: number) => void) | null} */
  let aoZoomMudou = null;
  /** @type {HTMLCanvasElement | OffscreenCanvas | null} */
  let mapaAssado = null;
  let mapaAssadoTc = 0;
  let mapaAssadoChave = "";
  /** Tiles decorativos além do andável (recalculado com zoom/viewport). */
  let margemVisual = MARGEM_MAPA_VISUAL_MIN;
  /** @type {object | null} */
  let mapaAtual = null;

  function garantirVisual(id, x, y) {
    let v = visual.get(id);
    if (!v) {
      v = { x, y, escala: 1, alpha: 1, sprite: null, offsetY: 0, rotacao: 0 };
      visual.set(id, v);
    }
    return v;
  }

  function recalcularMargemVisual() {
    const tc = Math.max(1, tamanhoCelula);
    const halfW = larguraCss / (2 * tc);
    const halfH = alturaCss / (2 * tc);
    // Folga pra centralizar o mapa andável mesmo com zoom mostrando tudo
    const needX = Math.max(0, Math.ceil(halfW - colunas / 2)) + 3;
    const needY = Math.max(0, Math.ceil(halfH - linhas / 2)) + 3;
    margemVisual = Math.max(MARGEM_MAPA_VISUAL_MIN, needX, needY);
  }

  function garantirMapaAssado(mapa) {
    if (!mapa) return;
    recalcularMargemVisual();
    const seed = mapa.seed ?? 1;
    const chave = `${mapa.colunas}x${mapa.linhas}:m${margemVisual}:s${seed}:${mapa.celulas.map((c) => c.terrenoId).join("")}`;
    if (mapaAssado && mapaAssadoTc === tamanhoCelula && mapaAssadoChave === chave) {
      return;
    }
    mapaAssado = assarMapa(mapa, tamanhoCelula, {
      margem: margemVisual,
      seed,
    });
    mapaAssadoTc = tamanhoCelula;
    mapaAssadoChave = chave;
  }

  function tamanhoCelulaDeZoom(z) {
    const fator = Number.isFinite(z) ? z : 1;
    return Math.max(12, Math.floor(tamanhoBase * fator) & ~1);
  }

  function aplicarTamanhoCelula() {
    if (!Number.isFinite(zoom)) zoom = 1;
    tamanhoCelula = tamanhoCelulaDeZoom(zoom);
  }

  function limitarCamera() {
    const halfW = larguraCss / (2 * Math.max(1, tamanhoCelula));
    const halfH = alturaCss / (2 * Math.max(1, tamanhoCelula));
    const pad = margemVisual;
    let minX = -pad + halfW;
    let maxX = colunas + pad - halfW;
    let minY = -pad + halfH;
    let maxY = linhas + pad - halfH;
    if (minX > maxX) cameraX = colunas / 2;
    else cameraX = limitar(cameraX, minX, maxX);
    if (minY > maxY) cameraY = linhas / 2;
    else cameraY = limitar(cameraY, minY, maxY);
  }

  /** Após mudar zoom: margem → clamp → offsets, com o tamanho de célula atual. */
  function sincronizarCameraAposZoom() {
    recalcularMargemVisual();
    limitarCamera();
    atualizarOffsets();
  }

  function organizar(mapa, { recentrar = false } = {}) {
    mapaAtual = mapa;
    colunas = mapa.colunas;
    linhas = mapa.linhas;
    const ret = canvas.getBoundingClientRect();
    larguraCss = Math.max(1, ret.width);
    alturaCss = Math.max(1, ret.height);
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(larguraCss * dpr);
    canvas.height = Math.round(alturaCss * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const bruto = Math.min(
      larguraCss / Math.min(colunas, CELULAS_POR_TELA),
      alturaCss / Math.min(linhas, CELULAS_POR_TELA),
    );
    tamanhoBase = Math.max(16, Math.floor(bruto) & ~1);
    if (recentrar) {
      cancelarEnquadro(false);
      if (cameraTween) cancelarFocoCamera(false);
      zoom = 1;
    }
    aplicarTamanhoCelula();

    if (!cameraInicializada || recentrar) {
      cameraX = colunas / 2;
      cameraY = linhas / 2;
      cameraInicializada = true;
    }
    recalcularMargemVisual();
    limitarCamera();
    atualizarOffsets();
    garantirMapaAssado(mapa);
    // Margem pode crescer com o bake; re-limita com o valor final
    limitarCamera();
    atualizarOffsets();
    if (recentrar) notificarZoom();
  }

  function atualizarOffsets() {
    const rawX = larguraCss / 2 - cameraX * tamanhoCelula;
    const rawY = alturaCss / 2 - cameraY * tamanhoCelula;
    offsetX = Math.round(rawX * dpr) / dpr;
    offsetY = Math.round(rawY * dpr) / dpr;
  }

  function pan(dxPx, dyPx) {
    cameraX -= dxPx / tamanhoCelula;
    cameraY -= dyPx / tamanhoCelula;
    limitarCamera();
    atualizarOffsets();
  }

  function definirAoZoomMudou(cb) {
    aoZoomMudou = cb || null;
  }

  function notificarZoom() {
    aoZoomMudou?.(zoom);
  }

  function panPara(cx, cy, blend = 1) {
    cancelarFocoCamera(false);
    cameraX = lerp(cameraX, cx, blend);
    cameraY = lerp(cameraY, cy, blend);
    limitarCamera();
    atualizarOffsets();
  }

  function cancelarFocoCamera(completar = false) {
    if (enquadroTween) cancelarEnquadro(completar);
    if (!cameraTween) return;
    const { resolver, paraX, paraY } = cameraTween;
    cameraTween = null;
    if (completar) {
      cameraX = paraX;
      cameraY = paraY;
      limitarCamera();
      atualizarOffsets();
    }
    resolver(completar);
  }

  /**
   * Câmera (em tiles) para colocar o ponto do mundo numa fração da tela.
   * @param {number} [tcForcado] tamanho de célula do zoom alvo (senão o vigente).
   */
  function cameraParaFracao(mundoX, mundoY, fracaoX, fracaoY, tcForcado) {
    const tc = Math.max(1, tcForcado ?? tamanhoCelula);
    return {
      x: mundoX - (fracaoX - 0.5) * (larguraCss / tc),
      y: mundoY - (fracaoY - 0.5) * (alturaCss / tc),
    };
  }

  function aplicarEnquadroNoPonto(mundoX, mundoY, fracaoX, fracaoY) {
    const alvo = cameraParaFracao(mundoX, mundoY, fracaoX, fracaoY);
    cameraX = alvo.x;
    cameraY = alvo.y;
    sincronizarCameraAposZoom();
  }

  function cancelarEnquadro(completar = false) {
    if (!enquadroTween) return;
    const tw = enquadroTween;
    enquadroTween = null;
    if (completar) {
      zoom = Number.isFinite(tw.paraZoom) ? tw.paraZoom : zoom;
      aplicarTamanhoCelula();
      aplicarEnquadroNoPonto(tw.mundoX, tw.mundoY, tw.fracaoX, tw.fracaoY);
      garantirMapaAssado(mapaAtual);
      sincronizarCameraAposZoom();
      notificarZoom();
    }
    tw.resolver(completar);
  }

  function tickCamera(agora) {
    if (enquadroTween) {
      tickEnquadro(agora);
      return;
    }
    if (!cameraTween) return;
    const t = limitar(
      (agora - cameraTween.inicio) / Math.max(1, cameraTween.duracao),
      0,
      1,
    );
    const e = suavizarEntradaSaida(t);
    cameraX = lerp(cameraTween.deX, cameraTween.paraX, e);
    cameraY = lerp(cameraTween.deY, cameraTween.paraY, e);
    limitarCamera();
    atualizarOffsets();
    if (t >= 1) {
      const resolver = cameraTween.resolver;
      cameraTween = null;
      resolver(true);
    }
  }

  function tickEnquadro(agora) {
    if (!enquadroTween) return;
    const tw = enquadroTween;
    tw.decorrido =
      (tw.decorrido || 0) + (agora - (tw.ultimoTick || agora)) * obterEscalaTempo();
    tw.ultimoTick = agora;
    const t = limitar(tw.decorrido / Math.max(1, tw.duracao), 0, 1);
    const e = suavizarEntradaSaida(t);
    const prevTc = tamanhoCelula;
    zoom = lerp(tw.deZoom, tw.paraZoom, e);
    aplicarTamanhoCelula();
    // Alvo recalculado com o tc do zoom corrente → ponto estável na fração da tela
    const desejado = cameraParaFracao(
      tw.mundoX,
      tw.mundoY,
      tw.fracaoX,
      tw.fracaoY,
    );
    cameraX = lerp(tw.deCamX, desejado.x, e);
    cameraY = lerp(tw.deCamY, desejado.y, e);
    if (t >= 1) {
      cameraX = desejado.x;
      cameraY = desejado.y;
    }
    sincronizarCameraAposZoom();
    if (tamanhoCelula !== prevTc) garantirMapaAssado(mapaAtual);
    notificarZoom();
    if (t >= 1) {
      const resolver = tw.resolver;
      enquadroTween = null;
      zoom = tw.paraZoom;
      aplicarTamanhoCelula();
      aplicarEnquadroNoPonto(tw.mundoX, tw.mundoY, tw.fracaoX, tw.fracaoY);
      garantirMapaAssado(mapaAtual);
      sincronizarCameraAposZoom();
      notificarZoom();
      resolver(true);
    }
  }

  /**
   * Move a câmera com easing até (cx, cy) em coords de mundo (tiles) — centro da tela.
   * @param {number} cx
   * @param {number} cy
   * @param {{ duracaoMs?: number, fracaoX?: number, fracaoY?: number }} [opcoes]
   * @returns {Promise<boolean>}
   */
  function focarSuave(cx, cy, opcoes = {}) {
    const fracaoX = opcoes.fracaoX ?? 0.5;
    const fracaoY = opcoes.fracaoY ?? FRACAO_Y_FOCO_DIALOGO;
    return enquadrarSuave(cx, cy, zoom, { ...opcoes, fracaoX, fracaoY });
  }

  /**
   * Zoom + pan mantendo (mundoX, mundoY) numa fração estável da tela.
   * Sem opções, centra (0.5, 0.5). Diálogo usa focarSuave (Y mais alto).
   * @param {number} mundoX
   * @param {number} mundoY
   * @param {number} [zoomAlvo] se omitido/ inválido, mantém o zoom atual
   * @param {{ duracaoMs?: number, fracaoX?: number, fracaoY?: number }} [opcoes]
   * @returns {Promise<boolean>}
   */
  function enquadrarSuave(mundoX, mundoY, zoomAlvo, opcoes = {}) {
    cancelarEnquadro(false);
    if (cameraTween) {
      const { resolver } = cameraTween;
      cameraTween = null;
      resolver(false);
    }

    const fracaoX = opcoes.fracaoX ?? 0.5;
    const fracaoY = opcoes.fracaoY ?? 0.5;
    const zoomAtual = Number.isFinite(zoom) ? zoom : 1;
    if (!Number.isFinite(zoom)) {
      zoom = 1;
      aplicarTamanhoCelula();
    }
    const paraZoom = limitar(
      Number.isFinite(zoomAlvo) ? zoomAlvo : zoomAtual,
      ZOOM_MIN,
      ZOOM_MAX,
    );
    // Destino no zoom alvo — pan depende do tamanho de célula
    const tcAlvo = tamanhoCelulaDeZoom(paraZoom);
    const destinoAlvo = cameraParaFracao(
      mundoX,
      mundoY,
      fracaoX,
      fracaoY,
      tcAlvo,
    );
    const distCam = Math.hypot(destinoAlvo.x - cameraX, destinoAlvo.y - cameraY);
    const distZoom = Math.abs(paraZoom - zoomAtual);

    if (distCam < 0.05 && distZoom < 0.01) {
      zoom = paraZoom;
      aplicarTamanhoCelula();
      aplicarEnquadroNoPonto(mundoX, mundoY, fracaoX, fracaoY);
      garantirMapaAssado(mapaAtual);
      sincronizarCameraAposZoom();
      notificarZoom();
      return Promise.resolve(true);
    }

    const minMs = opcoes.duracaoMinMs ?? MS_CAMERA_CENA_MIN;
    const maxMs = opcoes.duracaoMaxMs ?? Math.max(MS_CAMERA_CENA_MAX, MS_ZOOM_CENA);
    const porTile = opcoes.duracaoPorTile ?? MS_CAMERA_CENA_POR_TILE;
    const duracao =
      opcoes.duracaoMs ??
      limitar(minMs + distCam * porTile + distZoom * 280, minMs, maxMs);

    return new Promise((resolver) => {
      enquadroTween = {
        deZoom: zoomAtual,
        paraZoom,
        deCamX: cameraX,
        deCamY: cameraY,
        mundoX,
        mundoY,
        fracaoX,
        fracaoY,
        decorrido: 0,
        ultimoTick: performance.now(),
        duracao,
        resolver,
      };
    });
  }

  function cancelarZoomSuave(completar = false) {
    if (enquadroTween) {
      cancelarEnquadro(completar);
      return;
    }
  }

  /**
   * Anima só o zoom, re-enquadrando o ponto atual da câmera (centro).
   * @param {number} alvoZoom
   * @param {{ duracaoMs?: number, mundoX?: number, mundoY?: number, fracaoX?: number, fracaoY?: number }} [opcoes]
   * @returns {Promise<boolean>}
   */
  function definirZoomSuave(alvoZoom, opcoes = {}) {
    const mx = opcoes.mundoX ?? cameraX;
    const my = opcoes.mundoY ?? cameraY;
    return enquadrarSuave(mx, my, alvoZoom, opcoes);
  }

  /**
   * Zoom com a roda, mantendo o ponto do mundo sob o cursor.
   * @param {number} deltaY
   * @param {number} clientX
   * @param {number} clientY
   */
  function zoomPorRoda(deltaY, clientX, clientY) {
    if (!mapaAtual) return;
    cancelarEnquadro(false);
    if (cameraTween) cancelarFocoCamera(false);
    const ret = canvas.getBoundingClientRect();
    const lx = clientX - ret.left;
    const ly = clientY - ret.top;
    const mundoX = (lx - offsetX) / tamanhoCelula;
    const mundoY = (ly - offsetY) / tamanhoCelula;

    const fator = deltaY < 0 ? ZOOM_FATOR_RODA : 1 / ZOOM_FATOR_RODA;
    const novoZoom = limitar(zoom * fator, ZOOM_MIN, ZOOM_MAX);
    if (Math.abs(novoZoom - zoom) < 0.001) return;
    zoom = novoZoom;
    aplicarTamanhoCelula();

    cameraX = mundoX - (lx - larguraCss / 2) / tamanhoCelula;
    cameraY = mundoY - (ly - alturaCss / 2) / tamanhoCelula;
    sincronizarCameraAposZoom();
    garantirMapaAssado(mapaAtual);
    sincronizarCameraAposZoom();
    notificarZoom();
  }

  function telaParaCelula(clientX, clientY) {
    const ret = canvas.getBoundingClientRect();
    const lx = clientX - ret.left;
    const ly = clientY - ret.top;
    const fx = (lx - offsetX) / tamanhoCelula;
    const fy = (ly - offsetY) / tamanhoCelula;
    return {
      x: Math.floor(fx),
      y: Math.floor(fy),
      fx,
      fy,
      lx,
      ly,
    };
  }

  function celulaParaTela(cx, cy, alturaExtra = 0) {
    // alturaExtra: fração de célula para cima (compatível com o 3D).
    const extra = Number.isFinite(alturaExtra) ? alturaExtra : 0;
    return {
      x: offsetX + cx * tamanhoCelula,
      y: offsetY + cy * tamanhoCelula - extra * tamanhoCelula,
    };
  }

  function sincronizarVisual(estado) {
    const vivos = new Set();
    for (const u of estado.unidades) {
      if (!u.viva) continue;
      vivos.add(u.id);
      garantirVisual(u.id, u.x, u.y);
    }
    for (const id of [...visual.keys()]) {
      if (!vivos.has(id) && !travas.has(id)) visual.delete(id);
    }
  }

  function sincronizarComEstado(estado) {
    sincronizarVisual(estado);
  }

  function atualizarLerp(estado) {
    for (const u of estado.unidades) {
      if (!u.viva) continue;
      if (travas.has(u.id)) continue;
      const alvo = alvoVisualUnidade(u);
      const v = garantirVisual(u.id, alvo.x, alvo.y);
      v.x = lerp(v.x, alvo.x, LERP_MOVIMENTO);
      v.y = lerp(v.y, alvo.y, LERP_MOVIMENTO);
      if (Math.abs(v.x - alvo.x) < 0.01) v.x = alvo.x;
      if (Math.abs(v.y - alvo.y) < 0.01) v.y = alvo.y;
    }
  }

  function reiniciarParticulasPortal() {
    for (const p of portalParticulas) {
      p.ativa = false;
    }
  }

  function emitirParticulaPortal(centroX, centroY, spitVx, spitVy) {
    const p = portalParticulas.find((q) => !q.ativa);
    if (!p) return;
    const ang = Math.atan2(spitVy, spitVx) + (Math.random() - 0.5) * 1.1;
    const vel = 0.008 + Math.random() * 0.018;
    p.ativa = true;
    p.x = centroX + (Math.random() - 0.5) * 0.25;
    p.y = centroY + (Math.random() - 0.5) * 0.25;
    p.vx = Math.cos(ang) * vel;
    p.vy = Math.sin(ang) * vel - 0.004;
    p.vida = 0;
    p.vidaMax = 420 + Math.random() * 380;
    p.r = 0.04 + Math.random() * 0.07;
  }

  /**
   * @param {null | {
   *   x: number,
   *   y: number,
   *   fase?: string,
   *   progresso?: number,
   *   spitVx?: number,
   *   spitVy?: number,
   * }} estado
   */
  function definirPortal(estado) {
    if (!estado) {
      portalCena = null;
      reiniciarParticulasPortal();
      return;
    }
    const agora = performance.now();
    if (!portalCena || portalCena.x !== estado.x || portalCena.y !== estado.y) {
      reiniciarParticulasPortal();
      portalCena = {
        x: estado.x,
        y: estado.y,
        fase: estado.fase || "nascendo",
        inicio: agora,
        progresso: estado.progresso ?? 0,
        spitVx: estado.spitVx ?? -1,
        spitVy: estado.spitVy ?? 0,
      };
      return;
    }
    portalCena.fase = estado.fase || portalCena.fase;
    portalCena.progresso = estado.progresso ?? portalCena.progresso;
    if (estado.spitVx != null) portalCena.spitVx = estado.spitVx;
    if (estado.spitVy != null) portalCena.spitVy = estado.spitVy;
  }

  function tickPortal(dt, agora) {
    if (!portalCena) return;
    const fase = portalCena.fase;
    const spit =
      fase === "cuspir" || fase === "aberto" || fase === "nascendo";
    if (spit && Math.random() < (fase === "cuspir" ? 0.55 : 0.22)) {
      emitirParticulaPortal(
        portalCena.x + 0.5,
        portalCena.y + 0.5,
        portalCena.spitVx ?? -1,
        portalCena.spitVy ?? 0,
      );
    }
    for (const p of portalParticulas) {
      if (!p.ativa) continue;
      p.vida += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 0.00002 * dt;
      if (p.vida >= p.vidaMax) p.ativa = false;
    }
  }

  function desenharPortal(agora) {
    if (!portalCena) return;
    const { x, y, fase, progresso } = portalCena;
    const centro = celulaParaTela(x + 0.5, y + 0.5);
    let inten = limitar(progresso ?? 0, 0, 1);
    if (fase === "nascendo") inten = suavizarEntradaSaida(inten);
    if (fase === "colapsando") inten = 1 - suavizarEntradaSaida(inten);
    if (fase === "aberto" || fase === "cuspir") inten = Math.max(inten, 0.85);
    if (inten <= 0.01) return;

    const pulso = 0.92 + Math.sin(agora * 0.008) * 0.08;
    const raioBase = tamanhoCelula * (0.22 + inten * 0.55) * pulso;
    const rot = agora * 0.0018;

    ctx.save();
    ctx.translate(centro.x, centro.y);

    // Void
    const grad = ctx.createRadialGradient(0, 0, raioBase * 0.15, 0, 0, raioBase);
    grad.addColorStop(0, `rgba(8, 4, 20, ${0.92 * inten})`);
    grad.addColorStop(0.45, `rgba(40, 18, 70, ${0.55 * inten})`);
    grad.addColorStop(1, `rgba(120, 70, 200, ${0.05 * inten})`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(0, 0, raioBase * 1.05, raioBase * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();

    // Anéis
    for (let i = 0; i < 3; i++) {
      const t = (rot + i * 0.9) % (Math.PI * 2);
      ctx.globalAlpha = inten * (0.55 - i * 0.12);
      ctx.strokeStyle =
        i === 0
          ? "rgba(190, 150, 255, 0.95)"
          : i === 1
            ? "rgba(120, 220, 255, 0.75)"
            : "rgba(255, 180, 120, 0.55)";
      ctx.lineWidth = Math.max(1.5, tamanhoCelula * (0.045 - i * 0.008));
      ctx.beginPath();
      ctx.ellipse(
        0,
        0,
        raioBase * (0.7 + i * 0.18),
        raioBase * (0.48 + i * 0.12),
        t * (i % 2 === 0 ? 1 : -1),
        0,
        Math.PI * 2,
      );
      ctx.stroke();
    }

    // Fragmentos
    ctx.globalAlpha = inten * 0.7;
    for (let i = 0; i < 8; i++) {
      const a = rot * 1.4 + (i / 8) * Math.PI * 2;
      const rx = Math.cos(a) * raioBase * 0.95;
      const ry = Math.sin(a) * raioBase * 0.62;
      ctx.fillStyle = i % 2 ? "rgba(210,180,255,0.85)" : "rgba(140,230,255,0.7)";
      ctx.beginPath();
      ctx.arc(rx, ry, Math.max(1.2, tamanhoCelula * 0.035), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    for (const p of portalParticulas) {
      if (!p.ativa) continue;
      const life = 1 - p.vida / p.vidaMax;
      const pt = celulaParaTela(p.x, p.y);
      ctx.globalAlpha = life * inten * 0.85;
      ctx.fillStyle = "rgba(200, 170, 255, 1)";
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, Math.max(1, tamanhoCelula * p.r * life), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function tickEfeitos(dt) {
    const dtEscalado = dt * obterEscalaTempo();
    if (tremorRestante > 0) {
      tremorRestante -= dtEscalado;
      if (tremorRestante <= 0) {
        tremorRestante = 0;
        tremorAmp = 0;
      }
    }
    efeitos = efeitos.filter((ef) => {
      ef.idade = (ef.idade || 0) + dtEscalado;
      return ef.idade < ef.duracao;
    });
  }

  function deslocamentoTremor() {
    if (tremorRestante <= 0 || tremorAmp <= 0) return { x: 0, y: 0 };
    const t = performance.now() - tremorInicio;
    return {
      x: Math.sin(t * 0.09) * tremorAmp,
      y: Math.cos(t * 0.11) * tremorAmp * 0.7,
    };
  }

  function medirSprite(img) {
    const alturaAlvo = tamanhoCelula * 1.72;
    const razao = img.naturalWidth / Math.max(1, img.naturalHeight);
    let altura = alturaAlvo;
    let largura = altura * razao;
    const larguraMax = tamanhoCelula * 0.92;
    if (largura > larguraMax) {
      largura = larguraMax;
      altura = largura / razao;
    }
    return { largura, altura };
  }

  /**
   * Peça ancorada pelos pés + sombra no centro da célula.
   */
  function desenharPeca(unidade, cx, cy, escala = 1, fantasma = false, opcoes = {}) {
    const centro = celulaParaTela(cx + 0.5, cy + 0.5);
    desenharPecaEmPixels(unidade, centro.x, centro.y, escala, fantasma, opcoes);
  }

  function posicaoForaDoMapa(x, y, mapa) {
    if (!mapa) return false;
    return (
      x < -0.15 ||
      y < -0.15 ||
      x >= mapa.colunas - 0.15 ||
      y >= mapa.linhas - 0.15
    );
  }

  /**
   * Itens no chão (bastão etc.) — desenho procedural.
   * @param {object} estado
   * @param {number} agora
   */
  function desenharItensChao(estado, agora) {
    const itens = estado.itensChao || [];
    for (const item of itens) {
      if (item.coletado || item.ocultoCena) continue;
      const centro = celulaParaTela(item.x + 0.5, item.y + 0.5);
      const pulso = 0.85 + Math.sin(agora * 0.005) * 0.15;

      if (
        item.tipo === TIPOS_ITEM.ERVA_HP ||
        item.tipo === TIPOS_ITEM.ESPADA_ISEKAI ||
        item.sprite ||
        obterDefSpriteItem(item.tipo)
      ) {
        desenharItemSpriteChao(item, centro.x, centro.y, pulso, agora);
      } else {
        desenharBastaoChao(centro.x, centro.y, pulso, agora);
      }
    }
  }

  /**
   * @param {object} item
   * @param {number} cx
   * @param {number} cy
   * @param {number} pulso
   * @param {number} agora
   */
  function desenharItemSpriteChao(item, cx, cy, pulso, agora) {
    const url = item.sprite || obterDefSpriteItem(item.tipo);
    const img = url ? obterSprite(url) : null;
    const baseY = cy + tamanhoCelula * 0.1;
    const erva = item.tipo === TIPOS_ITEM.ERVA_HP;

    ctx.save();
    // Sombra no tile (peça “ancorada” no chão)
    ctx.fillStyle = "rgba(8, 16, 24, 0.38)";
    ctx.beginPath();
    ctx.ellipse(
      cx,
      baseY + tamanhoCelula * 0.02,
      tamanhoCelula * 0.26 * pulso,
      tamanhoCelula * 0.11 * pulso,
      0,
      0,
      Math.PI * 2,
    );
    ctx.fill();

    ctx.globalAlpha = 0.28 + Math.sin(agora * 0.006) * 0.16;
    ctx.strokeStyle = erva
      ? "rgba(140, 255, 190, 0.9)"
      : "rgba(180, 210, 255, 0.85)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, baseY, tamanhoCelula * 0.3 * pulso, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;

    const comBrilho = Boolean(obterDefItem(item.tipo)?.brilhoChao);
    if (img) {
      const alvoH = tamanhoCelula * (erva ? 0.78 : 0.72) * pulso;
      const razao = img.naturalWidth / Math.max(1, img.naturalHeight);
      const h = alvoH;
      const w = Math.min(h * razao, tamanhoCelula * 0.85);
      ctx.drawImage(img, cx - w / 2, baseY - h * 0.88, w, h);
      if (comBrilho) {
        desenharSparklesItem2d(cx, baseY - h * 0.45, agora, tamanhoCelula);
      }
    } else if (erva) {
      desenharErvaChao(cx, cy, pulso, agora);
    } else {
      desenharBastaoChao(cx, cy, pulso, agora);
    }
    ctx.restore();
  }

  /**
   * Sparkles 2D estilo BotW: poucos flashes com `sparkle.png`.
   * @param {number} cx
   * @param {number} cy
   * @param {number} agora
   * @param {number} cel
   */
  function desenharSparklesItem2d(cx, cy, agora, cel) {
    const sparkle = obterSprite(SPRITE_SPARKLE);
    if (!sparkle) return;
    // 2 slots com fases defasadas — aparece / some, não fica churning.
    const slots = 2;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < slots; i++) {
      const ciclo = 900 + i * 420;
      const faseLocal = (agora + i * 610) % ciclo;
      const t = faseLocal / 280;
      if (t < 0 || t > 1) continue;
      const env =
        t < 0.18 ? t / 0.18 : t < 0.42 ? 1 : Math.max(0, (1 - t) / 0.58);
      if (env < 0.02) continue;
      const seed = Math.floor((agora + i * 610) / ciclo);
      const ang = (seed * 2.4 + i) % (Math.PI * 2);
      const rad = cel * (0.08 + (seed % 5) * 0.02);
      const x = cx + Math.cos(ang) * rad;
      const y = cy - cel * 0.12 - Math.sin(ang * 0.7) * cel * 0.08;
      const s = cel * (0.32 + env * 0.2) * (0.85 + Math.sin(t * Math.PI) * 0.25);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(ang);
      ctx.globalAlpha = env * 0.9;
      ctx.drawImage(sparkle, -s * 0.5, -s * 0.5, s, s);
      ctx.restore();
    }
    ctx.restore();
  }

  function obterDefSpriteItem(tipo) {
    return obterSpriteItem(tipo);
  }

  function desenharBastaoChao(cx, cy, pulso, agora) {
    const len = tamanhoCelula * 0.42 * pulso;
    const esp = Math.max(2.5, tamanhoCelula * 0.07);

    ctx.save();
    ctx.translate(cx, cy + tamanhoCelula * 0.08);
    ctx.rotate(-0.55);

    ctx.fillStyle = "rgba(0,0,0,0.28)";
    ctx.beginPath();
    ctx.ellipse(0, esp * 1.2, len * 0.55, esp * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();

    const grad = ctx.createLinearGradient(-len, 0, len, 0);
    grad.addColorStop(0, "#6b4423");
    grad.addColorStop(0.45, "#a0672f");
    grad.addColorStop(1, "#5a3818");
    ctx.strokeStyle = grad;
    ctx.lineWidth = esp;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-len, 0);
    ctx.lineTo(len, 0);
    ctx.stroke();

    ctx.strokeStyle = "rgba(255, 220, 160, 0.35)";
    ctx.lineWidth = Math.max(1, esp * 0.28);
    ctx.beginPath();
    ctx.moveTo(-len * 0.7, -esp * 0.18);
    ctx.lineTo(len * 0.55, -esp * 0.18);
    ctx.stroke();
    ctx.restore();

    ctx.globalAlpha = 0.35 + Math.sin(agora * 0.006) * 0.2;
    ctx.strokeStyle = "rgba(255, 210, 120, 0.9)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy + tamanhoCelula * 0.05, tamanhoCelula * 0.28, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  function desenharErvaChao(cx, cy, pulso, agora) {
    const r = tamanhoCelula * 0.16 * pulso;
    ctx.save();
    ctx.translate(cx, cy + tamanhoCelula * 0.06);

    ctx.fillStyle = "rgba(0,0,0,0.28)";
    ctx.beginPath();
    ctx.ellipse(0, r * 0.9, r * 1.1, r * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();

    // Folhas
    ctx.fillStyle = "#3d9a55";
    ctx.beginPath();
    ctx.ellipse(-r * 0.55, -r * 0.1, r * 0.7, r * 0.35, -0.6, 0, Math.PI * 2);
    ctx.ellipse(r * 0.55, -r * 0.15, r * 0.7, r * 0.35, 0.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#5ecf78";
    ctx.beginPath();
    ctx.ellipse(0, -r * 0.45, r * 0.55, r * 0.75, 0, 0, Math.PI * 2);
    ctx.fill();

    // Broto / brilho
    ctx.fillStyle = "rgba(220, 255, 200, 0.85)";
    ctx.beginPath();
    ctx.arc(0, -r * 0.7, r * 0.18, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.globalAlpha = 0.35 + Math.sin(agora * 0.006) * 0.2;
    ctx.strokeStyle = "rgba(140, 255, 170, 0.9)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy + tamanhoCelula * 0.05, tamanhoCelula * 0.28, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
    desenharSparklesItem2d(cx, cy - tamanhoCelula * 0.2, agora, tamanhoCelula);
  }

  function corMarcadorEquipe(equipe, fantasma) {
    if (fantasma) return "rgba(255,255,255,0.35)";
    if (equipe === "jogador") return "rgba(94, 184, 232, 0.45)";
    if (equipe === "aliado") return "rgba(196, 168, 64, 0.5)";
    return "rgba(232, 120, 120, 0.45)";
  }

  function corCirculoHover(equipe) {
    if (equipe === "jogador") return { fill: "rgba(126, 200, 240, 0.38)", stroke: "rgba(180, 230, 255, 0.95)" };
    if (equipe === "aliado") return { fill: "rgba(212, 184, 74, 0.4)", stroke: "rgba(255, 230, 140, 0.95)" };
    return { fill: "rgba(240, 144, 144, 0.4)", stroke: "rgba(255, 200, 200, 0.95)" };
  }

  /**
   * Círculo no pé da unidade hoverada (stack-aware via offsets).
   * @param {object} estado
   * @param {string} unidadeId
   * @param {number} agora
   */
  function desenharCirculoHoverPe(estado, unidadeId, agora) {
    const u = estado.unidades.find((n) => n.id === unidadeId && n.viva);
    if (!u || u.estrutura) return;
    const v = visual.get(u.id) || u;
    const grupo = listarGrupoDaUnidade(estado, u);
    const usarFilaLivre = Boolean(estado.exploracao);
    const slot =
      !usarFilaLivre && grupo.length > 1
        ? offsetSlotGrupo(indiceNoGrupo(estado, u), grupo.length)
        : { dx: 0, dy: 0 };
    const pe = celulaParaTela(v.x + 0.5 + slot.dx, v.y + 0.5 + slot.dy);
    const pulso = 0.55 + Math.sin(agora * 0.008) * 0.45;
    const cores = corCirculoHover(u.equipe);
    const r = tamanhoCelula * (0.26 + pulso * 0.03);
    ctx.save();
    ctx.beginPath();
    ctx.arc(pe.x, pe.y + tamanhoCelula * 0.08, r, 0, Math.PI * 2);
    ctx.fillStyle = cores.fill;
    ctx.fill();
    ctx.strokeStyle = cores.stroke;
    ctx.lineWidth = Math.max(1.5, tamanhoCelula * 0.045);
    ctx.globalAlpha = 0.55 + pulso * 0.4;
    ctx.stroke();
    ctx.restore();
  }

  function corPecaEquipe(equipe) {
    if (equipe === "jogador") return { fill: "#5eb8e8", stroke: "#a8e0ff" };
    if (equipe === "aliado") return { fill: "#c4a840", stroke: "#f0e08a" };
    return { fill: "#e87878", stroke: "#ffc0c0" };
  }

  /**
   * @param {object} unidade
   * @param {number} ancorX
   * @param {number} peY
   * @param {number} [escala]
   * @param {boolean} [fantasma]
   * @param {{ mostrarHud?: boolean }} [opcoes]
   */
  function desenharPecaEmPixels(
    unidade,
    ancorX,
    peY,
    escala = 1,
    fantasma = false,
    opcoes = {},
  ) {
    const mostrarHud = opcoes.mostrarHud !== false;
    const facing = obterFacingUnidade(unidade);
    const resolvido = opcoes.spriteUrl
      ? { url: opcoes.spriteUrl, flipX: false }
      : resolverSpriteDaUnidade(unidade, facing);
    const urlSprite = resolvido.url || unidade.sprite;
    const sprite = urlSprite ? obterSprite(urlSprite) : null;
    const flipX = Boolean(opcoes.flipX ?? resolvido.flipX);
    const cores = corPecaEquipe(unidade.equipe);
    const offsetYPx = (opcoes.offsetY || 0) * tamanhoCelula;
    const peDesenho = peY + offsetYPx;

    // Estruturas (paliçada): só barra de HP na base do tile — o muro já está no terreno
    if (unidade.estrutura) {
      if (mostrarHud && unidade.viva !== false) {
        desenharBarraHp(
          unidade,
          ancorX,
          peDesenho + tamanhoCelula * 0.42,
          opcoes.opacidadeHud ?? 1,
        );
      }
      return;
    }

    // Sombra no tile + anel leve de equipe
    const sombraRx = tamanhoCelula * 0.28 * escala;
    const sombraRy = tamanhoCelula * 0.12 * escala;
    ctx.fillStyle = fantasma
      ? "rgba(255,255,255,0.22)"
      : "rgba(8, 16, 24, 0.42)";
    ctx.beginPath();
    ctx.ellipse(ancorX, peDesenho, sombraRx, sombraRy, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = corMarcadorEquipe(unidade.equipe, fantasma);
    ctx.lineWidth = Math.max(1.2, tamanhoCelula * 0.035);
    ctx.beginPath();
    ctx.ellipse(
      ancorX,
      peDesenho,
      sombraRx * 0.92,
      sombraRy * 0.92,
      0,
      0,
      Math.PI * 2,
    );
    ctx.stroke();

    if (sprite) {
      const { largura, altura } = medirSprite(sprite);
      const w = largura * escala;
      const h = altura * escala;
      const rot = opcoes.rotacao || 0;
      ctx.save();
      if (rot) {
        ctx.translate(ancorX, peDesenho - h * 0.5);
        ctx.rotate(rot);
        if (flipX) ctx.scale(-1, 1);
        ctx.drawImage(sprite, -w / 2, -h / 2, w, h);
      } else if (flipX) {
        ctx.translate(ancorX, peDesenho);
        ctx.scale(-1, 1);
        ctx.drawImage(sprite, -w / 2, -h, w, h);
      } else {
        ctx.drawImage(sprite, ancorX - w / 2, peDesenho - h, w, h);
      }
      ctx.restore();

      if (mostrarHud && unidade.viva !== false) {
        desenharBarraHp(unidade, ancorX, peDesenho, opcoes.opacidadeHud ?? 1);
      }
      return;
    }

    const r = tamanhoCelula * RAIO_UNIDADE * escala;
    const centroY = peDesenho - r * 0.15;
    ctx.beginPath();
    ctx.arc(ancorX, centroY, r, 0, Math.PI * 2);
    ctx.fillStyle = cores.fill;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = cores.stroke;
    ctx.stroke();

    ctx.fillStyle = "#061018";
    ctx.font = `700 ${Math.max(10, tamanhoCelula * 0.28 * escala)}px "Nunito Sans", sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(iniciais(unidade.nome), ancorX, centroY);

    if (mostrarHud && unidade.viva !== false) {
      desenharBarraHp(unidade, ancorX, peDesenho, opcoes.opacidadeHud ?? 1);
    }
  }

  /**
   * Barra de HP sempre legível (sem grayscale de “já agiu”).
   * Só acompanha fade cinemático via opacidadeVisual.
   */
  function desenharBarraHp(unidade, ancorX, peY, opacidadeVisual = 1) {
    const barW = tamanhoCelula * 0.7;
    const barH = Math.max(3, tamanhoCelula * 0.08);
    const barX = ancorX - barW / 2;
    const barY = peY + 3;
    const alphaAntes = ctx.globalAlpha;
    const filtroAntes = ctx.filter;
    ctx.filter = "none";
    ctx.globalAlpha = Math.min(1, Math.max(0.85, opacidadeVisual));
    ctx.fillStyle = "rgba(2,8,15,0.7)";
    ctx.fillRect(barX, barY, barW, barH);
    const pct = limitar(unidade.hp / unidade.hpMax, 0, 1);
    const fillW = barW * pct;
    if (fillW > 0.5) {
      const cores = coresBarraHp(unidade.equipe, pct);
      const grad = ctx.createLinearGradient(barX, barY, barX + fillW, barY);
      grad.addColorStop(0, cores.de);
      grad.addColorStop(1, cores.para);
      ctx.fillStyle = grad;
      ctx.fillRect(barX, barY, fillW, barH);
    }
    ctx.globalAlpha = alphaAntes;
    ctx.filter = filtroAntes;
  }

  function desenharEfeitos() {
    for (const ef of efeitos) {
      const p = limitar(ef.idade / ef.duracao, 0, 1);
      const centro = celulaParaTela(ef.x + 0.5, ef.y + 0.5);

      if (ef.tipo === "flash") {
        ctx.globalAlpha = (1 - p) * 0.85;
        ctx.fillStyle = ef.cor || "#fff";
        const r = tamanhoCelula * (0.25 + p * 0.35);
        ctx.beginPath();
        ctx.arc(centro.x, centro.y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      } else if (ef.tipo === "anel") {
        ctx.globalAlpha = 1 - p;
        ctx.strokeStyle = ef.cor || "rgba(255,255,255,0.8)";
        ctx.lineWidth = Math.max(2, tamanhoCelula * 0.06);
        const r = tamanhoCelula * (0.2 + p * 0.55);
        ctx.beginPath();
        ctx.arc(centro.x, centro.y, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      } else if (ef.tipo === "numero") {
        const subida = p * tamanhoCelula * 0.7;
        ctx.globalAlpha = p < 0.7 ? 1 : 1 - (p - 0.7) / 0.3;
        ctx.fillStyle = ef.cor || "#ffb0b0";
        ctx.strokeStyle = "rgba(6,16,24,0.85)";
        ctx.lineWidth = 3;
        ctx.font = `800 ${Math.max(14, tamanhoCelula * 0.42)}px "Nunito Sans", sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        const tx = centro.x;
        const ty = centro.y - tamanhoCelula * 0.2 - subida;
        ctx.strokeText(ef.texto, tx, ty);
        ctx.fillText(ef.texto, tx, ty);
        ctx.globalAlpha = 1;
      }
    }
  }

  /**
   * @param {object} estado
   * @param {object} vista
   */
  function desenhar(estado, vista = {}) {
    const agora = performance.now();
    const dt = Math.min(48, agora - ultimoFrame);
    ultimoFrame = agora;

    tickCamera(agora);
    sincronizarVisual(estado);
    atualizarLerp(estado);
    tickEfeitos(dt);
    tickPortal(dt, agora);

    const shake = deslocamentoTremor();
    ctx.save();
    ctx.clearRect(0, 0, larguraCss, alturaCss);
    ctx.translate(shake.x, shake.y);

    // Terreno assado + água animada
    if (mapaAtual !== estado.mapa) {
      mapaAtual = estado.mapa;
      garantirMapaAssado(estado.mapa);
    } else {
      garantirMapaAssado(estado.mapa);
    }
    if (mapaAssado) {
      const padPx = margemVisual * tamanhoCelula;
      ctx.drawImage(mapaAssado, offsetX - padPx, offsetY - padPx);
    }
    desenharAguaAnimada(ctx, estado.mapa, tamanhoCelula, offsetX, offsetY, agora, {
      margem: margemVisual,
      seed: estado.mapa.seed ?? 1,
    });

    // Alcance do jogador (azul interior + vermelho só na borda de ataque)
    const atkRim2d = subtrairTiles(vista.tilesAtaque, vista.tilesMovimento);
    desenharHighlightTiles(
      ctx,
      vista.tilesMovimento,
      "rgba(94, 184, 232, 0.28)",
      tamanhoCelula,
      offsetX,
      offsetY,
      "rgba(168, 224, 255, 0.35)",
    );
    desenharHighlightTiles(
      ctx,
      atkRim2d,
      "rgba(232, 120, 120, 0.28)",
      tamanhoCelula,
      offsetX,
      offsetY,
      "rgba(255, 160, 160, 0.4)",
    );
    desenharPerimetroTiles(
      ctx,
      unirTiles(vista.tilesMovimento, vista.tilesAtaque),
      tamanhoCelula,
      offsetX,
      offsetY,
      "rgba(255, 106, 138, 0.85)",
      Math.max(2.5, tamanhoCelula * 0.07),
    );

    // Pins de alcance inimigo (carmesim + hachura; overlap reforça o alpha)
    desenharHighlightTiles(
      ctx,
      vista.tilesMovimentoInimigo,
      "rgba(180, 90, 200, 0.18)",
      tamanhoCelula,
      offsetX,
      offsetY,
      "rgba(220, 150, 255, 0.35)",
      {
        pesos: vista.pesoMovimentoInimigo,
        alphaBase: 0.16,
        alphaPorPeso: 0.06,
      },
    );
    desenharHighlightTiles(
      ctx,
      vista.tilesAtaqueInimigo,
      "rgba(196, 40, 88, 0.24)",
      tamanhoCelula,
      offsetX,
      offsetY,
      "rgba(255, 90, 130, 0.45)",
      {
        pesos: vista.pesoAtaqueInimigo,
        hachura: true,
        alphaBase: 0.2,
        alphaPorPeso: 0.08,
      },
    );
    desenharPerimetroTiles(
      ctx,
      unirTiles(vista.tilesMovimentoInimigo, vista.tilesAtaqueInimigo),
      tamanhoCelula,
      offsetX,
      offsetY,
      "rgba(255, 58, 110, 0.9)",
      Math.max(2.5, tamanhoCelula * 0.07),
    );

    if (vista.caminho?.length) {
      ctx.strokeStyle = "rgba(168, 224, 255, 0.85)";
      ctx.lineWidth = Math.max(2, tamanhoCelula * 0.08);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      vista.caminho.forEach((p, i) => {
        const { x, y } = celulaParaTela(p.x + 0.5, p.y + 0.5);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
    }

    if (vista.destinoGhost) {
      const { x, y } = celulaParaTela(vista.destinoGhost.x, vista.destinoGhost.y);
      ctx.strokeStyle = "rgba(168, 224, 255, 0.9)";
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 2, y + 2, tamanhoCelula - 4, tamanhoCelula - 4);
    }

    if (vista.tileHover) {
      const { x, y } = celulaParaTela(vista.tileHover.x, vista.tileHover.y);
      ctx.strokeStyle = "rgba(200, 232, 255, 0.55)";
      ctx.lineWidth = Math.max(1.5, tamanhoCelula * 0.04);
      ctx.strokeRect(x + 1.5, y + 1.5, tamanhoCelula - 3, tamanhoCelula - 3);
      ctx.fillStyle = "rgba(200, 232, 255, 0.06)";
      ctx.fillRect(x + 1.5, y + 1.5, tamanhoCelula - 3, tamanhoCelula - 3);
    }

    if (vista.idsAlcanceInimigo?.size) {
      const pulsoPin = 0.55 + Math.sin(agora * 0.007) * 0.45;
      for (const id of vista.idsAlcanceInimigo) {
        const u = estado.unidades.find((n) => n.id === id && n.viva);
        if (!u) continue;
        const v = visual.get(u.id) || u;
        const { x, y } = celulaParaTela(v.x, v.y);
        ctx.strokeStyle = `rgba(255, 130, 180, ${0.45 + pulsoPin * 0.4})`;
        ctx.lineWidth = Math.max(2, tamanhoCelula * 0.06);
        ctx.strokeRect(x + 2, y + 2, tamanhoCelula - 4, tamanhoCelula - 4);
      }
    }

    if (vista.idsDestaqueSeparar?.size) {
      const pulsoSep = 0.55 + Math.sin(agora * 0.009) * 0.45;
      for (const id of vista.idsDestaqueSeparar) {
        const u = estado.unidades.find((n) => n.id === id && n.viva);
        if (!u) continue;
        const v = visual.get(u.id) || u;
        const grupo = listarGrupoDaUnidade(estado, u);
        const usarFilaLivre = Boolean(estado.exploracao);
        const slot =
          !usarFilaLivre && grupo.length > 1
            ? offsetSlotGrupo(indiceNoGrupo(estado, u), grupo.length)
            : { dx: 0, dy: 0 };
        const pe = celulaParaTela(v.x + 0.5 + slot.dx, v.y + 0.5 + slot.dy);
        ctx.beginPath();
        ctx.ellipse(
          pe.x,
          pe.y + tamanhoCelula * 0.08,
          tamanhoCelula * 0.32,
          tamanhoCelula * 0.15,
          0,
          0,
          Math.PI * 2,
        );
        ctx.strokeStyle = `rgba(120, 255, 200, ${0.5 + pulsoSep * 0.45})`;
        ctx.lineWidth = Math.max(2, tamanhoCelula * 0.055);
        ctx.stroke();
      }
    }

    if (vista.selecionadaId) {
      const u = estado.unidades.find((n) => n.id === vista.selecionadaId);
      if (u?.viva) {
        const v = visual.get(u.id) || u;
        const { x, y } = celulaParaTela(v.x, v.y);
        const pulso = 0.65 + Math.sin(agora * 0.008) * 0.35;
        ctx.strokeStyle = `rgba(200, 232, 255, ${0.55 + pulso * 0.4})`;
        ctx.lineWidth = 2.5;
        ctx.strokeRect(x + 1, y + 1, tamanhoCelula - 2, tamanhoCelula - 2);
      }
    }

    desenharPortal(agora);
    desenharItensChao(estado, agora);

    if (vista.unidadeHoverId) {
      desenharCirculoHoverPe(estado, vista.unidadeHoverId, agora);
    }

    // Ordena por Y para sprites altos cobrirem corretamente
    const unidadesDesenho = estado.unidades
      .filter((u) => u.viva || travas.has(u.id))
      .slice()
      .sort((a, b) => {
        const va = visual.get(a.id)?.y ?? a.y;
        const vb = visual.get(b.id)?.y ?? b.y;
        return va - vb;
      });

    for (const u of unidadesDesenho) {
      const v = garantirVisual(u.id, u.x, u.y);
      const alphaVisual = v.alpha ?? 1;
      // Cinza segue o líder do stack; ao acabar a fase, cor normal.
      const jaAgida = Boolean(
        u.viva && estado.fase === u.equipe && grupoEstaAgido(estado, u),
      );
      const grupo = u.estrutura ? [] : listarGrupoDaUnidade(estado, u);
      const usarFilaLivre = Boolean(estado.exploracao);
      const slot =
        !usarFilaLivre && grupo.length > 1
          ? offsetSlotGrupo(indiceNoGrupo(estado, u), grupo.length)
          : { dx: 0, dy: 0 };
      ctx.save();
      ctx.globalAlpha = alphaVisual;
      if (jaAgida) {
        ctx.filter = "grayscale(1) brightness(0.92)";
      }
      // Unidades: HP no mapa. Estruturas: só se danificadas / hit recente.
      const poseCinematica =
        typeof v.sprite === "string" &&
        v.sprite &&
        v.sprite !== u.sprite;
      const mostrarHud = vista.ocultarBarrasCombate
        ? false
        : u.estrutura
          ? deveMostrarHpEstrutura(u)
          : u.viva !== false &&
            alphaVisual >= 0.97 &&
            !posicaoForaDoMapa(v.x, v.y, estado.mapa) &&
            !poseCinematica;
      const escalaExpl =
        (v.escala ?? 1) *
        (estado.exploracao ? ESCALA_UNIDADE_EXPLORACAO : 1);
      desenharPeca(u, v.x + slot.dx, v.y + slot.dy, escalaExpl, false, {
        mostrarHud,
        opacidadeHud: alphaVisual,
        spriteUrl: poseCinematica ? v.sprite : undefined,
        offsetY: v.offsetY || 0,
        rotacao: v.rotacao || 0,
      });
      ctx.restore();
    }

    desenharPropsCena();

    if (vista.arrasteVisual) {
      const { lx, ly, unidade } = vista.arrasteVisual;
      ctx.globalAlpha = 0.9;
      desenharPecaEmPixels(unidade, lx, ly + tamanhoCelula * 0.25, 1.05, true);
      ctx.globalAlpha = 1;
    }

    desenharEfeitos();
    ctx.restore();
  }

  function desenharPropsCena() {
    for (const prop of propsCena.values()) {
      if (!prop?.sprite || (prop.alpha ?? 1) <= 0.01) continue;
      const img = obterSprite(prop.sprite);
      if (!img) continue;
      const centro = celulaParaTela(prop.x + 0.5, prop.y + 0.5);
      const escala = prop.escala ?? 1;
      const alvoH = tamanhoCelula * 0.72 * escala;
      const razao = img.naturalWidth / Math.max(1, img.naturalHeight);
      const h = alvoH;
      const w = h * razao;
      const peY = centro.y + tamanhoCelula * (0.1 + (prop.offsetY || 0));
      const cx = centro.x;
      const cy = peY - h * 0.4;

      ctx.save();
      ctx.globalAlpha = prop.alpha ?? 1;
      ctx.fillStyle = "rgba(0,0,0,0.28)";
      ctx.beginPath();
      ctx.ellipse(cx, peY, w * 0.28, h * 0.08, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.translate(cx, cy);
      ctx.rotate(prop.rotacao || 0);
      ctx.drawImage(img, -w / 2, -h / 2, w, h);
      ctx.restore();
    }
  }

  function alvoVisualUnidade(u) {
    const x = Number.isFinite(u?.fx) ? u.fx : u.x;
    const y = Number.isFinite(u?.fy) ? u.fy : u.y;
    return { x, y };
  }

  function snapVisual(estado) {
    for (const u of estado.unidades) {
      if (!u.viva) continue;
      const alvo = alvoVisualUnidade(u);
      const v = garantirVisual(u.id, alvo.x, alvo.y);
      v.x = alvo.x;
      v.y = alvo.y;
      v.escala = 1;
      v.alpha = u.ocultaAteCena ? 0 : 1;
    }
  }

  function definirPosicaoVisual(id, x, y) {
    const v = garantirVisual(id, x, y);
    v.x = x;
    v.y = y;
  }

  function obterPosicaoVisual(id) {
    const v = visual.get(id);
    return v ? { x: v.x, y: v.y } : null;
  }

  function definirEscalaUnidade(id, escala) {
    const v = visual.get(id);
    if (v) v.escala = escala;
  }

  function definirAlphaUnidade(id, alpha) {
    const v = visual.get(id);
    if (v) v.alpha = alpha;
  }

  /**
   * Override de sprite só visual (poses cinemáticas). null restaura o sprite lógico.
   * @param {string} id
   * @param {string | null} url
   */
  function definirSpriteVisual(id, url) {
    const v = visual.get(id) || garantirVisual(id, 0, 0);
    v.sprite = url || null;
  }

  /**
   * Offset vertical em fração de célula (poses deitadas / joelhos).
   * @param {string} id
   * @param {number} offsetY
   */
  function definirOffsetVisual(id, offsetY) {
    const v = visual.get(id) || garantirVisual(id, 0, 0);
    v.offsetY = offsetY || 0;
  }

  /**
   * Rotação em radianos (spit / tumbling).
   * @param {string} id
   * @param {number} radianos
   */
  function definirRotacaoUnidade(id, radianos) {
    const v = visual.get(id) || garantirVisual(id, 0, 0);
    v.rotacao = radianos || 0;
  }

  /**
   * Prop flutuante de cena. `null` remove.
   * @param {string} id
   * @param {null | { sprite: string, x: number, y: number, escala?: number, alpha?: number, rotacao?: number, offsetY?: number }} estado
   */
  function definirPropCena(id, estado) {
    if (!estado) {
      propsCena.delete(id);
      return;
    }
    propsCena.set(id, {
      sprite: estado.sprite,
      x: estado.x,
      y: estado.y,
      escala: estado.escala ?? 1,
      alpha: estado.alpha ?? 1,
      rotacao: estado.rotacao ?? 0,
      offsetY: estado.offsetY ?? 0,
    });
  }

  function limparPropsCena() {
    propsCena.clear();
  }

  function travarUnidade(id) {
    travas.add(id);
  }

  function destravarUnidade(id) {
    travas.delete(id);
  }

  function limparTravas() {
    travas.clear();
  }

  function adicionarEfeito(efeito) {
    efeitos.push({ ...efeito, idade: 0 });
  }

  function limparEfeitos() {
    efeitos = [];
    tremorAmp = 0;
    tremorRestante = 0;
    definirPortal(null);
    limparPropsCena();
  }

  function tremer(amplitude, duracao) {
    tremorAmp = amplitude;
    tremorRestante = duracao;
    tremorInicio = performance.now();
  }

  return {
    modo: "2d",
    canvas,
    dispose() {
      limparEfeitos();
      limparPropsCena();
      limparTravas();
      definirPortal(null);
    },
    organizar,
    pan,
    panPara,
    focarSuave,
    enquadrarSuave,
    cancelarFocoCamera,
    definirZoomSuave,
    cancelarZoomSuave,
    definirAoZoomMudou,
    zoomPorRoda,
    telaParaCelula,
    celulaParaTela,
    desenhar,
    snapVisual,
    sincronizarComEstado,
    definirPosicaoVisual,
    obterPosicaoVisual,
    definirEscalaUnidade,
    definirAlphaUnidade,
    definirSpriteVisual,
    definirOffsetVisual,
    definirRotacaoUnidade,
    definirPropCena,
    limparPropsCena,
    definirPortal,
    travarUnidade,
    destravarUnidade,
    limparTravas,
    adicionarEfeito,
    limparEfeitos,
    tremer,
    get tamanhoCelula() {
      return tamanhoCelula;
    },
    get zoom() {
      return zoom;
    },
    /** Iso 2D fixa — mesmo yaw tático padrão da câmera 3D. */
    get yaw() {
      return Math.PI / 4;
    },
    get camera() {
      return { x: cameraX, y: cameraY };
    },
  };
}

export { chaveCelula };
