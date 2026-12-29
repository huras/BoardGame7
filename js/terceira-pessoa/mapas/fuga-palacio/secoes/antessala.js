import * as THREE from "three";
import { braseiro, floreira, leao, tapete } from "../kit/aderecos.js";
import { arcada, balaustrada, coluna, cupula, molduraVao } from "../kit/arquitetura.js";
import * as F from "../kit/formas.js";
import { ANTESSALA, FACHADA } from "../layout/layout-fuga.js";
import { CORES } from "../materiais/materiais-fuga.js";
import { criarPisoAntessala } from "./piso-antessala.js";

const VAOS = 12;

/** Antessala do trono: salão redondo de mármore e ouro. */
export function montarAntessala(c, disposaveis) {
  const { lote, m, col, grupo } = c;
  const fino = c.fino;
  const { centro: [cx, cz], raio, piso, altura, entrada, porta } = ANTESSALA;
  const ponto = (a, r) => [cx + Math.sin(a) * r, cz + Math.cos(a) * r];

  // Embasamento e piso.
  lote.cilindro(m.arenito, CORES.pedra, cx, (piso - 0.05) / 2, cz, raio + 0.8, piso - 0.05, { lados: 48 });
  lote.cilindro(m.arenito, CORES.pedraClara, cx, piso - 0.4, cz, raio + 1.2, 0.6, { lados: 48 });
  col.prisma(cx, 0, cz, raio + 0.6, piso, 32);
  for (const y of [10, 20]) lote.cilindro(m.arenito, CORES.pedraEscura, cx, y, cz, raio + 1.1, 0.6, { lados: 48 });
  for (let i = 0; i < 24; i += 1) {
    const a = (i / 24) * Math.PI * 2;
    const [x, z] = ponto(a, raio + 0.8);
    lote.em(x, 0, z, a, () => {
      if (i % 2) lote.caixa(m.arenito, CORES.pedraClara, 0, piso / 2, 0.1, 0.9, piso - 1, 0.5);
      else for (const y of [12, 22]) {
        lote.geo(m.liso, CORES.janela, F.janelaArco(), 0, y, 0.05, { escala: [1.8, 2.4, 1], oclusao: 0 });
        lote.geo(m.arenito, CORES.pedraClara, F.molduraArco(0.9, 0.25, 0.2), 0, y + 2.4, 0.1);
      }
    });
  }
  const chao = criarPisoAntessala(raio + 0.4);
  chao.malha.position.set(cx, piso + 0.005, cz);
  grupo.add(chao.malha);
  disposaveis.push({ dispose: chao.liberar });

  // Soleira entre a última saliência e o salão.
  lote.bloco(m.marmore, CORES.marmore, -entrada / 2, piso - 1, cz + raio - 1, entrada / 2, piso - 0.01, cz + raio + 0.2);
  col.bloco(-entrada / 2, piso - 1, cz + raio - 1, entrada / 2, piso, cz + raio + 0.2);

  const passo = (Math.PI * 2) / VAOS;
  const corda = 2 * raio * Math.tan(passo / 2);
  for (let i = 0; i < VAOS; i += 1) {
    const a = i * passo;
    const [x, z] = ponto(a, raio);
    if (i === VAOS / 2) {
      portalTrono(c, x, piso, z, a, corda, altura, porta);
      continue;
    }
    const vao = i === 0 ? entrada : 5.6;
    arcada(c, x, piso, z, a, { largura: corda + 0.3, altura, espessura: 1, vao, mola: 5.5, mat: m.marmore, cor: CORES.marmore, moldura: CORES.ouro, matMoldura: m.ouro });
    if (i !== 0) {
      const tx = Math.cos(a);
      const tz = -Math.sin(a);
      balaustrada(c, [x - tx * vao / 2, z - tz * vao / 2], [x + tx * vao / 2, z + tz * vao / 2], piso);
      c.feixes.push({ posicao: [x, piso + 6.5, z], angulo: a });
    }
    // Painel azul acima do arco.
    lote.em(x, piso, z, a, () => {
      lote.caixa(m.liso, 0x3e5f86, 0, 9.8, -0.52, 3, 0.9, 0.05);
      lote.caixa(m.ouro, CORES.ouro, 0, 9.8, -0.51, 3.3, 1.15, 0.03);
    });
  }

  // Colunas entre os vãos.
  for (let i = 0; i < VAOS; i += 1) {
    const a = (i + 0.5) * passo;
    const [x, z] = ponto(a, raio - 1.1);
    coluna(c, x, piso, z, altura - 0.4, 0.45);
    const [fx, fz] = ponto(a, raio - 2.4);
    if (i !== VAOS / 2 - 1 && i !== VAOS / 2) floreira(c, fx, piso, fz, 1.1);
  }

  // Entablamento e teto em cúpula.
  const anelTeto = new THREE.CylinderGeometry(raio + 1, raio + 1, 1.2, 48, 1, true);
  const teto = new THREE.SphereGeometry(raio + 0.6, 48, 16, 0, Math.PI * 2, 0, Math.PI / 2);
  const matTeto = new THREE.MeshStandardMaterial({ color: 0xe9dcc4, roughness: 0.6, side: THREE.BackSide });
  const cupulaInterna = new THREE.Mesh(teto, matTeto);
  cupulaInterna.position.set(cx, piso + altura + 1, cz);
  cupulaInterna.scale.y = 0.45;
  cupulaInterna.castShadow = true;
  grupo.add(cupulaInterna);
  disposaveis.push(teto, matTeto);
  lote.geo(m.marmore, CORES.marmore, anelTeto, cx, piso + altura + 0.5, cz);
  anelTeto.dispose();
  for (let i = 0; i < 48; i += 1) {
    const a = (i / 48) * Math.PI * 2;
    const [x, z] = ponto(a, raio - 0.4);
    lote.caixa(m.marmore, CORES.marmore, x, piso + altura + 0.5, z, 2.2, 1.2, 0.4, a);
  }
  const forro = new THREE.RingGeometry(raio - 0.6, raio + 1, 48);
  forro.rotateX(Math.PI / 2);
  lote.geo(m.marmore, CORES.marmore, forro, cx, piso + altura - 0.1, cz);
  forro.dispose();
  lote.geo(m.ouro, CORES.ouro, F.anel(raio - 0.7, raio - 0.3), cx, piso + altura + 1.1, cz);
  for (let i = 0; i < VAOS; i += 1) {
    const a = i * passo;
    let ant = null;
    for (let j = 0; j <= 8; j += 1) {
      const t = (j / 8) * Math.PI * 0.45;
      const r = (raio + 0.3) * Math.cos(t);
      const [x, z] = ponto(a, r);
      const p = [x, piso + altura + 1 + (raio + 0.3) * 0.45 * Math.sin(t) - 0.1, z];
      if (ant) lote.barra(m.ouro, CORES.ouro, ant, p, 0.18);
      ant = p;
    }
  }
  lote.geo(m.ouro, CORES.ouro, F.cupula(32), cx, piso + altura + 1.1, cz, { escala: [raio + 1, raio * 0.5, raio + 1] });
  lote.cilindro(m.ouro, CORES.ouro, cx, piso + altura + 12, cz, 0.4, 4, { lados: 8, topo: 0.02 });
  col.prisma(cx, piso + altura, cz, raio + 1, 1.2, 16);

  // Caminho de honra até o trono.
  const zNorte = cz - raio;
  tapete(fino, -1.6, 1.6, zNorte + 0.6, cz - 6.8, piso + 0.01, CORES.vermelho, CORES.ouro);
  for (const s of [-1, 1]) {
    balaustrada(c, [s * 3.2, zNorte + 2.2], [s * 3.2, cz - 7.5], piso);
    for (const dz of [3.2, 7]) c.chamas.push(braseiro(c, s * 4.4, piso, zNorte + dz));
    floreira(c, s * 4.4, piso, zNorte + 5.1, 0.9);
  }

  // Leões e floreiras em volta do medalhão.
  for (const a of [0.55, -0.55, 1.35, -1.35, 2.2, -2.2]) {
    const [x, z] = ponto(a, 8.2);
    leao(c, x, piso, z, a + Math.PI);
    const [fx, fz] = ponto(a + 0.22 * Math.sign(a), 8.6);
    floreira(c, fx, piso, fz, 1);
  }
  for (const s of [-1, 1]) {
    balaustrada(c, ponto(s * 0.75, 7.4), ponto(s * 1.15, 7.4), piso);
    balaustrada(c, ponto(s * 1.55, 7.4), ponto(s * 2.0, 7.4), piso);
  }

  // Corpo do palácio atrás das portas do trono.
  // Estreito, para os arcos vizinhos continuarem abertos para a cidade.
  lote.bloco(m.arenito, CORES.pedra, -4.2, 0, zNorte - 20, 4.2, piso + altura + 1, zNorte - 0.6);
  cupula(c, 0, piso + altura + 1, zNorte - 10, 3.6, { cor: CORES.turquesa, tambor: CORES.pedraClara });
  // Ligação com a fachada dos andaimes.
  lote.bloco(m.arenito, CORES.pedra, FACHADA.x - 24, 0, cz - 4, -raio - 0.5, piso - 1, cz + raio + 1.5);
  lote.bloco(m.arenito, CORES.pedra, -raio - 0.5, 0, cz + 8, FACHADA.x, piso - 1.2, cz + raio + 1.5);

  return { piso: chao, sonda: new THREE.Vector3(cx, piso + 2, cz) };
}

function portalTrono(c, x, y, z, giro, largura, altura, porta) {
  const { lote, m, col } = c;
  lote.em(x, y, z, giro, () => {
    lote.geo(m.marmore, CORES.marmore, F.paredeArco(largura + 0.3, altura, 1.2, porta, 5));
    molduraVao(lote, m.ouro, CORES.ouro, porta, 5, 0.5, 1.5);
    // Folhas da porta.
    lote.geo(m.ouro, 0xc8923a, F.janelaArco(), 0, 0, 0.1, { escala: [porta, 5, 1], giro: Math.PI, oclusao: 0.2 });
    lote.caixa(m.ouro, CORES.bronze, 0, 3.8, 0.05, 0.12, 7.6, 0.1);
    for (const s of [-1, 1]) {
      for (let j = 0; j < 4; j += 1) {
        lote.caixa(m.ouro, 0xf0c060, s * porta * 0.25, 0.9 + j * 1.3, 0.05, porta * 0.32, 0.95, 0.06);
        lote.geo(m.ouro, CORES.bronze, F.esfera(0), s * porta * 0.25, 0.9 + j * 1.3, 0, { escala: 0.14 });
      }
      lote.geo(m.ouro, 0xffe0a0, F.esfera(1), s * 0.35, 2.2, -0.05, { escala: 0.12 });
    }
  });
  col.caixa(x, y + altura / 2, z, largura + 0.3, altura, 1.2, giro);
}
