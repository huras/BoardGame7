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
 * Círculo de pedras + chama emissiva + lenha.
 * @param {THREE.Group} grupo
 * @param {{ x: number, y: number, hChao: number }[]} tiles
 * @param {number} seed
 * @param {THREE.Object3D[]} disposaveis
 * @returns {{ atualizar: (tSeg: number) => void } | null}
 */
export function montarFogueiras(grupo, tiles, seed, disposaveis) {
  if (!tiles.length) return null;

  const pedra = materialTexturizado({
    mapa: TEXTURAS_SOLO.pedraEscura,
    cor: 0x6a6058,
    roughness: 0.95,
    repeat: 1.4,
  });
  const madeira = materialTexturizado({
    mapa: TEXTURAS_SOLO.madeiraBruta,
    cor: 0x5a3a24,
    roughness: 0.92,
    repeat: 1.6,
  });
  const brasa = new THREE.MeshStandardMaterial({
    color: 0xff6a20,
    emissive: 0xff4a10,
    emissiveIntensity: 1.4,
    roughness: 0.6,
    metalness: 0.05,
  });
  const chama = new THREE.MeshStandardMaterial({
    color: 0xffc040,
    emissive: 0xff8020,
    emissiveIntensity: 2.2,
    roughness: 0.35,
    metalness: 0,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
  });

  const raiz = new THREE.Group();
  raiz.name = "fogueiras";
  /** @type {{ mesh: THREE.Object3D, fase: number }[]} */
  const chamas = [];

  for (const tile of tiles) {
    const { x, y, hChao } = tile;
    const cx = (x + 0.5) * TAMANHO_TILE;
    const cz = (y + 0.5) * TAMANHO_TILE;
    const g = new THREE.Group();
    g.position.set(cx, hChao, cz);

    for (let i = 0; i < 7; i++) {
      const ang = (i / 7) * Math.PI * 2 + hash01(x, y, seed ^ i) * 0.2;
      const r = 0.28 + hash01(x, y, seed ^ (0x20 + i)) * 0.06;
      const s = 0.08 + hash01(x, y, seed ^ (0x30 + i)) * 0.05;
      const p = new THREE.Mesh(
        new THREE.BoxGeometry(s, s * 0.7, s * 1.1),
        pedra,
      );
      p.position.set(Math.cos(ang) * r, s * 0.3, Math.sin(ang) * r);
      p.rotation.y = ang;
      p.castShadow = true;
      g.add(p);
      disposaveis.push(p);
    }

    for (let i = 0; i < 3; i++) {
      const lenha = new THREE.Mesh(
        new THREE.CylinderGeometry(0.025, 0.03, 0.36, 5),
        madeira,
      );
      lenha.position.set(
        (hash01(x, y, seed ^ (0x40 + i)) - 0.5) * 0.12,
        0.06,
        (hash01(x, y, seed ^ (0x50 + i)) - 0.5) * 0.12,
      );
      lenha.rotation.z = 1.1 + i * 0.35;
      lenha.rotation.y = i * 1.05;
      lenha.castShadow = true;
      g.add(lenha);
      disposaveis.push(lenha);
    }

    const carvao = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.16, 0.04, 8),
      brasa,
    );
    carvao.position.y = 0.04;
    g.add(carvao);
    disposaveis.push(carvao);

    const fogo = new THREE.Group();
    fogo.position.y = 0.08;
    for (let i = 0; i < 3; i++) {
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(0.07 - i * 0.015, 0.22 + i * 0.06, 5),
        chama,
      );
      cone.position.set(
        (i - 1) * 0.03,
        0.1 + i * 0.04,
        (i % 2 === 0 ? 0.02 : -0.02),
      );
      fogo.add(cone);
      disposaveis.push(cone);
      chamas.push({ mesh: cone, fase: hash01(x, y, seed ^ (0x60 + i)) * Math.PI * 2 });
    }
    g.add(fogo);

    const luz = new THREE.PointLight(0xff8028, 0.85, 4.5, 2);
    luz.position.set(0, 0.35, 0);
    g.add(luz);
    disposaveis.push(luz);
    chamas.push({ mesh: luz, fase: hash01(x, y, seed ^ 0x70) });

    raiz.add(g);
  }

  grupo.add(raiz);

  return {
    atualizar(tSeg) {
      for (const c of chamas) {
        if (c.mesh.isLight) {
          c.mesh.intensity = 0.7 + Math.sin(tSeg * 7 + c.fase) * 0.25;
          continue;
        }
        const s = 0.92 + Math.sin(tSeg * 9 + c.fase) * 0.1;
        c.mesh.scale.set(s, 1 + Math.sin(tSeg * 11 + c.fase) * 0.12, s);
        c.mesh.rotation.y = Math.sin(tSeg * 3 + c.fase) * 0.15;
      }
      brasa.emissiveIntensity = 1.2 + Math.sin(tSeg * 5) * 0.35;
      chama.emissiveIntensity = 1.9 + Math.sin(tSeg * 8) * 0.5;
    },
  };
}
