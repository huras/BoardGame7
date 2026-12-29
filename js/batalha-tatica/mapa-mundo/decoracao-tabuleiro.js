import * as THREE from "three";
import {
  NOS_MAPA_MUNDO,
  TILE_FOLGA,
  TILE_TAMANHO,
  posicaoMundoDaGrade,
} from "../dados/mapa-mundo.js";

const TILE_ALTURA = 0.18;
const MESA_MARGEM = 0.28;

/**
 * Mesa + tiles 3D texturizadas do tabuleiro.
 * @returns {{
 *   grupo: THREE.Group,
 *   tilePorNoId: Map<string, THREE.Group>,
 *   dispose: () => void,
 * }}
 */
export function montarDecoracaoTabuleiro() {
  const grupo = new THREE.Group();
  grupo.name = "decoracao-tabuleiro";

  const cols = 3;
  const rows = 2;
  const largura =
    cols * TILE_TAMANHO + (cols - 1) * TILE_FOLGA + MESA_MARGEM * 2;
  const profundidade =
    rows * TILE_TAMANHO + (rows - 1) * TILE_FOLGA + MESA_MARGEM * 2;

  const matMesa = new THREE.MeshStandardMaterial({
    color: 0x3a2a1a,
    roughness: 0.88,
    metalness: 0.05,
  });
  const matFeltro = new THREE.MeshStandardMaterial({
    color: 0x1a3a28,
    roughness: 0.95,
    metalness: 0,
  });
  const matLateral = new THREE.MeshStandardMaterial({
    color: 0x5a4030,
    roughness: 0.72,
    metalness: 0.08,
  });
  const matBaseTile = new THREE.MeshStandardMaterial({
    color: 0x2a2018,
    roughness: 0.85,
    metalness: 0.04,
  });

  const mesa = new THREE.Mesh(
    new THREE.BoxGeometry(largura, 0.18, profundidade),
    matMesa,
  );
  mesa.position.y = -0.09;
  mesa.receiveShadow = true;
  mesa.castShadow = true;
  grupo.add(mesa);

  const feltro = new THREE.Mesh(
    new THREE.BoxGeometry(largura - 0.35, 0.03, profundidade - 0.35),
    matFeltro,
  );
  feltro.position.y = 0.015;
  feltro.receiveShadow = true;
  grupo.add(feltro);

  const loader = new THREE.TextureLoader();
  /** @type {THREE.Texture[]} */
  const texturas = [];
  /** @type {Map<string, THREE.Group>} */
  const tilePorNoId = new Map();
  /** @type {THREE.BufferGeometry[]} */
  const geos = [];

  const geoTopo = new THREE.PlaneGeometry(TILE_TAMANHO * 0.992, TILE_TAMANHO * 0.992);
  const geoCaixa = new THREE.BoxGeometry(TILE_TAMANHO, TILE_ALTURA, TILE_TAMANHO);
  geos.push(geoTopo, geoCaixa);

  for (const no of NOS_MAPA_MUNDO) {
    const g = new THREE.Group();
    g.name = `tile-${no.id}`;
    g.userData.noId = no.id;

    // Box materials: +x -x +y -y +z -z — topo (+y) fica sob o plane com textura
    const caixa = new THREE.Mesh(geoCaixa, [
      matLateral,
      matLateral,
      matBaseTile,
      matBaseTile,
      matLateral,
      matLateral,
    ]);
    caixa.position.y = TILE_ALTURA / 2;
    caixa.castShadow = true;
    caixa.receiveShadow = true;
    caixa.userData.noId = no.id;

    const tex = loader.load(no.tileAsset);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    texturas.push(tex);

    const matTopo = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.55,
      metalness: 0.05,
    });
    const topo = new THREE.Mesh(geoTopo, matTopo);
    topo.rotation.x = -Math.PI / 2;
    topo.position.y = TILE_ALTURA + 0.002;
    topo.receiveShadow = true;
    topo.userData.noId = no.id;
    topo.userData.matTopo = matTopo;

    const anelSel = new THREE.Mesh(
      new THREE.RingGeometry(TILE_TAMANHO * 0.42, TILE_TAMANHO * 0.48, 48),
      new THREE.MeshBasicMaterial({
        color: 0xffe08a,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    anelSel.rotation.x = -Math.PI / 2;
    anelSel.position.y = TILE_ALTURA + 0.01;
    anelSel.visible = false;
    anelSel.userData.noId = no.id;

    const pinoAtual = new THREE.Mesh(
      new THREE.ConeGeometry(0.12, 0.32, 10),
      new THREE.MeshStandardMaterial({
        color: 0xfff0c0,
        emissive: 0x886622,
        emissiveIntensity: 0.55,
        roughness: 0.35,
        metalness: 0.25,
      }),
    );
    pinoAtual.position.y = TILE_ALTURA + 0.28;
    pinoAtual.visible = false;
    pinoAtual.castShadow = true;
    pinoAtual.userData.noId = no.id;

    g.add(caixa, topo, anelSel, pinoAtual);
    const pos = posicaoMundoDaGrade(no.pos.col, no.pos.row);
    g.position.set(pos.x, 0.02, pos.z);
    g.userData.anelSel = anelSel;
    g.userData.pinoAtual = pinoAtual;
    g.userData.matTopo = matTopo;
    g.userData.yBase = 0.02;
    g.userData.caixa = caixa;

    grupo.add(g);
    tilePorNoId.set(no.id, g);
  }

  // Anéis de seleção compartilham geometria — cada um tem a sua; dispose no fim.
  const geosAnel = [];
  for (const g of tilePorNoId.values()) {
    const anel = g.userData.anelSel;
    if (anel?.geometry) geosAnel.push(anel.geometry);
  }

  return {
    grupo,
    tilePorNoId,
    dispose() {
      for (const tex of texturas) tex.dispose();
      for (const geo of geos) geo.dispose();
      for (const geo of geosAnel) geo.dispose();
      mesa.geometry.dispose();
      feltro.geometry.dispose();
      matMesa.dispose();
      matFeltro.dispose();
      matLateral.dispose();
      matBaseTile.dispose();
      for (const g of tilePorNoId.values()) {
        g.traverse((o) => {
          if (!o.isMesh) return;
          if (o.geometry && !geos.includes(o.geometry) && !geosAnel.includes(o.geometry)) {
            // cone do pino
            o.geometry.dispose?.();
          }
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          for (const m of mats) {
            if (
              m &&
              m !== matMesa &&
              m !== matFeltro &&
              m !== matLateral &&
              m !== matBaseTile
            ) {
              m.dispose?.();
            }
          }
        });
      }
    },
  };
}
