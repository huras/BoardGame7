import * as THREE from "three";
import { TAMANHO_TILE } from "../coordenadas.js";
import { assinaturaTiles } from "../../util-perimetro-tiles.js";
import { FRAG_TILE, VERT_TILE } from "./shaders-destaque.js";

const CAP_INICIAL = 256;
const Y_LIFT = 0.028;

/**
 * @param {number} cap
 */
function criarGeometria(cap) {
  const geo = new THREE.PlaneGeometry(TAMANHO_TILE * 0.96, TAMANHO_TILE * 0.96);
  geo.rotateX(-Math.PI / 2);
  const aPeso = new THREE.InstancedBufferAttribute(new Float32Array(cap), 1);
  const aModo = new THREE.InstancedBufferAttribute(new Float32Array(cap), 1);
  aPeso.setUsage(THREE.DynamicDrawUsage);
  aModo.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute("aPeso", aPeso);
  geo.setAttribute("aModo", aModo);
  return geo;
}

/**
 * Camada de tiles via InstancedMesh + shader FE.
 * @param {THREE.Group} grupo
 * @param {{ nome: string, cor: number, opacidade: number, modo: number }} cfg
 */
export function criarCamadaTiles(grupo, cfg) {
  let capacidade = CAP_INICIAL;
  let geo = criarGeometria(capacidade);

  const cor = new THREE.Color(cfg.cor);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uCor: { value: cor },
      uOpacidade: { value: cfg.opacidade },
      uTempo: { value: 0 },
    },
    vertexShader: VERT_TILE,
    fragmentShader: FRAG_TILE,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });

  let mesh = new THREE.InstancedMesh(geo, mat, capacidade);
  mesh.name = cfg.nome;
  mesh.renderOrder = 1;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.count = 0;
  mesh.frustumCulled = false;
  grupo.add(mesh);

  const dummy = new THREE.Object3D();
  let assinatura = "";
  const modoFixo = cfg.modo;

  function recriarMesh(novaCap) {
    capacidade = novaCap;
    const geoNovo = criarGeometria(capacidade);
    const novo = new THREE.InstancedMesh(geoNovo, mat, capacidade);
    novo.name = cfg.nome;
    novo.renderOrder = 1;
    novo.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    novo.frustumCulled = false;
    grupo.remove(mesh);
    mesh.dispose();
    geo.dispose();
    geo = geoNovo;
    mesh = novo;
    grupo.add(mesh);
  }

  /**
   * @param {Set<string> | null | undefined} tiles
   * @param {(x:number,y:number)=>number} alturaEm
   * @param {Map<string, number> | null} [pesos]
   * @param {string} [sufixoAssinatura]
   */
  function hashPesos(pesos) {
    if (!pesos?.size) return "0";
    let h = pesos.size >>> 0;
    for (const [k, v] of pesos) {
      for (let i = 0; i < k.length; i++) h = Math.imul(h ^ k.charCodeAt(i), 16777619) >>> 0;
      h = (h ^ ((v | 0) * 2654435761)) >>> 0;
    }
    return h.toString(16);
  }

  function atualizar(tiles, alturaEm, pesos = null, sufixoAssinatura = "") {
    const sig = `${assinaturaTiles(tiles, cfg.nome)}|${sufixoAssinatura}|${hashPesos(pesos)}`;
    if (sig === assinatura) return;
    assinatura = sig;

    if (!tiles?.size) {
      mesh.count = 0;
      return;
    }

    const n = tiles.size;
    if (n > capacidade) {
      let nova = capacidade;
      while (nova < n) nova *= 2;
      recriarMesh(nova);
    }

    const aPeso = /** @type {THREE.InstancedBufferAttribute} */ (
      mesh.geometry.getAttribute("aPeso")
    );
    const aModo = /** @type {THREE.InstancedBufferAttribute} */ (
      mesh.geometry.getAttribute("aModo")
    );

    let i = 0;
    for (const chave of tiles) {
      const [xs, ys] = String(chave).split(",");
      const x = xs | 0;
      const y = ys | 0;
      const h = alturaEm(x, y);
      dummy.position.set(
        (x + 0.5) * TAMANHO_TILE,
        h + Y_LIFT,
        (y + 0.5) * TAMANHO_TILE,
      );
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      aPeso.setX(i, pesos?.get(chave) || 1);
      aModo.setX(i, modoFixo);
      i += 1;
    }
    mesh.count = i;
    mesh.instanceMatrix.needsUpdate = true;
    aPeso.needsUpdate = true;
    aModo.needsUpdate = true;
  }

  /** @param {number} t */
  function definirTempo(t) {
    mat.uniforms.uTempo.value = t;
  }

  function ocultar() {
    mesh.count = 0;
    assinatura = "";
  }

  /** 1 instância dummy para forçar compile do programa GL. */
  function prepararAquecimento() {
    dummy.position.set(0, 0.05, 0);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    mesh.setMatrixAt(0, dummy.matrix);
    const aPeso = mesh.geometry.getAttribute("aPeso");
    const aModo = mesh.geometry.getAttribute("aModo");
    aPeso.setX(0, 1);
    aModo.setX(0, modoFixo);
    aPeso.needsUpdate = true;
    aModo.needsUpdate = true;
    mesh.instanceMatrix.needsUpdate = true;
    mesh.count = 1;
  }

  function limpar() {
    grupo.remove(mesh);
    mesh.dispose();
    geo.dispose();
    mat.dispose();
  }

  return { atualizar, definirTempo, ocultar, limpar, prepararAquecimento, mesh };
}
