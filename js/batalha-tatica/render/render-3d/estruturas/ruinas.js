import * as THREE from "three";
import { PORTAL_TILE } from "../../../params.js";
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
 * Ruínas de pedra (estágio 1 — altar do portal).
 * `bloqueia` = pilha densa; senão só decoração andável.
 *
 * @param {THREE.Group} grupo
 * @param {{ x: number, y: number, hChao: number, bloqueia?: boolean }[]} tiles
 * @param {number} seed
 * @param {THREE.Object3D[]} disposaveis
 */
export function montarRuinas(grupo, tiles, seed, disposaveis) {
  if (!tiles.length) return;

  const pedra = materialTexturizado({
    mapa: TEXTURAS_SOLO.pedraEscura,
    cor: 0xc8c4bc,
    roughness: 0.92,
    metalness: 0.05,
    repeat: 1.6,
  });
  const pedraEscura = materialTexturizado({
    mapa: TEXTURAS_SOLO.pedraEscura,
    cor: 0x7a7670,
    roughness: 0.95,
    repeat: 1.2,
  });
  const musgo = materialTexturizado({
    mapa: TEXTURAS_SOLO.musgo,
    cor: 0xb8d4a0,
    roughness: 1,
    repeat: 2.4,
  });

  const raiz = new THREE.Group();
  raiz.name = "ruinas";

  const portalX = PORTAL_TILE.x;
  const portalY = PORTAL_TILE.y;

  for (const tile of tiles) {
    const { x, y, hChao, bloqueia } = tile;
    const cx = (x + 0.5) * TAMANHO_TILE;
    const cz = (y + 0.5) * TAMANHO_TILE;
    const g = new THREE.Group();
    g.position.set(cx, hChao, cz);
    // Altar do portal: eixos do mundo (cantos diagonais fixos)
    if (!(x === portalX && y === portalY)) {
      g.rotation.y = hash01(x, y, seed ^ 0xc01) * Math.PI * 2;
    }

    const ehPortal = x === portalX && y === portalY;
    const dx = x - portalX;
    const dy = y - portalY;

    if (ehPortal) {
      montarAltarPortal(g, pedra, pedraEscura, musgo, disposaveis);
    } else {
      // Mesmo visual andável/bloqueio — só o terreno muda o pathing
      montarColunaOuMuro(
        g,
        x,
        y,
        seed,
        pedra,
        pedraEscura,
        musgo,
        disposaveis,
        Math.abs(dx) + Math.abs(dy) === 1 || Boolean(bloqueia),
      );
    }

    montarEntulho(g, x, y, seed, pedraEscura, musgo, disposaveis);

    raiz.add(g);
  }

  grupo.add(raiz);
}

/**
 * Anel rachado + pedestais — encaixa o VFX do portal.
 * @param {THREE.Group} g
 * @param {THREE.Material} pedra
 * @param {THREE.Material} pedraEscura
 * @param {THREE.Material} musgo
 * @param {THREE.Object3D[]} disposaveis
 */
function montarAltarPortal(g, pedra, pedraEscura, musgo, disposaveis) {
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.48, 0.07, 10),
    pedraEscura,
  );
  base.position.y = 0.035;
  base.receiveShadow = true;
  base.castShadow = true;
  g.add(base);
  disposaveis.push(base);

  const anel = new THREE.Mesh(
    new THREE.TorusGeometry(0.36, 0.045, 6, 18, Math.PI * 1.55),
    pedra,
  );
  anel.rotation.x = Math.PI / 2;
  anel.position.y = 0.08;
  anel.castShadow = true;
  g.add(anel);
  disposaveis.push(anel);

  // Colunas nos cantos diagonais — centro do tile fica livre (andável)
  for (const [ox, oz, h] of [
    [-0.34, -0.34, 0.58], // NW
    [0.34, 0.34, 0.4], // SE
  ]) {
    const col = new THREE.Mesh(
      new THREE.CylinderGeometry(0.07, 0.09, h, 6),
      pedra,
    );
    col.position.set(ox, h * 0.5 + 0.04, oz);
    col.castShadow = true;
    g.add(col);
    disposaveis.push(col);

    if (h > 0.5) {
      const cap = new THREE.Mesh(
        new THREE.BoxGeometry(0.2, 0.05, 0.2),
        pedraEscura,
      );
      cap.position.set(ox, h + 0.06, oz);
      cap.rotation.y = 0.3;
      cap.castShadow = true;
      g.add(cap);
      disposaveis.push(cap);
    } else {
      const queda = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.07, 0.22, 5),
        pedra,
      );
      queda.position.set(ox + 0.1, 0.08, oz + 0.08);
      queda.rotation.z = 1.15;
      queda.rotation.y = 0.4;
      queda.castShadow = true;
      g.add(queda);
      disposaveis.push(queda);
    }
  }

  const musgoPatch = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.03, 0.12),
    musgo,
  );
  musgoPatch.position.set(0.22, 0.06, -0.1);
  g.add(musgoPatch);
  disposaveis.push(musgoPatch);
}

/**
 * @param {THREE.Group} g
 * @param {number} x
 * @param {number} y
 * @param {number} seed
 * @param {THREE.Material} pedra
 * @param {THREE.Material} pedraEscura
 * @param {THREE.Material} musgo
 * @param {THREE.Object3D[]} disposaveis
 * @param {boolean} adjacentePortal
 */
function montarColunaOuMuro(
  g,
  x,
  y,
  seed,
  pedra,
  pedraEscura,
  musgo,
  disposaveis,
  adjacentePortal,
) {
  const estilo = hash01(x, y, seed ^ 0x71);
  const hCol = (adjacentePortal ? 0.62 : 0.4) + hash01(x, y, seed ^ 0x72) * 0.35;

  if (estilo < 0.45) {
    const col = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.1, hCol, 6),
      pedra,
    );
    col.position.set(
      (hash01(x, y, seed ^ 0x73) - 0.5) * 0.35,
      hCol * 0.5,
      (hash01(x, y, seed ^ 0x74) - 0.5) * 0.35,
    );
    col.castShadow = true;
    g.add(col);
    disposaveis.push(col);

    if (hash01(x, y, seed ^ 0x75) > 0.4) {
      const topo = new THREE.Mesh(
        new THREE.BoxGeometry(0.22, 0.06, 0.22),
        pedraEscura,
      );
      topo.position.copy(col.position);
      topo.position.y = hCol + 0.02;
      topo.rotation.y = hash01(x, y, seed ^ 0x76);
      topo.castShadow = true;
      g.add(topo);
      disposaveis.push(topo);
    }
  } else if (estilo < 0.8) {
    const muroH = 0.28 + hash01(x, y, seed ^ 0x77) * 0.32;
    const muro = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, muroH, 0.16),
      pedra,
    );
    muro.position.set(0, muroH * 0.5, (hash01(x, y, seed ^ 0x78) - 0.5) * 0.2);
    muro.castShadow = true;
    muro.receiveShadow = true;
    g.add(muro);
    disposaveis.push(muro);

    // Pedra faltando / buraco
    const buraco = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, muroH * 0.45, 0.18),
      pedraEscura,
    );
    buraco.position.set(
      (hash01(x, y, seed ^ 0x79) - 0.5) * 0.25,
      muroH * 0.35,
      muro.position.z,
    );
    g.add(buraco);
    disposaveis.push(buraco);
  } else {
    // Coluna caída
    const len = 0.45 + hash01(x, y, seed ^ 0x7a) * 0.25;
    const caída = new THREE.Mesh(
      new THREE.CylinderGeometry(0.07, 0.08, len, 6),
      pedra,
    );
    caída.position.set(0.05, 0.08, 0);
    caída.rotation.z = 1.2 + hash01(x, y, seed ^ 0x7b) * 0.35;
    caída.rotation.y = hash01(x, y, seed ^ 0x7c) * Math.PI;
    caída.castShadow = true;
    g.add(caída);
    disposaveis.push(caída);
  }

  if (hash01(x, y, seed ^ 0x7d) > 0.55) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.03, 0.1), musgo);
    m.position.set(
      (hash01(x, y, seed ^ 0x7e) - 0.5) * 0.3,
      0.04,
      (hash01(x, y, seed ^ 0x7f) - 0.5) * 0.3,
    );
    g.add(m);
    disposaveis.push(m);
  }
}

/**
 * @param {THREE.Group} g
 * @param {number} x
 * @param {number} y
 * @param {number} seed
 * @param {THREE.Material} pedraEscura
 * @param {THREE.Material} musgo
 * @param {THREE.Object3D[]} disposaveis
 */
function montarEntulho(g, x, y, seed, pedraEscura, musgo, disposaveis) {
  const qtd = 2 + Math.floor(hash01(x, y, seed ^ 0x80) * 3);
  for (let i = 0; i < qtd; i++) {
    const s = 0.06 + hash01(x, y, seed ^ (0x81 + i)) * 0.1;
    const pedra = new THREE.Mesh(
      new THREE.BoxGeometry(s, s * 0.55, s * 0.85),
      i % 3 === 0 ? musgo : pedraEscura,
    );
    pedra.position.set(
      (hash01(x, y, seed ^ (0x90 + i)) - 0.5) * 0.55,
      s * 0.25,
      (hash01(x, y, seed ^ (0xa0 + i)) - 0.5) * 0.55,
    );
    pedra.rotation.set(
      hash01(x, y, seed ^ (0xb0 + i)) * 0.6,
      hash01(x, y, seed ^ (0xc0 + i)) * Math.PI,
      hash01(x, y, seed ^ (0xd0 + i)) * 0.5,
    );
    pedra.castShadow = true;
    g.add(pedra);
    disposaveis.push(pedra);
  }
}
