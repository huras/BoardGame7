import * as THREE from "three";
import { colisaoCaixa, escada, escadaMarinheiro, guardaCorpo, passarela, tubulacao } from "../../fabrica/kit-modular.js";
import { criarSorteio } from "../../../../manequim-lowpoly/geometria.js";
import { BERCOS, ESCADA_MARINHEIRO, GALERIA, perfilInterno, xCostelasLocais } from "./medidas-galeria.js";

/**
 * Peças da galeria. As do começo são geometria pura (perfil octogonal deslocado, faixa extrudada
 * ao longo de X, fitas de luz); as do fim são montagens no estilo do kit modular (berço vazio e
 * fachada de uma baía), feitas uma vez em torno da origem e depois instanciadas por baía.
 *
 * Plano do perfil: (z, y). Extrusão: ao longo de X, centrada na origem.
 */

/** Normal "para fora" de um trecho (z, y) → (z, y): a esquerda do sentido de percurso. */
function normalFora(a, b) {
  const dz = b[0] - a[0];
  const dy = b[1] - a[1];
  const l = Math.hypot(dz, dy);
  return [-dy / l, dz / l];
}

/**
 * Desloca uma polilinha aberta pela esquerda do percurso, com junta em meia-esquadria.
 * @param {[number, number][]} pontos
 * @param {number} distancia
 * @returns {[number, number][]}
 */
export function deslocarPolilinha(pontos, distancia) {
  const n = pontos.length;
  return pontos.map((p, i) => {
    const antes = i > 0 ? normalFora(pontos[i - 1], p) : null;
    const depois = i < n - 1 ? normalFora(p, pontos[i + 1]) : null;
    if (!antes || !depois) {
      const [nz, ny] = antes ?? depois;
      return [p[0] + nz * distancia, p[1] + ny * distancia];
    }
    let mz = antes[0] + depois[0];
    let my = antes[1] + depois[1];
    const ml = Math.hypot(mz, my);
    mz /= ml;
    my /= ml;
    const cosMeio = mz * antes[0] + my * antes[1];
    return [p[0] + (mz * distancia) / cosMeio, p[1] + (my * distancia) / cosMeio];
  });
}

/**
 * Faixa entre a polilinha (face interna) e o deslocamento dela (face externa), extrudada em X.
 * @param {[number, number][]} pontos perfil interno no plano (z, y)
 * @param {number} espessura
 * @param {number} largura medida em X
 * @param {number} [chanfro] bisel das arestas
 */
export function faixaExtrudada(pontos, espessura, largura, chanfro = 0) {
  const fora = deslocarPolilinha(pontos, espessura);
  const contorno = [...pontos, ...fora.reverse()];
  const forma = new THREE.Shape(contorno.map(([z, y]) => new THREE.Vector2(z, y)));
  const profundidade = Math.max(0.01, largura - chanfro * 2);
  const geo = new THREE.ExtrudeGeometry(forma, {
    depth: profundidade,
    bevelEnabled: chanfro > 0,
    bevelThickness: chanfro,
    bevelSize: chanfro,
    bevelSegments: 1,
    curveSegments: 1,
  });
  // Forma em (x = z, y = y), extrusão em +Z: centra e gira para a extrusão correr em X.
  geo.translate(0, 0, -profundidade / 2);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/** Placa cheia com o contorno do perfil inteiro (tampa das pontas da galeria), extrudada em X. */
export function tampaPerfil(espessura) {
  const forma = new THREE.Shape(perfilInterno().map(([z, y]) => new THREE.Vector2(z, y)));
  const geo = new THREE.ExtrudeGeometry(forma, { depth: espessura, bevelEnabled: false, curveSegments: 1 });
  geo.translate(0, 0, -espessura / 2);
  geo.rotateY(-Math.PI / 2);
  return geo;
}

/** Face interna de uma peça que entra `espessura` m na galeria a partir do perfil (casca). */
export function faceInterna(espessura) {
  return deslocarPolilinha(perfilInterno(), -espessura);
}

/**
 * Costela: perna do fundo, chanfro, teto e chanfro da frente (apoia na verga, sem perna na frente).
 * Fica por dentro da casca, saltada para a galeria (é ela que desenha o ritmo do teto).
 */
export function geometriaCostela() {
  const { espessura, largura } = GALERIA.costela;
  return faixaExtrudada(faceInterna(espessura).slice(0, 5), espessura, largura, 0.25);
}

/** Pórtico: o perfil inteiro, com as duas pernas até o chão, por dentro da casca. */
export function geometriaPortico() {
  const { espessura, largura } = GALERIA.portico;
  return faixaExtrudada(faceInterna(espessura), espessura, largura, 0.4);
}

/**
 * Fita de luz rente à face interna dos trechos pedidos (virada para dentro da galeria).
 * @param {[number, number][]} pontos
 * @param {number} largura em X
 * @param {number} recuo afastamento da face (m)
 */
export function fitaInterna(pontos, largura, recuo = 0.06) {
  const posicoes = [];
  const normais = [];
  const uvs = [];
  const indices = [];
  for (let i = 0; i < pontos.length - 1; i += 1) {
    const a = pontos[i];
    const b = pontos[i + 1];
    const [nz, ny] = normalFora(a, b);
    // Para dentro é o contrário de "para fora".
    const dz = -nz * recuo;
    const dy = -ny * recuo;
    const base = posicoes.length / 3;
    for (const [p, v] of [[a, 0], [b, 1]]) {
      for (const [x, u] of [[-largura / 2, 0], [largura / 2, 1]]) {
        posicoes.push(x, p[1] + dy, p[0] + dz);
        normais.push(0, -ny, -nz);
        uvs.push(u, v);
      }
    }
    indices.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(posicoes, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(normais, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  // Vira as faces para a normal guardada (o enrolamento depende do sentido do trecho).
  const pos = geo.attributes.position;
  const t = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const normalFace = new THREE.Vector3();
  const ref = new THREE.Vector3();
  for (let f = 0; f < indices.length; f += 3) {
    for (let k = 0; k < 3; k += 1) t[k].fromBufferAttribute(pos, indices[f + k]);
    normalFace.subVectors(t[1], t[0]).cross(ref.subVectors(t[2], t[0]));
    ref.fromBufferAttribute(geo.attributes.normal, indices[f]);
    if (normalFace.dot(ref) < 0) {
      const tmp = indices[f + 1];
      indices[f + 1] = indices[f + 2];
      indices[f + 2] = tmp;
    }
  }
  geo.setIndex(indices);
  return geo;
}

/** Trechos da face interna das costelas que levam fita de luz: os dois chanfros e o teto (B → E). */
export function trechosFita() {
  return faceInterna(GALERIA.costela.espessura).slice(1, 5);
}

/* ======================= montagens (kit) ======================= */

/**
 * Berço vazio de nave grande: três selas hidráulicas ao longo de z, centradas em x = 0.
 * Peças para um lote; devolve as caixas de colisão relativas ao centro da baía.
 * @param {ReturnType<typeof import("../../fabrica/kit-modular.js").criarLote>} l
 * @param {Record<string, THREE.Material>} m
 */
export function montarBerco(l, m) {
  const { selas, largura, altura, profundidade } = BERCOS;
  const colisoes = [];
  const meia = largura / 2;
  for (const z of selas) {
    // Sapata de concreto, torres laterais e a viga em berço (côncava, para o casco).
    l.caixa(m.concreto, 0, 0.35, z, largura + 4, 0.7, profundidade + 3);
    l.caixa(m.listras, 0, 0.71, z + (profundidade + 3) / 2 - 0.3, largura + 4, 0.02, 0.6);
    l.caixa(m.listras, 0, 0.71, z - (profundidade + 3) / 2 + 0.3, largura + 4, 0.02, 0.6);
    for (const lado of [-1, 1]) {
      const x = lado * (meia - 2.5);
      l.caixa(m.grafite, x, altura / 2, z, 5, altura, profundidade);
      l.caixa(m.amarelo, x, 1.4, z, 5.1, 1.6, profundidade + 0.1);
      for (let k = 0; k < 3; k += 1) l.caixa(m.listras, x, 0.9 + k * 0.55, z, 5.12, 0.18, profundidade + 0.12);
      // Degraus de manutenção na face de fora da torre.
      for (let y = 1.2; y < altura - 1; y += 0.45) l.caixa(m.aco, lado * (meia + 0.05), y, z + profundidade / 2 - 1, 0.1, 0.06, 1.1);
      colisoes.push({ centro: [x, altura / 2, z], medidas: [5, altura, profundidade] });
    }
    const segmentos = 10;
    const fundoBerco = altura - 4.5;
    const yBerco = (x) => fundoBerco + 4.5 * (x / meia) ** 2;
    for (let i = 0; i < segmentos; i += 1) {
      const xa = -meia + (largura * i) / segmentos;
      const xb = -meia + (largura * (i + 1)) / segmentos;
      l.barra(m.amarelo, [xa, yBerco(xa), z], [xb, yBerco(xb), z], 1.4, profundidade - 1);
      const xm = (xa + xb) / 2;
      l.barra(m.borracha, [xa + 0.4, yBerco(xa) + 0.75, z], [xb - 0.4, yBerco(xb) + 0.75, z], 0.12, profundidade - 2);
      if (i % 3 === 1) l.caixa(m.grafite, xm, (yBerco(xm) - 0.7) / 2 + 0.7, z, 1.2, yBerco(xm) - 0.7 - 0.7, 1.2);
    }
    colisoes.push({ centro: [0, fundoBerco / 2 + 0.35, z], medidas: [largura - 10, fundoBerco - 0.7, profundidade - 2] });
    // Pistões hidráulicos (camisa escura e haste cromada) sob a viga.
    for (const x of [-meia * 0.55, -meia * 0.2, meia * 0.2, meia * 0.55]) {
      for (const dz of [-profundidade * 0.28, profundidade * 0.28]) {
        const topo = yBerco(x) - 0.7;
        l.cilindro(m.grafite, x, 0.7 + (topo - 0.7) * 0.3, z + dz, 0.75, (topo - 0.7) * 0.6, { lados: 16 });
        l.cilindro(m.cromo, x, 0.7 + (topo - 0.7) * 0.72, z + dz, 0.42, (topo - 0.7) * 0.56, { lados: 14 });
      }
    }
  }
  // Calha de serviço entre as selas: mangueiras e cabos no chão.
  const zs = [...selas].sort((a, b) => a - b);
  for (const lado of [-1, 1]) {
    tubulacao(l, m, [[lado * (meia + 3), 0.35, zs[0]], [lado * (meia + 3), 0.35, zs[zs.length - 1]]], 0.22, m.borracha);
  }
  return colisoes;
}

/** Guarda-corpo de `x0` a `x1` em `z`, interrompido nos vãos `[a, b]` (patamares, escada de marinheiro). */
function guardaComVaos(l, m, col, z, y, x0, x1, vaos) {
  let inicio = x0;
  for (const [a, b] of [...vaos].sort((p, q) => p[0] - q[0])) {
    if (a > inicio) guardaCorpo(l, m, col, [inicio, z], [a, z], y);
    inicio = Math.max(inicio, b);
  }
  if (x1 > inicio) guardaCorpo(l, m, col, [inicio, z], [x1, z], y);
}

/** Escadas entre níveis: pé em `x` no nível `nivel`, subindo no sentido `sentido` (±X). */
const ESCADAS_NIVEL = [
  { x: 38, sentido: 1, nivel: 0 },
  { x: -38, sentido: -1, nivel: 1 },
];
const ESCADA_NIVEL = { largura: 1.4, comprimento: 9, patamar: 1.8 };
/** Meia largura do vão na guarda sobre a escada de marinheiro. */
const VAO_MARINHEIRO = 0.45;

/**
 * Fachada de serviço de uma baía (centrada em x = 0, encostada em z = fundo): módulos empilhados
 * entre as costelas, passarelas com guarda-corpo, escadas entre níveis com patamares, escada de
 * marinheiro até o primeiro nível, dutos e canos correndo de ponta a ponta (emendam com as baías
 * vizinhas). Passarelas, patamares, guardas, escadas e a frente dos módulos colidem.
 * @returns {{ janelas: { x: number, y: number, z: number, largura: number, altura: number }[],
 *   colunas: { x: number, z: number }[], placas: { x: number, y: number, z: number }[],
 *   colisoes: any[], escadas: import("../../../escalada/metrica-escada.js").DescritorEscada[] }}
 *   janelas: vidraças (a instância acende ou não) · colunas: apoios no chão (colisão por baía) ·
 *   colisoes e escadas: locais à baía (a estrutura repete por baía)
 */
export function montarFachada(l, m) {
  const { fundo, largura: larguraBaia } = GALERIA;
  const { profundidade, base, niveis, alturaNivel } = GALERIA.fachada;
  const sorteio = criarSorteio(4407);
  const col = [];
  const janelas = [];
  const placas = [];
  const meia = larguraBaia / 2;
  const fundoModulo = profundidade - 2;
  const zFrente = fundo + fundoModulo;
  const zPasso = fundo + profundidade;
  const costelas = xCostelasLocais();
  const vaos = [];
  for (let i = 0; i < costelas.length - 1; i += 1) vaos.push((costelas[i] + costelas[i + 1]) / 2);

  for (let n = 0; n < niveis; n += 1) {
    const y0 = base + n * alturaNivel;
    const alturaModulo = alturaNivel - 0.6;
    for (const xc of vaos) {
      const tipo = sorteio();
      const larguraModulo = 16;
      if (tipo < 0.14) {
        // Vão sem módulo: só a estrutura e um tanque.
        l.caixa(m.grafite, xc, y0 + 0.2, fundo + fundoModulo / 2, larguraModulo, 0.4, fundoModulo);
        l.cilindro(m.acoClaro, xc - 3, y0 + 2.4, fundo + 2.5, 1.6, 4, { lados: 20 });
        l.cilindro(m.acoClaro, xc + 2, y0 + 2.4, fundo + 2.5, 1.6, 4, { lados: 20 });
        continue;
      }
      l.caixa(m.paredeMetal, xc, y0 + alturaModulo / 2, fundo + fundoModulo / 2, larguraModulo, alturaModulo, fundoModulo);
      // Quinas e cinta de topo.
      for (const dx of [-larguraModulo / 2, larguraModulo / 2]) l.caixa(m.grafite, xc + dx, y0 + alturaModulo / 2, zFrente - 0.15, 0.35, alturaModulo, 0.4);
      l.caixa(m.grafite, xc, y0 + alturaModulo - 0.2, zFrente, larguraModulo + 0.3, 0.4, 0.3);
      l.caixa(m.grafite, xc, y0 + 0.2, zFrente, larguraModulo + 0.3, 0.4, 0.3);
      if (tipo < 0.62) {
        // Faixa de vidraças com montantes.
        const panos = 9;
        const larguraFaixa = larguraModulo - 2;
        const yJanela = y0 + 3.1;
        l.caixa(m.grafite, xc, yJanela, zFrente + 0.02, larguraFaixa + 0.3, 2, 0.12);
        for (let k = 0; k < panos; k += 1) {
          const x = xc - larguraFaixa / 2 + (larguraFaixa * (k + 0.5)) / panos;
          janelas.push({ x, y: yJanela, z: zFrente + 0.1, largura: larguraFaixa / panos - 0.14, altura: 1.6 });
        }
        for (let k = 0; k <= panos; k += 1) l.caixa(m.grafite, xc - larguraFaixa / 2 + (larguraFaixa * k) / panos, yJanela, zFrente + 0.12, 0.1, 1.7, 0.08);
      } else if (tipo < 0.85) {
        // Persianas de ventilação e porta de serviço.
        for (let k = 0; k < 7; k += 1) l.caixa(m.aco, xc - 3, y0 + 1.6 + k * 0.5, zFrente + 0.08, 7, 0.1, 0.16);
        l.caixa(m.grafite, xc + 4.5, y0 + 1.15, zFrente + 0.06, 1.3, 2.3, 0.1);
        l.caixa(m.amarelo, xc + 4.5, y0 + 2.45, zFrente + 0.1, 1.5, 0.12, 0.1);
        placas.push({ x: xc + 4.5, y: y0 + 2.75, z: zFrente + 0.14 });
      } else {
        // Painel de equipamento: caixas, conduítes e um quadro elétrico.
        for (let k = 0; k < 4; k += 1) l.caixa(m.grafite, xc - 5 + k * 3.2, y0 + 2.2, zFrente + 0.35, 2.4, 2.8, 0.6);
        tubulacao(l, m, [[xc - 7, y0 + 4.6, zFrente + 0.3], [xc + 7, y0 + 4.6, zFrente + 0.3]], 0.12, m.laranja);
      }
    }
    // Frente dos módulos: parede para quem anda na passarela.
    colisaoCaixa(col, 0, y0 + alturaModulo / 2, zFrente - 0.2, larguraBaia, alturaModulo, 0.4);
    // Passarela contínua na frente do nível, com guarda-corpo (vãos nos patamares) e vigas.
    const yPiso = y0 + 0.05;
    const yTopo = yPiso + 0.04;
    l.caixa(m.grade, 0, yPiso, zFrente + 1, larguraBaia, 0.08, 2);
    colisaoCaixa(col, 0, yTopo - 0.1, zFrente + 1, larguraBaia, 0.2, 2);
    l.caixa(m.aco, 0, yPiso - 0.2, zPasso - 0.05, larguraBaia, 0.32, 0.12);
    const vaosGuarda = n === 0 ? [[ESCADA_MARINHEIRO.x - VAO_MARINHEIRO, ESCADA_MARINHEIRO.x + VAO_MARINHEIRO]] : [];
    for (const { x, sentido, nivel } of ESCADAS_NIVEL) {
      // Patamar do pé (nível da escada) e do alto (nível de cima), de fora da passarela.
      const { comprimento, patamar } = ESCADA_NIVEL;
      const ponta = nivel === n ? x : nivel + 1 === n ? x + sentido * comprimento : null;
      if (ponta === null) continue;
      const fora = nivel === n ? ponta - sentido * patamar : ponta + sentido * patamar;
      const [x0, x1] = [Math.min(ponta, fora), Math.max(ponta, fora)];
      vaosGuarda.push([x0, x1]);
      passarela(l, m, col, {
        x0,
        x1,
        z0: zPasso,
        z1: zPasso + ESCADA_NIVEL.largura + 0.1,
        y: yTopo,
        guarda: { sul: true, oeste: fora < ponta, leste: fora > ponta },
        apoios: false,
      });
    }
    guardaComVaos(l, m, col, zPasso - 0.08, yTopo, -meia, meia, vaosGuarda);
  }
  // Colunas que seguram as passarelas (do chão ao último nível).
  const colunas = [];
  const topo = base + niveis * alturaNivel;
  for (const x of [-50, -30, 30, 50]) {
    l.caixa(m.grafite, x, topo / 2, zPasso - 0.5, 0.7, topo, 0.7);
    l.caixa(m.amarelo, x, 1, zPasso - 0.5, 0.74, 2, 0.74);
    for (let k = 0; k < 3; k += 1) l.caixa(m.listras, x, 0.4 + k * 0.6, zPasso - 0.5, 0.76, 0.2, 0.76);
    colunas.push({ x, z: zPasso - 0.5 });
  }
  // Escadas entre níveis (presas na frente das passarelas) e escada de marinheiro até o primeiro.
  for (const { x, sentido, nivel } of ESCADAS_NIVEL) {
    escada(l, m, col, {
      x,
      z: zPasso + 0.1 + ESCADA_NIVEL.largura / 2,
      largura: ESCADA_NIVEL.largura,
      altura: alturaNivel,
      comprimento: ESCADA_NIVEL.comprimento,
      direcao: sentido > 0 ? "+x" : "-x",
      base: base + nivel * alturaNivel + 0.09,
    });
  }
  const marinheiro = escadaMarinheiro(l, m, col, {
    id: "fachada",
    x: ESCADA_MARINHEIRO.x,
    z: zPasso + ESCADA_MARINHEIRO.recuo,
    chao: GALERIA.piso,
    topo: base + 0.09,
    direcao: "+z",
    largura: ESCADA_MARINHEIRO.largura,
    ponte: ESCADA_MARINHEIRO.recuo,
  });
  // Dutos e canos de ponta a ponta.
  l.cilindro(m.acoClaro, 0, base + niveis * alturaNivel + 2, fundo + 1.6, 1.3, larguraBaia, { eixo: "x", lados: 18 });
  for (let x = -meia + 10; x < meia; x += 20) l.cilindro(m.grafite, x, base + niveis * alturaNivel + 2, fundo + 1.6, 1.45, 0.4, { eixo: "x", lados: 18 });
  l.cilindro(m.aco, 0, base - 0.8, fundo + 0.6, 0.35, larguraBaia, { eixo: "x", lados: 12 });
  l.cilindro(m.laranja, 0, base - 1.5, fundo + 0.6, 0.22, larguraBaia, { eixo: "x", lados: 12 });
  // Viga de borda sob o primeiro nível.
  l.caixa(m.aco, 0, base - 0.35, zFrente, larguraBaia, 0.7, 0.5);
  return { janelas, colunas, placas, colisoes: col, escadas: [marinheiro] };
}
