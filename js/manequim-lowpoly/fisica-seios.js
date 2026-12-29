/**
 * Física dos seios sobre ossos de mola, para qualquer esqueleto.
 *
 * Cada lado é uma cadeia de ossos (1 no Biped e no nosso manequim). O centro de massa de
 * cada osso sai da própria malha: média das posições dos vértices presos a ele e aos filhos, pesada
 * pelos pesos de pele. Assim nada depende do eixo ou do tamanho com que o artista montou o osso.
 */
import * as THREE from "three";
import { criarTecidoMole } from "./tecido-mole.js";

export const PRESETS_SEIOS = {
  firme: { rotulo: "Firme", frequencia: 3.4, amortecimento: 0.42, intensidade: 0.8 },
  natural: { rotulo: "Natural", frequencia: 2.4, amortecimento: 0.26, intensidade: 1 },
  macio: { rotulo: "Macio", frequencia: 1.8, amortecimento: 0.18, intensidade: 1.15 },
  anime: {
    rotulo: "Anime (exagerado)",
    frequencia: 2,
    amortecimento: 0.1,
    intensidade: 1.6,
    limite: { lado: 0.45, cima: 0.42, baixo: 0.6, frente: 0.32, tras: 0.15 },
  },
};
export const PRESET_SEIOS_PADRAO = "natural";

/**
 * Centro de massa (no espaço do osso) dos vértices presos ao osso ou a algum descendente.
 * Usa a posição deformada pela pose atual, então os ossos precisam estar na pose de ligação.
 * @param {THREE.Object3D} osso
 * @param {THREE.SkinnedMesh[]} malhas
 */
export function medirCentroDeMassa(osso, malhas) {
  const familia = new Set();
  osso.traverse((o) => familia.add(o));
  const soma = new THREE.Vector3();
  const ponto = new THREE.Vector3();
  let pesoTotal = 0;

  for (const malha of malhas) {
    const indices = new Set();
    malha.skeleton.bones.forEach((b, i) => {
      if (familia.has(b)) indices.add(i);
    });
    if (indices.size === 0) continue;
    const si = malha.geometry.attributes.skinIndex;
    const sw = malha.geometry.attributes.skinWeight;
    malha.updateWorldMatrix(true, false);
    for (let v = 0; v < si.count; v += 1) {
      let peso = 0;
      for (let k = 0; k < 4; k += 1) if (indices.has(si.getComponent(v, k))) peso += sw.getComponent(v, k);
      if (peso < 1e-3) continue;
      malha.getVertexPosition(v, ponto).applyMatrix4(malha.matrixWorld);
      soma.addScaledVector(ponto, peso);
      pesoTotal += peso;
    }
  }

  osso.updateWorldMatrix(true, false);
  if (pesoTotal === 0) {
    const filho = osso.children.find((c) => c.position.lengthSq() > 1e-8);
    return filho ? filho.position.clone() : new THREE.Vector3(0, 0, 0.05);
  }
  return osso.worldToLocal(soma.divideScalar(pesoTotal));
}

/**
 * @param {{
 *   lados: THREE.Object3D[][], cadeias de ossos, uma por seio, da raiz para a ponta
 *   malhas: THREE.SkinnedMesh[], malhas presas a esses ossos (para achar o centro de massa)
 *   preset?: keyof typeof PRESETS_SEIOS,
 * }} opcoes
 */
export function criarFisicaSeios({ lados, malhas, preset = PRESET_SEIOS_PADRAO }) {
  return criarTecidoMole({
    lados: lados.map((ossos) => ossos.map((osso) => ({ osso, centroLocal: medirCentroDeMassa(osso, malhas) }))),
    presets: PRESETS_SEIOS,
    preset,
  });
}
