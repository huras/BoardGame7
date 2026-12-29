import * as THREE from "three";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";
import { PREFIXO_MIXAMO } from "../manequim-lowpoly/retarget-mixamo.js";
import { criarMotorRosto } from "../manequim-lowpoly/expressao/motor-rosto.js";
import { criarCalcaAnime } from "./calca-anime.js";
import { suavizarNormaisCabeca } from "./normais-cabeca-anime.js";
import { criarPeitoralDourado } from "./peitoral-dourado.js";

const PASTA = "assets/fire-emblem/cat-womans/third-person-rpg/generic-anime-female";
export const ARQUIVO_CORPO_ANIME = `${PASTA}/source/female_v4.fbx`;
/** Cópia de text.png com a pele da cabeça no mesmo tom do corpo. */
const ARQUIVO_TEXTURA = `${PASTA}/textures/pele-uniforme.png`;

/** Nome do Mixamo sem prefixo, ou nulo para os controles do Blender e as pontas extras. */
function nomeMixamo(no) {
  if (!no.isBone || !PREFIXO_MIXAMO.test(no.name) || no.name.endsWith("_end")) return null;
  return no.name.replace(PREFIXO_MIXAMO, "");
}

/** O FBX vem em centímetros; o jogo usa metros. */
function escalaDoArquivo(corpo) {
  const caixa = new THREE.Box3().setFromObject(corpo, true);
  return caixa.max.y - caixa.min.y > 10 ? 0.01 : 1;
}

/** Refaz só os ossos do Mixamo, sem rotação de repouso, como as articulações do manequim. */
function montarEsqueleto(raiz, grupo, escala) {
  let quadril = null;
  raiz.traverse((no) => {
    if (!quadril && nomeMixamo(no) === "Hips") quadril = no;
  });
  if (!quadril) throw new Error("O corpo anime não usa o esqueleto do Mixamo.");

  /** @type {Record<string, THREE.Bone>} */
  const articulacoes = {};
  const posicoes = {};
  quadril.traverse((no) => {
    const nome = nomeMixamo(no);
    if (!nome || articulacoes[nome]) return;
    let pai = null;
    for (let p = no.parent; p && !pai; p = p.parent) {
      const acima = nomeMixamo(p);
      if (acima && articulacoes[acima]) pai = acima;
    }
    const posicao = no.getWorldPosition(new THREE.Vector3()).multiplyScalar(escala);
    const osso = new THREE.Bone();
    osso.name = nome;
    osso.position.copy(posicao);
    if (pai) osso.position.sub(posicoes[pai]);
    (pai ? articulacoes[pai] : grupo).add(osso);
    articulacoes[nome] = osso;
    posicoes[nome] = posicao;
  });
  return articulacoes;
}

/** Geometria em metros no espaço do grupo, com os pesos apontando para o esqueleto novo. */
function assarGeometria(malha, escala, indiceDoOsso) {
  const original = malha.geometry;
  const geo = new THREE.BufferGeometry();
  const total = original.attributes.position.count;
  const posicoes = new Float32Array(total * 3);
  const normais = new Float32Array(total * 3);
  const indices = new Uint16Array(total * 4);
  const pesos = new Float32Array(total * 4);
  const { normal, skinIndex, skinWeight } = original.attributes;
  const matrizNormal = new THREE.Matrix3().getNormalMatrix(malha.matrixWorld);
  const mapa = malha.skeleton.bones.map((osso) => indiceDoOsso.get(nomeMixamo(osso)) ?? 0);
  const v = new THREE.Vector3();

  for (let i = 0; i < total; i += 1) {
    malha.getVertexPosition(i, v).applyMatrix4(malha.matrixWorld).multiplyScalar(escala).toArray(posicoes, i * 3);
    v.fromBufferAttribute(normal, i).applyMatrix3(matrizNormal).normalize().toArray(normais, i * 3);
    for (let k = 0; k < 4; k += 1) {
      indices[i * 4 + k] = mapa[skinIndex.getComponent(i, k)];
      pesos[i * 4 + k] = skinWeight.getComponent(i, k);
    }
  }
  geo.setAttribute("position", new THREE.BufferAttribute(posicoes, 3));
  geo.setAttribute("normal", new THREE.BufferAttribute(normais, 3));
  geo.setAttribute("uv", original.attributes.uv.clone());
  geo.setAttribute("skinIndex", new THREE.BufferAttribute(indices, 4));
  geo.setAttribute("skinWeight", new THREE.BufferAttribute(pesos, 4));
  if (original.index) geo.setIndex(original.index.clone());
  return geo;
}

function liberarArquivo(raiz) {
  raiz.traverse((no) => {
    if (!no.isMesh) return;
    no.geometry.dispose();
    for (const material of [].concat(no.material)) {
      material.map?.dispose();
      material.dispose();
    }
    no.skeleton?.dispose();
  });
}

/**
 * Monta o corpo anime a partir da raiz de um FBX já lido.
 * @param {THREE.Object3D} raiz
 * @param {THREE.Texture | null} [textura]
 */
export function montarCorpoAnime(raiz, textura = null) {
  raiz.updateMatrixWorld(true);
  const origem = [];
  raiz.traverse((no) => {
    if (no.isSkinnedMesh) origem.push(no);
  });
  const corpoOrigem = origem.find((m) => m.name === "body") ?? origem[0];
  if (!corpoOrigem) throw new Error("O arquivo do corpo anime não tem malha com esqueleto.");
  const escala = escalaDoArquivo(corpoOrigem);

  const grupo = new THREE.Group();
  grupo.name = "anime";
  const articulacoes = montarEsqueleto(raiz, grupo, escala);
  grupo.updateMatrixWorld(true);

  const ossos = Object.values(articulacoes);
  const indiceDoOsso = new Map(ossos.map((osso, i) => [osso.name, i]));
  const esqueleto = new THREE.Skeleton(ossos);
  const material = new THREE.MeshStandardMaterial({ map: textura, roughness: 0.7, metalness: 0 });
  const disposaveis = [esqueleto, material];
  if (textura) disposaveis.push(textura);

  let corpo = null;
  for (const fonte of origem) {
    const geo = assarGeometria(fonte, escala, indiceDoOsso);
    if (fonte === corpoOrigem) {
      const altura = (nome) => articulacoes[nome].getWorldPosition(new THREE.Vector3()).y;
      suavizarNormaisCabeca(geo, altura("Neck"), altura("Head"));
    }
    const malha = new THREE.SkinnedMesh(geo, material);
    malha.name = fonte.name;
    malha.castShadow = true;
    malha.receiveShadow = true;
    malha.frustumCulled = false;
    grupo.add(malha);
    malha.bind(esqueleto, new THREE.Matrix4());
    disposaveis.push(geo);
    if (fonte === corpoOrigem) corpo = malha;
  }
  liberarArquivo(raiz);

  const peitoral = criarPeitoralDourado({ grupo, articulacoes, corpo, esqueleto, disposaveis });
  const pecas = {
    "peitoral-dourado": (vestida) => {
      for (const malha of peitoral) malha.visible = vestida;
    },
    "calca-branca": criarCalcaAnime({ grupo, corpo, esqueleto, disposaveis }),
  };

  return { grupo, articulacoes, corpo, rosto: criarMotorRosto(), pecas, disposaveis };
}

/** Baixa o FBX e a textura e monta o corpo anime. */
export async function carregarCorpoAnime() {
  const [arquivo, textura] = await Promise.all([
    fetch(ARQUIVO_CORPO_ANIME).then((resposta) => {
      if (!resposta.ok) throw new Error(`Falha ao baixar o corpo anime (${resposta.status}).`);
      return resposta.arrayBuffer();
    }),
    new THREE.TextureLoader().loadAsync(ARQUIVO_TEXTURA),
  ]);
  textura.colorSpace = THREE.SRGBColorSpace;
  textura.anisotropy = 4;
  return montarCorpoAnime(new FBXLoader().parse(arquivo, ""), textura);
}
