/**
 * Física dos glúteos.
 *
 * Esqueletos de jogo quase nunca têm osso de glúteo, então a região é achada na própria malha
 * (o ponto mais saliente atrás de cada articulação do quadril) e recebe ossos gêmeos injetados
 * (ver regiao-tecido.js). A massa desliza (modo translacao) em vez de girar: glúteo não tem um pivô
 * claro como o seio, e a queda suave dos pesos já dá a forma do balanço.
 */
import * as THREE from "three";
import { injetarOssosMola } from "./regiao-tecido.js";
import { criarTecidoMole } from "./tecido-mole.js";

/** Comum a todos os presets: balanço mais vertical, quase nada para dentro do corpo. */
const BASE = {
  rigidez: { lado: 1.3, vertical: 1, frente: 1.8 },
  limite: { lado: 0.22, cima: 0.2, baixo: 0.3, frente: 0.08, tras: 0.16 },
  gravidade: 0.5,
};

export const PRESETS_GLUTEOS = {
  firme: { ...BASE, rotulo: "Firme", frequencia: 3.6, amortecimento: 0.4, intensidade: 0.8 },
  natural: { ...BASE, rotulo: "Natural", frequencia: 2.8, amortecimento: 0.26, intensidade: 1 },
  macio: { ...BASE, rotulo: "Macio", frequencia: 2.1, amortecimento: 0.18, intensidade: 1.15 },
  anime: {
    ...BASE,
    rotulo: "Anime (exagerado)",
    frequencia: 2.3,
    amortecimento: 0.1,
    intensidade: 1.5,
    limite: { lado: 0.32, cima: 0.3, baixo: 0.42, frente: 0.1, tras: 0.22 },
  },
};
export const PRESET_GLUTEOS_PADRAO = "natural";

/** Altura da articulação do quadril do nosso manequim: as medidas abaixo escalam por ela. */
const ALTURA_QUADRIL_REFERENCIA = 0.9;
const TRAS = new THREE.Vector3(0, 0, -1);

/**
 * Acha a região do glúteo de um lado: vértices atrás da articulação da coxa, da altura dela para
 * baixo (o ápice do glúteo fica abaixo do quadril; acima vêm cintura, laços e rabinhos) e longe da
 * linha do meio. O ápice é a média dos mais salientes e o volume vai dele até o plano da articulação.
 * Supõe o personagem de frente para +Z na pose de ligação.
 * @param {THREE.SkinnedMesh[]} malhas
 * @param {THREE.Object3D} coxa osso da coxa do lado
 * @param {1 | -1} lado +1 esquerda (+X), -1 direita
 * @param {(osso: THREE.Object3D) => boolean} [ignorar] vértices presos a esses ossos não contam (cauda, pompom)
 * @returns {import("./regiao-tecido.js").RegiaoTecido & { tamanho: number }}
 */
export function medirRegiaoGluteo(malhas, coxa, lado, ignorar = () => false) {
  const junta = coxa.getWorldPosition(new THREE.Vector3());
  const escala = junta.y / ALTURA_QUADRIL_REFERENCIA;
  const meioQuadril = Math.abs(junta.x);
  const p = new THREE.Vector3();
  const candidatos = [];
  for (const malha of malhas) {
    malha.updateWorldMatrix(true, false);
    const si = malha.geometry.attributes.skinIndex;
    const sw = malha.geometry.attributes.skinWeight;
    const ignorados = new Set();
    malha.skeleton.bones.forEach((o, i) => {
      if (ignorar(o)) ignorados.add(i);
    });
    const total = malha.geometry.attributes.position.count;
    for (let v = 0; v < total; v += 1) {
      malha.getVertexPosition(v, p).applyMatrix4(malha.matrixWorld);
      const x = p.x * lado;
      if (x < meioQuadril * 0.3 || x > meioQuadril * 2.15) continue;
      if (p.y > junta.y + 0.02 * escala || p.y < junta.y - 0.16 * escala) continue;
      if (p.z >= junta.z) continue;
      let pesoIgnorado = 0;
      for (let k = 0; k < 4; k += 1) if (ignorados.has(si.getComponent(v, k))) pesoIgnorado += sw.getComponent(v, k);
      if (pesoIgnorado > 0.2) continue;
      candidatos.push(p.clone());
    }
  }
  if (candidatos.length === 0) return null;
  let zMin = Infinity;
  for (const c of candidatos) zMin = Math.min(zMin, c.z);
  const apice = new THREE.Vector3();
  const saliencia = candidatos.filter((c) => c.z < zMin + 0.015 * escala);
  for (const c of saliencia) apice.add(c);
  apice.divideScalar(saliencia.length);

  const profundidade = junta.z - zMin;
  return {
    centro: new THREE.Vector3(apice.x, apice.y, zMin + profundidade * 0.5),
    raios: new THREE.Vector3(0.09 * escala, 0.1 * escala, profundidade * 0.75),
    normal: TRAS.clone(),
    forca: 0.9,
    tamanho: 0.1 * escala,
  };
}

/**
 * Prepara um esqueleto pronto (Annerose...): mede as regiões e injeta os gêmeos.
 * As malhas precisam estar na pose de ligação.
 * @param {THREE.SkinnedMesh[]} malhas
 * @param {{ esquerda: THREE.Object3D, direita: THREE.Object3D }} coxas
 * @param {(osso: THREE.Object3D) => boolean} [ignorar] ossos que não ganham gêmeo
 */
export function prepararGluteos(malhas, coxas, ignorar) {
  /** Mede os dois lados antes de injetar: a região sai da malha original, sem gêmeos. */
  const regioes = [
    medirRegiaoGluteo(malhas, coxas.esquerda, 1, ignorar),
    medirRegiaoGluteo(malhas, coxas.direita, -1, ignorar),
  ];
  return regioes.flatMap((medida, i) => {
    const nome = i === 0 ? "GluteoEsquerdo" : "GluteoDireito";
    if (!medida) {
      console.warn(`[${nome}] nenhum vértice atrás do quadril; lado sem física`);
      return [];
    }
    const { tamanho, ...regiao } = medida;
    const injetado = injetarOssosMola({ malhas, regiao, nome, ignorar });
    if (!injetado) {
      console.warn(`[${nome}] região sem ossos para duplicar; lado sem física`, regiao);
      return [];
    }
    return [{ ...injetado, tamanho }];
  });
}

/**
 * @param {{
 *   lados: { primario: THREE.Object3D, seguidores?: THREE.Object3D[], centroLocal: THREE.Vector3, tamanho: number }[],
 *   preset?: keyof typeof PRESETS_GLUTEOS | null,
 * }} opcoes
 */
export function criarFisicaGluteos({ lados, preset = PRESET_GLUTEOS_PADRAO }) {
  return criarTecidoMole({
    lados: lados.map(({ primario, seguidores = [], centroLocal, tamanho }) => [
      { osso: primario, seguidores, centroLocal, tamanho, modo: "translacao" },
    ]),
    presets: PRESETS_GLUTEOS,
    preset,
  });
}
