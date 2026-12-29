/**
 * Regiões de tecido mole e injeção de ossos de mola em esqueletos que não foram feitos para isso.
 *
 * Técnica dos "ossos gêmeos": para cada osso que já mexe na região (quadril, coxa...), cria-se um
 * filho sem deslocamento com a mesma matriz inversa de ligação. Parado, o gêmeo deforma exatamente
 * como o original, então a malha não muda em nada. Uma parte do peso de cada vértice da região
 * (queda suave a partir do centro) passa do original para o gêmeo. Deslizando todos os gêmeos de
 * um lado pelo mesmo deslocamento, a região balança como uma massa só, e a deformação da animação
 * (coxa dobrando, quadril girando) continua a mesma de antes.
 */
import * as THREE from "three";

/**
 * @typedef {{
 *   centro: THREE.Vector3, centro do volume (mundo, pose de ligação)
 *   raios: THREE.Vector3, semieixos do elipsoide de influência
 *   normal: THREE.Vector3, direção para fora do corpo; o que fica para dentro perde peso
 *   forca: number, peso máximo passado aos gêmeos (0..1)
 * }} RegiaoTecido
 */

const relativo = new THREE.Vector3();

/** Peso (0..1) de um ponto de mundo na região: elipsoide com queda suave, só da metade de fora. */
export function pesoNaRegiao(ponto, { centro, raios, normal, forca }) {
  relativo.subVectors(ponto, centro);
  const profundidade = relativo.dot(normal) / Math.abs(raios.dot(normal));
  const fora = THREE.MathUtils.smoothstep(profundidade, -0.9, -0.1);
  if (fora <= 0) return 0;
  const e = Math.hypot(relativo.x / raios.x, relativo.y / raios.y, relativo.z / raios.z);
  return forca * fora * (1 - THREE.MathUtils.smoothstep(e, 0.35, 1));
}

/**
 * Pesos de pele de uma geometria solta (coordenadas = mundo na ligação) com dois ossos:
 * 0 = âncora (segura o resto), 1 = mola (leva a região). Devolve o centro de massa da parte que balança.
 * @param {THREE.BufferGeometry} geo
 * @param {RegiaoTecido} regiao
 */
export function pesarGeometriaNaRegiao(geo, regiao) {
  const pos = geo.attributes.position;
  const indices = new Uint16Array(pos.count * 4);
  const pesos = new Float32Array(pos.count * 4);
  const p = new THREE.Vector3();
  const centro = new THREE.Vector3();
  let total = 0;
  for (let i = 0; i < pos.count; i += 1) {
    const f = pesoNaRegiao(p.fromBufferAttribute(pos, i), regiao);
    indices[i * 4] = 1;
    pesos[i * 4] = f;
    pesos[i * 4 + 1] = 1 - f;
    centro.addScaledVector(p, f);
    total += f;
  }
  geo.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(indices, 4));
  geo.setAttribute("skinWeight", new THREE.Float32BufferAttribute(pesos, 4));
  return total > 0 ? centro.divideScalar(total) : regiao.centro.clone();
}

/** Posições de mundo (pose atual) de todos os vértices de uma malha com pele. */
function posicoesMundo(malha) {
  const total = malha.geometry.attributes.position.count;
  const saida = new Float32Array(total * 3);
  const p = new THREE.Vector3();
  malha.updateWorldMatrix(true, false);
  for (let v = 0; v < total; v += 1) {
    malha.getVertexPosition(v, p).applyMatrix4(malha.matrixWorld);
    p.toArray(saida, v * 3);
  }
  return saida;
}

/**
 * Cria os ossos gêmeos de uma região e repassa os pesos. As malhas precisam estar na pose de ligação.
 * @param {{
 *   malhas: THREE.SkinnedMesh[], regiao: RegiaoTecido, nome: string,
 *   participacaoMinima?: number, ignorar?: (osso: THREE.Object3D) => boolean,
 * }} opcoes
 *   participacaoMinima: fração do peso da região abaixo da qual um osso não ganha gêmeo.
 *   ignorar: ossos que nunca ganham gêmeo (ex.: cauda saindo do quadril, que tem física própria).
 * @returns {{ primario: THREE.Bone, seguidores: THREE.Bone[], centroLocal: THREE.Vector3 } | null}
 *   primario: gêmeo do osso que mais pesa na região (é ele que simula); centroLocal: centro de massa nele.
 */
export function injetarOssosMola({ malhas, regiao, nome, participacaoMinima = 0.04, ignorar = () => false }) {
  const ponto = new THREE.Vector3();
  const amostras = malhas.map((malha) => {
    const posicoes = posicoesMundo(malha);
    const si = malha.geometry.attributes.skinIndex;
    const sw = malha.geometry.attributes.skinWeight;
    const ignorados = new Set();
    malha.skeleton.bones.forEach((o, i) => {
      if (ignorar(o.userData.gemeoDe ?? o)) ignorados.add(i);
    });
    const pesos = new Float32Array(posicoes.length / 3);
    for (let v = 0; v < pesos.length; v += 1) {
      let pesoIgnorado = 0;
      for (let k = 0; k < 4; k += 1) if (ignorados.has(si.getComponent(v, k))) pesoIgnorado += sw.getComponent(v, k);
      /** Vértice da cauda/pompom não entra: ele já tem física própria. */
      const livre = Math.max(0, 1 - pesoIgnorado * 2);
      pesos[v] = livre > 0 ? pesoNaRegiao(ponto.fromArray(posicoes, v * 3), regiao) * livre : 0;
    }
    return { malha, posicoes, pesos };
  });

  /** Quanto cada osso pesa na região, e o centro de massa da parte que vai balançar. */
  const participacao = new Map();
  const centro = new THREE.Vector3();
  let total = 0;
  for (const { malha, posicoes, pesos } of amostras) {
    const si = malha.geometry.attributes.skinIndex;
    const sw = malha.geometry.attributes.skinWeight;
    for (let v = 0; v < pesos.length; v += 1) {
      const f = pesos[v];
      if (f < 1e-3) continue;
      for (let k = 0; k < 4; k += 1) {
        const w = sw.getComponent(v, k);
        if (w <= 0) continue;
        const no = malha.skeleton.bones[si.getComponent(v, k)];
        const osso = no.userData.gemeoDe ?? no;
        participacao.set(osso, (participacao.get(osso) ?? 0) + f * w);
      }
      centro.addScaledVector(ponto.fromArray(posicoes, v * 3), f);
      total += f;
    }
  }
  if (!(total > 0)) return null;
  centro.divideScalar(total);

  const ordenados = [...participacao.entries()]
    .filter(([osso, soma]) => soma / total >= participacaoMinima && !ignorar(osso))
    .sort((a, b) => b[1] - a[1]);
  if (ordenados.length === 0) return null;
  /** @type {Map<THREE.Object3D, THREE.Bone>} */
  const gemeos = new Map();
  for (const [osso] of ordenados) {
    const gemeo = new THREE.Bone();
    gemeo.name = `${nome}_${osso.name}`;
    gemeo.userData.gemeoDe = osso;
    osso.add(gemeo);
    gemeo.updateMatrixWorld(true);
    gemeos.set(osso, gemeo);
  }

  const esqueletosNovos = new Map();
  for (const { malha, pesos } of amostras) {
    let novo = esqueletosNovos.get(malha.skeleton);
    if (!novo) {
      const ossos = [...malha.skeleton.bones];
      const inversas = [...malha.skeleton.boneInverses];
      const indiceGemeo = new Map();
      malha.skeleton.bones.forEach((osso, i) => {
        const gemeo = gemeos.get(osso);
        if (!gemeo) return;
        indiceGemeo.set(i, ossos.length);
        ossos.push(gemeo);
        inversas.push(malha.skeleton.boneInverses[i].clone());
      });
      novo = { esqueleto: new THREE.Skeleton(ossos, inversas), indiceGemeo };
      esqueletosNovos.set(malha.skeleton, novo);
    }
    repassarPesos(malha.geometry, pesos, novo.indiceGemeo);
    malha.bind(novo.esqueleto, malha.bindMatrix);
    /** No modo "attached" a inversa vem da matriz de mundo, não da de ligação; sem isto, quem medir vértices antes do próximo quadro erra. */
    malha.updateMatrixWorld(true);
  }

  const [primario, ...seguidores] = ordenados.map(([osso]) => gemeos.get(osso));
  primario.updateWorldMatrix(true, false);
  return { primario, seguidores, centroLocal: primario.worldToLocal(centro.clone()) };
}

/** Move a fração `pesos[v]` de cada influência com gêmeo para o gêmeo; fica com as 4 maiores. */
function repassarPesos(geo, pesos, indiceGemeo) {
  const si = geo.attributes.skinIndex;
  const sw = geo.attributes.skinWeight;
  const influencias = [];
  for (let v = 0; v < pesos.length; v += 1) {
    const f = pesos[v];
    if (f < 1e-3) continue;
    influencias.length = 0;
    for (let k = 0; k < 4; k += 1) {
      const indice = si.getComponent(v, k);
      const w = sw.getComponent(v, k);
      if (w <= 0) continue;
      const gemeo = indiceGemeo.get(indice);
      if (gemeo === undefined) {
        influencias.push([indice, w]);
      } else {
        influencias.push([indice, w * (1 - f)], [gemeo, w * f]);
      }
    }
    influencias.sort((a, b) => b[1] - a[1]);
    const mantidas = influencias.slice(0, 4);
    const soma = mantidas.reduce((s, [, w]) => s + w, 0) || 1;
    for (let k = 0; k < 4; k += 1) {
      const [indice, w] = mantidas[k] ?? [0, 0];
      si.setComponent(v, k, indice);
      sw.setComponent(v, k, w / soma);
    }
  }
  si.needsUpdate = true;
  sw.needsUpdate = true;
}
