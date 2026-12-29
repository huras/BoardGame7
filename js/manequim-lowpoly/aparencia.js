import * as THREE from "three";
import { COR_CABELO } from "./cabelo.js";

/** Cor pintada nos vértices da pele do manequim. */
const COR_PELE_PINTADA = new THREE.Color(0xe3c0aa);

/** A cor do material multiplica a cor pintada nos vértices, então o tingimento é a razão entre as duas. */
export function tingir(material, alvo, pintada) {
  material.color.setRGB(alvo.r / pintada.r, alvo.g / pintada.g, alvo.b / pintada.b);
}

/**
 * Pele do manequim (corpo e rosto) na cor `cor`.
 * @param {{ materialPele: THREE.MeshStandardMaterial }} base
 * @param {THREE.ColorRepresentation} cor
 */
export function tingirPele(base, cor) {
  tingir(base.materialPele, new THREE.Color(cor), COR_PELE_PINTADA);
}

/**
 * Cabelo na cor `cor`, com o escurecimento da raiz, a tinta e o brilho do shader dos fios.
 * @param {{ materialCabelo: THREE.Material }} base
 * @param {THREE.ColorRepresentation} cor
 * @param {{ raiz: number, tinta: number, brilho: number, corBrilho: [number, number, number] }} acabamento
 */
export function tingirCabelo(base, cor, { raiz, tinta, brilho, corBrilho }) {
  tingir(base.materialCabelo, new THREE.Color(cor), COR_CABELO);
  const uniformes = base.materialCabelo.userData.uniformes;
  if (!uniformes) return;
  uniformes.uRaiz.value = raiz;
  uniformes.uTinta.value = tinta;
  uniformes.uBrilho.value = brilho;
  uniformes.uCorBrilho.value.setRGB(...corBrilho);
}

/** O penteado do manequim some; o corpo que chama põe calota, franja e mechas próprias no lugar. */
export function esconderPenteado(base) {
  base.articulacoes.Head.traverse((o) => {
    if (o.isMesh && o.material === base.materialCabelo) o.visible = false;
  });
}
