import * as THREE from "three";
import {
  ehContinuacaoDeBorda,
  terrenoExteriorEm,
} from "../../dados/mapa-exterior.js";
import { MARGEM_MAPA_VISUAL_MIN } from "../../params.js";
import { criarAguaAnime } from "./agua-anime.js";
import { TAMANHO_TILE } from "./coordenadas.js";
import { montarMalhaTerrenoPs1 } from "./malha-terreno-ps1.js";
import { criarGramaChao } from "./vegetacao/grama-chao.js";
import { montarArvoresProcedurais } from "./vegetacao/arvores-procedurais.js";
import {
  sortearTipoSelva,
  TIPO_ARBUSTO,
} from "./vegetacao/arquetipos-selva.js";
import { montarPalicada } from "./estruturas/palicada.js";
import { montarCabanas } from "./estruturas/cabanas.js";
import { montarFogueiras } from "./estruturas/fogueira.js";
import { montarRuinas } from "./estruturas/ruinas.js";
import { montarFazendas } from "./estruturas/fazendas.js";
import { montarDepositosMadeira } from "./estruturas/deposito-madeira.js";

const ALTURA = {
  plano: 0.12,
  /** Mesma altura do plano — senão a malha abre degrau/fresta na borda da floresta. */
  floresta: 0.12,
  colina: 0.42,
  /** Bem abaixo do chão (0.12) pra margem / penhasco e faixa de água ler. */
  agua: -0.22,
  /** Topo lógico do tile (bloqueio); visual da paliçada é mais alto. */
  muro: 0.9,
  forte: 0.12,
  fogueira: 0.12,
  fazenda: 0.12,
  depositoMadeira: 0.12,
  ruina: 0.12,
  /** Mesma altura de chão; volume visual vem da malha. */
  ruinaBloqueia: 0.12,
};

const PAD_HINTERLAND = MARGEM_MAPA_VISUAL_MIN;

/**
 * Hash 0..1 determinístico (espelha mapa-exterior).
 * @param {number} x
 * @param {number} y
 * @param {number} s
 */
function hash01(x, y, s = 0) {
  let n = (x * 374761393 + y * 668265263 + s * 982451653) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

/**
 * Distância em tiles ao retângulo jogável.
 * @param {number} x
 * @param {number} y
 * @param {number} colunas
 * @param {number} linhas
 */
function distanciaAoMapa(x, y, colunas, linhas) {
  const dx = x < 0 ? -x : x >= colunas ? x - (colunas - 1) : 0;
  const dy = y < 0 ? -y : y >= linhas ? y - (linhas - 1) : 0;
  if (dx === 0 && dy === 0) return 0;
  if (dx === 0) return dy;
  if (dy === 0) return dx;
  return Math.hypot(dx, dy);
}

/**
 * Exterior com floresta bem densa no anel perto da área jogável
 * (justifica visualmente o bloqueio de movimento).
 * @param {object} mapa
 * @param {number} x
 * @param {number} y
 * @param {number} seed
 */
function terrenoHinterland(mapa, x, y, seed) {
  const dist = distanciaAoMapa(x, y, mapa.colunas, mapa.linhas);
  const base = terrenoExteriorEm(mapa, x, y, seed);
  if (dist <= 0) return base;
  if (ehContinuacaoDeBorda(mapa, x, y)) return base;
  if (dist <= 3 && base !== "agua" && base !== "plano") {
    const n = hash01(x, y, seed ^ 0x51aced);
    if (n > 0.12) return "floresta";
  }
  if (dist <= 5 && base !== "agua" && base !== "plano") {
    const n = hash01(x, y, seed ^ 0x70ee5);
    if (n > 0.35) return "floresta";
  }
  return base;
}

/**
 * Terreno low-poly PS1 + hinterland + grama + árvores.
 */
export function criarTerreno() {
  /** @type {THREE.Group | null} */
  let raiz = null;
  /** @type {THREE.Object3D[]} */
  let disposaveis = [];
  /** @type {Map<string, number>} chave "x,y" → altura topo */
  let alturasCache = new Map();
  /** @type {object | null} */
  let mapaAtual = null;

  const grama = criarGramaChao();
  /** @type {(unidades: { x: number, z: number }[]) => void} */
  let atualizarFadeArvores = () => {};
  /** @type {(t: number) => void} */
  let atualizarAgua = () => {};
  /** @type {(t: number) => void} */
  let atualizarFogueira = () => {};

  function limpar() {
    grama.limpar();
    atualizarFadeArvores = () => {};
    atualizarAgua = () => {};
    atualizarFogueira = () => {};
    for (const o of disposaveis) {
      o.geometry?.dispose?.();
      if (o.material) {
        if (Array.isArray(o.material)) o.material.forEach((m) => m.dispose());
        else o.material.dispose?.();
      }
      o.parent?.remove(o);
    }
    disposaveis = [];
    alturasCache = new Map();
    if (raiz) {
      raiz.parent?.remove(raiz);
      raiz = null;
    }
    mapaAtual = null;
  }

  /**
   * @param {number} x
   * @param {number} y
   */
  function resolverTerreno(x, y) {
    if (!mapaAtual) return "plano";
    const dentro =
      x >= 0 && y >= 0 && x < mapaAtual.colunas && y < mapaAtual.linhas;
    if (dentro) {
      return mapaAtual.celulas[y * mapaAtual.colunas + x]?.terrenoId || "plano";
    }
    return terrenoHinterland(mapaAtual, x, y, mapaAtual.seed ?? 1);
  }

  /**
   * @param {number} x
   * @param {number} y
   */
  function alturaTopoCache(x, y) {
    const key = `${x},${y}`;
    if (alturasCache.has(key)) return alturasCache.get(key);
    return ALTURA.plano;
  }

  /**
   * Id de chão visual (muro/forte/ruína → plano).
   * @param {number} x
   * @param {number} y
   */
  function idChaoVisual(x, y) {
    const id = resolverTerreno(x, y);
    if (
      id === "muro" ||
      id === "forte" ||
      id === "fogueira" ||
      id === "fazenda" ||
      id === "depositoMadeira" ||
      id === "ruina" ||
      id === "ruinaBloqueia"
    ) {
      return "plano";
    }
    return id;
  }

  /**
   * @param {THREE.Scene} cena
   * @param {object} mapa
   */
  function montar(cena, mapa) {
    limpar();
    mapaAtual = mapa;
    raiz = new THREE.Group();
    raiz.name = "terreno";
    cena.add(raiz);

    const seed = mapa.seed ?? 1;
    const pad = PAD_HINTERLAND;
    /** @type {Set<string>} */
    const moitas = new Set(
      (mapa.moitas || []).map((m) => `${m.x},${m.y}`),
    );

    /** @type {{ x: number, z: number, hTile: number, escala: number, yaw: number, tipo: number, tileX: number, tileY: number }[]} */
    const arvores = [];
    /** @type {{ x: number, y: number }[]} */
    const tilesMuro = [];
    /** @type {{ x: number, y: number, hChao: number }[]} */
    const tilesForte = [];
    /** @type {{ x: number, y: number, hChao: number }[]} */
    const tilesFogueira = [];
    /** @type {{ x: number, y: number, hChao: number, bloqueia?: boolean }[]} */
    const tilesRuina = [];
    /** @type {{ x: number, y: number, hChao: number }[]} */
    const tilesFazenda = [];
    /** @type {{ x: number, y: number, hChao: number }[]} */
    const tilesDepositoMadeira = [];

    const x0 = -pad;
    const y0 = -pad;
    const x1 = mapa.colunas + pad;
    const y1 = mapa.linhas + pad;

    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        const dentro =
          x >= 0 && y >= 0 && x < mapa.colunas && y < mapa.linhas;
        const id = dentro
          ? mapa.celulas[y * mapa.colunas + x]?.terrenoId || "plano"
          : terrenoHinterland(mapa, x, y, seed);
        const h = ALTURA[id] ?? ALTURA.plano;
        alturasCache.set(`${x},${y}`, h);

        if (dentro && id === "muro") tilesMuro.push({ x, y });
        if (dentro && id === "forte") {
          tilesForte.push({ x, y, hChao: ALTURA.plano });
        }
        if (dentro && id === "fogueira") {
          tilesFogueira.push({ x, y, hChao: ALTURA.plano });
        }
        if (dentro && (id === "ruina" || id === "ruinaBloqueia")) {
          tilesRuina.push({
            x,
            y,
            hChao: ALTURA.plano,
            bloqueia: id === "ruinaBloqueia",
          });
        }
        if (dentro && id === "fazenda") {
          tilesFazenda.push({ x, y, hChao: ALTURA.plano });
        }
        if (dentro && id === "depositoMadeira") {
          tilesDepositoMadeira.push({ x, y, hChao: ALTURA.plano });
        }

        const dist = distanciaAoMapa(x, y, mapa.colunas, mapa.linhas);
        const nTree = hash01(x, y, seed ^ 0x7ee);
        const ehMoita = dentro && moitas.has(`${x},${y}`);
        let qtd = 0;
        const caminhoExterior =
          !dentro && ehContinuacaoDeBorda(mapa, x, y) && id === "plano";
        if (ehMoita) {
          // Touceira compacta de arbustos — esconderijo, não árvore
          qtd = 3;
        } else if (dentro && id === "floresta") {
          qtd = 1 + (nTree > 0.7 ? 1 : 0);
        } else if (!dentro && id !== "agua" && !caminhoExterior) {
          if (dist <= 2) qtd = 2 + (nTree > 0.4 ? 1 : 0) + (nTree > 0.75 ? 1 : 0);
          else if (dist <= 4) qtd = 1 + (nTree > 0.35 ? 1 : 0);
          else if (id === "floresta") qtd = 1 + (nTree > 0.55 ? 1 : 0);
        }
        for (let t = 0; t < qtd; t++) {
          const espalha = ehMoita ? 0.5 : 0.55;
          const ox = (hash01(x, y, seed ^ (t * 97)) - 0.5) * espalha;
          const oz = (hash01(x, y, seed ^ (t * 191)) - 0.5) * espalha;
          const escala = ehMoita
            ? 0.72 + hash01(x, y, seed ^ (t * 313)) * 0.28
            : 1.1 + hash01(x, y, seed ^ (t * 313)) * 0.5;
          const yaw = hash01(x, y, seed ^ (t * 419)) * Math.PI * 2;
          const borda = Math.min(1, dist / 5);
          const tipo = ehMoita
            ? TIPO_ARBUSTO
            : sortearTipoSelva(
                hash01(x, y, seed ^ (t * 701) ^ 0x5e1fa),
                borda,
              );
          arvores.push({
            x: (x + 0.5 + ox) * TAMANHO_TILE,
            z: (y + 0.5 + oz) * TAMANHO_TILE,
            hTile: h,
            escala,
            yaw,
            tipo,
            tileX: x,
            tileY: y,
          });
        }
      }
    }

    const { grupo: malha, aguaTiles } = montarMalhaTerrenoPs1({
      colunas: mapa.colunas,
      linhas: mapa.linhas,
      pad,
      seed,
      idEm: idChaoVisual,
      alturaEm: (x, y) => {
        const raw = resolverTerreno(x, y);
        if (
          raw === "muro" ||
          raw === "forte" ||
          raw === "fogueira" ||
          raw === "fazenda" ||
          raw === "depositoMadeira" ||
          raw === "ruina" ||
          raw === "ruinaBloqueia"
        ) {
          return ALTURA.plano;
        }
        const key = `${x},${y}`;
        if (alturasCache.has(key)) return alturasCache.get(key);
        return ALTURA[idChaoVisual(x, y)] ?? ALTURA.plano;
      },
      disposaveis,
    });
    raiz.add(malha);
    disposaveis.push(malha);

    const agua = criarAguaAnime({
      tiles: aguaTiles,
      idEm: idChaoVisual,
      seed,
      disposaveis,
    });
    if (agua) {
      raiz.add(agua.grupo);
      disposaveis.push(agua.grupo);
      atualizarAgua = agua.atualizar;
    } else {
      atualizarAgua = () => {};
    }

    montarPalicada(raiz, tilesMuro, resolverTerreno, seed, disposaveis);
    montarCabanas(raiz, tilesForte, seed, disposaveis);
    const fogueiraApi = montarFogueiras(raiz, tilesFogueira, seed, disposaveis);
    atualizarFogueira = fogueiraApi?.atualizar || (() => {});
    montarRuinas(raiz, tilesRuina, seed, disposaveis);
    montarFazendas(raiz, tilesFazenda, seed, disposaveis);
    montarDepositosMadeira(raiz, tilesDepositoMadeira, seed, disposaveis);

    grama.montar(
      raiz,
      mapa,
      resolverTerreno,
      alturaTopoCache,
      distanciaAoMapa,
    );
    montarArvoresInstanced(raiz, arvores);
  }

  /**
   * @param {THREE.Group} grupo
   * @param {{ x: number, z: number, hTile: number, escala: number, yaw: number, tipo: number, tileX: number, tileY: number }[]} lista
   */
  function montarArvoresInstanced(grupo, lista) {
    if (!lista.length) {
      atualizarFadeArvores = () => {};
      return;
    }
    const atlas = grama.obterAtlas();
    const api = montarArvoresProcedurais(grupo, lista, atlas, disposaveis);
    atualizarFadeArvores = api.atualizarFade;
  }

  /**
   * Altura do topo do tile para pousar unidades (inclui hinterland).
   * @param {object} mapa
   * @param {number} x
   * @param {number} y
   */
  function alturaEm(mapa, x, y) {
    if (!mapa) return ALTURA.plano;
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const key = `${ix},${iy}`;
    if (alturasCache.has(key)) return alturasCache.get(key);
    if (ix < 0 || iy < 0 || ix >= mapa.colunas || iy >= mapa.linhas) {
      const seed = mapa.seed ?? 1;
      const id = terrenoHinterland(mapa, ix, iy, seed);
      return ALTURA[id] ?? ALTURA.plano;
    }
    const cel = mapa.celulas[iy * mapa.colunas + ix];
    const id = cel?.terrenoId || "plano";
    return ALTURA[id] ?? ALTURA.plano;
  }

  /**
   * Atualiza vento / câmera da vegetação e fade de árvores que tapam entidades.
   * @param {number} tempoSegundos
   * @param {THREE.Camera} [camera]
   * @param {{ x: number, y?: number, z: number }[]} [unidadesVisiveis] posições mundo
   */
  function atualizar(tempoSegundos, camera, unidadesVisiveis) {
    grama.atualizar(tempoSegundos, camera);
    atualizarAgua(tempoSegundos);
    atualizarFogueira(tempoSegundos);
    atualizarFadeArvores(unidadesVisiveis || [], camera);
  }

  return { montar, limpar, alturaEm, atualizar };
}
