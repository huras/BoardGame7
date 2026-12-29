import * as THREE from "three";
import { TAMANHO_TILE } from "../coordenadas.js";
import { TEXTURAS_SOLO, materialTexturizado } from "../materiais.js";

/**
 * @param {number} x
 * @param {number} y
 * @param {number} s
 */
function hash01(x, y, s = 0) {
  let n = (x * 374761393 + y * 668265263 + s * 982451653) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

/**
 * Canteiros de nabos — verdura que goblin respeita.
 * @param {THREE.Group} grupo
 * @param {{ x: number, y: number, hChao: number }[]} tiles
 * @param {number} seed
 * @param {THREE.Object3D[]} disposaveis
 */
export function montarFazendas(grupo, tiles, seed, disposaveis) {
  if (!tiles.length) return;

  const solo = materialTexturizado({
    mapa: TEXTURAS_SOLO.soloEscuro,
    cor: 0x5a4028,
    roughness: 0.96,
    repeat: 1.8,
  });
  const madeira = materialTexturizado({
    mapa: TEXTURAS_SOLO.madeiraBruta,
    cor: 0x6a4a30,
    roughness: 0.92,
    repeat: 1.4,
  });
  const nabo = new THREE.MeshStandardMaterial({
    color: 0xc8b8d8,
    roughness: 0.72,
    metalness: 0.02,
  });
  const naboRosa = new THREE.MeshStandardMaterial({
    color: 0xd898b0,
    roughness: 0.7,
    metalness: 0.02,
  });
  const folha = new THREE.MeshStandardMaterial({
    color: 0x4a9a48,
    roughness: 0.85,
    metalness: 0,
    side: THREE.DoubleSide,
  });

  const raiz = new THREE.Group();
  raiz.name = "fazendas";

  for (const tile of tiles) {
    const { x, y, hChao } = tile;
    const cx = (x + 0.5) * TAMANHO_TILE;
    const cz = (y + 0.5) * TAMANHO_TILE;
    const g = new THREE.Group();
    g.position.set(cx, hChao, cz);
    g.name = `fazenda-${x}-${y}`;

    const canteiro = new THREE.Mesh(
      new THREE.BoxGeometry(0.88, 0.06, 0.88),
      solo,
    );
    canteiro.position.y = 0.03;
    canteiro.receiveShadow = true;
    g.add(canteiro);
    disposaveis.push(canteiro);

    // Bordas de tronco
    const bordas = [
      [0, 0.44, 0.9, 0.07, 0.08],
      [0, -0.44, 0.9, 0.07, 0.08],
      [0.44, 0, 0.08, 0.07, 0.9],
      [-0.44, 0, 0.08, 0.07, 0.9],
    ];
    for (let i = 0; i < bordas.length; i++) {
      const [bx, bz, sx, sy, sz] = bordas[i];
      const tora = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), madeira);
      tora.position.set(bx, 0.05, bz);
      tora.castShadow = true;
      g.add(tora);
      disposaveis.push(tora);
    }

    const cols = 3;
    const rows = 3;
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        const n = i + j * cols;
        if (hash01(x, y, seed ^ (0x91 + n)) < 0.12) continue;
        const px = (i - 1) * 0.24 + (hash01(x, y, seed ^ (0xa0 + n)) - 0.5) * 0.05;
        const pz = (j - 1) * 0.24 + (hash01(x, y, seed ^ (0xb0 + n)) - 0.5) * 0.05;
        const escala = 0.85 + hash01(x, y, seed ^ (0xc0 + n)) * 0.35;
        const matBulbo = hash01(x, y, seed ^ (0xd0 + n)) > 0.55 ? naboRosa : nabo;

        const planta = new THREE.Group();
        planta.position.set(px, 0.06, pz);

        const bulbo = new THREE.Mesh(
          new THREE.SphereGeometry(0.055 * escala, 6, 5),
          matBulbo,
        );
        bulbo.scale.set(1, 0.85, 1);
        bulbo.position.y = 0.04 * escala;
        bulbo.castShadow = true;
        planta.add(bulbo);
        disposaveis.push(bulbo);

        const caule = new THREE.Mesh(
          new THREE.CylinderGeometry(0.012, 0.016, 0.1 * escala, 4),
          folha,
        );
        caule.position.y = 0.1 * escala;
        planta.add(caule);
        disposaveis.push(caule);

        for (let f = 0; f < 3; f++) {
          const ang = (f / 3) * Math.PI * 2 + hash01(x, y, seed ^ (0xe0 + n + f));
          const folhaMesh = new THREE.Mesh(
            new THREE.PlaneGeometry(0.08 * escala, 0.12 * escala),
            folha,
          );
          folhaMesh.position.set(
            Math.cos(ang) * 0.03,
            0.16 * escala,
            Math.sin(ang) * 0.03,
          );
          folhaMesh.rotation.y = ang;
          folhaMesh.rotation.x = -0.55;
          planta.add(folhaMesh);
          disposaveis.push(folhaMesh);
        }

        g.add(planta);
      }
    }

    raiz.add(g);
  }

  disposaveis.push(raiz);
  grupo.add(raiz);
}
