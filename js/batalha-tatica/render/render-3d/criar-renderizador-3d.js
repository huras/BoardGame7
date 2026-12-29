import * as THREE from "three";
import { obterDefItem, obterSpriteItem } from "../../dados/itens.js";
import {
  facingRelativoCamera,
  obterFacingUnidade,
} from "../facing-unidade.js";
import { resolverSpriteDaUnidade } from "../sprites-direcionais.js";
import {
  FRACAO_Y_FOCO_DIALOGO,
  LERP_MOVIMENTO,
  MS_CAMERA_CENA_MAX,
  MS_CAMERA_CENA_MIN,
  MS_CAMERA_CENA_POR_TILE,
  MS_ZOOM_CENA,
  ESCALA_UNIDADE_EXPLORACAO,
  VELOCIDADE_PAN_TECLADO,
  ZOOM_INICIAL_EXPLORACAO,
  ZOOM_MAX,
  ZOOM_MAX_EXPLORACAO,
  ZOOM_MIN,
  ZOOM_MIN_EXPLORACAO,
} from "../../params.js";
import { CAMADA } from "../../exploracao/camada-jogo.js";
import {
  grupoEstaAgido,
  indiceNoGrupo,
  listarGrupoDaUnidade,
  offsetSlotGrupo,
} from "../../motor/grupos.js";
import { obterEscalaTempo } from "../../tempo-escala.js";
import { lerp, limitar, suavizarEntradaSaida } from "../../utilitarios.js";
import { deveMostrarHpEstrutura } from "../hud-estrutura.js";
import {
  blendDaCamada,
  yawDaCamada,
} from "../../exploracao/camada-jogo.js";
import { criarBillboards } from "./billboards.js";
import {
  criarCameraTatica,
  PITCH_BATALHA,
  PITCH_EXPLORACAO,
} from "./camera-tatica.js";
import {
  deltaTelaParaDeltaChao,
  mundoParaTela,
  telaParaPontoChao,
  mundoParaTile,
} from "./coordenadas.js";
import { criarDestaques } from "./destaques/index.js";
import { criarEfeitos3d } from "./efeitos-3d.js";
import { criarBrilhoItensChao } from "./itens-chao-brilho.js";
import { enquadrarSombra, montarLuzes } from "./luzes.js";
import { aquecerTexturasSolo } from "./materiais.js";
import { criarMiniPortais } from "./mini-portais.js";
import { criarPortal3d } from "./portal-3d.js";
import { criarTerreno } from "./terreno.js";

/**
 * Renderizador 2.5D (Three.js) — mesma API pública do 2D.
 * @param {HTMLCanvasElement} canvas
 */
export function criarRenderizador3d(canvas) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: "high-performance",
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.setClearColor(0x0b1820, 1);

  const cena = new THREE.Scene();
  cena.fog = new THREE.Fog(0x0b1820, 22, 42);

  // Albedos seamless em background — materiais anexam o mapa quando pronto
  aquecerTexturasSolo();

  const camApi = criarCameraTatica();
  const { sol } = montarLuzes(cena);
  const terreno = criarTerreno();
  const billboards = criarBillboards(cena);
  const destaques = criarDestaques(cena);
  const portal = criarPortal3d(cena);
  const miniPortais = criarMiniPortais(cena);
  const efeitos = criarEfeitos3d(cena);
  const brilhoItens = criarBrilhoItensChao(cena);
  /** @type {{ id: string, x: number, y: number }[]} */
  let itensBrilhoAtivos = [];
  /** @type {{ x: number, y: number, estado?: string, rotulo?: string }[]} */
  let miniPortaisAtivos = [];

  /** @type {Map<string, { x: number, y: number, escala: number, alpha: number, sprite?: string | null, offsetY?: number, rotacao?: number }>} */
  const visual = new Map();
  const travas = new Set();
  /** @type {object | null} */
  let mapaAtual = null;
  let ultimoFrame = performance.now();
  /** Evita setSize (clear preto) quando o HUD só troca botões e o arena não mudou. */
  let ultimaCssW = 0;
  let ultimaCssH = 0;
  let ultimoDpr = 0;
  let overlaysAquecidos = false;
  let tremorAmp = 0;
  let tremorRestante = 0;
  let tremorInicio = 0;
  /** @type {null | object} */
  let enquadroTween = null;
  /** @type {null | object} */
  let cameraTween = null;
  /** @type {null | object} */
  let yawTween = null;
  /** @type {null | object} */
  let projTween = null;
  const hitChao = { hit: new THREE.Vector3() };
  /** Fog: blend 0 = FOV tático · 1 = FOV aventura (sempre perspectiva). */
  const FOG_NEAR_ORTO = 20;
  const FOG_FAR_ORTO = 46;
  const FOG_NEAR_PERSP = 18;
  const FOG_FAR_PERSP = 52;

  function garantirVisual(id, x, y) {
    let v = visual.get(id);
    if (!v) {
      v = { x, y, escala: 1, alpha: 1, sprite: null, offsetY: 0, rotacao: 0 };
      visual.set(id, v);
    }
    return v;
  }

  function alturaEm(x, y) {
    return terreno.alturaEm(mapaAtual, x, y);
  }

  function organizar(mapa, { recentrar = false } = {}) {
    const mapaMudou = mapaAtual !== mapa;
    mapaAtual = mapa;
    const ret = canvas.getBoundingClientRect();
    const cssW = Math.max(1, Math.round(ret.width));
    const cssH = Math.max(1, Math.round(ret.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const tamanhoMudou =
      cssW !== ultimaCssW || cssH !== ultimaCssH || dpr !== ultimoDpr;

    // setSize limpa o backbuffer — só chamar quando o arena realmente mudou
    if (tamanhoMudou) {
      ultimaCssW = cssW;
      ultimaCssH = cssH;
      ultimoDpr = dpr;
      renderer.setPixelRatio(dpr);
      renderer.setSize(cssW, cssH, false);
    }

    if (tamanhoMudou || mapaMudou || recentrar || !camApi.larguraCss) {
      camApi.organizar(
        mapa,
        { recentrar },
        { width: cssW, height: cssH },
      );
    }

    // ResizeObserver dispara em mudança de HUD — não remonta o mundo
    if (mapaMudou || recentrar || !raizTerrenoMontado()) {
      terreno.montar(cena, mapa);
      enquadrarSombra(sol, mapa.colunas, mapa.linhas);
    }

    if (!overlaysAquecidos && cssW > 1 && cssH > 1) {
      overlaysAquecidos = true;
      destaques.aquecer?.(renderer, camApi.camera);
    }

    // HUD ao selecionar peça muda a altura do arena → setSize limpa;
    // re-pinta na hora para não piscar o clearColor preto até o próximo RAF.
    if (tamanhoMudou && raizTerrenoMontado()) {
      renderer.render(cena, camApi.camera);
    }
  }

  /** Remonta malha/estruturas após TERRENO_ALTERADO (paliçada destruída). */
  function reconstruirTerreno(mapa) {
    mapaAtual = mapa;
    terreno.montar(cena, mapa);
    enquadrarSombra(sol, mapa.colunas, mapa.linhas);
  }

  function raizTerrenoMontado() {
    return Boolean(cena.getObjectByName("terreno"));
  }

  function pan(dxPx, dyPx) {
    cancelarTweens(false);
    const d = deltaTelaParaDeltaChao(
      camApi.camera,
      dxPx,
      dyPx,
      camApi.larguraCss,
      camApi.alturaCss,
    );
    camApi.panDeltaMundo(d.x, d.z);
  }

  /**
   * Órbita (botão do meio). Em batalha o ponteiro manda dy=0 (só yaw).
   * @param {number} dxPx
   * @param {number} dyPx
   */
  function orbitar(dxPx, dyPx) {
    if (yawTween) {
      const { resolver } = yawTween;
      yawTween = null;
      resolver(false);
    }
    if (enquadroTween) cancelarEnquadro(false);
    if (cameraTween) cancelarFocoCamera(false);
    camApi.orbitarPorDelta(dxPx, dyPx);
  }

  /**
   * Pan contínuo relativo à câmera (WASD / setas).
   * @param {number} frente
   * @param {number} lado
   * @param {number} dtMs
   */
  function panTeclado(frente, lado, dtMs) {
    if (!frente && !lado) return;
    cancelarTweens(false);
    const dist = VELOCIDADE_PAN_TECLADO * (dtMs / 1000);
    // Diagonal normalizada
    const len = Math.hypot(frente, lado) || 1;
    camApi.panRelativoCamera((frente / len) * dist, (lado / len) * dist);
  }

  /**
   * Foco colado no herói (exploração terceira pessoa).
   * @param {number} tx
   * @param {number} ty
   * @param {number} [dtMs]
   */
  function seguirUnidade(tx, ty, dtMs) {
    if (enquadroTween || cameraTween) return;
    camApi.seguirUnidade(tx, ty, dtMs);
  }

  function aplicarFogProjecao() {
    const t = camApi.blendProjecao;
    if (!cena.fog) return;
    cena.fog.near = lerp(FOG_NEAR_ORTO, FOG_NEAR_PERSP, t);
    cena.fog.far = lerp(FOG_FAR_ORTO, FOG_FAR_PERSP, t);
  }

  function panPara(cx, cy, blend = 1) {
    cancelarTweens(false);
    const nx = lerp(camApi.focoX, cx, blend);
    const ny = lerp(camApi.focoY, cy, blend);
    camApi.definirFoco(nx, ny);
  }

  function cancelarTweens(completar) {
    if (enquadroTween) cancelarEnquadro(completar);
    if (cameraTween) cancelarFocoCamera(completar);
    if (yawTween) {
      const { resolver, paraYaw } = yawTween;
      yawTween = null;
      if (completar) camApi.definirYaw(paraYaw);
      resolver(completar);
    }
    if (projTween) {
      const { resolver, paraBlend } = projTween;
      projTween = null;
      if (completar) {
        camApi.definirBlendProjecao(paraBlend);
        aplicarFogProjecao();
      }
      resolver(completar);
    }
  }

  function cancelarFocoCamera(completar = false) {
    if (enquadroTween) cancelarEnquadro(completar);
    if (!cameraTween) return;
    const { resolver, paraX, paraY } = cameraTween;
    cameraTween = null;
    if (completar) camApi.definirFoco(paraX, paraY);
    resolver(completar);
  }

  function cancelarEnquadro(completar = false) {
    if (!enquadroTween) return;
    const tw = enquadroTween;
    enquadroTween = null;
    if (completar) {
      camApi.definirZoom(tw.paraZoom);
      camApi.definirFoco(tw.paraCamX, tw.paraCamY);
    }
    tw.resolver(completar);
  }

  function cancelarZoomSuave(completar = false) {
    if (enquadroTween) cancelarEnquadro(completar);
  }

  function focarSuave(cx, cy, opcoes = {}) {
    // Preserva zoom alvo se já houver tween (ex.: entrada na exploração → 800%).
    const zoomAlvo = Number.isFinite(opcoes.zoomAlvo)
      ? opcoes.zoomAlvo
      : enquadroTween?.paraZoom ?? camApi.zoom;
    const tetoZoom = Number.isFinite(opcoes.tetoZoom)
      ? opcoes.tetoZoom
      : enquadroTween?.tetoZoom;
    return enquadrarSuave(cx, cy, zoomAlvo, {
      ...opcoes,
      tetoZoom,
      fracaoX: opcoes.fracaoX ?? 0.5,
      fracaoY: opcoes.fracaoY ?? FRACAO_Y_FOCO_DIALOGO,
    });
  }

  function enquadrarSuave(mundoX, mundoY, zoomAlvo, opcoes = {}) {
    cancelarEnquadro(false);
    if (cameraTween) {
      const { resolver } = cameraTween;
      cameraTween = null;
      resolver(false);
    }
    const alvoBruto = Number.isFinite(zoomAlvo) ? zoomAlvo : camApi.zoom;
    const tetoZoom = Number.isFinite(opcoes.tetoZoom)
      ? opcoes.tetoZoom
      : alvoBruto > ZOOM_MAX || camApi.blendProjecao > 0.5
        ? ZOOM_MAX_EXPLORACAO
        : ZOOM_MAX;
    const pisoZoom = Number.isFinite(opcoes.pisoZoom)
      ? opcoes.pisoZoom
      : camApi.blendProjecao > 0.5
        ? ZOOM_MIN_EXPLORACAO
        : ZOOM_MIN;
    const paraZoom = limitar(alvoBruto, pisoZoom, tetoZoom);
    const paraCamX = mundoX;
    const paraCamY = mundoY;
    const distCam = Math.hypot(paraCamX - camApi.focoX, paraCamY - camApi.focoY);
    const distZoom = Math.abs(paraZoom - camApi.zoom);
    if (distCam < 0.05 && distZoom < 0.01) {
      camApi.definirZoom(paraZoom, { teto: tetoZoom, piso: pisoZoom });
      camApi.definirFoco(paraCamX, paraCamY);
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
        deZoom: camApi.zoom,
        paraZoom,
        tetoZoom,
        pisoZoom,
        deCamX: camApi.focoX,
        deCamY: camApi.focoY,
        paraCamX,
        paraCamY,
        decorrido: 0,
        ultimoTick: performance.now(),
        duracao,
        resolver,
      };
    });
  }

  function definirZoomSuave(alvoZoom, opcoes = {}) {
    const mx = opcoes.mundoX ?? camApi.focoX;
    const my = opcoes.mundoY ?? camApi.focoY;
    return enquadrarSuave(mx, my, alvoZoom, opcoes);
  }

  function tickCamera(agora) {
    let precisaPose = false;

    if (yawTween) {
      const yw = yawTween;
      yw.decorrido =
        (yw.decorrido || 0) +
        (agora - (yw.ultimoTick || agora)) * obterEscalaTempo();
      yw.ultimoTick = agora;
      const ty = limitar(yw.decorrido / Math.max(1, yw.duracao), 0, 1);
      const sy = suavizarEntradaSaida(ty);
      camApi.setYawRaw(lerp(yw.deYaw, yw.paraYaw, sy));
      precisaPose = true;
      if (ty >= 1) {
        yawTween = null;
        camApi.definirYaw(yw.paraYaw);
        yw.resolver(true);
      }
    }

    if (projTween) {
      const pw = projTween;
      pw.decorrido =
        (pw.decorrido || 0) +
        (agora - (pw.ultimoTick || agora)) * obterEscalaTempo();
      pw.ultimoTick = agora;
      const tp = limitar(pw.decorrido / Math.max(1, pw.duracao), 0, 1);
      const sp = suavizarEntradaSaida(tp);
      camApi.setBlendProjecaoRaw(lerp(pw.deBlend, pw.paraBlend, sp));
      precisaPose = true;
      aplicarFogProjecao();
      if (tp >= 1) {
        projTween = null;
        camApi.definirBlendProjecao(pw.paraBlend);
        aplicarFogProjecao();
        pw.resolver(true);
      }
    }

    if (enquadroTween) {
      const tw = enquadroTween;
      tw.decorrido =
        (tw.decorrido || 0) +
        (agora - (tw.ultimoTick || agora)) * obterEscalaTempo();
      tw.ultimoTick = agora;
      const t = limitar(tw.decorrido / Math.max(1, tw.duracao), 0, 1);
      const s = suavizarEntradaSaida(t);
      camApi.setFocoRaw(
        lerp(tw.deCamX, tw.paraCamX, s),
        lerp(tw.deCamY, tw.paraCamY, s),
      );
      camApi.definirZoom(lerp(tw.deZoom, tw.paraZoom, s), {
        silencioso: true,
        teto: tw.tetoZoom,
        piso: tw.pisoZoom,
      });
      precisaPose = false;
      if (t >= 1) {
        enquadroTween = null;
        camApi.definirFoco(tw.paraCamX, tw.paraCamY);
        camApi.definirZoom(tw.paraZoom, {
          teto: tw.tetoZoom,
          piso: tw.pisoZoom,
        });
        tw.resolver(true);
      }
    } else if (precisaPose) {
      camApi.atualizarPose();
    }
  }

  /**
   * Tween de yaw sem remontar terreno.
   * @param {number} alvoYaw
   * @param {{ duracaoMs?: number }} [opcoes]
   */
  function definirYawSuave(alvoYaw, opcoes = {}) {
    if (yawTween) {
      const { resolver } = yawTween;
      yawTween = null;
      resolver(false);
    }
    const paraYaw = Number.isFinite(alvoYaw) ? alvoYaw : camApi.yaw;
    if (Math.abs(paraYaw - camApi.yaw) < 0.001) {
      camApi.definirYaw(paraYaw);
      return Promise.resolve(true);
    }
    const duracao = opcoes.duracaoMs ?? 720;
    return new Promise((resolver) => {
      yawTween = {
        deYaw: camApi.yaw,
        paraYaw,
        decorrido: 0,
        ultimoTick: performance.now(),
        duracao,
        resolver,
      };
    });
  }

  function definirYaw(alvoYaw) {
    if (yawTween) {
      const { resolver } = yawTween;
      yawTween = null;
      resolver(false);
    }
    camApi.definirYaw(alvoYaw);
  }

  /**
   * @param {number} alvoBlend
   * @param {{ duracaoMs?: number }} [opcoes]
   */
  function definirProjecaoSuave(alvoBlend, opcoes = {}) {
    if (projTween) {
      const { resolver } = projTween;
      projTween = null;
      resolver(false);
    }
    const paraBlend = limitar(
      Number.isFinite(alvoBlend) ? alvoBlend : camApi.blendProjecao,
      0,
      1,
    );
    if (Math.abs(paraBlend - camApi.blendProjecao) < 0.001) {
      camApi.definirBlendProjecao(paraBlend);
      aplicarFogProjecao();
      return Promise.resolve(true);
    }
    const duracao = opcoes.duracaoMs ?? 720;
    return new Promise((resolver) => {
      projTween = {
        deBlend: camApi.blendProjecao,
        paraBlend,
        decorrido: 0,
        ultimoTick: performance.now(),
        duracao,
        resolver,
      };
    });
  }

  function definirProjecao(alvoBlend) {
    if (projTween) {
      const { resolver } = projTween;
      projTween = null;
      resolver(false);
    }
    camApi.definirBlendProjecao(alvoBlend);
    aplicarFogProjecao();
  }

  /**
   * Zoom alvo ao trocar de camada (aventura: costas / torso).
   * @param {string} camada
   */
  function zoomAlvoDaCamada(camada) {
    if (camada === CAMADA.EXPLORACAO || camada === CAMADA.MAPA_MUNDO) {
      return ZOOM_INICIAL_EXPLORACAO;
    }
    return limitar(camApi.zoom, ZOOM_MIN, ZOOM_MAX);
  }

  /**
   * Troca instantânea batalha/exploração (yaw + FOV perspectiva).
   * @param {string} camada
   */
  function definirCamadaCamera(camada) {
    if (camada === CAMADA.BATALHA) {
      camApi.restaurarPoseBatalha();
    } else {
      definirYaw(yawDaCamada(camada));
      camApi.definirPitch(PITCH_EXPLORACAO);
    }
    definirProjecao(blendDaCamada(camada));
    camApi.definirZoom(zoomAlvoDaCamada(camada));
  }

  /**
   * Morph suave yaw + FOV + zoom (tático ↔ aventura); sempre perspectiva.
   * @param {string} camada
   * @param {{ duracaoMs?: number, zoomAlvo?: number }} [opcoes]
   */
  function definirCamadaCameraSuave(camada, opcoes = {}) {
    const duracao = opcoes.duracaoMs ?? 720;
    const yawAlvo = yawDaCamada(camada);
    const blendAlvo = blendDaCamada(camada);
    const zoomAlvo = Number.isFinite(opcoes.zoomAlvo)
      ? opcoes.zoomAlvo
      : zoomAlvoDaCamada(camada);
    if (camada === CAMADA.BATALHA) {
      camApi.definirPitch(PITCH_BATALHA);
    } else {
      camApi.definirPitch(PITCH_EXPLORACAO);
    }
    const yawOk = Math.abs(yawAlvo - camApi.yaw) < 0.001;
    const blendOk = Math.abs(blendAlvo - camApi.blendProjecao) < 0.001;
    const zoomOk = Math.abs(zoomAlvo - camApi.zoom) < 0.01;
    if (yawOk && blendOk && zoomOk) {
      definirCamadaCamera(camada);
      return Promise.resolve(true);
    }
    const tetoZoom =
      blendAlvo > 0.5 ? ZOOM_MAX_EXPLORACAO : ZOOM_MAX;
    const pisoZoom = blendAlvo > 0.5 ? ZOOM_MIN_EXPLORACAO : ZOOM_MIN;
    return Promise.all([
      definirYawSuave(yawAlvo, { duracaoMs: duracao }),
      definirProjecaoSuave(blendAlvo, { duracaoMs: duracao }),
      definirZoomSuave(zoomAlvo, {
        duracaoMs: duracao,
        tetoZoom,
        pisoZoom,
      }),
    ]).then((rs) => {
      if (camada === CAMADA.BATALHA) camApi.definirPitch(PITCH_BATALHA);
      else camApi.definirPitch(PITCH_EXPLORACAO);
      definirProjecao(blendAlvo);
      camApi.definirZoom(zoomAlvo, { teto: tetoZoom, piso: pisoZoom });
      return rs.every(Boolean);
    });
  }

  /**
   * @param {{ x: number, y: number, estado?: string, rotulo?: string }[] | null} lista
   */
  function definirMiniPortais(lista) {
    miniPortaisAtivos = Array.isArray(lista) ? lista : [];
    miniPortais.definir(miniPortaisAtivos, (x, y) => alturaEm(x, y));
  }

  function zoomPorRoda(deltaY) {
    cancelarTweens(false);
    camApi.zoomPorRoda(deltaY);
  }

  function definirAoZoomMudou(cb) {
    camApi.definirAoZoomMudou(cb);
  }

  function telaParaCelula(clientX, clientY) {
    const ret = canvas.getBoundingClientRect();
    const ok = telaParaPontoChao(camApi.camera, clientX, clientY, ret, hitChao);
    const lx = clientX - ret.left;
    const ly = clientY - ret.top;
    if (!ok) {
      return { x: 0, y: 0, fx: 0, fy: 0, lx, ly };
    }
    const wx = hitChao.hit.x;
    const wz = hitChao.hit.z;
    const tile = mundoParaTile(wx, wz);
    // Espaço de peça = mundo − 0.5 (tileParaMundo soma 0.5 no centro).
    return {
      x: tile.x,
      y: tile.y,
      fx: wx - 0.5,
      fy: wz - 0.5,
      lx,
      ly,
    };
  }

  function celulaParaTela(cx, cy, alturaExtra = 0) {
    // Mesmo contrato do 2D: (cx,cy) contínuos em espaço de tile (centro = n+0.5).
    // alturaExtra sobe o ponto (ex.: ficha acima da cabeça da unidade).
    const h = alturaEm(Math.floor(cx), Math.floor(cy));
    const tela = mundoParaTela(
      camApi.camera,
      cx,
      h + 0.55 + (Number.isFinite(alturaExtra) ? alturaExtra : 0),
      cy,
      camApi.larguraCss,
      camApi.alturaCss,
    );
    return { x: tela.x, y: tela.y, lx: tela.x, ly: tela.y };
  }

  function alvoVisualUnidade(u) {
    const x = Number.isFinite(u?.fx) ? u.fx : u.x;
    const y = Number.isFinite(u?.fy) ? u.fy : u.y;
    return { x, y };
  }

  function snapVisual(estado) {
    if (!estado?.unidades) return;
    for (const u of estado.unidades) {
      if (!u?.id || !u.viva) continue;
      if (travas.has(u.id)) continue;
      const alvo = alvoVisualUnidade(u);
      const v = garantirVisual(u.id, alvo.x, alvo.y);
      v.x = alvo.x;
      v.y = alvo.y;
      v.escala = 1;
      // Espelha o 2D: ocultaAteCena → 0; senão restaura 1 (ex.: a1/a2 no estágio 3
      // após terem ficado alpha 0 no estágio 2 com os mesmos ids).
      // Mortas ficam de fora — senão o snap do NIVEL_SUBIU “ressuscita” o sprite.
      v.alpha = u.ocultaAteCena ? 0 : 1;
      // Não copiar u.sprite → v.sprite: v.sprite é só override cinemático.
      // Copiar trava o billboard na frente e anula o conjunto direcional.
    }
  }

  function sincronizarComEstado(estado) {
    snapVisual(estado);
  }

  function atualizarLerp(estado) {
    if (!estado?.unidades) return;
    for (const u of estado.unidades) {
      if (!u?.id || !u.viva) continue;
      if (travas.has(u.id)) continue;
      const alvo = alvoVisualUnidade(u);
      const v = garantirVisual(u.id, alvo.x, alvo.y);
      v.x = lerp(v.x, alvo.x, LERP_MOVIMENTO);
      v.y = lerp(v.y, alvo.y, LERP_MOVIMENTO);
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
    garantirVisual(id, 0, 0).escala = escala;
  }

  function definirAlphaUnidade(id, alpha) {
    garantirVisual(id, 0, 0).alpha = alpha;
  }

  function definirSpriteVisual(id, url) {
    garantirVisual(id, 0, 0).sprite = url;
  }

  function definirOffsetVisual(id, offsetY) {
    garantirVisual(id, 0, 0).offsetY = offsetY;
  }

  function definirRotacaoUnidade(id, radianos) {
    garantirVisual(id, 0, 0).rotacao = radianos;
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

  function definirPropCena(id, estado) {
    billboards.definirProp(id, estado, (x, y) => alturaEm(x, y));
  }

  function limparPropsCena() {
    // props limpos via definir null individualmente; no-op pool
  }

  function definirPortal(est) {
    portal.definir(est);
  }

  function adicionarEfeito(efeito) {
    efeitos.adicionar(efeito);
  }

  function limparEfeitos() {
    efeitos.limpar();
  }

  function tremer(amplitude, duracao) {
    tremorAmp = amplitude;
    tremorRestante = duracao;
    tremorInicio = performance.now();
  }

  function sincronizarCena(estado, vista, agora) {
    const ids = new Set();
    for (const u of estado.unidades || []) {
      if (!u?.viva && u?.id) {
        // mortos: ainda podem estar sumindo via alpha
      }
      if (!u?.id) continue;
      ids.add(u.id);
      const v = garantirVisual(u.id, u.x, u.y);
      // Morta sem trava de fade: mantém invisível (não reaparece após level-up)
      if (!u.viva && !travas.has(u.id)) {
        billboards.atualizarUnidade(
          u.id,
          v.x,
          v.y,
          alturaEm(v.x, v.y),
          { ...v, alpha: 0, visivel: false },
          u.sprite,
        );
        billboards.atualizarBarraHp(
          u.id,
          u.hp,
          u.hpMax,
          v.x,
          v.y,
          alturaEm(v.x, v.y),
          false,
          u.equipe,
        );
        continue;
      }
      // ocultaAteCena: nunca desenha (revelarPeca limpa a flag antes do fade-in)
      if (u.ocultaAteCena) {
        billboards.atualizarUnidade(
          u.id,
          v.x,
          v.y,
          alturaEm(v.x, v.y),
          { ...v, alpha: 0, visivel: false },
          u.sprite,
        );
        billboards.atualizarBarraHp(
          u.id,
          u.hp,
          u.hpMax,
          v.x,
          v.y,
          alturaEm(v.x, v.y),
          false,
          u.equipe,
        );
        continue;
      }
      if (u.estrutura) {
        billboards.atualizarUnidade(
          u.id,
          v.x,
          v.y,
          alturaEm(v.x, v.y),
          { ...v, alpha: 0, visivel: false },
          null,
        );
        const mostrarHpEstrutura =
          !vista.ocultarBarrasCombate &&
          u.viva &&
          (v.alpha ?? 1) > 0.2 &&
          !u.ocultaAteCena &&
          deveMostrarHpEstrutura(u);
        // Na base da paliçada (não no topo do muro)
        billboards.atualizarBarraHp(
          u.id,
          u.hp,
          u.hpMax,
          v.x,
          v.y,
          alturaEm(v.x, v.y),
          mostrarHpEstrutura,
          u.equipe,
        );
        continue;
      }
      const fantasma =
        vista.arrasteVisual?.unidade?.id === u.id
          ? false
          : vista.selecionadaId === u.id;
      const grupo = u.estrutura ? [] : listarGrupoDaUnidade(estado, u);
      const usarFilaLivre = Boolean(estado.exploracao);
      const slot =
        !usarFilaLivre && grupo.length > 1
          ? offsetSlotGrupo(indiceNoGrupo(estado, u), grupo.length)
          : { dx: 0, dy: 0 };
      const px = v.x + slot.dx;
      const py = v.y + slot.dy;
      const facingMundo = obterFacingUnidade(u);
      const facingVisual = facingRelativoCamera(facingMundo, camApi.yaw);
      // Override cinemático só quando diferente do sprite lógico da unidade.
      const poseCinematica =
        typeof v.sprite === "string" &&
        v.sprite &&
        v.sprite !== u.sprite;
      const resolvido = poseCinematica
        ? { url: v.sprite, flipX: false }
        : resolverSpriteDaUnidade(u, facingVisual);
      const escalaExpl =
        (v.escala ?? 1) *
        (estado.exploracao ? ESCALA_UNIDADE_EXPLORACAO : 1);
      const visuDir = {
        ...v,
        escala: escalaExpl,
        sprite: resolvido.url,
        flipX: Boolean(resolvido.flipX),
        jaAgida:
          u.viva &&
          estado.fase === u.equipe &&
          grupoEstaAgido(estado, u),
      };
      billboards.atualizarUnidade(
        u.id,
        px,
        py,
        alturaEm(px, py),
        visuDir,
        resolvido.url || u.sprite,
      );
      const mostrarHp =
        !vista.ocultarBarrasCombate &&
        (v.alpha ?? 1) > 0.2 &&
        !u.ocultaAteCena &&
        (u.equipe === "jogador" ||
          u.equipe === "aliado" ||
          u.equipe === "inimigo");
      billboards.atualizarBarraHp(
        u.id,
        u.hp,
        u.hpMax,
        px,
        py,
        alturaEm(px, py),
        mostrarHp,
        u.equipe,
      );
    }

    // Ghost de arraste
    if (vista.arrasteVisual?.unidade) {
      const u = vista.arrasteVisual.unidade;
      const tela = { x: vista.arrasteVisual.lx, y: vista.arrasteVisual.ly };
      // mantém sprite na célula de destino se houver
      if (vista.destinoGhost) {
        const v = garantirVisual(`ghost-${u.id}`, vista.destinoGhost.x, vista.destinoGhost.y);
        billboards.atualizarUnidade(
          `ghost-${u.id}`,
          vista.destinoGhost.x,
          vista.destinoGhost.y,
          alturaEm(vista.destinoGhost.x, vista.destinoGhost.y),
          { escala: 1, alpha: 0.45, sprite: u.sprite },
          u.sprite,
        );
        ids.add(`ghost-${u.id}`);
      }
    }

    itensBrilhoAtivos = [];
    for (const item of estado.itensChao || []) {
      if (item.coletado || item.ocultoCena) continue;
      const def = obterDefItem(item.tipo);
      const url = item.sprite || def?.sprite || obterSpriteItem(item.tipo);
      if (!url) continue;
      const id = item.id;
      ids.add(`item:${id}`);
      const pulso = 0.035 * Math.sin(agora * 0.0045 + item.x);
      billboards.atualizarItem(
        id,
        url,
        item.x,
        item.y,
        alturaEm(item.x, item.y),
        {
          escala: 0.92 + pulso,
          alpha: 1,
          offsetY: pulso * 28,
          altura: def?.brilhoChao ? 0.88 : 0.72,
        },
      );
      if (def?.brilhoChao) {
        itensBrilhoAtivos.push({ id, x: item.x, y: item.y });
      }
    }

    billboards.sincronizarPresenca(ids);
  }

  function corCirculoHover(equipe) {
    if (equipe === "jogador") return 0x7ec8f0;
    if (equipe === "aliado") return 0xd4b84a;
    return 0xf09090;
  }

  function desenharDestaques(vista, estado, agora) {
    destaques.reset();
    const h = (x, y) => alturaEm(x, y);

    /** @type {{ x: number, y: number } | null} */
    let tileSelecao = null;
    if (vista.selecionadaId && estado?.unidades) {
      const sel = estado.unidades.find(
        (n) => n.id === vista.selecionadaId && n.viva,
      );
      if (sel && !sel.estrutura) {
        tileSelecao = { x: sel.x | 0, y: sel.y | 0 };
      }
    }

    destaques.pintarVista(vista, h, agora, tileSelecao);
    destaques.pintarCaminho(vista.caminho, h);

    const hoverId = vista.unidadeHoverId;
    if (hoverId && estado?.unidades) {
      const u = estado.unidades.find((n) => n.id === hoverId && n.viva);
      if (u && !u.estrutura) {
        const v = garantirVisual(u.id, u.x, u.y);
        const grupo = listarGrupoDaUnidade(estado, u);
        const usarFilaLivre = Boolean(estado.exploracao);
        const slot =
          !usarFilaLivre && grupo.length > 1
            ? offsetSlotGrupo(indiceNoGrupo(estado, u), grupo.length)
            : { dx: 0, dy: 0 };
        const pulso = 0.5 + Math.sin(agora * 0.008) * 0.5;
        destaques.pintarCirculoPe(
          v.x + slot.dx,
          v.y + slot.dy,
          corCirculoHover(u.equipe),
          0.38 + pulso * 0.22,
          h,
          pulso,
        );
      }
    }

    if (vista.idsDestaqueSeparar?.size && estado?.unidades) {
      const tilesSep = new Set();
      for (const id of vista.idsDestaqueSeparar) {
        const u = estado.unidades.find((n) => n.id === id && n.viva);
        if (!u) continue;
        tilesSep.add(`${u.x | 0},${u.y | 0}`);
      }
      destaques.pintarTiles(tilesSep, 0x64f0c0, 0.28, h);
    }
  }

  function desenhar(estado, vista = {}) {
    if (!estado?.mapa) return;
    const agora = performance.now();
    const dt = Math.min(48, agora - ultimoFrame);
    ultimoFrame = agora;

    if (mapaAtual !== estado.mapa) {
      organizar(estado.mapa);
    }

    tickCamera(agora);
    atualizarLerp(estado);
    portal.tick(dt, agora);
    miniPortais.tick(agora);
    efeitos.tick(agora, (x, y) => alturaEm(x, y));

    if (tremorRestante > 0) {
      tremorRestante -= dt;
      const amp = tremorAmp * Math.max(0, tremorRestante / 400);
      camApi.aplicarTremor(amp, agora, tremorInicio);
    } else if (!enquadroTween && !yawTween && !projTween) {
      camApi.atualizarPose();
    }

    sincronizarCena(estado, vista, agora);
    brilhoItens.atualizar(dt, agora, (x, y) => alturaEm(x, y), itensBrilhoAtivos);
    desenharDestaques(vista, estado, agora);

    /** @type {{ x: number, y: number, z: number }[]} */
    const unidadesParaOclusao = [];
    for (const u of estado.unidades || []) {
      if (!u?.viva || u.estrutura || u.ocultaAteCena) continue;
      const v = visual.get(u.id);
      if (!v || (v.alpha ?? 1) <= 0.2) continue;
      const h = alturaEm(v.x, v.y);
      // Centro do peito aprox. — teste de oclusão câmera→entidade
      unidadesParaOclusao.push({
        x: v.x + 0.5,
        y: h + 0.55,
        z: v.y + 0.5,
      });
    }
    terreno.atualizar(agora * 0.001, camApi.camera, unidadesParaOclusao);
    renderer.render(cena, camApi.camera);
  }

  function dispose() {
    cancelarTweens(false);
    if (yawTween) {
      yawTween.resolver(false);
      yawTween = null;
    }
    if (projTween) {
      projTween.resolver(false);
      projTween = null;
    }
    terreno.limpar();
    billboards.limpar();
    brilhoItens.limpar();
    destaques.limpar();
    portal.limpar();
    miniPortais.limpar();
    efeitos.limpar();
    renderer.dispose();
  }

  return {
    modo: "3d",
    canvas,
    dispose,
    organizar,
    reconstruirTerreno,
    pan,
    panTeclado,
    seguirUnidade,
    orbitar,
    panPara,
    focarSuave,
    enquadrarSuave,
    cancelarFocoCamera,
    definirZoomSuave,
    cancelarZoomSuave,
    definirYaw,
    definirYawSuave,
    definirProjecao,
    definirProjecaoSuave,
    definirCamadaCamera,
    definirCamadaCameraSuave,
    definirMiniPortais,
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
      return camApi.tamanhoCelula;
    },
    get zoom() {
      return camApi.zoom;
    },
    get yaw() {
      return camApi.yaw;
    },
    get camera() {
      return { x: camApi.focoX, y: camApi.focoY };
    },
  };
}
