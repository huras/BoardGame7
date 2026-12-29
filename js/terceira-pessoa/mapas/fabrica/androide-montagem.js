import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { criarAndroidePrata } from "../../../manequim-lowpoly/malha-androide-prata.js";

/**
 * Androide Prata "assado" em peças estáticas para a linha de montagem: um androide de verdade
 * é criado uma vez, cada malha vai para a peça do corpo a que pertence (pela articulação mais
 * próxima na hierarquia), e a geometria vira espaço do modelo, juntada por material. As peças
 * são instanciadas depois (uma draw call por peça e material para a fábrica inteira).
 */

/** Peças na ordem em que a linha monta. `ancora`: articulação onde a peça encaixa. */
export const PECAS = [
  { id: "tronco", ancora: "Hips" },
  { id: "pernaE", ancora: "LeftUpLeg" },
  { id: "pernaD", ancora: "RightUpLeg" },
  { id: "bracoE", ancora: "LeftArm" },
  { id: "bracoD", ancora: "RightArm" },
  { id: "cabeca", ancora: "Neck" },
  { id: "cabelo", ancora: "Head" },
];

/** Classifica pelo nome da articulação (padrão Mixamo do manequim). */
function pecaDoNo(nome) {
  if (!nome) return null;
  if (/^(Hips|Spine\d?|Seio|Gluteo)/.test(nome)) return "tronco";
  if (/^(Neck|Head)/.test(nome)) return "cabeca";
  const lado = nome.startsWith("Left") ? "E" : nome.startsWith("Right") ? "D" : null;
  if (!lado) return null;
  if (/(UpLeg|Leg|Foot|Toe)/.test(nome)) return `perna${lado}`;
  if (/(Shoulder|Arm|Hand|Thumb|Index|Middle|Ring|Pinky)/.test(nome)) return `braco${lado}`;
  return null;
}

function visivelNaCadeia(obj) {
  for (let o = obj; o; o = o.parent) if (!o.visible) return false;
  return true;
}

/** Geometria da malha no espaço do modelo (aplica ossos nas SkinnedMesh). */
function geometriaNoModelo(malha) {
  const geo = malha.geometry.clone();
  for (const nome of Object.keys(geo.morphAttributes)) delete geo.morphAttributes[nome];
  for (const nome of ["skinIndex", "skinWeight"]) if (geo.attributes[nome]) geo.deleteAttribute(nome);
  if (malha.isSkinnedMesh) {
    const pos = geo.attributes.position;
    const v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i += 1) {
      v.fromBufferAttribute(malha.geometry.attributes.position, i);
      malha.applyBoneTransform(i, v);
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    geo.applyMatrix4(malha.matrixWorld);
    geo.computeVertexNormals();
  } else {
    geo.applyMatrix4(malha.matrixWorld);
  }
  return geo;
}

/**
 * @returns {{
 *   pecas: Array<{ id: string, malhas: Array<{ geometria: THREE.BufferGeometry, material: THREE.Material }>, ancora: THREE.Vector3 }>,
 *   altura: number,
 *   liberar: () => void,
 * }}
 */
export function assarAndroideMontagem() {
  const fonte = criarAndroidePrata();
  const raiz = fonte.grupo;
  raiz.position.set(0, 0, 0);
  raiz.rotation.set(0, 0, 0);
  raiz.updateMatrixWorld(true);

  /** @type {Map<string, Map<string, { material: THREE.Material, geos: THREE.BufferGeometry[] }>>} */
  const porPeca = new Map(PECAS.map((p) => [p.id, new Map()]));
  const materialCabelo = fonte.materialCabelo;

  raiz.traverse((obj) => {
    if (!obj.isMesh || !visivelNaCadeia(obj)) return;
    const material = Array.isArray(obj.material) ? obj.material[0] : obj.material;
    let peca = material === materialCabelo ? "cabelo" : null;
    for (let o = obj; !peca && o && o !== raiz; o = o.parent) peca = pecaDoNo(o.name);
    peca ??= "tronco";
    const geo = geometriaNoModelo(obj);
    // Só junta geometrias com o mesmo formato (atributos e índice).
    const chave = `${material.uuid}|${Object.keys(geo.attributes).sort().join(",")}|${geo.index ? 1 : 0}`;
    const grupos = porPeca.get(peca);
    if (!grupos.has(chave)) grupos.set(chave, { material, geos: [] });
    grupos.get(chave).geos.push(geo);
  });

  const caixa = new THREE.Box3().setFromObject(raiz);
  const pecas = PECAS.map((p) => {
    const malhas = [];
    for (const { material, geos } of porPeca.get(p.id).values()) {
      const geometria = geos.length === 1 ? geos[0] : mergeGeometries(geos, false);
      if (geos.length > 1) for (const g of geos) g.dispose();
      geometria.computeBoundingSphere();
      malhas.push({ geometria, material });
    }
    const no = raiz.getObjectByName(p.ancora);
    const ancora = no ? no.getWorldPosition(new THREE.Vector3()) : new THREE.Vector3(0, 1, 0);
    return { id: p.id, malhas, ancora };
  });

  // As geometrias de origem não servem mais; materiais e texturas seguem em uso nas peças.
  const mantidos = [];
  for (const d of fonte.disposaveis) {
    if (d.isBufferGeometry) d.dispose();
    else mantidos.push(d);
  }

  return {
    pecas,
    altura: caixa.max.y - caixa.min.y,
    liberar() {
      for (const p of pecas) for (const { geometria } of p.malhas) geometria.dispose();
      for (const d of mantidos) d.dispose?.();
    },
  };
}
