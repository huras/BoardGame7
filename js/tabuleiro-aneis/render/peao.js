import * as THREE from "three";
import { PARAMETROS as P } from "../dados/parametros.js";
import { posicaoMundoDaCasa } from "../nucleo/grade.js";

/**
 * Peão do jogador (token simples sobre a casa).
 * @param {THREE.Scene} cena
 */
export function criarPeao(cena) {
  const grupo = new THREE.Group();
  grupo.name = "peao-jogador";

  const mat = new THREE.MeshStandardMaterial({
    color: 0xe8c878,
    metalness: 0.45,
    roughness: 0.35,
    emissive: 0x5a4020,
    emissiveIntensity: 0.15,
  });

  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.28, 0.08, 16),
    mat,
  );
  base.position.y = P.alturaPeca + 0.05;
  base.castShadow = true;

  const corpo = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.18, 0.28, 12),
    mat,
  );
  corpo.position.y = P.alturaPeca + 0.22;
  corpo.castShadow = true;

  const cabeca = new THREE.Mesh(new THREE.SphereGeometry(0.12, 14, 12), mat);
  cabeca.position.y = P.alturaPeca + 0.42;
  cabeca.castShadow = true;

  grupo.add(base, corpo, cabeca);
  cena.add(grupo);

  const pos = { x: 0, y: 0, z: 0 };
  let casaAtual = 0;

  function aplicar() {
    grupo.position.set(pos.x, pos.y, pos.z);
  }

  /**
   * @param {number} casa
   * @param {number} tamanho
   */
  function posicionarEm(casa, tamanho) {
    casaAtual = casa;
    const mundo = posicaoMundoDaCasa(casa, tamanho);
    pos.x = mundo.x;
    pos.z = mundo.z;
    pos.y = 0;
    aplicar();
  }

  /**
   * @param {{ x: number, y?: number, z: number }} alvo
   */
  function definirPosicao(alvo) {
    pos.x = alvo.x;
    pos.z = alvo.z;
    if (alvo.y != null) pos.y = alvo.y;
    aplicar();
  }

  function obterCasa() {
    return casaAtual;
  }

  function obterPos() {
    return { ...pos };
  }

  function destruir() {
    cena.remove(grupo);
    base.geometry.dispose();
    corpo.geometry.dispose();
    cabeca.geometry.dispose();
    mat.dispose();
  }

  return {
    grupo,
    posicionarEm,
    definirPosicao,
    obterCasa,
    obterPos,
    destruir,
  };
}
