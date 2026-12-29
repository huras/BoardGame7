import * as THREE from "three";
import { TAMANHO_TILE } from "../coordenadas.js";
import { TILE_GRAMA, criarAtlasVegetacao } from "./atlas-vegetacao.js";
import {
  FRAG_CARD,
  FRAG_LAMINA,
  VERT_CARD,
  VERT_LAMINA,
} from "./shaders-grama.js";

const CAP_LAMINAS = 22000;
const CAP_CARDS = 8000;

/**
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
 * Geometria de lâmina: faixa vertical com K segmentos (Y = 0..1, X = -0.5..0.5).
 * @param {number} segmentos
 */
function geoLamina(segmentos = 2) {
  const verts = [];
  const indices = [];
  for (let i = 0; i <= segmentos; i++) {
    const t = i / segmentos;
    verts.push(-0.5, t, 0, 0.5, t, 0);
  }
  for (let i = 0; i < segmentos; i++) {
    const a = i * 2;
    indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(verts, 3));
  geo.setIndex(indices);
  return geo;
}

/**
 * Sistema de grama no chão (lâminas perto + cards longe).
 */
export function criarGramaChao() {
  /** @type {THREE.Group | null} */
  let grupo = null;
  /** @type {THREE.Mesh | null} */
  let meshLaminas = null;
  /** @type {THREE.Mesh | null} */
  let meshCards = null;
  /** @type {THREE.ShaderMaterial | null} */
  let matLaminas = null;
  /** @type {THREE.ShaderMaterial | null} */
  let matCards = null;
  /** @type {ReturnType<typeof criarAtlasVegetacao> | null} */
  let atlas = null;
  const tempoRef = { value: 0 };
  const ventoRef = { value: new THREE.Vector2(0.55, 0.25) };
  const camPosRef = { value: new THREE.Vector3() };

  function garantirAtlas() {
    if (!atlas) atlas = criarAtlasVegetacao();
    return atlas;
  }

  function limpar() {
    if (grupo) {
      grupo.parent?.remove(grupo);
      grupo = null;
    }
    meshLaminas?.geometry?.dispose?.();
    meshCards?.geometry?.dispose?.();
    matLaminas?.dispose?.();
    matCards?.dispose?.();
    meshLaminas = null;
    meshCards = null;
    matLaminas = null;
    matCards = null;
  }

  /**
   * @param {THREE.Group} pai
   * @param {object} mapa
   * @param {(x: number, y: number) => string} resolverTerreno
   * @param {(x: number, y: number) => number} alturaTopo
   * @param {(x: number, y: number, colunas: number, linhas: number) => number} distanciaAoMapa
   */
  function montar(pai, mapa, resolverTerreno, alturaTopo, distanciaAoMapa) {
    limpar();
    const atl = garantirAtlas();
    grupo = new THREE.Group();
    grupo.name = "grama-chao";

    const seed = mapa.seed ?? 1;
    const pad = 6;
    const x0 = -pad;
    const y0 = -pad;
    const x1 = mapa.colunas + pad;
    const y1 = mapa.linhas + pad;

    /** @type {{ px: number, py: number, pz: number, h: number, w: number, tom: number, yaw: number }[]} */
    const laminas = [];
    /** @type {{ px: number, py: number, pz: number, escY: number, escX: number, tom: number, yaw: number }[]} */
    const cards = [];

    const idsGrama = new Set(["plano", "floresta", "colina"]);

    for (let ty = y0; ty < y1; ty++) {
      for (let tx = x0; tx < x1; tx++) {
        const id = resolverTerreno(tx, ty);
        if (!idsGrama.has(id)) continue;
        if (
          id === "agua" ||
          id === "muro" ||
          id === "forte" ||
          id === "fogueira" ||
          id === "fazenda" ||
          id === "depositoMadeira"
        ) {
          continue;
        }

        const dist = distanciaAoMapa(tx, ty, mapa.colunas, mapa.linhas);
        const hTile = alturaTopo(tx, ty);
        const baseX = (tx + 0.5) * TAMANHO_TILE;
        const baseZ = (ty + 0.5) * TAMANHO_TILE;
        const tall = id === "floresta";
        const colina = id === "colina";

        // Perto: lâminas densas (área jogável + anel próximo)
        if (dist <= 2.5) {
          // Colina: pouca grama — o mound facetado PS1 precisa aparecer
          let dens = tall ? 90 : colina ? 14 : 75;
          dens = Math.min(dens, Math.floor(CAP_LAMINAS / Math.max(1, (x1 - x0) * (y1 - y0) * 0.35)));
          for (let i = 0; i < dens && laminas.length < CAP_LAMINAS; i++) {
            const ox = (hash01(tx, ty, seed ^ (i * 97 + 11)) - 0.5) * 0.92;
            const oz = (hash01(tx, ty, seed ^ (i * 191 + 29)) - 0.5) * 0.92;
            const hBase = tall
              ? 0.11 + hash01(tx, ty, seed ^ (i * 313)) * 0.08
              : colina
                ? 0.03 + hash01(tx, ty, seed ^ (i * 313)) * 0.03
                : 0.05 + hash01(tx, ty, seed ^ (i * 313)) * 0.05;
            const px = baseX + ox;
            const pz = baseZ + oz;
            // Vizinho pode empurrar lâmina pra cima do galpão
            if (
              resolverTerreno(
                Math.floor(px / TAMANHO_TILE),
                Math.floor(pz / TAMANHO_TILE),
              ) === "depositoMadeira"
            ) {
              continue;
            }
            laminas.push({
              px,
              py: hTile,
              pz,
              h: hBase,
              w: 0.038 + hash01(tx, ty, seed ^ (i * 419)) * 0.035,
              tom: hash01(tx, ty, seed ^ (i * 521)),
              yaw: hash01(tx, ty, seed ^ (i * 617)) * Math.PI * 2,
            });
          }
        } else {
          // Longe: cards de touceira
          let qtd = tall ? 7 : colina ? 1 : 5;
          if (dist > 5) qtd = Math.max(1, Math.floor(qtd * 0.5));
          for (let i = 0; i < qtd && cards.length < CAP_CARDS; i++) {
            const ox = (hash01(tx, ty, seed ^ (i * 71 + 3)) - 0.5) * 0.7;
            const oz = (hash01(tx, ty, seed ^ (i * 131 + 7)) - 0.5) * 0.7;
            const escY = tall
              ? 0.18 + hash01(tx, ty, seed ^ (i * 211)) * 0.1
              : 0.12 + hash01(tx, ty, seed ^ (i * 211)) * 0.07;
            const px = baseX + ox;
            const pz = baseZ + oz;
            if (
              resolverTerreno(
                Math.floor(px / TAMANHO_TILE),
                Math.floor(pz / TAMANHO_TILE),
              ) === "depositoMadeira"
            ) {
              continue;
            }
            cards.push({
              px,
              py: hTile,
              pz,
              escY,
              escX: escY * (0.85 + hash01(tx, ty, seed ^ (i * 307)) * 0.4),
              tom: hash01(tx, ty, seed ^ (i * 401)),
              yaw: hash01(tx, ty, seed ^ (i * 503)) * Math.PI * 2,
            });
          }
        }
      }
    }

    // Também cards esparsos no jogável para volume extra
    for (let ty = 0; ty < mapa.linhas; ty++) {
      for (let tx = 0; tx < mapa.colunas; tx++) {
        const id = resolverTerreno(tx, ty);
        if (id !== "plano" && id !== "floresta") continue;
        if (cards.length >= CAP_CARDS) break;
        const n = hash01(tx, ty, seed ^ 0xc1ad);
        if (n > 0.22) continue;
        const hTile = alturaTopo(tx, ty);
        const tall = id === "floresta";
        const escY = tall ? 0.14 : 0.1;
        const px =
          (tx + 0.5 + (hash01(tx, ty, seed ^ 9) - 0.5) * 0.5) * TAMANHO_TILE;
        const pz =
          (ty + 0.5 + (hash01(tx, ty, seed ^ 13) - 0.5) * 0.5) * TAMANHO_TILE;
        if (
          resolverTerreno(
            Math.floor(px / TAMANHO_TILE),
            Math.floor(pz / TAMANHO_TILE),
          ) === "depositoMadeira"
        ) {
          continue;
        }
        cards.push({
          px,
          py: hTile,
          pz,
          escY: escY + n * 0.05,
          escX: escY * 1.35,
          tom: n,
          yaw: n * Math.PI * 2,
        });
      }
    }

    if (laminas.length) {
      matLaminas = new THREE.ShaderMaterial({
        uniforms: {
          uTempo: tempoRef,
          uVento: ventoRef,
        },
        vertexShader: VERT_LAMINA,
        fragmentShader: FRAG_LAMINA,
        side: THREE.DoubleSide,
        depthWrite: true,
        toneMapped: false,
      });
      const geoBase = geoLamina(2);
      const geo = new THREE.InstancedBufferGeometry();
      geo.setIndex(geoBase.index);
      geo.setAttribute("position", geoBase.getAttribute("position"));
      const n = laminas.length;
      geo.instanceCount = n;
      const posArr = new Float32Array(n * 3);
      const dadosArr = new Float32Array(n * 4);
      for (let i = 0; i < n; i++) {
        const L = laminas[i];
        posArr[i * 3] = L.px;
        posArr[i * 3 + 1] = L.py;
        posArr[i * 3 + 2] = L.pz;
        dadosArr[i * 4] = L.h;
        dadosArr[i * 4 + 1] = L.w;
        dadosArr[i * 4 + 2] = L.tom;
        dadosArr[i * 4 + 3] = L.yaw;
      }
      geo.setAttribute(
        "instanciaPos",
        new THREE.InstancedBufferAttribute(posArr, 3),
      );
      geo.setAttribute(
        "instanciaDados",
        new THREE.InstancedBufferAttribute(dadosArr, 4),
      );
      meshLaminas = new THREE.Mesh(geo, matLaminas);
      meshLaminas.frustumCulled = false;
      meshLaminas.castShadow = false;
      meshLaminas.receiveShadow = false;
      meshLaminas.name = "grama-laminas";
      grupo.add(meshLaminas);
    }

    if (cards.length) {
      const uvG = atl.uvTile(TILE_GRAMA);
      matCards = new THREE.ShaderMaterial({
        uniforms: {
          uTempo: tempoRef,
          uVento: ventoRef,
          uCameraPos: camPosRef,
          uAtlas: { value: atl.textura },
        },
        vertexShader: VERT_CARD,
        fragmentShader: FRAG_CARD,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
      });
      const geoBase = new THREE.PlaneGeometry(1, 1);
      const geo = new THREE.InstancedBufferGeometry();
      geo.setIndex(geoBase.index);
      geo.setAttribute("position", geoBase.getAttribute("position"));
      geo.setAttribute("uv", geoBase.getAttribute("uv"));
      const n = cards.length;
      geo.instanceCount = n;
      const posArr = new Float32Array(n * 3);
      const dadosArr = new Float32Array(n * 4);
      const uvArr = new Float32Array(n * 4);
      for (let i = 0; i < n; i++) {
        const C = cards[i];
        posArr[i * 3] = C.px;
        posArr[i * 3 + 1] = C.py;
        posArr[i * 3 + 2] = C.pz;
        dadosArr[i * 4] = C.escY;
        dadosArr[i * 4 + 1] = C.escX;
        dadosArr[i * 4 + 2] = C.tom;
        dadosArr[i * 4 + 3] = C.yaw;
        uvArr[i * 4] = uvG.u0;
        uvArr[i * 4 + 1] = uvG.v0;
        uvArr[i * 4 + 2] = uvG.u1;
        uvArr[i * 4 + 3] = uvG.v1;
      }
      geo.setAttribute(
        "instanciaPos",
        new THREE.InstancedBufferAttribute(posArr, 3),
      );
      geo.setAttribute(
        "instanciaDados",
        new THREE.InstancedBufferAttribute(dadosArr, 4),
      );
      geo.setAttribute(
        "instanciaUv",
        new THREE.InstancedBufferAttribute(uvArr, 4),
      );
      meshCards = new THREE.Mesh(geo, matCards);
      meshCards.frustumCulled = false;
      meshCards.castShadow = false;
      meshCards.receiveShadow = true;
      meshCards.name = "grama-cards";
      meshCards.renderOrder = 1;
      grupo.add(meshCards);
    }

    pai.add(grupo);
  }

  /**
   * @param {number} tempoSeg
   * @param {THREE.Camera} [camera]
   */
  function atualizar(tempoSeg, camera) {
    tempoRef.value = tempoSeg;
    if (camera) {
      camPosRef.value.copy(camera.position);
    }
  }

  function obterAtlas() {
    return garantirAtlas();
  }

  return { montar, limpar, atualizar, obterAtlas };
}
