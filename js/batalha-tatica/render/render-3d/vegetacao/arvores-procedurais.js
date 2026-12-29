import * as THREE from "three";
import { criarTexturaCasca } from "./atlas-vegetacao.js";
import {
  cozinharArquetiposSelva,
  sortearTipoSelva,
  TIPO_ARBUSTO,
} from "./arquetipos-selva.js";

/** Cache de arquétipos por sessão (malhas pesadas). */
let cacheArquetipos = null;
/** Bumpe ao mudar presets de árvore (invalida cache em hot reload). */
const VER_ARQUETIPO = 9;
let cacheVer = -1;
/** @type {THREE.CanvasTexture | null} */
let cacheCasca = null;

function obterTexturaCasca() {
  if (!cacheCasca) cacheCasca = criarTexturaCasca();
  return cacheCasca;
}

/** Opacidade quando a árvore tapa a visão câmera→entidade. */
const OPACIDADE_OCLUSAO = 0.24;
/** Raio da copa no teste de oclusão (× escala). */
const RAIO_OCLUSAO = 0.9;
/** Trecho do segmento câmera→unidade onde a árvore conta (0=câmera, 1=unidade). */
const T_MIN = 0.06;
const T_MAX = 0.94;
/** Suavização do fade por frame. */
const LERP_FADE = 0.28;

function obterArquetipos() {
  if (!cacheArquetipos || cacheVer !== VER_ARQUETIPO) {
    limparCacheArquetipos();
    cacheArquetipos = cozinharArquetiposSelva();
    cacheVer = VER_ARQUETIPO;
  }
  return cacheArquetipos;
}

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
 * Multiplica alfa do material por atributo por-instância.
 * @param {THREE.Material} mat
 */
function aplicarOpacidadePorInstancia(mat) {
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
attribute float instanciaOpacidade;
varying float vInstanciaOpacidade;`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
vInstanciaOpacidade = instanciaOpacidade;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
varying float vInstanciaOpacidade;`,
      )
      .replace(
        "#include <alphamap_fragment>",
        `#include <alphamap_fragment>
diffuseColor.a *= vInstanciaOpacidade;`,
      );
  };
  mat.customProgramCacheKey = () => "arvore-opacidade-instancia-v1";
}

/**
 * Monta árvores procedurais de selva (casca + folhagem instanciadas por arquétipo).
 * @param {THREE.Group} grupo
 * @param {{ x: number, z: number, hTile: number, escala: number, yaw: number, tipo?: number, tileX?: number, tileY?: number }[]} lista
 * @param {{ textura: THREE.Texture }} atlas
 * @param {THREE.Object3D[]} disposaveis
 * @returns {{ atualizarFade: (unidades: { x: number, y?: number, z: number }[], camera?: THREE.Camera | null) => void }}
 */
export function montarArvoresProcedurais(grupo, lista, atlas, disposaveis) {
  if (!lista.length) {
    return { atualizarFade: () => {} };
  }

  const arquetipos = obterArquetipos();
  const nTipos = arquetipos.length;

  /** @type {typeof lista[]} */
  const porTipo = Array.from({ length: nTipos }, () => []);
  for (let i = 0; i < lista.length; i++) {
    const a = lista[i];
    let tipo = a.tipo;
    if (tipo == null || tipo < 0 || tipo >= nTipos) {
      const tx = a.tileX ?? Math.floor(a.x);
      const ty = a.tileY ?? Math.floor(a.z);
      tipo = sortearTipoSelva(hash01(tx, ty, (i * 917) ^ 0x5e1fa));
    }
    porTipo[tipo].push(a);
  }

  const texCasca = obterTexturaCasca();
  const matCasca = new THREE.MeshLambertMaterial({
    map: texCasca,
    color: 0xb89a78,
    vertexColors: true,
    flatShading: true,
    transparent: true,
    depthWrite: true,
  });
  const matFolha = new THREE.MeshLambertMaterial({
    map: atlas.textura,
    color: 0xb8e088,
    vertexColors: true,
    alphaTest: 0.28,
    transparent: true,
    depthWrite: true,
    side: THREE.DoubleSide,
  });
  aplicarOpacidadePorInstancia(matCasca);
  aplicarOpacidadePorInstancia(matFolha);
  disposaveis.push({ material: matCasca });
  disposaveis.push({ material: matFolha });

  const dummy = new THREE.Object3D();
  const raiz = new THREE.Group();
  raiz.name = "arvores-selva";

  /** @type {{ xs: Float32Array, zs: Float32Array, esc: Float32Array, opac: Float32Array, attrs: THREE.InstancedBufferAttribute[] }[]} */
  const lotesFade = [];

  for (let t = 0; t < nTipos; t++) {
    const itens = porTipo[t];
    if (!itens.length) continue;
    const { casca, folha } = arquetipos[t];
    const n = itens.length;
    const xs = new Float32Array(n);
    const zs = new Float32Array(n);
    const esc = new Float32Array(n);
    const opac = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      xs[i] = itens[i].x;
      zs[i] = itens[i].z;
      esc[i] = itens[i].escala;
      opac[i] = 1;
    }
    // casca e folha compartilham o mesmo buffer de opacidade
    const attrCasca = new THREE.InstancedBufferAttribute(opac, 1);
    attrCasca.setUsage(THREE.DynamicDrawUsage);
    const attrFolha = new THREE.InstancedBufferAttribute(opac, 1);
    attrFolha.setUsage(THREE.DynamicDrawUsage);
    const attrs = [attrCasca, attrFolha];

    /**
     * @param {THREE.BufferGeometry} geoSrc
     * @param {THREE.Material} mat
     * @param {string} nome
     * @param {THREE.InstancedBufferAttribute} attr
     * @param {number} [renderOrder]
     */
    const criarLote = (geoSrc, mat, nome, attr, renderOrder) => {
      if (!geoSrc.getAttribute("position")) return null;
      const geo = geoSrc.clone();
      geo.setAttribute("instanciaOpacidade", attr);

      const mesh = new THREE.InstancedMesh(geo, mat, n);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.name = nome;
      // InstancedMesh culla pela esfera local da geo (origem) — some o lote
      // inteiro quando a câmera aponta longe do (0,0). Mantém sempre visível.
      mesh.frustumCulled = false;
      if (renderOrder != null) mesh.renderOrder = renderOrder;

      for (let i = 0; i < n; i++) {
        const a = itens[i];
        dummy.position.set(a.x, a.hTile, a.z);
        dummy.scale.set(a.escala, a.escala, a.escala);
        dummy.rotation.set(0, a.yaw, 0);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
      raiz.add(mesh);
      disposaveis.push(mesh);
      return mesh;
    };

    const meshCasca = criarLote(casca, matCasca, `arvores-casca-${t}`, attrCasca);
    const meshFolha = criarLote(folha, matFolha, `arvores-folha-${t}`, attrFolha, 2);
    // Moitas densas: sem receber sombra (auto-sombra + AO = preto); ainda projetam no chão.
    if (t === TIPO_ARBUSTO) {
      if (meshCasca) meshCasca.receiveShadow = false;
      if (meshFolha) meshFolha.receiveShadow = false;
    }
    lotesFade.push({ xs, zs, esc, opac, attrs });
  }

  grupo.add(raiz);
  disposaveis.push(raiz);

  /**
   * Só árvores no caminho óptico câmera → entidade (não “sob a unidade”).
   * @param {{ x: number, y?: number, z: number }[]} unidades
   * @param {THREE.Camera | null | undefined} camera
   */
  function atualizarFade(unidades, camera) {
    const listaU = unidades || [];
    const cam = camera?.position;
    const temCam = Boolean(cam);
    const cx = cam?.x ?? 0;
    const cy = cam?.y ?? 0;
    const cz = cam?.z ?? 0;

    for (const lote of lotesFade) {
      let mudou = false;
      for (let i = 0; i < lote.xs.length; i++) {
        const tx = lote.xs[i];
        const tz = lote.zs[i];
        const r = RAIO_OCLUSAO * lote.esc[i];
        const r2 = r * r;
        let alvo = 1;

        if (temCam && listaU.length) {
          for (let u = 0; u < listaU.length; u++) {
            const ux = listaU[u].x;
            const uy = listaU[u].y ?? 0.55;
            const uz = listaU[u].z;
            const vx = ux - cx;
            const vy = uy - cy;
            const vz = uz - cz;
            const len2 = vx * vx + vy * vy + vz * vz;
            if (len2 < 1e-4) continue;

            const wx = tx - cx;
            const wy = 0.55 * lote.esc[i] - cy; // meio da copa aprox.
            const wz = tz - cz;
            const t = (wx * vx + wy * vy + wz * vz) / len2;
            if (t < T_MIN || t > T_MAX) continue;

            // Distância ao segmento câmera→unidade (ponto mais próximo).
            const px = cx + vx * t - tx;
            const py = cy + vy * t - (0.55 * lote.esc[i]);
            const pz = cz + vz * t - tz;
            // Peso no XZ (copa larga) + leve Y.
            const d2 = px * px * 1.15 + py * py * 0.35 + pz * pz * 1.15;
            if (d2 <= r2) {
              alvo = OPACIDADE_OCLUSAO;
              break;
            }
          }
        }

        const atual = lote.opac[i];
        const prox = atual + (alvo - atual) * LERP_FADE;
        const next = Math.abs(prox - alvo) < 0.012 ? alvo : prox;
        if (next !== atual) {
          lote.opac[i] = next;
          mudou = true;
        }
      }
      if (!mudou) continue;
      for (const attr of lote.attrs) {
        attr.needsUpdate = true;
      }
    }
  }

  return { atualizarFade };
}

/**
 * Libera cache de arquétipos (ex.: hot reload).
 */
export function limparCacheArquetipos() {
  if (!cacheArquetipos) return;
  for (const a of cacheArquetipos) {
    a.casca?.dispose?.();
    a.folha?.dispose?.();
  }
  cacheArquetipos = null;
  cacheVer = -1;
}
