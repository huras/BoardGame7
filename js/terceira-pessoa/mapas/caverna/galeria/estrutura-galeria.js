import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { colisaoCaixa, criarLote, guardaCorpo } from "../../fabrica/kit-modular.js";
import { criarSorteio } from "../../../../manequim-lowpoly/geometria.js";
import { faixaExtrudada, geometriaCostela, geometriaPortico, montarBerco, montarFachada, tampaPerfil } from "./geometria-galeria.js";
import { aplicarLuzCeu } from "./iluminacao-galeria.js";
import { BERCOS, GALERIA, X_FIM, X_INICIO, centroBaia, perfilInterno, xCostelas, xCostelasLocais, xPorticos } from "./medidas-galeria.js";

/**
 * Estrutura da galeria: tudo o que é igual em todas as baías vira uma montagem feita uma vez e
 * instanciada 15 vezes (costelas, pórticos, parede do fundo, fachada, berços, pintura do chão);
 * o que corre de ponta a ponta (casca do teto, verga, piso) é uma peça só. Sem nada escondido
 * por distância: são poucas draw calls para a galeria inteira, com o detalhe miúdo em
 * `detalhes-baia.js`.
 *
 * Colisões em caixas limpas: piso, parede do fundo com o vão do tubo 1, pernas de costelas e
 * pórticos, colunas da fachada, berços, paredes das pontas e uma mureta invisível na borda do
 * cânion (o guarda-corpo é o visual dela).
 */

const COMPRIMENTO = X_FIM - X_INICIO;
const CENTRO_X = (X_INICIO + X_FIM) / 2;
const { fundo, frente, piso, topo, pe, largura: LARGURA_BAIA } = GALERIA;
const MEIA_BAIA = LARGURA_BAIA / 2;
const ESPESSURA_PAREDE = 1;
/** Pintura do chão: grossa o bastante para não brigar com o piso no depth a 150 m (câmera vê 2 km). */
const TINTA = 0.03;
const Y_TINTA = GALERIA.piso + TINTA / 2;

/**
 * Finaliza o lote num grupo temporário e troca cada malha por uma InstancedMesh com uma instância
 * por X pedido (montagem feita em torno de x = 0).
 * @returns {{ malhas: THREE.InstancedMesh[], geometrias: THREE.BufferGeometry[] }}
 */
function instanciarLote(l, pai, xs, nome, { sombra = false } = {}) {
  const temporario = new THREE.Group();
  const geometrias = l.finalizar(temporario, { sombra, receber: true });
  const matriz = new THREE.Matrix4();
  const malhas = [];
  for (const malha of temporario.children) {
    const im = new THREE.InstancedMesh(malha.geometry, malha.material, xs.length);
    im.name = `${nome}:${malha.material.name || malha.material.type}`;
    for (let i = 0; i < xs.length; i += 1) im.setMatrixAt(i, matriz.makeTranslation(xs[i], 0, 0));
    im.castShadow = sombra && !malha.material.transparent;
    im.receiveShadow = true;
    im.computeBoundingSphere();
    pai.add(im);
    malhas.push(im);
  }
  return { malhas, geometrias };
}

/** Atlas dos números das baías (4 × 4 células): "BAÍA" pequeno em cima e o número grande. */
function atlasNumeros() {
  const celula = 256;
  const canvas = document.createElement("canvas");
  canvas.width = celula * 4;
  canvas.height = celula * 4;
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (let k = 1; k <= GALERIA.baias; k += 1) {
    const i = k - 1;
    const cx = (i % 4) * celula + celula / 2;
    const cy = Math.floor(i / 4) * celula + celula / 2;
    ctx.font = "700 34px 'Arial Narrow', Arial, sans-serif";
    ctx.fillText("BAÍA", cx, cy - 86);
    ctx.font = "900 168px 'Arial Narrow', Impact, Arial, sans-serif";
    ctx.fillText(String(k).padStart(2, "0"), cx, cy + 22);
  }
  // Desgaste: falhas na tinta (mesmas em todos os números, ninguém compara).
  const sorteio = criarSorteio(7781);
  ctx.globalCompositeOperation = "destination-out";
  for (let n = 0; n < 900; n += 1) {
    ctx.globalAlpha = 0.25 + sorteio() * 0.6;
    const r = 1 + sorteio() * 5;
    ctx.beginPath();
    ctx.arc(sorteio() * canvas.width, sorteio() * canvas.height, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** Plano com UV apontando para a célula do número `k` no atlas. */
function planoNumero(k, tamanho) {
  const geo = new THREE.PlaneGeometry(tamanho, tamanho);
  const i = k - 1;
  const coluna = i % 4;
  const linha = Math.floor(i / 4);
  const uv = geo.attributes.uv;
  for (let v = 0; v < uv.count; v += 1) {
    uv.setXY(v, (coluna + uv.getX(v)) / 4, 1 - (linha + 1 - uv.getY(v)) / 4);
  }
  return geo;
}

/**
 * @param {{
 *   grupo: THREE.Object3D,
 *   m: Record<string, THREE.Material>,
 *   pisoMolhado: THREE.Material,
 *   col: any[],
 *   luzCeu: { fatorCeu: { value: number }, reflexo: THREE.Texture | null },
 * }} p
 */
export function criarEstruturaGaleria({ grupo, m, pisoMolhado, col, luzCeu }) {
  const disposaveis = [];
  const instancias = [];
  const xsBaias = Array.from({ length: GALERIA.baias }, (_, i) => centroBaia(i + 1));
  const xsOutras = xsBaias.filter((_, i) => i + 1 !== GALERIA.baiaEstrela);

  /* ---------- costelas e pórticos ---------- */
  const geoCostela = geometriaCostela();
  const geoPortico = geometriaPortico();
  disposaveis.push(geoCostela, geoPortico);
  const matriz = new THREE.Matrix4();
  const costelas = new THREE.InstancedMesh(geoCostela, m.aco, xCostelas().length);
  xCostelas().forEach((x, i) => costelas.setMatrixAt(i, matriz.makeTranslation(x, 0, 0)));
  const porticos = new THREE.InstancedMesh(geoPortico, m.concreto, xPorticos().length);
  xPorticos().forEach((x, i) => porticos.setMatrixAt(i, matriz.makeTranslation(x, 0, 0)));
  for (const im of [costelas, porticos]) {
    im.name = `galeria:${im === costelas ? "costelas" : "porticos"}`;
    im.receiveShadow = true;
    im.computeBoundingSphere();
    grupo.add(im);
    instancias.push(im);
  }
  const { costela, portico, verga } = GALERIA;
  for (const x of xCostelas()) colisaoCaixa(col, x, pe / 2, fundo + costela.espessura / 2, costela.largura, pe, costela.espessura);
  for (const x of xPorticos()) {
    colisaoCaixa(col, x, pe / 2, fundo + portico.espessura / 2, portico.largura, pe, portico.espessura);
    colisaoCaixa(col, x, pe / 2, frente - portico.espessura / 2, portico.largura, pe, portico.espessura);
  }

  /* ---------- peças de ponta a ponta: casca, verga, terças, piso, tampas ---------- */
  const corrido = criarLote("galeria:corrido");
  corrido.adicionar(faixaExtrudada(perfilInterno().slice(1, 5), GALERIA.laje, COMPRIMENTO), m.teto, [CENTRO_X, 0, 0]);
  // Verga: a viga da frente onde as costelas apoiam; o vão livre para o cânion fica embaixo dela.
  corrido.caixa(m.concreto, CENTRO_X, pe - verga.altura / 2, frente - verga.profundidade / 2, COMPRIMENTO, verga.altura, verga.profundidade);
  corrido.caixa(m.listras, CENTRO_X, pe - verga.altura - 0.25, frente - 0.4, COMPRIMENTO, 0.5, 0.8);
  // Terças: vigas longitudinais sob a casca, entre as costelas (o "xadrez" do teto).
  for (let z = fundo + GALERIA.chanfro + 8; z < frente - GALERIA.chanfro - 4; z += 12) {
    corrido.caixa(m.grafite, CENTRO_X, topo - 0.45, z, COMPRIMENTO, 0.9, 0.7);
  }
  const p = perfilInterno();
  for (const [a, b] of [[p[1], p[2]], [p[3], p[4]]]) {
    const angulo = Math.atan2(b[1] - a[1], b[0] - a[0]);
    for (const t of [0.3, 0.7]) {
      const z = a[0] + (b[0] - a[0]) * t;
      const y = a[1] + (b[1] - a[1]) * t;
      const geo = new THREE.BoxGeometry(COMPRIMENTO, 0.9, 0.7);
      corrido.adicionar(geo, m.grafite, [CENTRO_X, y - Math.cos(angulo) * 0.45, z + Math.sin(angulo) * 0.45], [-angulo, 0, 0]);
    }
  }
  // Piso: placa grossa (a borda aparece do cânion) com chanfro metálico na quina.
  corrido.caixa(pisoMolhado, CENTRO_X, piso - 1.5, (fundo + frente) / 2, COMPRIMENTO, 3, frente - fundo);
  corrido.caixa(m.aco, CENTRO_X, piso - 0.12, frente - 0.1, COMPRIMENTO, 0.26, 0.3);
  // Calha do fundo com grelha, de ponta a ponta.
  corrido.caixa(m.grade, CENTRO_X, piso + 0.012, fundo + 1.4, COMPRIMENTO, 0.02, 1.2);
  corrido.caixa(m.borracha, CENTRO_X, piso + 0.004, fundo + 1.4, COMPRIMENTO, 0.006, 1.24);
  // Tampas das pontas: a galeria acaba em parede (do lado de fora é rocha).
  for (const [x, lado] of [[X_INICIO, -1], [X_FIM, 1]]) {
    corrido.adicionar(tampaPerfil(ESPESSURA_PAREDE), m.paredeMetal, [x + (lado * ESPESSURA_PAREDE) / 2, 0, 0]);
    colisaoCaixa(col, x + (lado * ESPESSURA_PAREDE) / 2, topo / 2, (fundo + frente) / 2, ESPESSURA_PAREDE, topo, frente - fundo + 2);
  }
  disposaveis.push(...corrido.finalizar(grupo, { sombra: false }));
  colisaoCaixa(col, CENTRO_X, piso - 0.5, (fundo + frente) / 2, COMPRIMENTO + 2, 1, frente - fundo + 2);
  // Borda do cânion: mureta invisível com a face no guarda-corpo (z = frente − 0,35), que é o visual.
  colisaoCaixa(col, CENTRO_X, piso + 1.5, frente + 0.15, COMPRIMENTO, 3, 1);

  /* ---------- parede do fundo, por baía (vão da porta no centro) ---------- */
  const { porta } = GALERIA;
  const meiaPorta = porta.largura / 2;
  const zParede = fundo - ESPESSURA_PAREDE / 2;
  const baia = criarLote("galeria:baia");
  for (const lado of [-1, 1]) {
    const largura = MEIA_BAIA - meiaPorta;
    baia.caixa(m.paredeMetal, lado * (meiaPorta + largura / 2), pe / 2, zParede, largura, pe, ESPESSURA_PAREDE);
  }
  baia.caixa(m.paredeMetal, 0, (porta.altura + pe) / 2, zParede, porta.largura, pe - porta.altura, ESPESSURA_PAREDE);
  // Cintas e rodapé da parede.
  for (const y of [GALERIA.fachada.base + GALERIA.fachada.niveis * GALERIA.fachada.alturaNivel + 5, 62]) {
    baia.caixa(m.grafite, 0, y, fundo + 0.15, LARGURA_BAIA, 0.8, 0.3);
  }
  // O rodapé para na moldura: atravessando o vão, parece uma barra trancando a porta.
  const fimMoldura = meiaPorta + 0.6;
  for (const lado of [-1, 1]) {
    baia.caixa(m.concreto, lado * (fimMoldura + MEIA_BAIA) / 2, 0.6, fundo + 0.2, MEIA_BAIA - fimMoldura, 1.2, 0.4);
  }
  // Moldura de perigo. As laterais ficam 6 cm para fora do vão, longe do metal da boca.
  const folgaListra = 0.06;
  for (const lado of [-1, 1]) baia.caixa(m.listras, lado * (meiaPorta + 0.3 + folgaListra), porta.altura / 2, fundo + 0.45, 0.6, porta.altura, 0.5);
  baia.caixa(m.listras, 0, porta.altura + 0.3, fundo + 0.45, porta.largura + 1.2, 0.6, 0.5);
  // Pintura do chão: divisas da baía, corredor de pedestres no fundo, faixa de borda.
  for (const lado of [-1, 1]) baia.caixa(m.amarelo, lado * (MEIA_BAIA - 4.5), Y_TINTA, (fundo + frente) / 2 + 3, 0.35, TINTA, frente - fundo - 14);
  for (const z of [fundo + 10, fundo + 14]) baia.caixa(m.amarelo, 0, Y_TINTA, z, LARGURA_BAIA - 9, TINTA, 0.3);
  for (let x = -MEIA_BAIA + 8; x < MEIA_BAIA - 6; x += 4) baia.caixa(m.branco, x, Y_TINTA, fundo + 12, 2, TINTA, 0.25);
  baia.caixa(m.listras, 0, Y_TINTA, frente - 1.6, LARGURA_BAIA - portico.largura, TINTA, 1);
  guardaCorpo(baia, m, [], [-MEIA_BAIA + portico.largura / 2, frente - 0.35], [MEIA_BAIA - portico.largura / 2, frente - 0.35], piso);
  const fachada = montarFachada(baia, m);
  const montagemBaia = instanciarLote(baia, grupo, xsBaias, "galeria:baia");
  disposaveis.push(...montagemBaia.geometrias);
  instancias.push(...montagemBaia.malhas);

  // Colisão da parede: o vão só fica aberto na baía da Estrela (o tubo 1 entra por ali).
  const xPorta = GALERIA.centroEstrela;
  colisaoCaixa(col, (X_INICIO + xPorta - meiaPorta) / 2, topo / 2, zParede, xPorta - meiaPorta - X_INICIO, topo, ESPESSURA_PAREDE);
  colisaoCaixa(col, (xPorta + meiaPorta + X_FIM) / 2, topo / 2, zParede, X_FIM - xPorta - meiaPorta, topo, ESPESSURA_PAREDE);
  colisaoCaixa(col, xPorta, (porta.altura + topo) / 2, zParede, porta.largura, topo - porta.altura, ESPESSURA_PAREDE);
  for (const x of xsBaias) for (const c of fachada.colunas) colisaoCaixa(col, x + c.x, 15, c.z, 0.7, 30, 0.7);
  // Passarelas, guardas, escadas e frente dos módulos: as caixas locais da fachada repetidas por baía.
  const escadas = [];
  for (let k = 0; k < xsBaias.length; k += 1) {
    const x = xsBaias[k];
    for (const c of fachada.colisoes) col.push({ ...c, centro: [x + c.centro[0], c.centro[1], c.centro[2]] });
    for (const e of fachada.escadas) escadas.push({ ...e, id: `baia-${k + 1}:${e.id}`, base: { ...e.base, x: x + e.base.x } });
  }

  /* ---------- portas seladas (todas as baías menos a da Estrela) ---------- */
  const selada = criarLote("galeria:porta-selada");
  selada.caixa(m.grafite, 0, porta.altura / 2, fundo - 0.25, porta.largura, porta.altura, 0.5);
  for (let k = 0; k < 4; k += 1) selada.caixa(m.aco, 0, 0.5 + k * 1, fundo + 0.02, porta.largura - 0.4, 0.12, 0.08);
  selada.caixa(m.amarelo, 0, porta.altura / 2, fundo + 0.03, 0.18, porta.altura - 0.3, 0.06);
  selada.caixa(m.vermelho, 0, porta.altura + 0.9, fundo + 0.3, 0.5, 0.18, 0.12);
  const montagemSelada = instanciarLote(selada, grupo, xsOutras, "galeria:porta-selada");
  disposaveis.push(...montagemSelada.geometrias);
  instancias.push(...montagemSelada.malhas);

  /* ---------- berços vazios (todas as baías menos a da Estrela) ---------- */
  const berco = criarLote("galeria:berco");
  const colisoesBerco = montarBerco(berco, m);
  // Contorno pintado da área do berço.
  const zBerco = [BERCOS.selas[0] - 12, BERCOS.selas[BERCOS.selas.length - 1] + 12];
  const meiaBerco = BERCOS.largura / 2 + 8;
  for (const lado of [-1, 1]) {
    berco.caixa(m.amarelo, lado * meiaBerco, Y_TINTA, (zBerco[0] + zBerco[1]) / 2, 0.3, TINTA, zBerco[1] - zBerco[0]);
  }
  for (const z of zBerco) berco.caixa(m.amarelo, 0, Y_TINTA, z, meiaBerco * 2, TINTA, 0.3);
  const montagemBerco = instanciarLote(berco, grupo, xsOutras, "galeria:berco", { sombra: true });
  disposaveis.push(...montagemBerco.geometrias);
  instancias.push(...montagemBerco.malhas);
  for (const x of xsOutras) {
    for (const c of colisoesBerco) colisaoCaixa(col, x + c.centro[0], c.centro[1], c.centro[2], ...c.medidas);
  }

  /* ---------- janelas da fachada: quase todas apagadas ---------- */
  const geoJanela = new THREE.PlaneGeometry(1, 1);
  const matJanela = new THREE.MeshBasicMaterial({ color: 0xffffff });
  disposaveis.push(geoJanela, matJanela);
  const totalJanelas = fachada.janelas.length * xsBaias.length;
  const janelas = new THREE.InstancedMesh(geoJanela, matJanela, totalJanelas);
  janelas.name = "galeria:janelas";
  const sorteio = criarSorteio(5150);
  const cor = new THREE.Color();
  const quente = new THREE.Color(0xffb46a);
  const fria = new THREE.Color(0xa8d0ff);
  const apagada = new THREE.Color(0.014, 0.018, 0.024);
  const escala = new THREE.Vector3();
  const posicao = new THREE.Vector3();
  const giro = new THREE.Quaternion();
  let i = 0;
  for (let k = 0; k < xsBaias.length; k += 1) {
    const daEstrela = k + 1 === GALERIA.baiaEstrela;
    // Salas inteiras acesas ou apagadas: o sorteio é por módulo (grupos de vidraças vizinhas).
    let acesoModulo = 0;
    let ultimoY = -1;
    let ultimoX = -999;
    for (const j of fachada.janelas) {
      if (j.y !== ultimoY || Math.abs(j.x - ultimoX) > 3) {
        const r = sorteio();
        acesoModulo = daEstrela ? (r < 0.3 ? 1 : r < 0.4 ? 2 : 0) : r < 0.06 ? 1 : r < 0.09 ? 2 : 0;
      }
      ultimoY = j.y;
      ultimoX = j.x;
      escala.set(j.largura, j.altura, 1);
      posicao.set(xsBaias[k] + j.x, j.y, j.z);
      janelas.setMatrixAt(i, matriz.compose(posicao, giro, escala));
      const tremor = 0.7 + sorteio() * 0.5;
      if (acesoModulo === 1) cor.copy(quente).multiplyScalar(1.4 * tremor);
      else if (acesoModulo === 2) cor.copy(fria).multiplyScalar(1.1 * tremor);
      else cor.copy(apagada);
      janelas.setColorAt(i, cor);
      i += 1;
    }
  }
  janelas.computeBoundingSphere();
  grupo.add(janelas);
  instancias.push(janelas);

  /* ---------- números das baías (chão, parede do fundo e verga) ---------- */
  const atlas = atlasNumeros();
  const matNumero = new THREE.MeshStandardMaterial({
    map: atlas,
    color: 0xe0b84a,
    transparent: true,
    alphaTest: 0.35,
    depthWrite: false,
    roughness: 0.75,
    metalness: 0.05,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  aplicarLuzCeu(matNumero, luzCeu);
  const pecasNumero = [];
  for (let k = 1; k <= GALERIA.baias; k += 1) {
    const x = centroBaia(k);
    const chao = planoNumero(k, 26).rotateX(-Math.PI / 2).rotateY(Math.PI).translate(x - 30, piso + 0.03, frente - 22);
    const parede = planoNumero(k, 20).translate(x - 40, 46, fundo + 0.35);
    const cabecalho = planoNumero(k, 5.4).rotateY(Math.PI).translate(x, pe - verga.altura / 2, frente - verga.profundidade - 0.05);
    pecasNumero.push(chao, parede, cabecalho);
  }
  const geoNumeros = mergeGeometries(pecasNumero, false);
  for (const g of pecasNumero) g.dispose();
  disposaveis.push(geoNumeros, matNumero, atlas);
  const numeros = new THREE.Mesh(geoNumeros, matNumero);
  numeros.name = "galeria:numeros";
  numeros.renderOrder = 2;
  numeros.receiveShadow = true;
  grupo.add(numeros);

  return {
    janelas,
    /** Escadas de marinheiro escaláveis (uma por baía, coordenadas do mundo). */
    escadas,
    /** X locais das costelas (para os detalhes não atravessarem nada). */
    costelasLocais: xCostelasLocais(),
    liberar() {
      for (const im of instancias) {
        im.removeFromParent();
        im.dispose();
      }
      numeros.removeFromParent();
      for (const d of disposaveis) d.dispose();
    },
  };
}
