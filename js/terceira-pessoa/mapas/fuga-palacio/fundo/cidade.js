import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { criarSorteio } from "../../../../manequim-lowpoly/geometria.js";
import { ameias, cupula, minarete, torre } from "../kit/arquitetura.js";
import { criarColisoes, criarLote } from "../kit/lote.js";
import { ANTESSALA, FACHADA } from "../layout/layout-fuga.js";
import { CORES } from "../materiais/materiais-fuga.js";
import { criarFbm } from "../materiais/ruido.js";

/**
 * Cidade de fundo: casas instanciadas em blocos com dois níveis de detalhe, muralha, massas do
 * palácio ao longe e dunas.
 */

const CENTRO = new THREE.Vector2(0, ANTESSALA.centro[1] / 2 - 20);
const RAIO_CIDADE = Math.max(300, -ANTESSALA.centro[1] / 2 + 150);
const BLOCO = 80;
const DISTANCIA_DETALHE = 150;

function peca(sx, sy, sz, x, y, z, tom, ao = 0.7) {
  const g = new THREE.BoxGeometry(sx, sy, sz).translate(x, y, z);
  const pos = g.attributes.position;
  const nor = g.attributes.normal;
  const cor = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i += 1) {
    const t = nor.getY(i) > 0.5 ? 1.08 : ao + (1 - ao) * Math.min(1, pos.getY(i) / 8);
    cor.fill(tom * t, i * 3, i * 3 + 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(cor, 3));
  return g;
}

/** Casa de 8×8×8 m que cada instância escala. */
function casaPerto() {
  const partes = [peca(8, 8, 8, 0, 4, 0, 1)];
  for (const s of [-1, 1]) {
    partes.push(peca(8, 0.5, 0.3, 0, 8.25, s * 3.85, 1.05, 1), peca(0.3, 0.5, 7.4, s * 3.85, 8.25, 0, 1.05, 1));
    for (const y of [2.2, 5.4]) {
      for (const d of [-2, 2]) {
        partes.push(peca(0.8, 1.2, 0.1, d, y, s * 4.02, 0.18, 1), peca(0.1, 1.2, 0.8, s * 4.02, y, d, 0.18, 1));
      }
    }
  }
  partes.push(peca(1.6, 1.2, 1.6, 1.5, 8.6, -1.2, 0.9, 1));
  return mergeGeometries(partes);
}
const casaLonge = () => mergeGeometries([peca(8, 8, 8, 0, 4, 0, 1), peca(8.2, 0.4, 8.2, 0, 8.1, 0, 1.1, 1)]);

/** Áreas ocupadas pela rota e pelo palácio. */
function reservado(x, z) {
  if (Math.abs(x) < 28 && z < 30 && z > FACHADA.z[1] - 4) return true;
  if (x > -44 && x < 44 && z <= FACHADA.z[1] + 2 && z > ANTESSALA.centro[1] - 46) return true;
  if (Math.abs(x) < 105 && z <= ANTESSALA.centro[1] - 70) return true;
  return false;
}

function criarDunas(m) {
  const g = new THREE.PlaneGeometry(2600, 2600, 96, 96).rotateX(-Math.PI / 2);
  const f = criarFbm(91, 8, 4);
  const pos = g.attributes.position;
  const cor = new Float32Array(pos.count * 3);
  const base = new THREE.Color(CORES.areia);
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const d = Math.hypot(x, z);
    const fora = THREE.MathUtils.smoothstep(d, RAIO_CIDADE + 10, RAIO_CIDADE + 160);
    const n = f((x + 1300) / 2600, (z + 1300) / 2600);
    const y = fora * (n * 70 - 10 + Math.sin(x * 0.02 + n * 6) * 6);
    pos.setY(i, Math.max(-0.2, y) - 0.05);
    const t = 0.85 + n * 0.3;
    cor.set([base.r * t, base.g * t, base.b * t], i * 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(cor, 3));
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, pos.getX(i) / 8, pos.getZ(i) / 8);
  g.computeVertexNormals();
  const malha = new THREE.Mesh(g, m.areia);
  malha.position.set(CENTRO.x, 0, CENTRO.y);
  malha.receiveShadow = true;
  malha.name = "fuga:dunas";
  return malha;
}

export function criarCidadeFundo({ grupo, m }) {
  const raiz = new THREE.Group();
  raiz.name = "fuga:fundo";
  grupo.add(raiz);
  const disposaveis = [];
  const sorteio = criarSorteio(2024);

  const dunas = criarDunas(m);
  raiz.add(dunas);
  disposaveis.push(dunas.geometry);

  const geoPerto = casaPerto();
  const geoLonge = casaLonge();
  const matCasa = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
  disposaveis.push(geoPerto, geoLonge, matCasa);

  const blocos = new Map();
  for (let x = -RAIO_CIDADE; x <= RAIO_CIDADE; x += 11) {
    for (let z = -RAIO_CIDADE; z <= RAIO_CIDADE; z += 11) {
      const px = x + (sorteio() - 0.5) * 2;
      const pz = CENTRO.y + z + (sorteio() - 0.5) * 2;
      const d = Math.hypot(px - CENTRO.x, pz - CENTRO.y);
      if (d > RAIO_CIDADE - 8 || reservado(px, pz) || sorteio() < 0.08) continue;
      // A cidade sobe em direção ao palácio.
      const subida = THREE.MathUtils.clamp((20 - pz) / 300, 0, 1);
      const h = 4 + sorteio() * 5 + subida * 6;
      const chave = `${Math.floor(px / BLOCO)},${Math.floor(pz / BLOCO)}`;
      if (!blocos.has(chave)) blocos.set(chave, []);
      blocos.get(chave).push({ x: px, z: pz, sx: 0.8 + sorteio() * 0.35, sy: h / 8, sz: 0.8 + sorteio() * 0.35, cor: CORES.adobe[Math.floor(sorteio() * 4)] });
    }
  }

  const matriz = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const cor = new THREE.Color();
  const lista = [];
  for (const casas of blocos.values()) {
    const niveis = [geoPerto, geoLonge].map((geo) => {
      const im = new THREE.InstancedMesh(geo, matCasa, casas.length);
      casas.forEach((c, i) => {
        matriz.compose(new THREE.Vector3(c.x, 0, c.z), q, new THREE.Vector3(c.sx, c.sy, c.sz));
        im.setMatrixAt(i, matriz);
        im.setColorAt(i, cor.set(c.cor));
      });
      im.computeBoundingSphere();
      im.receiveShadow = true;
      raiz.add(im);
      disposaveis.push(im);
      return im;
    });
    lista.push({ perto: niveis[0], longe: niveis[1], centro: niveis[0].boundingSphere.center.clone() });
  }

  // Marcos: muralha, torres, minaretes e o palácio distante.
  const lote = criarLote("fuga:marcos");
  const k = { lote, m, col: criarColisoes(), sorteio };
  const segmentos = 72;
  const comp = (2 * Math.PI * RAIO_CIDADE) / segmentos;
  for (let i = 0; i < segmentos; i += 1) {
    const a = (i / segmentos) * Math.PI * 2;
    const x = CENTRO.x + Math.cos(a) * RAIO_CIDADE;
    const z = CENTRO.y + Math.sin(a) * RAIO_CIDADE;
    const giro = Math.atan2(-Math.cos(a), -Math.sin(a));
    lote.em(x, 0, z, giro, () => {
      lote.caixa(m.arenito, CORES.adobe[2], 0, 7, 0, comp + 0.5, 14, 3);
      for (let j = -comp / 2 + 1; j < comp / 2; j += 2.4) lote.caixa(m.arenito, CORES.adobe[2], j, 14.6, 0, 1.2, 1.2, 1);
    });
    if (i % 6 === 0) torre(k, x, 0, z, 8, 22);
  }
  const marcos = [[-90, 90], [110, 40], [-140, -70], [130, -100], [70, 190], [-80, 210], [180, 120], [-190, 20]].map(([x, z]) => [x, CENTRO.y + z]);
  marcos.forEach(([x, z], i) => {
    lote.caixa(m.arenito, CORES.pedra, x, 7, z, 22, 14, 22);
    ameias(k, x - 11, x + 11, z - 11, z + 11, 14);
    cupula(k, x, 14, z, 8, { cor: i % 2 ? CORES.adobe[1] : CORES.turquesa });
    if (i % 2 === 0) minarete(k, x + 14, 0, z + 8, 30);
  });

  // Massas do palácio atrás da antessala.
  const zp = ANTESSALA.centro[1] - 90;
  const massas = [[-45, zp, 30, 30, 30], [45, zp - 10, 34, 32, 30], [0, zp - 25, 40, 46, 30], [-90, zp - 10, 26, 26, 26], [90, zp + 5, 24, 24, 24]];
  for (const [x, z, sx, h, sz] of massas) {
    lote.caixa(m.arenito, CORES.pedra, x, h / 2, z, sx, h, sz);
    ameias(k, x - sx / 2, x + sx / 2, z - sz / 2, z + sz / 2, h, CORES.pedra, 2.4);
    cupula(k, x, h, z, Math.min(sx, sz) * 0.35, { cor: CORES.ouro, tambor: CORES.pedraClara });
  }
  minarete(k, -26, 0, zp - 45, 64, 2.4);
  minarete(k, 26, 0, zp - 45, 64, 2.4);
  disposaveis.push(...lote.finalizar(raiz, { sombra: false }));

  return {
    grupo: raiz,
    /** Escolhe o nível de detalhe de cada bloco pela distância à câmera. */
    sincronizarVista(observador) {
      for (const b of lista) {
        const perto = Math.hypot(b.centro.x - observador.x, b.centro.z - observador.z) < DISTANCIA_DETALHE;
        b.perto.visible = perto;
        b.longe.visible = !perto;
      }
    },
    liberar() {
      raiz.removeFromParent();
      for (const d of disposaveis) d.dispose();
    },
  };
}
