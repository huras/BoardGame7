import * as THREE from "three";

/**
 * Materiais PBR compartilhados da oficina.
 */
export function criarMateriais() {
  const latao = new THREE.MeshStandardMaterial({
    color: 0xc9a46a,
    metalness: 0.92,
    roughness: 0.28,
    envMapIntensity: 1,
  });

  const lataoEscuro = new THREE.MeshStandardMaterial({
    color: 0x8a6a3a,
    metalness: 0.9,
    roughness: 0.38,
  });

  const aco = new THREE.MeshStandardMaterial({
    color: 0x8a9aaa,
    metalness: 0.95,
    roughness: 0.22,
  });

  const madeira = new THREE.MeshStandardMaterial({
    color: 0x3a2418,
    metalness: 0.05,
    roughness: 0.82,
  });

  const madeiraClara = new THREE.MeshStandardMaterial({
    color: 0x5a3a24,
    metalness: 0.04,
    roughness: 0.75,
  });

  const placa = new THREE.MeshStandardMaterial({
    color: 0x2a2218,
    metalness: 0.15,
    roughness: 0.65,
  });

  const fantasma = new THREE.MeshStandardMaterial({
    color: 0x78c8a0,
    metalness: 0.2,
    roughness: 0.5,
    transparent: true,
    opacity: 0.38,
    depthWrite: false,
  });

  const fantasmaRuim = new THREE.MeshStandardMaterial({
    color: 0xe87878,
    metalness: 0.2,
    roughness: 0.5,
    transparent: true,
    opacity: 0.4,
    depthWrite: false,
  });

  const destaque = new THREE.MeshStandardMaterial({
    color: 0xe8c98a,
    metalness: 0.4,
    roughness: 0.35,
    emissive: 0x4a3810,
    emissiveIntensity: 0.55,
    transparent: true,
    opacity: 0.85,
  });

  const ponteiro = new THREE.MeshStandardMaterial({
    color: 0x1a1410,
    metalness: 0.4,
    roughness: 0.45,
  });

  const vidro = new THREE.MeshPhysicalMaterial({
    color: 0xa8c8e0,
    metalness: 0,
    roughness: 0.08,
    transmission: 0.55,
    thickness: 0.05,
    transparent: true,
    opacity: 0.35,
    depthWrite: false,
  });

  function materialPorTipo(tipo) {
    switch (tipo) {
      case "engrenagem":
      case "pinhao":
      case "escape":
        return latao;
      case "ancora":
      case "eixo":
        return aco;
      case "mola":
      case "cilindro":
        return lataoEscuro;
      case "ponteiroHora":
      case "ponteiroMinuto":
        return ponteiro;
      default:
        return latao;
    }
  }

  function descartar() {
    for (const m of [
      latao,
      lataoEscuro,
      aco,
      madeira,
      madeiraClara,
      placa,
      fantasma,
      fantasmaRuim,
      destaque,
      ponteiro,
      vidro,
    ]) {
      m.dispose();
    }
  }

  return {
    latao,
    lataoEscuro,
    aco,
    madeira,
    madeiraClara,
    placa,
    fantasma,
    fantasmaRuim,
    destaque,
    ponteiro,
    vidro,
    materialPorTipo,
    descartar,
  };
}
