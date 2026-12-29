import * as THREE from "three";
import { TAMANHO_TILE } from "../coordenadas.js";
import {
  assinaturaTiles,
  listarArestasExternas,
} from "../../util-perimetro-tiles.js";
import { FRAG_PERIMETRO, VERT_PERIMETRO } from "./shaders-destaque.js";

const CAP_INICIAL = 512;
const Y_LIFT = 0.04;
/** Largura da faixa de glow (fração do tile). */
const LARGURA_FAIXA = 0.14;

/**
 * Perímetro brilhante da silhueta de tiles (InstancedMesh de faixas).
 * @param {THREE.Group} grupo
 * @param {{ nome: string, cor: number, opacidade: number }} cfg
 */
export function criarPerimetro(grupo, cfg) {
  let capacidade = CAP_INICIAL;

  function criarGeo(cap) {
    // Quad fino no plano XZ; uv.x atravessa a largura da faixa (halo)
    const g = new THREE.PlaneGeometry(1, LARGURA_FAIXA, 1, 1);
    g.rotateX(-Math.PI / 2);
    const aL = new THREE.InstancedBufferAttribute(new Float32Array(cap), 1);
    aL.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute("aLargura", aL);
    return g;
  }

  let geo = criarGeo(capacidade);
  const cor = new THREE.Color(cfg.cor);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uCor: { value: cor },
      uOpacidade: { value: cfg.opacidade },
      uTempo: { value: 0 },
    },
    vertexShader: VERT_PERIMETRO,
    fragmentShader: FRAG_PERIMETRO,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  });

  let mesh = new THREE.InstancedMesh(geo, mat, capacidade);
  mesh.name = cfg.nome;
  mesh.renderOrder = 4;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.count = 0;
  mesh.frustumCulled = false;
  grupo.add(mesh);

  const dummy = new THREE.Object3D();
  let assinatura = "";

  function recriar(novaCap) {
    capacidade = novaCap;
    const geoNovo = criarGeo(capacidade);
    const novo = new THREE.InstancedMesh(geoNovo, mat, capacidade);
    novo.name = cfg.nome;
    novo.renderOrder = 4;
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
   */
  function atualizar(tiles, alturaEm) {
    const sig = assinaturaTiles(tiles, cfg.nome);
    if (sig === assinatura) return;
    assinatura = sig;

    const arestas = listarArestasExternas(tiles);
    if (!arestas.length) {
      mesh.count = 0;
      return;
    }

    if (arestas.length > capacidade) {
      let nova = capacidade;
      while (nova < arestas.length) nova *= 2;
      recriar(nova);
    }

    const aL = /** @type {THREE.InstancedBufferAttribute} */ (
      mesh.geometry.getAttribute("aLargura")
    );

    for (let i = 0; i < arestas.length; i++) {
      const a = arestas[i];
      const h = alturaEm(a.x, a.y) + Y_LIFT;
      // Centro da aresta no mundo
      let cx = (a.x + 0.5) * TAMANHO_TILE;
      let cz = (a.y + 0.5) * TAMANHO_TILE;
      let yaw = 0;
      if (a.lado === "n") {
        cz = a.y * TAMANHO_TILE;
        yaw = 0;
      } else if (a.lado === "s") {
        cz = (a.y + 1) * TAMANHO_TILE;
        yaw = 0;
      } else if (a.lado === "o") {
        cx = a.x * TAMANHO_TILE;
        yaw = Math.PI / 2;
      } else {
        cx = (a.x + 1) * TAMANHO_TILE;
        yaw = Math.PI / 2;
      }

      dummy.position.set(cx, h, cz);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.set(TAMANHO_TILE, 1, 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      aL.setX(i, LARGURA_FAIXA);
    }
    mesh.count = arestas.length;
    mesh.instanceMatrix.needsUpdate = true;
    aL.needsUpdate = true;
  }

  /** @param {number} t */
  function definirTempo(t) {
    mat.uniforms.uTempo.value = t;
  }

  function ocultar() {
    mesh.count = 0;
    assinatura = "";
  }

  function prepararAquecimento() {
    dummy.position.set(0, 0.06, 0);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(TAMANHO_TILE, 1, 1);
    dummy.updateMatrix();
    mesh.setMatrixAt(0, dummy.matrix);
    const aL = mesh.geometry.getAttribute("aLargura");
    aL.setX(0, LARGURA_FAIXA);
    aL.needsUpdate = true;
    mesh.instanceMatrix.needsUpdate = true;
    mesh.count = 1;
  }

  function limpar() {
    grupo.remove(mesh);
    mesh.dispose();
    geo.dispose();
    mat.dispose();
  }

  return { atualizar, definirTempo, ocultar, limpar, prepararAquecimento };
}
