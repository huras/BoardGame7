import * as THREE from "three";
import { FERRAMENTA, POSE } from "./rig-pessoa.js";
import { criarGeometriaPessoa } from "./geometria-corpo.js";
import { criarGeometriaChamaTocha, criarMaterialChamaTocha } from "./chama-tocha.js";
import { criarGeometriasCabelo, criarGeometriaBarba } from "./cabelos.js";
import { criarGeometriaElmo } from "./elmos.js";
import { corpoDaSemente, novoCorpo, participacaoPenteado, ROUPA } from "./corpo-pessoa.js";

/** Folga dos lotes de cabelo sobre a fatia esperada da multidão (o sorteio oscila). */
const FOLGA_LOTE_CABELO = 2.5;
const MINIMO_LOTE_CABELO = 64;
const PARTICIPACAO_BARBA = 0.5 * 0.42;
/** Quanto o elmo sobe acima da cabeça (a carga na cabeça iria por cima). */
const ALTURA_ELMO = 0.12;
/** Comprimento do saiote do uniforme da guarda (metros abaixo da cintura). */
const SAIOTE_UNIFORME = 0.36;
/** Cabelo e barba de quem voa (cor linear, bem acima das naturais para brilhar dourado). */
const COR_CABELO_VOO = [1.0, 0.72, 0.12];
/** A chama não usa a cor da instância; o lote só pede uma para copiar. */
const COR_CHAMA = [1, 1, 1];

/**
 * Um InstancedMesh com os atributos de instância das pessoas. Corpo,
 * penteados e barba usam o mesmo formato, então o mesmo material serve a todos.
 */
function criarInstancias(geo, material, materialSombra, capacidade) {
  const atributo = (itens) => {
    const a = new THREE.InstancedBufferAttribute(new Float32Array(capacidade * itens), itens);
    a.setUsage(THREE.DynamicDrawUsage);
    return a;
  };
  const marcha = atributo(4);
  const estilo = atributo(4);
  const forma = atributo(4);
  const silhueta = atributo(4);
  const transicao = atributo(4);
  geo.setAttribute("aMarcha", marcha);
  geo.setAttribute("aEstilo", estilo);
  geo.setAttribute("aForma", forma);
  geo.setAttribute("aSilhueta", silhueta);
  geo.setAttribute("aTransicao", transicao);

  const mesh = new THREE.InstancedMesh(geo, material, capacidade);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.instanceColor = atributo(3);
  mesh.frustumCulled = false;
  if (materialSombra) {
    mesh.customDepthMaterial = materialSombra;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
  }
  mesh.count = 0;
  return {
    mesh,
    capacidade,
    n: 0,
    atributos: [mesh.instanceMatrix, mesh.instanceColor, marcha, estilo, forma, silhueta, transicao],
    matrizes: mesh.instanceMatrix.array,
    cores: mesh.instanceColor.array,
    marcha: marcha.array,
    estilo: estilo.array,
    forma: forma.array,
    silhueta: silhueta.array,
    transicao: transicao.array,
  };
}

/** Sobe para a GPU só a parte usada de cada buffer. */
function publicar(lote) {
  lote.mesh.count = lote.n;
  if (!lote.n) return;
  for (const a of lote.atributos) {
    a.clearUpdateRanges();
    a.addUpdateRange(0, lote.n * a.itemSize);
    a.needsUpdate = true;
  }
}

/**
 * Multidão da torre: corpo procedural (um draw), um lote por penteado, um de
 * barbas e as chamas das tochas. A aparência sai inteira da semente.
 */
export function criarLotePessoas(grupo, disposaveis, { capacidade, maxTochas, maxElmos = 256, material, materialSombra, uTempo }) {
  const corpo = criarInstancias(criarGeometriaPessoa(), material, materialSombra, capacidade);
  grupo.add(corpo.mesh);
  disposaveis.push(corpo.mesh.geometry);

  const lotesCabelo = criarGeometriasCabelo().map((geo, id) => {
    if (!geo) return null;
    const cap = Math.min(capacidade, Math.ceil(capacidade * participacaoPenteado(id) * FOLGA_LOTE_CABELO) + MINIMO_LOTE_CABELO);
    const lote = criarInstancias(geo, material, materialSombra, cap);
    grupo.add(lote.mesh);
    disposaveis.push(geo);
    return lote;
  });
  const capBarba = Math.min(capacidade, Math.ceil(capacidade * PARTICIPACAO_BARBA * FOLGA_LOTE_CABELO) + MINIMO_LOTE_CABELO);
  const barbas = criarInstancias(criarGeometriaBarba(), material, materialSombra, capBarba);
  grupo.add(barbas.mesh);
  disposaveis.push(barbas.mesh.geometry);
  const elmos = criarInstancias(criarGeometriaElmo(), material, materialSombra, Math.min(capacidade, maxElmos));
  grupo.add(elmos.mesh);
  disposaveis.push(elmos.mesh.geometry);
  const lotesExtras = [...lotesCabelo.filter(Boolean), barbas, elmos];

  const matChama = criarMaterialChamaTocha(uTempo);
  const chamas = criarInstancias(criarGeometriaChamaTocha(), matChama, null, maxTochas);
  grupo.add(chamas.mesh);
  disposaveis.push(chamas.mesh.geometry, matChama);

  const aparencia = novoCorpo();

  /** Copia a instância `i` do corpo para o lote extra (mesma matriz e mesmos atributos), com outra cor. */
  function copiarPara(lote, i, cor) {
    if (lote.n >= lote.capacidade) return;
    const j = lote.n++;
    lote.matrizes.set(corpo.matrizes.subarray(i * 16, i * 16 + 16), j * 16);
    lote.marcha.set(corpo.marcha.subarray(i * 4, i * 4 + 4), j * 4);
    lote.estilo.set(corpo.estilo.subarray(i * 4, i * 4 + 4), j * 4);
    lote.forma.set(corpo.forma.subarray(i * 4, i * 4 + 4), j * 4);
    lote.silhueta.set(corpo.silhueta.subarray(i * 4, i * 4 + 4), j * 4);
    lote.transicao.set(corpo.transicao.subarray(i * 4, i * 4 + 4), j * 4);
    lote.cores[j * 3] = cor[0];
    lote.cores[j * 3 + 1] = cor[1];
    lote.cores[j * 3 + 2] = cor[2];
  }

  function iniciar() {
    corpo.n = 0;
    for (const lote of lotesExtras) lote.n = 0;
    chamas.n = 0;
  }

  /**
   * Escreve uma pessoa. `escala` já inclui a escala global; a altura
   * individual é aplicada aqui. `uniforme` troca a roupa sorteada pelo
   * uniforme da guarda; com `corElmo` ela usa o elmo (com a crista
   * nessa cor) no lugar do penteado. `transicao` = { progresso, poseOrigem,
   * dissolve, codigo } de quem está numa coreografia ou sumindo.
   * Devolve o índice no lote do corpo ou -1.
   */
  function escrever(
    x, y, z, guinada, escala, fasePasso, amplitude, pose, carga, semente, ferramenta, abrigado, corRoupa, tempo,
    uniforme = false, corElmo = null, transicao = null,
  ) {
    if (corpo.n >= corpo.capacidade) return -1;
    corpoDaSemente(semente, aparencia);
    if (uniforme) {
      aparencia.roupa = ROUPA.UNIFORME;
      aparencia.saia = SAIOTE_UNIFORME;
    }
    const i = corpo.n++;
    const s = escala * aparencia.altura;
    const c = Math.cos(guinada);
    const sn = Math.sin(guinada);
    const m = corpo.matrizes;
    const o = i * 16;
    m[o] = c * s; m[o + 1] = 0; m[o + 2] = -sn * s; m[o + 3] = 0;
    m[o + 4] = 0; m[o + 5] = s; m[o + 6] = 0; m[o + 7] = 0;
    m[o + 8] = sn * s; m[o + 9] = 0; m[o + 10] = c * s; m[o + 11] = 0;
    m[o + 12] = x; m[o + 13] = y; m[o + 14] = z; m[o + 15] = 1;
    const q = i * 4;
    corpo.marcha[q] = fasePasso;
    corpo.marcha[q + 1] = amplitude;
    corpo.marcha[q + 2] = abrigado ? 1 : 0;
    corpo.marcha[q + 3] = aparencia.roupa;
    corpo.estilo[q] = pose;
    corpo.estilo[q + 1] = carga ? 1 : 0;
    corpo.estilo[q + 2] = semente;
    corpo.estilo[q + 3] = ferramenta;
    corpo.forma[q] = aparencia.sexo + (aparencia.brinco ? 2 : 0);
    corpo.forma[q + 1] = aparencia.peso;
    corpo.forma[q + 2] = aparencia.ombro;
    corpo.forma[q + 3] = aparencia.busto;
    corpo.silhueta[q] = aparencia.cintura;
    corpo.silhueta[q + 1] = aparencia.quadril;
    corpo.silhueta[q + 2] = aparencia.saia;
    corpo.silhueta[q + 3] = corElmo ? ALTURA_ELMO : aparencia.alturaCabelo;
    const tr = corpo.transicao;
    tr[q] = transicao ? transicao.progresso : 0;
    tr[q + 1] = transicao ? transicao.poseOrigem : 0;
    tr[q + 2] = transicao ? transicao.dissolve : 0;
    tr[q + 3] = transicao ? transicao.codigo : 0;
    corpo.cores[i * 3] = corRoupa.r;
    corpo.cores[i * 3 + 1] = corRoupa.g;
    corpo.cores[i * 3 + 2] = corRoupa.b;

    if (corElmo) {
      copiarPara(elmos, i, corElmo);
    } else {
      const loteCabelo = lotesCabelo[aparencia.cabelo];
      if (loteCabelo) copiarPara(loteCabelo, i, pose === POSE.VOAR ? COR_CABELO_VOO : aparencia.corCabelo);
    }
    if (aparencia.barba) copiarPara(barbas, i, pose === POSE.VOAR ? COR_CABELO_VOO : aparencia.corBarba);

    if (ferramenta === FERRAMENTA.TOCHA && pose !== POSE.VOAR) copiarPara(chamas, i, COR_CHAMA);
    return i;
  }

  function finalizar(noite) {
    publicar(corpo);
    for (const lote of lotesExtras) publicar(lote);
    publicar(chamas);
    matChama.uniforms.uNoite.value = noite;
  }

  return {
    iniciar,
    escrever,
    finalizar,
    matrizes: corpo.matrizes,
    estilo: corpo.estilo,
    marcha: corpo.marcha,
    get n() {
      return corpo.n;
    },
  };
}
