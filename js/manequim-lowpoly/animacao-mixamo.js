import * as THREE from "three";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";
import { capturarPose, criarRetargetMixamo, lerFonteMixamo, restaurarPose } from "./retarget-mixamo.js";

/**
 * Toca animações do Mixamo, uma de cada vez, nas articulações do manequim.
 * @param {{ grupo: THREE.Group, articulacoes: Record<string, THREE.Object3D> }} manequim
 * @param {{ manterRepouso?: string[] }} [opcoes]
 *   manterRepouso: ossos que não são alinhados ao repouso do arquivo e guardam o ângulo próprio
 *   (ex.: pés modelados em salto alto, que o Mixamo achataria no chão).
 */
export function criarAnimadorMixamo(manequim, { manterRepouso = [] } = {}) {
  const { grupo, articulacoes } = manequim;
  const poseA = capturarPose(articulacoes);
  const carregador = new FBXLoader();
  /** @type {Map<string, object>} */
  const animacoes = new Map();
  let ativa = null;
  let noLugar = true;

  /**
   * @param {ArrayBuffer} dados
   * @param {string} nome
   */
  function adicionar(dados, nome) {
    const raiz = carregador.parse(dados, "");
    const clipe = raiz.animations[0];
    if (!clipe) throw new Error(`"${nome}" não tem animação.`);
    const fonte = lerFonteMixamo(raiz, articulacoes);
    const mixer = new THREE.AnimationMixer(raiz);
    const animacao = { nome, raiz, clipe, mixer, fonte, acao: mixer.clipAction(clipe), retarget: null };
    animacoes.set(nome, animacao);
    return animacao;
  }

  async function adicionarArquivo(arquivo) {
    return adicionar(await arquivo.arrayBuffer(), arquivo.name.replace(/\.fbx$/i, ""));
  }

  async function adicionarUrl(url, nome) {
    const resposta = await fetch(url);
    if (!resposta.ok) throw new Error(`Falha ao baixar "${nome}" (${resposta.status}).`);
    return adicionar(await resposta.arrayBuffer(), nome);
  }

  function tocar(nome) {
    if (ativa) ativa.mixer.stopAllAction();
    ativa = animacoes.get(nome) ?? null;
    if (!ativa) {
      restaurarPose(grupo, articulacoes, poseA);
      return;
    }
    ativa.retarget ??= criarRetargetMixamo(manequim, ativa.fonte, { manterRepouso, poseRepouso: poseA });
    ativa.acao.reset().play();
    atualizar(0);
  }

  function atualizar(dt) {
    if (!ativa) return;
    ativa.mixer.update(dt);
    ativa.raiz.updateMatrixWorld(true);
    ativa.retarget.aplicar(noLugar);
  }

  return {
    adicionarArquivo,
    adicionarUrl,
    tocar,
    atualizar,
    parar: () => tocar(""),
    definirNoLugar(valor) {
      noLugar = valor;
    },
    tem: (nome) => animacoes.has(nome),
  };
}
