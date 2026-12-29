import * as THREE from "three";
import {
  CARTA_ALTURA,
  CARTA_ESPESSURA,
  CARTA_LARGURA,
} from "./constantes.js";
import { criarMaterialFaceParalaxe } from "./material-paralaxe.js";

/** @type {THREE.MeshStandardMaterialParameters} */
const PARAMETROS_FACE = Object.freeze({
  roughness: 0.42,
  metalness: 0.06,
  emissive: new THREE.Color(0x222018),
  emissiveIntensity: 0.12,
});

/**
 * @param {import("./textura-carta.js").FaceCarta} face
 */
function criarMaterialFace(face) {
  if (face.fundo && face.figura) {
    return criarMaterialFaceParalaxe(
      { fundo: face.fundo, figura: face.figura, superficie: face.superficie },
      PARAMETROS_FACE,
    );
  }
  return new THREE.MeshStandardMaterial({ ...PARAMETROS_FACE, map: face.superficie });
}

/**
 * Carta 3D: face + verso + miolo escuro.
 * @param {import("./textura-carta.js").FaceCarta | THREE.Texture} face
 * @param {THREE.Texture} texturaVerso
 */
export function criarPecaCarta(face, texturaVerso) {
  const camadas = face.isTexture ? { superficie: face } : face;
  const grupo = new THREE.Group();
  grupo.name = "carta";

  const geo = new THREE.BoxGeometry(
    CARTA_LARGURA,
    CARTA_ALTURA,
    CARTA_ESPESSURA,
  );

  const matFace = criarMaterialFace(camadas);
  const matVerso = new THREE.MeshStandardMaterial({
    map: texturaVerso,
    roughness: 0.5,
    metalness: 0.04,
    emissive: new THREE.Color(0x18140c),
    emissiveIntensity: 0.08,
  });
  const matBorda = new THREE.MeshStandardMaterial({
    color: 0x1a1612,
    roughness: 0.7,
    metalness: 0.15,
  });

  // BoxGeometry faces: +x -x +y -y +z -z
  const materiais = [
    matBorda,
    matBorda,
    matBorda,
    matBorda,
    matFace, // +z frente
    matVerso, // -z verso
  ];

  const mesh = new THREE.Mesh(geo, materiais);
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  grupo.add(mesh);

  return {
    grupo,
    mesh,
    materiais,
    texturaFace: camadas.superficie,
    texturaVerso,
    destruir() {
      geo.dispose();
      for (const m of materiais) m.dispose();
      camadas.superficie.dispose();
      camadas.fundo?.dispose();
      camadas.figura?.dispose();
      // verso pode ser compartilhado — caller decide
    },
  };
}

/**
 * Baralho empilhado (só versos).
 * @param {THREE.Texture} texturaVerso
 * @param {number} [quantidade]
 */
export function criarPilhaBaralho(texturaVerso, quantidade = 7) {
  const raiz = new THREE.Group();
  raiz.name = "baralho";
  /** @type {THREE.Mesh[]} */
  const meshes = [];
  const geo = new THREE.BoxGeometry(
    CARTA_LARGURA,
    CARTA_ALTURA,
    CARTA_ESPESSURA,
  );
  const matVerso = new THREE.MeshStandardMaterial({
    map: texturaVerso,
    roughness: 0.55,
    metalness: 0.04,
  });
  const matBorda = new THREE.MeshStandardMaterial({
    color: 0x16120e,
    roughness: 0.75,
    metalness: 0.1,
  });
  const mats = [matBorda, matBorda, matBorda, matBorda, matVerso, matVerso];

  for (let i = 0; i < quantidade; i += 1) {
    const m = new THREE.Mesh(geo, mats);
    m.position.z = -i * (CARTA_ESPESSURA * 1.15);
    m.rotation.z = ((i % 3) - 1) * 0.012;
    m.position.x = ((i % 2) - 0.5) * 0.008;
    raiz.add(m);
    meshes.push(m);
  }

  return {
    grupo: raiz,
    meshes,
    destruir() {
      geo.dispose();
      matVerso.dispose();
      matBorda.dispose();
    },
  };
}
