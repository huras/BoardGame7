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
 * Agrupa tiles adjacentes em pegadas 2×2 (âncora = canto NW).
 * @param {{ x: number, y: number, hChao: number }[]} tiles
 */
function agruparPegadas(tiles) {
  const set = new Set(tiles.map((t) => `${t.x},${t.y}`));
  const hPorTile = new Map(tiles.map((t) => [`${t.x},${t.y}`, t.hChao]));
  /** @type {{ x: number, y: number, hChao: number, w: number, h: number }[]} */
  const pegadas = [];
  const usados = new Set();
  for (const t of tiles) {
    const k = `${t.x},${t.y}`;
    if (usados.has(k)) continue;
    const eh2x2 =
      set.has(`${t.x + 1},${t.y}`) &&
      set.has(`${t.x},${t.y + 1}`) &&
      set.has(`${t.x + 1},${t.y + 1}`);
    if (eh2x2) {
      usados.add(k);
      usados.add(`${t.x + 1},${t.y}`);
      usados.add(`${t.x},${t.y + 1}`);
      usados.add(`${t.x + 1},${t.y + 1}`);
      pegadas.push({
        x: t.x,
        y: t.y,
        hChao: t.hChao,
        w: 2,
        h: 2,
      });
    } else {
      usados.add(k);
      pegadas.push({
        x: t.x,
        y: t.y,
        hChao: hPorTile.get(k) ?? 0.12,
        w: 1,
        h: 1,
      });
    }
  }
  return pegadas;
}

/**
 * Galpão goblin: teto aberto, rack de machados e pilha de toros.
 * @param {THREE.Group} grupo
 * @param {{ x: number, y: number, hChao: number }[]} tiles
 * @param {number} seed
 * @param {THREE.Object3D[]} disposaveis
 */
export function montarDepositosMadeira(grupo, tiles, seed, disposaveis) {
  if (!tiles.length) return;

  const madeira = materialTexturizado({
    mapa: TEXTURAS_SOLO.madeiraBruta,
    cor: 0x6a4a30,
    roughness: 0.92,
    repeat: 1.5,
  });
  const madeiraEscura = materialTexturizado({
    mapa: TEXTURAS_SOLO.madeiraBruta,
    cor: 0x4a3220,
    roughness: 0.94,
    repeat: 1.3,
  });
  const palha = materialTexturizado({
    mapa: TEXTURAS_SOLO.palha,
    cor: 0xb89250,
    roughness: 0.95,
    repeat: 1.6,
  });
  const metal = new THREE.MeshStandardMaterial({
    color: 0x8a9098,
    roughness: 0.45,
    metalness: 0.55,
  });
  const cabo = new THREE.MeshStandardMaterial({
    color: 0x5a3a22,
    roughness: 0.9,
    metalness: 0,
  });

  const raiz = new THREE.Group();
  raiz.name = "depositos-madeira";

  for (const peg of agruparPegadas(tiles)) {
    const cx = (peg.x + peg.w * 0.5) * TAMANHO_TILE;
    const cz = (peg.y + peg.h * 0.5) * TAMANHO_TILE;
    const g = new THREE.Group();
    g.position.set(cx, peg.hChao, cz);
    g.name = `deposito-madeira-${peg.x}-${peg.y}`;

    // Ligeiramente maior que o footprint pra cobrir a grama/terreno nas bordas
    const largura = peg.w * TAMANHO_TILE * 1.02;
    const fundo = peg.h * TAMANHO_TILE * 1.02;

    // Laje opaca rasteira (ganha z-fight do chão gramado sem enterrar os pés)
    const matPiso = madeiraEscura.clone();
    matPiso.polygonOffset = true;
    matPiso.polygonOffsetFactor = -2;
    matPiso.polygonOffsetUnits = -2;
    matPiso.depthWrite = true;
    matPiso.transparent = false;
    disposaveis.push({ material: matPiso });
    const piso = new THREE.Mesh(
      new THREE.BoxGeometry(largura, 0.018, fundo),
      matPiso,
    );
    piso.position.y = 0.009;
    piso.receiveShadow = true;
    piso.renderOrder = 1;
    g.add(piso);
    disposaveis.push(piso);

    // Teto de palha inclinado (mais alto no fundo / −Z, aberto no +Z)
    const tetoAng = 0.22;
    const tetoY = 0.92;
    const tetoZ = 0;
    const tetoEsp = 0.08;
    const sinT = Math.sin(tetoAng);
    const cosT = Math.cos(tetoAng);
    /**
     * Y da face inferior do teto no Z local do galpão.
     * @param {number} zLocal
     */
    function ySobTeto(zLocal) {
      // Plano médio: cos*(y - tetoY) + sin*(z - tetoZ) = 0
      const yPlano = tetoY - (sinT / cosT) * (zLocal - tetoZ);
      return yPlano - (tetoEsp * 0.5) * cosT;
    }

    // Postes sobem até encostar na face inferior do teto
    const postes = [
      [-largura * 0.42, -fundo * 0.38],
      [largura * 0.42, -fundo * 0.38],
      [-largura * 0.42, fundo * 0.36],
      [largura * 0.42, fundo * 0.36],
    ];
    const yBasePoste = 0.004;
    for (let i = 0; i < postes.length; i++) {
      const [px, pz] = postes[i];
      const yTopo = ySobTeto(pz);
      const hPoste = Math.max(0.4, yTopo - yBasePoste);
      const poste = new THREE.Mesh(
        new THREE.BoxGeometry(0.1, hPoste, 0.1),
        madeira,
      );
      poste.position.set(px, yBasePoste + hPoste * 0.5, pz);
      poste.castShadow = true;
      g.add(poste);
      disposaveis.push(poste);
    }

    const teto = new THREE.Mesh(
      new THREE.BoxGeometry(largura * 1.05, tetoEsp, fundo * 0.95),
      palha,
    );
    teto.position.set(0, tetoY, tetoZ);
    teto.rotation.x = tetoAng;
    teto.castShadow = true;
    g.add(teto);
    disposaveis.push(teto);

    // Parede do fundo (norte) — sobe até perto do teto mais alto
    const zParede = -fundo * 0.38;
    const hParede = Math.max(0.5, ySobTeto(zParede) - 0.06);
    const parede = new THREE.Mesh(
      new THREE.BoxGeometry(largura * 0.88, hParede, 0.06),
      madeira,
    );
    parede.position.set(0, 0.03 + hParede * 0.5, zParede);
    parede.castShadow = true;
    g.add(parede);
    disposaveis.push(parede);

    // Rack de ferramentas na parede
    const prateleira = new THREE.Mesh(
      new THREE.BoxGeometry(largura * 0.55, 0.04, 0.08),
      madeiraEscura,
    );
    prateleira.position.set(0, 0.48, -fundo * 0.36);
    g.add(prateleira);
    disposaveis.push(prateleira);

    for (let i = 0; i < 3; i++) {
      const ox = (i - 1) * 0.28;
      const caboMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.018, 0.022, 0.42, 5),
        cabo,
      );
      caboMesh.position.set(ox, 0.55, -fundo * 0.32);
      caboMesh.rotation.z = 0.35 + i * 0.08;
      caboMesh.castShadow = true;
      g.add(caboMesh);
      disposaveis.push(caboMesh);

      const lamina = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.04, 0.02),
        metal,
      );
      lamina.position.set(ox - 0.12, 0.72, -fundo * 0.32);
      lamina.rotation.z = 0.35 + i * 0.08;
      lamina.castShadow = true;
      g.add(lamina);
      disposaveis.push(lamina);
    }

    // Pilha de toros
    for (let camada = 0; camada < 3; camada++) {
      const n = 3 - camada;
      for (let i = 0; i < n; i++) {
        const tora = new THREE.Mesh(
          new THREE.CylinderGeometry(0.07, 0.075, 0.55, 6),
          madeiraEscura,
        );
        const ox =
          (i - (n - 1) * 0.5) * 0.16 +
          (hash01(peg.x, peg.y, seed ^ (camada * 17 + i)) - 0.5) * 0.03;
        tora.position.set(
          ox + largura * 0.12,
          0.1 + camada * 0.13,
          fundo * 0.12,
        );
        tora.rotation.z = Math.PI / 2;
        tora.rotation.y = 0.1 * camada;
        tora.castShadow = true;
        g.add(tora);
        disposaveis.push(tora);
      }
    }

    raiz.add(g);
  }

  disposaveis.push(raiz);
  grupo.add(raiz);
}
