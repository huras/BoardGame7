import * as THREE from "three";
import {
  ALTURA_NIVEL,
  NIVEIS_ANDAIME,
  raioNivel,
  raioLajeExterno,
  hash,
  intervalosTerraco,
  maiorArcoLivre,
  infoAndaime,
  infoGuindaste,
  guindastesDoTerraco,
  guindastesDaBase,
  pocosDaBateria,
  guaritasDoNivel,
  baiasDoNivel,
  GUARITA,
  RAIO_NUCLEO,
  RAIO_EXTRA,
  DECAIMENTO,
  casasDoNivel,
  CASAS_POR_NIVEL,
  MEIA_LARGURA_PORTAO,
  ANGULO_PORTAO_BABEL,
} from "./geometria-babel.js";
import { plantaCasa, localParaMundoCasa, ATIVIDADE, COLCHAO_CASA } from "./planta-casa.js";
import { POSE, FERRAMENTA, FERRAMENTA_DA_POSE, MAOS_GUARDA, ferramentaDaMao } from "./pessoas/rig-pessoa.js";
import { criarMaterialPessoa, criarMaterialSombraPessoa } from "./pessoas/shader-pessoa.js";
import { criarLotePessoas } from "./pessoas/lote-pessoas.js";
import { fatorAltura } from "./pessoas/corpo-pessoa.js";
import { APOIO } from "./pessoas/coreografias.js";
import { suave, percursoVaiVem } from "./pessoas/percurso.js";
import { NIVEIS_LOD0_MAX, JANELA_LOD0_VAZIA } from "./lod0/lod0.js";
import { layoutInterior, SALA } from "./lod0/layout-interior.js";
import { LUZES_FILTRADAS } from "./lod0/material-curvo.js";
import {
  CATEGORIA,
  INTERIOR_POR_NIVEL,
  GALERIA_POR_ANDAR_MAX,
  ARTESAOS_MAX,
  ESCADAS_MAX,
  DEPOSITOS_MAX,
  GUARDAS_GALERIA,
  SENTINELAS_MAX,
  GUARDAS_DORMINDO_MAX,
  COMANDO_MAX,
} from "./catalogo-pessoas.js";
import {
  ESCADA,
  FIM_ESCADA_U,
  PISO_SUPERIOR,
  ESPESSURA_FACHADA,
  FIM_GALERIA,
  FIM_PAREDE_INTERNA,
  LARGURA_BAIA,
  MEIA_DIVISORIA,
} from "./lod0/medidas.js";
import {
  FASE,
  RODA,
  CICLO_GUINDASTE,
  NIVEIS_VIVOS_ABAIXO,
  NIVEIS_VIVOS_ACIMA,
  estadoGuindaste,
  localParaMundo,
  inicioFase,
  alturaPisoColeta,
} from "./guindastes.js";
import { criarCaravana, CARAVANA_PERTO_MAX } from "./caravana.js";
import { criarBonecosDistantes, coresDistantes } from "./pessoas/bonecos-distantes.js";
import { novoCorpo } from "./pessoas/corpo-pessoa.js";
import { moradoresDaCidade } from "./cidade/moradores-cidade.js";
import { PESSOAS_CIDADE_MAX } from "./cidade/layout-cidade.js";
import {
  FASE_TALHA,
  VAGA_CARGA,
  estadoTalha,
  localParaMundoTalha,
  pontaAlavanca,
  pontaFreio,
  alturaColeta,
  aberturaAlcapao,
} from "./talhas.js";

const ENTRADA_POR_NIVEL = 10;
/** Duas alavancas, o freio, quem amarra no fundo, quem desamarra e arrasta no topo e um vigia por alçapão. */
const POCO_POR_TALHA = 8;
const TALHAS_POR_BATERIA = 5;
const POCO_POR_NIVEL = POCO_POR_TALHA * TALHAS_POR_BATERIA;
const TERRACO_POR_NIVEL = 18;
const ANDAIME_POR_NIVEL = 6;
const OBRA_POR_NIVEL = 8;
/** Guarda do lado de fora: dois em ronda no terraço e dois de sentinela na guarita ou numa arcada. */
const RONDA_TERRACO = 2;
const SENTINELAS_ENTRADA = 2;
const GUARDAS_POR_NIVEL = RONDA_TERRACO + SENTINELAS_ENTRADA;
const SENTINELAS_PORTAO = 4;
const POR_NIVEL = ENTRADA_POR_NIVEL + POCO_POR_NIVEL + TERRACO_POR_NIVEL + ANDAIME_POR_NIVEL + OBRA_POR_NIVEL + GUARDAS_POR_NIVEL;
const MORADORES_CASAS_MAX = 200;
const NIVEIS_VIVOS = NIVEIS_VIVOS_ABAIXO + NIVEIS_VIVOS_ACIMA + 1;
const MAX_PESSOAS =
  NIVEIS_VIVOS * POR_NIVEL +
  SENTINELAS_PORTAO +
  CARAVANA_PERTO_MAX +
  NIVEIS_LOD0_MAX * INTERIOR_POR_NIVEL +
  MORADORES_CASAS_MAX +
  PESSOAS_CIDADE_MAX;
const MAX_ELMOS =
  NIVEIS_VIVOS * GUARDAS_POR_NIVEL +
  SENTINELAS_PORTAO +
  NIVEIS_LOD0_MAX * (GUARDAS_GALERIA + SENTINELAS_MAX + COMANDO_MAX);
const MAX_TOCHAS = 320;
const ESCALA_PESSOA = 1.2;
const PASSADA = 1.35;
const CHANCE_TOCHA = 0.1;
/** Até onde, galeria adentro, vai quem entra pela arcada do nível de cima. */
const FUNDO_ENTRADA = 3.5;
const TIPO = { TERRACO: 1, ENTRADA: 2, ANDAIME: 3, OBRA: 4, CARAVANA: 5, INTERIOR: 6, CASA: 7, GUARDA: 8, POCO: 9, CIDADE: 10 };
/** Até onde o morador da cidade é a pessoa completa e até onde ainda vira boneco (além, a névoa apaga). */
const DISTANCIA_LOD_CIDADE = 150;
const ALCANCE_CIDADE = 1300;
/** Chave da cidade: olaria j usa o idx j; o pátio p usa 100 + p. */
const IDX_PATIO = 100;
/** Quem escreve o slot: NPC de rotina, o corpo do jogador, um corpo voltando ao lugar ou alguém em combate. */
export const PAPEL = { NPC: -1, JOGADOR: 0, RETORNO: 1, COMBATE: 2 };
/** Poses de rotina que já são de pé e andando: quem as tem não precisa levantar. */
const POSES_ANDANDO = new Set([POSE.ANDAR]);

/** Farda da Guarda da Torre: túnica carmesim e, de serviço, elmo de bronze com crista na mesma cor. */
const FARDA = { NENHUMA: 0, COMPLETA: 1, SEM_ELMO: 2 };
const COR_UNIFORME = new THREE.Color(0x8c1d18);
const COR_CRISTA = [0.42, 0.03, 0.02];
const RAIO_CLIQUE_PX = 22;
const PAUSA_GIRO = 1.1;
const VOLTA = Math.PI * 2;

const CORES_TUNICA = [
  0xe8dcc0, 0xcbb68c, 0xa0522d, 0x8b3a2a, 0x6b7a8f, 0xd8c8a0, 0x4f6b4a, 0xb88a3a, 0xf0ece0,
].map((c) => new THREE.Color(c));

const VARYINGS_AMBIENTE = /* glsl */ `
varying float vDireta;
varying float vSemSombra;
varying float vOclusaoPessoa;
varying float vCalorPessoa;
`;

/** Dentro da torre (galerias e salas do LOD0) a pessoa recebe a mesma oclusão e atenuação de sol das paredes. */
const AMBIENTE_SHADER = /* glsl */ `
vec3 basePessoa = instanceMatrix[3].xyz;
float nivelPessoa = floor((basePessoa.y + 0.05) / ${ALTURA_NIVEL.toFixed(1)});
float profundidadePessoa = ${RAIO_NUCLEO.toFixed(1)} + ${RAIO_EXTRA.toFixed(1)} * exp(-nivelPessoa / ${DECAIMENTO.toFixed(1)}) - length(basePessoa.xz);
vDireta = 1.0;
vSemSombra = 1.0;
vOclusaoPessoa = 1.0;
vCalorPessoa = 0.0;
if (profundidadePessoa > ${ESPESSURA_FACHADA.toFixed(2)}) {
  if (profundidadePessoa < ${FIM_GALERIA.toFixed(2)}) {
    vSemSombra = 0.1;
    vOclusaoPessoa = 0.55;
    vCalorPessoa = 0.08;
  } else {
    vDireta = 0.0;
    vSemSombra = 0.0;
    vOclusaoPessoa = 0.32;
    vCalorPessoa = 0.3;
  }
}
if (aAbrigo > 0.5) {
  vSemSombra = 0.3;
  vOclusaoPessoa = 0.4;
  vCalorPessoa = 0.2;
}
`;

const MATERIAL_PESSOA = {
  cabecalhoComum: VARYINGS_AMBIENTE,
  ambienteVertice: AMBIENTE_SHADER,
  substituicoesFragmento: [
    ["#include <lights_fragment_begin>", LUZES_FILTRADAS],
    [
      "#include <emissivemap_fragment>",
      "#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.62, 0.32) * vCalorPessoa;",
    ],
    ["#include <aomap_fragment>", "#include <aomap_fragment>\nreflectedLight.indirectDiffuse *= vOclusaoPessoa;"],
  ],
  chave: "construtores-babel",
};

function expandir([inicio, comprimento], margem) {
  return [inicio - margem, comprimento + margem * 2];
}

function criarParametros(semente, base, quantidade, campos) {
  const lista = [];
  for (let k = 0; k < quantidade; k++) {
    const h = [];
    for (let j = 0; j < campos; j++) h.push(hash(semente, base + k * 17 + j));
    lista.push(h);
  }
  return lista;
}

const cacheNiveis = new Map();

/** Layout dos trajetos de um nível, calculado uma única vez. */
function layoutNivel(idx) {
  const salvo = cacheNiveis.get(idx);
  if (salvo) return salvo;
  if (cacheNiveis.size > 300) cacheNiveis.clear();

  const s = idx + 1;
  const rProx = raioNivel(idx + 1);
  const rOut = raioLajeExterno(idx);
  const raioMin = rProx + 1.8;
  const raioMax = Math.min(rProx + 8, rOut - 1.5);
  const raioMedio = (raioMin + raioMax) / 2;
  const margem = 3 / raioMedio;

  const proibidos = intervalosTerraco(idx).map((intervalo) => expandir(intervalo, margem));
  const guindaste = infoGuindaste(idx);
  for (const g of guindastesDoTerraco(idx)) {
    const meia = (g.alcance + 16) / raioMedio;
    proibidos.push([g.angulo - meia, meia * 2]);
  }
  const guindasteAcima = infoGuindaste(idx + 1);
  if (guindasteAcima) {
    const meia = 7 / raioMedio;
    proibidos.push([guindasteAcima.angulo - meia, meia * 2]);
  }
  const andaimeAcima = infoAndaime(idx + 1);
  if (andaimeAcima) {
    const meia = andaimeAcima.passo * 3.5 + margem;
    proibidos.push([andaimeAcima.centro - meia, meia * 2]);
  }

  const layout = {
    idx,
    yTerraco: (idx + 1) * ALTURA_NIVEL,
    y0: idx * ALTURA_NIVEL,
    raioMin,
    raioMax,
    rProx,
    arco: maiorArcoLivre(proibidos),
    baiasAcima: baiasDoNivel(idx + 1),
    guaritas: guaritasDoNivel(idx),
    pocos: pocosDaBateria(idx),
    andaime: infoAndaime(idx),
    guindaste,
    terraco: criarParametros(s, 2000, TERRACO_POR_NIVEL, 11),
    entrada: criarParametros(s, 3000, ENTRADA_POR_NIVEL, 8),
    turmaPoco: criarParametros(s, 3500, POCO_POR_NIVEL, 2),
    obreiros: criarParametros(s, 4000, ANDAIME_POR_NIVEL, 6),
    equipe: criarParametros(s, 5000, OBRA_POR_NIVEL, 3),
    guardas: criarParametros(s, 6000, GUARDAS_POR_NIVEL, 5),
  };
  cacheNiveis.set(idx, layout);
  return layout;
}

const cacheInterior = new Map();

/** Sorteios fixos dos moradores do interior de um nível (galerias, oficinas, escadas, depósitos e salões). */
function parametrosInterior(idx) {
  const salvo = cacheInterior.get(idx);
  if (salvo) return salvo;
  if (cacheInterior.size > 60) cacheInterior.clear();
  const lista = criarParametros(idx + 1, 7000, INTERIOR_POR_NIVEL, 8);
  cacheInterior.set(idx, lista);
  return lista;
}

const FAIXA_GALERIA = [ESPESSURA_FACHADA + 1.3, FIM_GALERIA - 1.3];
const O_ESCADA = (ESCADA.o0 + ESCADA.o1) / 2;
const FIM_SUBIDA = FIM_ESCADA_U + 1.2;
const U_PATAMAR = (ESCADA.inicioFuroU + MEIA_DIVISORIA + ESCADA.inicioU) / 2;
const U_PORTA_ESCADA = -LARGURA_BAIA;
const O_PORTA_ESCADA = FIM_PAREDE_INTERNA + 0.6;
const ENTRADA_ESCADA = Math.hypot(U_PATAMAR - U_PORTA_ESCADA, O_ESCADA - O_PORTA_ESCADA);
const PERCURSO_ESCADA = ENTRADA_ESCADA + (FIM_SUBIDA - U_PATAMAR);
const pontoEscada = { u: 0, o: 0, y: 0 };

/** Da porta da galeria até o patamar ao pé da escada e depois lance acima (u e o locais da escada). */
function percorrerEscada(d, desvio) {
  if (d < ENTRADA_ESCADA) {
    const f = d / ENTRADA_ESCADA;
    pontoEscada.u = U_PORTA_ESCADA + (U_PATAMAR - U_PORTA_ESCADA) * f;
    pontoEscada.o = O_PORTA_ESCADA + (O_ESCADA + desvio - O_PORTA_ESCADA) * f;
    pontoEscada.y = 0;
  } else {
    pontoEscada.u = U_PATAMAR + (d - ENTRADA_ESCADA);
    pontoEscada.o = O_ESCADA + desvio;
    pontoEscada.y = Math.min(1, Math.max(0, (pontoEscada.u - ESCADA.inicioU) / ESCADA.comprimento)) * PISO_SUPERIOR;
  }
  return pontoEscada;
}
/** Deitado na cama do LOD0: pés na ponta de fora, cabeça no travesseiro (lado de dentro). */
const CAMA_LOD0 = { pes: 0.95, colchao: 0.44, escala: 0.9 };

const POSE_DA_ATIVIDADE = {
  [ATIVIDADE.COMER]: POSE.SENTAR_COMER,
  [ATIVIDADE.ESCREVER]: POSE.SENTAR_ESCREVER,
  [ATIVIDADE.CONVERSAR]: POSE.SENTAR_CONVERSAR,
  [ATIVIDADE.COZINHAR]: POSE.MEXER,
  [ATIVIDADE.DORMIR]: POSE.DORMIR,
};

/** Na casa a cama fica encostada na parede do fundo: o lado livre sai do giro do morador. */
const APOIO_DA_ATIVIDADE = {
  [ATIVIDADE.COMER]: APOIO.ASSENTO_MESA,
  [ATIVIDADE.ESCREVER]: APOIO.ASSENTO_MESA,
  [ATIVIDADE.CONVERSAR]: APOIO.ASSENTO_MESA,
  [ATIVIDADE.COZINHAR]: APOIO.TRABALHO,
  [ATIVIDADE.DORMIR]: APOIO.CAMA,
};

/** O que cada um faz sentado à mesa do salão. */
function poseAMesa(semente) {
  if (semente < 0.42) return POSE.SENTAR_COMER;
  if (semente < 0.64) return POSE.SENTAR_BEBER;
  if (semente < 0.93) return POSE.SENTAR_CONVERSAR;
  return POSE.SENTAR_FLAUTA;
}

/** O que cada um faz num banco de galeria. */
function poseNoBanco(semente) {
  if (semente < 0.42) return POSE.SENTAR_CONVERSAR;
  if (semente < 0.64) return POSE.SENTAR_FLAUTA;
  if (semente < 0.82) return POSE.SENTAR_BEBER;
  return POSE.SENTAR_ESCREVER;
}

const O_PORTA_DEPOSITO = FIM_PAREDE_INTERNA + 0.7;
const O_FUNDO_DEPOSITO = 11.4;

/**
 * Multidão de construtores: andam nos terraços, entram pelas arcadas com
 * cargas, martelam nos andaimes, operam guindastes e talhas dos poços e
 * chegam pela trilha.
 * Pernas e braços são animados no shader; a CPU escreve uma matriz por pessoa.
 */
export function criarConstrutores(grupo, disposaveis) {
  const uTempo = { value: 0 };
  const material = criarMaterialPessoa(uTempo, MATERIAL_PESSOA);
  const materialSombra = criarMaterialSombraPessoa(uTempo, "construtores-babel");
  disposaveis.push(material, materialSombra);
  const lote = criarLotePessoas(grupo, disposaveis, {
    capacidade: MAX_PESSOAS,
    maxTochas: MAX_TOCHAS,
    maxElmos: MAX_ELMOS,
    material,
    materialSombra,
    uTempo,
  });
  const matrizes = lote.matrizes;
  const arrEstilo = lote.estilo;
  const marcha = lote.marcha;
  const estadoG = {};
  const estadoT = {};
  const pontaT = { x: 0, y: 0, z: 0 };
  const ponto = { x: 0, y: 0, z: 0 };
  const chaves = new Float64Array(MAX_PESSOAS);
  /** Semente exata de cada slot: a do lote é float32 e, relida, sortearia outra aparência. */
  const sementes = new Float64Array(MAX_PESSOAS);
  const categorias = new Uint8Array(MAX_PESSOAS);
  const niveis = new Int32Array(MAX_PESSOAS);
  const fardas = new Uint8Array(MAX_PESSOAS);
  const apoios = new Uint8Array(MAX_PESSOAS);
  const ladosApoio = new Int8Array(MAX_PESSOAS);
  const papeis = new Int8Array(MAX_PESSOAS);
  const projecao = new THREE.Vector3();
  let n = 0;
  let tempo = 0;
  let chaveAtual = 0;
  let categoriaAtual = 0;
  let nivelAtual = 0;
  let apoioAtual = APOIO.DE_PE;
  let ladoAtual = 1;
  let papelAtual = PAPEL.NPC;
  let atores = [];
  /** Chaves cujo NPC não é desenhado (o jogador ou um retorno cuida do corpo) e onde a rotina as poria agora. */
  const reservas = new Map();
  const ocultosCaravana = new Set();

  function codigoPessoa(tipo, idx, k) {
    return tipo * 1e9 + idx * 100 + k;
  }

  function marcar(categoria, nivel) {
    categoriaAtual = categoria;
    nivelAtual = nivel;
  }

  /** Apoio da próxima pessoa escrita (cama, beliche, banco); `lado` = lado livre para sair (+1 esquerda do corpo). */
  function apoiar(tipo, lado = 1) {
    apoioAtual = tipo;
    ladoAtual = lado < 0 ? -1 : 1;
  }

  /** Guarda onde a rotina poria uma pessoa reservada, para o corpo do jogador saber voltar. */
  function registrarFantasma(fantasma, x, y, z, guinada, escala, fasePasso, amplitude, pose, semente, apoio, lado) {
    fantasma.x = x;
    fantasma.y = y;
    fantasma.z = z;
    fantasma.guinada = guinada;
    fantasma.escalaInstancia = escala * ESCALA_PESSOA * fatorAltura(semente);
    fantasma.fasePasso = fasePasso;
    fantasma.amplitude = amplitude;
    fantasma.pose = pose;
    fantasma.apoio = apoioEfetivo(apoio, pose);
    fantasma.lado = lado;
    fantasma.visto = tempo;
  }

  /** Quem não tem apoio declarado mas está parado numa atividade precisa ao menos se recompor. */
  function apoioEfetivo(apoio, pose) {
    return apoio === APOIO.DE_PE && !POSES_ANDANDO.has(pose) ? APOIO.TRABALHO : apoio;
  }

  /**
   * Escreve uma pessoa no próximo slot. A ferramenta padrão é a da pose;
   * com `tocha` ela vai acesa na mão esquerda. `abrigado` = dentro de casa.
   * `farda` veste o uniforme da Guarda (e o elmo, se for FARDA.COMPLETA).
   * Quem está reservado não é desenhado: só o lugar dele é anotado.
   */
  function pessoa(
    x, y, z, guinada, escala, fasePasso, amplitude, pose, carga, semente, tocha,
    ferramenta = FERRAMENTA_DA_POSE[pose], abrigado = false, farda = FARDA.NENHUMA, transicao = null,
  ) {
    const apoio = apoioAtual;
    const lado = ladoAtual;
    apoioAtual = APOIO.DE_PE;
    ladoAtual = 1;
    if (n >= MAX_PESSOAS) return;
    if (papelAtual === PAPEL.NPC && reservas.size) {
      const fantasma = reservas.get(chaveAtual);
      if (fantasma) {
        registrarFantasma(fantasma, x, y, z, guinada, escala, fasePasso, amplitude, pose, semente, apoio, lado);
        return;
      }
    }
    const cor = farda ? COR_UNIFORME : CORES_TUNICA[Math.floor(semente * CORES_TUNICA.length) % CORES_TUNICA.length];
    const i = lote.escrever(
      x, y, z, guinada, escala * ESCALA_PESSOA, fasePasso, amplitude, pose, carga, semente,
      tocha ? FERRAMENTA.TOCHA : ferramenta, abrigado, cor, tempo,
      farda !== FARDA.NENHUMA, farda === FARDA.COMPLETA ? COR_CRISTA : null, transicao,
    );
    if (i < 0) return;
    chaves[i] = chaveAtual;
    sementes[i] = semente;
    categorias[i] = categoriaAtual;
    niveis[i] = nivelAtual;
    fardas[i] = farda;
    apoios[i] = apoioEfetivo(apoio, pose);
    ladosApoio[i] = lado;
    papeis[i] = papelAtual;
    n = i + 1;
  }

  function faseDaPassada(andado, escala) {
    return (andado / (PASSADA * escala * ESCALA_PESSOA)) * VOLTA;
  }

  function pessoaLocalGuindaste(info, lx, ly, lz, guinadaLocal, escala, fasePasso, amplitude, pose, semente) {
    chaveAtual++;
    localParaMundo(info, lx, ly, lz, ponto);
    pessoa(ponto.x, ponto.y, ponto.z, info.angulo + guinadaLocal, escala, fasePasso, amplitude, pose, false, semente, false);
  }

  function andarNoTerraco(layout, t) {
    const { arco, raioMin, raioMax, yTerraco } = layout;
    if (arco.comprimento < 0.15) return;
    marcar(CATEGORIA.TERRACO, layout.idx);
    for (let k = 0; k < layout.terraco.length; k++) {
      const h = layout.terraco[k];
      chaveAtual = codigoPessoa(TIPO.TERRACO, layout.idx, k);
      const raio = raioMin + h[0] * (raioMax - raioMin);
      const margem = 2 / raio;
      const util = arco.comprimento - margem * 2;
      if (util <= 0) continue;
      const inicioRel = h[1] * util * 0.5;
      const compAng = (util - inicioRel) * (0.35 + 0.65 * h[2]);
      const a0 = arco.inicio + margem + inicioRel;
      const carregador = h[4] < 0.45;
      const tocha = !carregador && h[5] < CHANCE_TOCHA;
      const varredor = !carregador && !tocha && h[10] < 0.16;
      const escala = 0.92 + h[6] * 0.16;
      const velocidade = varredor ? 0.3 + h[3] * 0.1 : (carregador ? 0.9 : 1.1) + h[3] * 0.5;
      const p = percursoVaiVem(t, compAng * raio * (varredor ? 0.25 : 1), velocidade, PAUSA_GIRO, h[7]);
      const invertido = h[9] < 0.5;
      const theta = invertido ? a0 + compAng - p.d / raio : a0 + p.d / raio;
      const guinada = theta + (invertido ? -Math.PI / 2 : Math.PI / 2) + Math.PI * p.giro;
      pessoa(
        raio * Math.sin(theta), yTerraco, raio * Math.cos(theta), guinada, escala,
        faseDaPassada(p.andado, escala), p.amplitude * (varredor ? 0.45 : 1), varredor ? POSE.VARRER : POSE.ANDAR,
        carregador && p.trecho === 0, h[8], tocha,
      );
    }
  }

  /**
   * Quem vai do terraço até uma arcada do nível de cima e entra na galeria
   * (o piso dela fica na altura do terraço), levando carga para dentro.
   */
  function entrarPelasArcadas(layout, t) {
    const { arco, raioMin, raioMax, yTerraco, rProx, baiasAcima } = layout;
    const margem = 3 / raioMax;
    const util = arco.comprimento - margem * 2;
    if (util <= 0) return;
    marcar(CATEGORIA.ENTRADA, layout.idx);
    const { passo, giro } = baiasAcima;
    const fundo = rProx - FUNDO_ENTRADA;
    for (let k = 0; k < layout.entrada.length; k++) {
      const h = layout.entrada[k];
      chaveAtual = codigoPessoa(TIPO.ENTRADA, layout.idx, k);
      const baia = Math.round((arco.inicio + margem + h[0] * util - giro) / passo - 0.5);
      const theta = giro + (baia + 0.5) * passo + ((h[1] - 0.5) * 1.2) / rProx;
      const raioFora = raioMin + h[2] * (raioMax - raioMin);
      const carregador = h[6] < 0.6;
      const tocha = !carregador && h[3] < CHANCE_TOCHA * 2;
      const escala = 0.92 + h[4] * 0.16;
      const p = percursoVaiVem(t, raioFora - fundo, (carregador ? 0.85 : 1.05) + h[5] * 0.4, PAUSA_GIRO, h[7]);
      const raio = raioFora - p.d;
      pessoa(
        raio * Math.sin(theta), yTerraco, raio * Math.cos(theta), theta + Math.PI + Math.PI * p.giro, escala,
        faseDaPassada(p.andado, escala), p.amplitude, POSE.ANDAR, carregador && p.trecho === 0, h[7], tocha,
      );
    }
  }

  function pessoaLocalTalha(info, lx, ly, lz, guinadaLocal, escala, fasePasso, amplitude, pose, semente) {
    chaveAtual++;
    localParaMundoTalha(info, lx, ly, lz, ponto);
    pessoa(ponto.x, ponto.y, ponto.z, info.angulo + guinadaLocal, escala, fasePasso, amplitude, pose, false, semente, false);
  }

  /**
   * Turma do poço com topo neste terraço: dois bombeiam as alavancas do
   * sarilho, um segura o freio na descida, dois amarram a pedra no fundo,
   * um desamarra e arrasta para a pilha e um vigia cada alçapão do meio.
   */
  function operarPocos(layout, t) {
    if (!layout.pocos.length) return;
    marcar(CATEGORIA.POCO, layout.idx);
    layout.pocos.forEach((info, i) => operarTalha(layout, info, i, t));
  }

  function operarTalha(layout, info, i, t) {
    const est = estadoTalha(info, t, estadoT);
    const L = info.lado;
    const h = layout.turmaPoco.slice(i * POCO_POR_TALHA, (i + 1) * POCO_POR_TALHA);
    const F = FASE_TALHA;
    chaveAtual = codigoPessoa(TIPO.POCO, layout.idx, i * POCO_POR_TALHA) - 1;
    const parado = POSE.ANDAR;

    for (const qual of [0, 1]) {
      pontaAlavanca(info, est, qual, pontaT);
      const x = pontaT.x - L * 0.45;
      pessoaLocalTalha(info, x, 0, pontaT.z, L * Math.PI / 2, 0.95 + h[qual][0] * 0.1, 0, 0, est.bombeando ? POSE.PUXAR : parado, h[qual][1]);
    }

    pontaFreio(info, est, pontaT);
    const freando = est.fase === F.DESCER_VAZIO || est.fase === F.POUSAR;
    pessoaLocalTalha(info, pontaT.x, 0, pontaT.z - 0.7, 0, 0.95 + h[2][0] * 0.1, 0, 0, freando ? POSE.PUXAR : parado, h[2][1]);

    const fundo = alturaColeta(info);
    const amarrando = est.fase === F.AMARRAR || (est.fase === F.DESCER_VAZIO && est.progresso > 0.8);
    const poseFundo = amarrando ? POSE.PUXAR : parado;
    pessoaLocalTalha(info, L * 1.3, fundo, 0.3, -L * Math.PI / 2, 0.95 + h[3][0] * 0.1, 0, 0, poseFundo, h[3][1]);
    pessoaLocalTalha(info, -L * 1.3, fundo, -0.3, L * Math.PI / 2, 0.95 + h[4][0] * 0.1, 0, 0, poseFundo, h[4][1]);

    const portao = info.meia + 0.9;
    let xArrasto = portao;
    let andando = 0;
    let guinada = -L * Math.PI / 2;
    let poseArrasto = parado;
    if (est.fase === F.ARRASTAR) {
      xArrasto = Math.max(portao, Math.abs(est.cargaX) + 0.3);
      andando = xArrasto > portao + 0.05 && est.progresso < 0.98 ? 1 : 0;
      guinada = L * Math.PI / 2;
      poseArrasto = andando ? POSE.ANDAR : POSE.PUXAR;
    } else if (est.fase === F.ABRIR) {
      xArrasto = VAGA_CARGA + 0.3;
    } else if (est.fase === F.DESCER_VAZIO) {
      const f = Math.min(1, est.progresso * 1.6);
      xArrasto = VAGA_CARGA + 0.3 + (portao - VAGA_CARGA - 0.3) * f;
      andando = f < 1 ? 1 : 0;
    } else if (est.fase === F.SOLTAR) {
      poseArrasto = POSE.PUXAR;
    }
    const escalaArrasto = 0.95 + h[5][0] * 0.1;
    pessoaLocalTalha(
      info, L * xArrasto, 0, -1.3, guinada, escalaArrasto,
      faseDaPassada(xArrasto, escalaArrasto), andando, poseArrasto, h[5][1],
    );

    for (let m = 1; m < info.k && m <= 2; m++) {
      const a = aberturaAlcapao(est, m);
      const mexendo = a > 0.02 && a < 0.98;
      pessoaLocalTalha(info, L * (info.meia + 0.8), -m * ALTURA_NIVEL, 0.6, -L * Math.PI / 2, 0.95 + h[5 + m][0] * 0.1, 0, 0, mexendo ? POSE.PUXAR : parado, h[5 + m][1]);
    }
  }

  function trabalharNoAndaime(layout, t) {
    const a = layout.andaime;
    if (!a) return;
    marcar(CATEGORIA.ANDAIME, layout.idx);
    layout.obreiros.forEach((h, k) => {
      chaveAtual = codigoPessoa(TIPO.ANDAIME, layout.idx, k);
      const nv = Math.floor(h[0] * NIVEIS_ANDAIME);
      const y = a.y0 + 4.2 * (nv + 1) + 0.125;
      const escala = 0.92 + h[2] * 0.16;
      if (k < 4) {
        const p = Math.floor(h[1] * (6 - 0.001));
        const theta = a.centro + (p - 2.5) * a.passo + (h[3] - 0.5) * a.passo * 0.5;
        const raio = a.raioParede + 1.7;
        const pose = h[5] < 0.4 ? POSE.AJOELHAR : POSE.MARTELAR;
        pessoa(raio * Math.sin(theta), y, raio * Math.cos(theta), theta + Math.PI, escala, 0, 0, pose, false, h[4], false);
        return;
      }
      const raio = a.raioTabua + 0.2;
      const meia = 2.5 * a.passo + 1.6 / raio;
      const p = percursoVaiVem(t, meia * 2 * raio, 0.8 + h[3] * 0.3, PAUSA_GIRO, h[5]);
      const theta = a.centro - meia + p.d / raio;
      pessoa(
        raio * Math.sin(theta), y, raio * Math.cos(theta), theta + Math.PI / 2 + Math.PI * p.giro, escala,
        faseDaPassada(p.andado, escala), p.amplitude, POSE.ANDAR, h[1] < 0.5 && p.trecho === 0, h[4], false,
      );
    });
  }

  function operarGuindaste(layout, t) {
    const g = layout.guindaste;
    if (!g) return;
    marcar(CATEGORIA.GUINDASTE, layout.idx);
    equiparGuindaste(g, layout.equipe, codigoPessoa(TIPO.OBRA, layout.idx, 0), t);
  }

  /**
   * Equipe de oito no guindaste `g`: dois na roda, dois na coleta, dois na
   * entrega e dois levando a carga pelo terraço. `base` é a chave do primeiro.
   */
  function equiparGuindaste(g, eq, base, t) {
    const est = estadoGuindaste(g, t, estadoG);
    const L = g.lado;
    chaveAtual = base - 1;

    const rx = -L * RODA.x;
    const passoRoda = est.anguloRoda * 3.02 * 0.25;
    const ritmoRoda = Math.min(1, Math.abs(est.velocidadeCorda) * 0.8);
    pessoaLocalGuindaste(g, rx - 0.35, RODA.piso, RODA.z, 0, 0.95 + eq[0][0] * 0.1, faseDaPassada(passoRoda, 1), ritmoRoda, POSE.ANDAR, eq[0][1]);
    pessoaLocalGuindaste(g, rx + 0.35, RODA.piso, RODA.z, 0, 0.95 + eq[1][0] * 0.1, faseDaPassada(passoRoda, 1) + 1.7, ritmoRoda, POSE.ANDAR, eq[1][1]);

    const amarrando =
      est.fase === FASE.AMARRAR ||
      (est.fase === FASE.DESCER_VAZIO && est.progresso > 0.7) ||
      (est.fase === FASE.ICAR && est.progresso < 0.25);
    const poseColeta = amarrando ? POSE.PUXAR : POSE.ANDAR;
    if (g.temPisoColeta) {
      const piso = alturaPisoColeta(g);
      pessoaLocalGuindaste(g, -L * 1.35, piso, g.alcance - 0.2, L * Math.PI / 2, 1, 0, 0, poseColeta, eq[2][1]);
      pessoaLocalGuindaste(g, 0.2, piso, g.alcance + 1.45, Math.PI, 1, 0, 0, poseColeta, eq[3][1]);
    } else {
      const zBorda = g.raioBordaInferior - 1.0 - g.raioMastro;
      pessoaLocalGuindaste(g, -1.0, -ALTURA_NIVEL, zBorda, 0, 1, 0, 0, poseColeta, eq[2][1]);
      pessoaLocalGuindaste(g, 1.0, -ALTURA_NIVEL, zBorda, 0, 1, 0, 0, poseColeta, eq[3][1]);
    }

    const soltando =
      est.fase === FASE.SOLTAR || (est.fase === FASE.DESCER_CARGA && est.progresso > 0.7);
    const poseEntrega = soltando ? POSE.PUXAR : POSE.ANDAR;
    pessoaLocalGuindaste(g, -L * 1.35, 0, -g.alcance + 0.2, L * Math.PI / 2, 1, 0, 0, poseEntrega, eq[4][1]);
    pessoaLocalGuindaste(g, L * 1.2, 0, -g.alcance - 0.9, -L * Math.PI / 2, 1, 0, 0, poseEntrega, eq[5][1]);

    const comprimento = 14;
    const pausa = PAUSA_GIRO;
    const velocidade = comprimento / (CICLO_GUINDASTE / 2 - pausa);
    const raio = g.raioEntrega;
    for (let j = 0; j < 2; j++) {
      const h = eq[6 + j];
      chaveAtual = base + 6 + j;
      const defasagem = g.semente - inicioFase(FASE.GIRAR_VOLTA) / CICLO_GUINDASTE + j * 0.5;
      const p = percursoVaiVem(t, comprimento, velocidade, pausa, defasagem);
      const theta = g.angulo + (L * p.d) / raio;
      const escala = 0.95 + h[0] * 0.1;
      pessoa(
        raio * Math.sin(theta), g.yBase, raio * Math.cos(theta), theta + L * Math.PI / 2 + Math.PI * p.giro, escala,
        faseDaPassada(p.andado, escala), p.amplitude, POSE.ANDAR, p.trecho === 0, h[1], false,
      );
    }
  }

  /** Ronda da Guarda no terraço: vai e vem lento pelo arco livre; à noite um deles leva tocha no lugar da lança. */
  function patrulharTerraco(layout, t, noite) {
    const { arco, raioMin, raioMax, yTerraco } = layout;
    if (arco.comprimento < 0.15) return;
    marcar(CATEGORIA.GUARDA_RONDA, layout.idx);
    for (let k = 0; k < RONDA_TERRACO; k++) {
      const h = layout.guardas[k];
      chaveAtual = codigoPessoa(TIPO.GUARDA, layout.idx, k);
      const raio = raioMin + (0.25 + 0.5 * h[0]) * (raioMax - raioMin);
      const margem = 2.5 / raio;
      const util = arco.comprimento - margem * 2;
      if (util <= 0) continue;
      const escala = 1 + h[1] * 0.1;
      const p = percursoVaiVem(t, util * raio, 0.7 + h[2] * 0.15, PAUSA_GIRO * 2, h[3]);
      const invertido = k % 2 === 1;
      const theta = invertido ? arco.inicio + margem + util - p.d / raio : arco.inicio + margem + p.d / raio;
      const guinada = theta + (invertido ? -Math.PI / 2 : Math.PI / 2) + Math.PI * p.giro;
      pessoa(
        raio * Math.sin(theta), yTerraco, raio * Math.cos(theta), guinada, escala,
        faseDaPassada(p.andado, escala), p.amplitude * 0.8, POSE.ANDAR, false, h[4], noite > 0.5 && k === 1,
        MAOS_GUARDA, false, FARDA.COMPLETA,
      );
    }
  }

  /** Sentinela parada de frente para `guinada`. */
  function sentinela(x, y, z, guinada, semente) {
    pessoa(x, y, z, guinada, 1 + semente * 0.1, 0, 0, POSE.SENTINELA, false, semente, false, MAOS_GUARDA, false, FARDA.COMPLETA);
  }

  /**
   * Duas sentinelas: ladeando a porta da guarita da escada, se o terraço
   * tiver uma, ou senão uma arcada do nível de cima no meio do arco livre.
   */
  function guardarEntrada(layout) {
    const { arco, baiasAcima, rProx, yTerraco } = layout;
    const g = layout.guaritas[0];
    if (!g && arco.comprimento < 0.15) return;
    marcar(CATEGORIA.SENTINELA, layout.idx);
    for (let j = 0; j < SENTINELAS_ENTRADA; j++) {
      const k = RONDA_TERRACO + j;
      chaveAtual = codigoPessoa(TIPO.GUARDA, layout.idx, k);
      const lado = j === 0 ? -1 : 1;
      if (g) {
        const theta = g.theta + (GUARITA.u0 - 0.9) * g.radPorMetro;
        const raio = g.raioFuro + lado * (GUARITA.meiaPorta + 0.35);
        sentinela(raio * Math.sin(theta), yTerraco, raio * Math.cos(theta), theta - Math.PI / 2, layout.guardas[k][4]);
        continue;
      }
      const { passo, giro } = baiasAcima;
      const baia = Math.round((arco.inicio + arco.comprimento / 2 - giro) / passo - 0.5);
      const raio = rProx + 1.2;
      const theta = giro + (baia + 0.5) * passo + (lado * 1.9) / raio;
      sentinela(raio * Math.sin(theta), yTerraco, raio * Math.cos(theta), theta, layout.guardas[k][4]);
    }
  }

  /** Quatro sentinelas no portão da base, de frente para a trilha. */
  function guardarPortao() {
    const r = raioNivel(0) + 2.5;
    marcar(CATEGORIA.SENTINELA, 0);
    for (let j = 0; j < SENTINELAS_PORTAO; j++) {
      chaveAtual = codigoPessoa(TIPO.GUARDA, 0, GUARDAS_POR_NIVEL + j);
      const lado = j % 2 === 0 ? -1 : 1;
      const afastamento = MEIA_LARGURA_PORTAO + (j < 2 ? 1.2 : 3.4);
      const theta = ANGULO_PORTAO_BABEL + (lado * afastamento) / r;
      sentinela(r * Math.sin(theta), 0, r * Math.cos(theta), theta, hash(1, 6100 + j));
    }
  }

  const caravana = criarCaravana(grupo, disposaveis, {
    coresTunica: CORES_TUNICA,
    escalaPessoa: ESCALA_PESSOA,
    passada: PASSADA,
  });

  function viajantePerto(k, v, e) {
    chaveAtual = codigoPessoa(TIPO.CARAVANA, 0, k);
    pessoa(
      e.x, e.y, e.z, e.guinada, v.escala,
      faseDaPassada(e.andado, v.escala), 1, POSE.ANDAR, v.carga, v.semente, v.tocha,
    );
  }

  /** Viajantes reservados saem da caravana; o lugar deles na trilha vem direto da rotina. */
  function trilharCaravana(t, camera) {
    marcar(CATEGORIA.CARAVANA, 0);
    ocultosCaravana.clear();
    for (const [chave, fantasma] of reservas) {
      if (Math.floor(chave / 1e9) !== TIPO.CARAVANA) continue;
      const k = chave - codigoPessoa(TIPO.CARAVANA, 0, 0);
      const v = caravana.viajantes[k];
      if (!v) continue;
      ocultosCaravana.add(k);
      const e = caravana.posicionar(k, t);
      registrarFantasma(
        fantasma, e.x, e.y, e.z, e.guinada, v.escala, faseDaPassada(e.andado, v.escala), 1, POSE.ANDAR, v.semente,
        APOIO.DE_PE, 1,
      );
    }
    caravana.animar(t, camera, viajantePerto, ocultosCaravana);
  }

  const moradoresCidade = moradoresDaCidade();
  const corpoAux = novoCorpo();
  const aparenciaCidade = moradoresCidade.map((m) => ({
    escala: m.escala,
    ...coresDistantes(m.semente, CORES_TUNICA[Math.floor(m.semente * CORES_TUNICA.length) % CORES_TUNICA.length], corpoAux),
  }));
  const bonecosCidade = criarBonecosDistantes(grupo, disposaveis, moradoresCidade.length, {
    escalaPessoa: ESCALA_PESSOA,
    passada: PASSADA,
  });
  const patiosBase = guindastesDaBase().map((g, p) => ({
    g,
    equipe: criarParametros(IDX_PATIO + p + 1, 5000, OBRA_POR_NIVEL, 3),
    base: codigoPessoa(TIPO.CIDADE, IDX_PATIO + p, 0),
  }));
  const estadoCidade = { x: 0, y: 0, z: 0, guinada: 0, andado: 0, amplitude: 0, pose: POSE.ANDAR, carga: false };

  function chaveMorador(m) {
    return codigoPessoa(TIPO.CIDADE, m.idx, m.k);
  }
  const indicePorChaveCidade = new Map(moradoresCidade.map((m, k) => [chaveMorador(m), k]));

  /**
   * Gente das olarias e dos pátios: perto da câmera é a pessoa completa;
   * longe, boneco. Quem está reservado sempre passa por `pessoa` (só anota o lugar).
   * As equipes dos guindastes da base só trabalham com o nível 0 vivo.
   */
  function trabalharNaCidade(t, camera, baseViva) {
    bonecosCidade.iniciar();
    const lod2 = DISTANCIA_LOD_CIDADE * DISTANCIA_LOD_CIDADE;
    const alcance2 = ALCANCE_CIDADE * ALCANCE_CIDADE;
    for (let k = 0; k < moradoresCidade.length; k++) {
      const m = moradoresCidade[k];
      const e = estadoCidade;
      m.calcular(t, e);
      chaveAtual = chaveMorador(m);
      const reservado = reservas.has(chaveAtual);
      const d2 = camera ? (e.x - camera.x) ** 2 + (e.y - camera.y) ** 2 + (e.z - camera.z) ** 2 : 0;
      if (!reservado && d2 > alcance2) continue;
      if (reservado || d2 < lod2) {
        marcar(m.categoria, 0);
        pessoa(
          e.x, e.y, e.z, e.guinada, m.escala, faseDaPassada(e.andado, m.escala), e.amplitude, e.pose, e.carga, m.semente, false,
        );
      } else {
        bonecosCidade.desenhar(k, aparenciaCidade[k], e, e.carga, e.amplitude);
      }
    }
    bonecosCidade.publicar();
    if (!baseViva) return;
    marcar(CATEGORIA.PATIO_CARGA, 0);
    for (const p of patiosBase) equiparGuindaste(p.g, p.equipe, p.base, t);
  }

  /** Morador distante da cidade no formato de `dadosPessoa`. */
  function dadosMorador(k) {
    const m = moradoresCidade[k];
    const e = estadoCidade;
    m.calcular(tempo, e);
    return {
      chave: chaveMorador(m),
      categoria: m.categoria,
      nivel: 0,
      x: e.x,
      y: e.y,
      z: e.z,
      guinada: e.guinada,
      escala: m.escala,
      escalaInstancia: m.escala * ESCALA_PESSOA * fatorAltura(m.semente),
      semente: m.semente,
      tocha: false,
      lanca: false,
      ferramenta: FERRAMENTA_DA_POSE[e.pose],
      farda: FARDA.NENHUMA,
      pose: e.pose,
      apoio: apoioEfetivo(APOIO.DE_PE, e.pose),
      lado: 1,
      fasePasso: faseDaPassada(e.andado, m.escala),
      amplitude: e.amplitude,
      abrigado: false,
      papel: PAPEL.NPC,
      tempo,
    };
  }

  /**
   * Moradores dos níveis com LOD0: andam pelas duas galerias, trabalham nas
   * bancadas, sobem e descem as escadas internas, levam carga aos depósitos
   * e conversam em volta das mesas dos salões.
   */
  function habitarInterior(idx, t) {
    const L = layoutInterior(idx);
    const params = parametrosInterior(idx);
    let k = 0;
    const proximo = () => {
      chaveAtual = codigoPessoa(TIPO.INTERIOR, idx, k);
      return params[k++];
    };

    const porAndar = Math.min(GALERIA_POR_ANDAR_MAX, Math.round(L.n / 6));
    marcar(CATEGORIA.GALERIA, idx);
    for (let andar = 0; andar < 2; andar++) {
      for (let i = 0; i < porAndar; i++) {
        const h = proximo();
        const o = FAIXA_GALERIA[0] + h[0] * (FAIXA_GALERIA[1] - FAIXA_GALERIA[0]);
        const raio = L.r - o;
        const comprimento = 14 + h[1] * 40;
        const a0 = h[2] * VOLTA;
        const carregador = h[3] < 0.3;
        const escala = 0.92 + h[4] * 0.16;
        const p = percursoVaiVem(t, comprimento, (carregador ? 0.85 : 1.05) + h[5] * 0.4, PAUSA_GIRO, h[6]);
        const invertido = h[7] < 0.5;
        const theta = invertido ? a0 + (comprimento - p.d) / raio : a0 + p.d / raio;
        const guinada = theta + (invertido ? -Math.PI / 2 : Math.PI / 2) + Math.PI * p.giro;
        pessoa(
          raio * Math.sin(theta), L.y0 + andar * PISO_SUPERIOR, raio * Math.cos(theta), guinada, escala,
          faseDaPassada(p.andado, escala), p.amplitude, POSE.ANDAR,
          carregador && p.trecho === 0, h[3], false,
        );
      }
    }

    vigiarInterior(L, t, proximo);

    const artesaos = Math.min(ARTESAOS_MAX, L.trabalhadores.length);
    marcar(CATEGORIA.OFICINA, idx);
    for (let i = 0; i < artesaos; i++) {
      const w = L.trabalhadores[i];
      const h = proximo();
      const raio = L.r - w.o;
      pessoa(
        raio * Math.sin(w.theta), L.y0 + w.y, raio * Math.cos(w.theta), w.theta + Math.PI, 0.92 + h[0] * 0.16,
        0, 0, w.semente < 0.55 ? POSE.MARTELAR : POSE.SERRAR, false, w.semente, false,
      );
    }

    const escadas = Math.min(ESCADAS_MAX, L.escadas.length);
    marcar(CATEGORIA.ESCADA, idx);
    for (let i = 0; i < escadas; i++) {
      const esc = L.escadas[i];
      const h = proximo();
      const usuarios = h[0] < 0.45 ? 2 : 1;
      for (let j = 0; j < usuarios; j++) {
        const escala = 0.92 + h[1 + j] * 0.16;
        const p = percursoVaiVem(t, PERCURSO_ESCADA, 0.65 + h[3] * 0.25, PAUSA_GIRO, h[4] + j * 0.5);
        const faixa = p.giro <= 1 ? p.giro : 2 - p.giro;
        const desvio = (faixa - 0.5) * 0.9;
        const adiante = percorrerEscada(Math.min(PERCURSO_ESCADA, p.d + 0.3), desvio);
        const thetaAdiante = esc.theta + adiante.u * L.radPorMetro;
        const raioAdiante = L.r - adiante.o;
        const xa = raioAdiante * Math.sin(thetaAdiante);
        const za = raioAdiante * Math.cos(thetaAdiante);
        const ponto = percorrerEscada(Math.max(0, Math.min(PERCURSO_ESCADA - 0.3, p.d)), desvio);
        const theta = esc.theta + ponto.u * L.radPorMetro;
        const raio = L.r - ponto.o;
        const x = raio * Math.sin(theta);
        const z = raio * Math.cos(theta);
        pessoa(
          x, L.y0 + ponto.y, z,
          Math.atan2(xa - x, za - z) + Math.PI * p.giro, escala,
          faseDaPassada(p.andado, escala), p.amplitude, POSE.ANDAR,
          h[5] < 0.4 && p.trecho === 0, h[6], false,
        );
      }
    }

    let depositos = 0;
    marcar(CATEGORIA.DEPOSITO, idx);
    for (const sala of L.salasInf) {
      if (sala.tipo !== SALA.DEPOSITO || sala.baiaPorta === undefined || depositos >= DEPOSITOS_MAX) continue;
      depositos++;
      const h = proximo();
      const theta = L.baias[sala.baiaPorta].theta + (h[0] - 0.5) * 0.6 * L.radPorMetro;
      const escala = 0.92 + h[1] * 0.16;
      const p = percursoVaiVem(t, O_FUNDO_DEPOSITO - O_PORTA_DEPOSITO, 0.8 + h[2] * 0.3, PAUSA_GIRO, h[3]);
      const raio = L.r - (O_PORTA_DEPOSITO + p.d);
      pessoa(
        raio * Math.sin(theta), L.y0, raio * Math.cos(theta), theta + Math.PI + Math.PI * p.giro, escala,
        faseDaPassada(p.andado, escala), p.amplitude, POSE.ANDAR, p.trecho === 0, h[4], false,
      );
    }

    marcar(CATEGORIA.SALAO, idx);
    for (const c of L.convivas) {
      if (k >= INTERIOR_POR_NIVEL) break;
      const h = proximo();
      const raio = L.r - c.o;
      apoiar(APOIO.ASSENTO_MESA);
      pessoa(
        raio * Math.sin(c.theta), L.y0 + c.y, raio * Math.cos(c.theta),
        c.theta + (c.lado < 0 ? Math.PI : 0) + (h[0] - 0.5) * 0.12, 0.92 + h[3] * 0.16,
        0, 0, poseAMesa(c.semente), false, h[4], false,
      );
    }

    marcar(CATEGORIA.BANCOS, idx);
    for (const a of L.assentosGaleria) {
      if (k >= INTERIOR_POR_NIVEL) break;
      const h = proximo();
      const raio = L.r - a.o;
      apoiar(APOIO.ASSENTO_LIVRE);
      pessoa(
        raio * Math.sin(a.theta), L.y0 + a.y, raio * Math.cos(a.theta), a.theta + (h[0] - 0.5) * 0.2, 0.92 + h[1] * 0.16,
        0, 0, poseNoBanco(a.semente), false, h[2], false,
      );
    }

    marcar(CATEGORIA.DORMITORIO, idx);
    for (const d of L.dormentes) {
      if (k >= INTERIOR_POR_NIVEL) break;
      proximo();
      const theta = d.theta;
      const raio = L.r - (d.o - CAMA_LOD0.pes);
      const guinada = theta + d.giro;
      apoiar(APOIO.CAMA, d.semente < 0.5 ? 1 : -1);
      pessoa(
        raio * Math.sin(theta), L.y0 + d.y + CAMA_LOD0.colchao, raio * Math.cos(theta), guinada, CAMA_LOD0.escala,
        0, 0, POSE.DORMIR, false, d.semente, false,
      );
    }
  }

  /**
   * Guarda da Torre dentro do nível: uma ronda em cada andar da galeria,
   * sentinelas nas portas da caserna, do quartel e das escadas, a folga
   * dormindo nos beliches e o comando reunido à mesa de mapas.
   */
  function vigiarInterior(L, t, proximo) {
    const idx = L.idx;
    marcar(CATEGORIA.GUARDA_RONDA, idx);
    for (let andar = 0; andar < GUARDAS_GALERIA; andar++) {
      const h = proximo();
      const o = (FAIXA_GALERIA[0] + FAIXA_GALERIA[1]) / 2 + (h[0] - 0.5) * 0.8;
      const raio = L.r - o;
      const comprimento = 40 + h[1] * 30;
      const a0 = h[2] * VOLTA;
      const escala = 1 + h[4] * 0.1;
      const p = percursoVaiVem(t, comprimento, 0.65 + h[5] * 0.15, PAUSA_GIRO * 2, h[6]);
      const theta = a0 + p.d / raio;
      pessoa(
        raio * Math.sin(theta), L.y0 + andar * PISO_SUPERIOR, raio * Math.cos(theta), theta + Math.PI / 2 + Math.PI * p.giro, escala,
        faseDaPassada(p.andado, escala), p.amplitude * 0.8, POSE.ANDAR, false, h[3], false,
        MAOS_GUARDA, false, FARDA.COMPLETA,
      );
    }

    marcar(CATEGORIA.SENTINELA, idx);
    const sentinelas = Math.min(SENTINELAS_MAX, L.sentinelas.length);
    for (let i = 0; i < sentinelas; i++) {
      const s = L.sentinelas[i];
      proximo();
      const raio = L.r - s.o;
      sentinela(raio * Math.sin(s.theta), L.y0, raio * Math.cos(s.theta), s.theta + s.giro, s.semente);
    }

    marcar(CATEGORIA.CASERNA, idx);
    const dormindo = Math.min(GUARDAS_DORMINDO_MAX, L.guardasDormindo.length);
    for (let i = 0; i < dormindo; i++) {
      const d = L.guardasDormindo[i];
      proximo();
      const raio = L.r - (d.o - CAMA_LOD0.pes);
      apoiar(d.andar > 0 ? APOIO.BELICHE_ALTO : APOIO.CAMA, d.semente < 0.5 ? 1 : -1);
      pessoa(
        raio * Math.sin(d.theta), L.y0 + d.y + CAMA_LOD0.colchao, raio * Math.cos(d.theta), d.theta + d.giro, CAMA_LOD0.escala,
        0, 0, POSE.DORMIR, false, d.semente, false, undefined, false, FARDA.SEM_ELMO,
      );
    }

    marcar(CATEGORIA.QUARTEL, idx);
    const comando = Math.min(COMANDO_MAX, L.comando.length);
    for (let i = 0; i < comando; i++) {
      const c = L.comando[i];
      const h = proximo();
      const raio = L.r - c.o;
      apoiar(APOIO.ASSENTO_MESA);
      pessoa(
        raio * Math.sin(c.theta), L.y0 + c.y, raio * Math.cos(c.theta), c.theta + c.giro + (h[0] - 0.5) * 0.1,
        c.comandante ? 1.08 : 0.95 + h[1] * 0.1, 0, 0,
        c.comandante || c.semente < 0.4 ? POSE.SENTAR_ESCREVER : POSE.SENTAR_CONVERSAR, false, c.semente, false,
        undefined, false, FARDA.COMPLETA,
      );
    }
  }

  /**
   * Moradores das casas dos terraços: comem, escrevem ou conversam sentados
   * à mesa, mexem a panela na lareira, dormem e, com a porta aberta, alguém
   * entra e sai.
   */
  function habitarCasas(idx, t) {
    const casas = casasDoNivel(idx);
    if (!casas.length) return;
    const y = (idx + 1) * ALTURA_NIVEL;
    marcar(CATEGORIA.CASA, idx);
    for (const casa of casas) {
      const planta = plantaCasa(idx, casa);
      const idCasa = idx * CASAS_POR_NIVEL + casa.indice;
      let m = 0;
      for (const morador of planta.moradores) {
        chaveAtual = codigoPessoa(TIPO.CASA, idCasa, m++);
        localParaMundoCasa(casa, morador.x, morador.z, ponto);
        const dormindo = morador.atividade === ATIVIDADE.DORMIR;
        const escala = dormindo ? CAMA_LOD0.escala : 0.92 + morador.semente * 0.16;
        apoiar(APOIO_DA_ATIVIDADE[morador.atividade], dormindo ? Math.sign(morador.giro) : 1);
        pessoa(
          ponto.x, y + (dormindo ? COLCHAO_CASA : 0), ponto.z, casa.angulo + morador.giro, escala,
          0, 0, POSE_DA_ATIVIDADE[morador.atividade], false, morador.semente, false,
          undefined, true,
        );
      }
      const a = planta.andarilho;
      if (!a) continue;
      chaveAtual = codigoPessoa(TIPO.CASA, idCasa, m);
      const escala = 0.92 + a.semente * 0.16;
      const p = percursoVaiVem(t, a.z1 - a.z0, 0.75 + a.semente * 0.3, 2.5, a.semente);
      localParaMundoCasa(casa, a.x, a.z0 + p.d, ponto);
      pessoa(
        ponto.x, y, ponto.z, casa.angulo + Math.PI * p.giro, escala,
        faseDaPassada(p.andado, escala), p.amplitude, POSE.ANDAR, a.semente < 0.4 && p.trecho === 0, a.semente, false,
      );
    }
  }

  /** `camera` decide quem da caravana aparece e com qual detalhe. */
  function animar(t, nivelFoco, noite, janela = JANELA_LOD0_VAZIA, camera = null) {
    tempo = t;
    uTempo.value = t;
    n = 0;
    lote.iniciar();

    trilharCaravana(t, camera);
    const inicio = Math.max(0, nivelFoco - NIVEIS_VIVOS_ABAIXO);
    trabalharNaCidade(t, camera, inicio === 0);
    if (inicio === 0) guardarPortao();
    for (let idx = inicio; idx <= nivelFoco + NIVEIS_VIVOS_ACIMA; idx++) {
      const layout = layoutNivel(idx);
      entrarPelasArcadas(layout, t);
      guardarEntrada(layout);
      operarPocos(layout, t);
      andarNoTerraco(layout, t);
      patrulharTerraco(layout, t, noite);
      trabalharNoAndaime(layout, t);
      operarGuindaste(layout, t);
      habitarCasas(idx, t);
    }
    for (let idx = janela.inicio; idx <= janela.fim; idx++) habitarInterior(idx, t);
    desenharAtores();

    lote.finalizar(noite);
  }

  /** Corpo do jogador e corpos voltando ao lugar: escritos por último, com a chave original. */
  function desenharAtores() {
    for (const a of atores) {
      papelAtual = a.papel;
      chaveAtual = a.chave;
      if (a.papel === PAPEL.JOGADOR) marcar(0, 0);
      else marcar(a.categoria, a.nivel);
      pessoa(
        a.x, a.y, a.z, a.guinada, a.escala, a.fasePasso, a.amplitude, a.pose, a.carga, a.semente, a.tocha,
        a.ferramenta ?? FERRAMENTA_DA_POSE[a.pose], a.abrigado, a.farda ?? FARDA.NENHUMA, a.transicao,
      );
    }
    papelAtual = PAPEL.NPC;
  }

  /** Pessoa mais próxima do ponto clicado na tela, ignorando as escondidas atrás da torre. */
  function escolherPessoa(px, py, camera, largura, altura) {
    const cx = camera.position.x;
    const cz = camera.position.z;
    const raioCamera = Math.max(1, Math.hypot(cx, cz));

    /** Distância na tela até o clique (com leve preferência pelo mais perto da câmera); Infinity se não vale. */
    function notaClique(x, y, z, alturaCabeca) {
      const raio = Math.hypot(x, z);
      const cosAngulo = (x * cx + z * cz) / Math.max(1e-3, raio * raioCamera);
      if (cosAngulo < Math.min(0.95, raio / raioCamera) - 0.15) return Infinity;
      projecao.set(x, y + alturaCabeca, z).project(camera);
      if (projecao.z > 1) return Infinity;
      const sx = ((projecao.x + 1) / 2) * largura;
      const sy = ((1 - projecao.y) / 2) * altura;
      const distanciaTela = Math.hypot(sx - px, sy - py);
      if (distanciaTela > RAIO_CLIQUE_PX) return Infinity;
      return distanciaTela + Math.hypot(x - cx, y - camera.position.y, z - cz) * 0.02;
    }

    let melhor = -1;
    let melhorNota = Infinity;
    for (let i = 0; i < n; i++) {
      if (papeis[i] === PAPEL.JOGADOR) continue;
      const o = i * 16;
      const nota = notaClique(matrizes[o + 12], matrizes[o + 13], matrizes[o + 14], Math.hypot(matrizes[o], matrizes[o + 2]));
      if (nota < melhorNota) {
        melhorNota = nota;
        melhor = i;
      }
    }

    const longe = caravana.distantes;
    let melhorLonge = -1;
    for (let i = 0; i < longe.n; i++) {
      const nota = notaClique(longe.x[i], longe.y[i], longe.z[i], ESCALA_PESSOA);
      if (nota < melhorNota) {
        melhorNota = nota;
        melhorLonge = longe.k[i];
      }
    }
    const longeCidade = bonecosCidade.distantes;
    let melhorCidade = -1;
    for (let i = 0; i < longeCidade.n; i++) {
      const nota = notaClique(longeCidade.x[i], longeCidade.y[i], longeCidade.z[i], ESCALA_PESSOA);
      if (nota < melhorNota) {
        melhorNota = nota;
        melhorCidade = longeCidade.k[i];
        melhorLonge = -1;
      }
    }
    if (melhorCidade >= 0) return dadosMorador(melhorCidade);
    if (melhorLonge >= 0) return dadosViajante(melhorLonge);
    return melhor < 0 ? null : dadosPessoa(melhor);
  }

  /** Viajante distante no formato de `dadosPessoa`, para o jogador poder assumi-lo. */
  function dadosViajante(k) {
    const v = caravana.viajantes[k];
    const e = caravana.posicionar(k, tempo);
    return {
      chave: codigoPessoa(TIPO.CARAVANA, 0, k),
      categoria: CATEGORIA.CARAVANA,
      nivel: 0,
      x: e.x,
      y: e.y,
      z: e.z,
      guinada: e.guinada,
      escala: v.escala,
      escalaInstancia: v.escala * ESCALA_PESSOA * fatorAltura(v.semente),
      semente: v.semente,
      tocha: v.tocha,
      lanca: false,
      ferramenta: v.tocha ? FERRAMENTA.TOCHA : FERRAMENTA.NENHUMA,
      farda: FARDA.NENHUMA,
      pose: POSE.ANDAR,
      apoio: APOIO.DE_PE,
      lado: 1,
      fasePasso: faseDaPassada(e.andado, v.escala),
      amplitude: 1,
      abrigado: false,
      papel: PAPEL.NPC,
      tempo,
    };
  }

  /**
   * Tudo o que o jogador precisa para assumir o slot `i`: lugar, aparência,
   * pose e apoio (de onde e para que lado levantar) e o passo de quem andava.
   */
  function dadosPessoa(i) {
    const o = i * 16;
    const s = Math.hypot(matrizes[o], matrizes[o + 2]);
    const q = i * 4;
    const semente = sementes[i];
    const ferramenta = Math.round(arrEstilo[q + 3]);
    return {
      chave: chaves[i],
      categoria: categorias[i],
      nivel: niveis[i],
      x: matrizes[o + 12],
      y: matrizes[o + 13],
      z: matrizes[o + 14],
      guinada: Math.atan2(matrizes[o + 8], matrizes[o]),
      escala: s / (ESCALA_PESSOA * fatorAltura(semente)),
      escalaInstancia: s,
      semente,
      tocha: ferramentaDaMao(ferramenta) === FERRAMENTA.TOCHA,
      lanca: ferramentaDaMao(ferramenta) === FERRAMENTA.LANCA,
      ferramenta,
      farda: fardas[i],
      pose: Math.round(arrEstilo[q]),
      apoio: apoios[i],
      lado: ladosApoio[i],
      fasePasso: marcha[q],
      amplitude: marcha[q + 1],
      abrigado: marcha[q + 2] > 0.5,
      papel: papeis[i],
      tempo,
    };
  }

  const poolProximas = [];

  /**
   * Pessoas desenhadas no último quadro a até `raio` de (x, y, z), sem o
   * jogador: uma varredura só pelos slots. Os objetos de `saida` são
   * reaproveitados; `i` vale até o próximo `animar` (use `dadosDoSlot`).
   */
  function pessoasProximas(x, y, z, raio, saida) {
    saida.length = 0;
    const r2 = raio * raio;
    for (let i = 0; i < n; i++) {
      if (papeis[i] === PAPEL.JOGADOR) continue;
      const o = i * 16;
      const dx = matrizes[o + 12] - x;
      const dz = matrizes[o + 14] - z;
      const dy = matrizes[o + 13] - y;
      if (Math.abs(dy) > 3 || dx * dx + dz * dz > r2) continue;
      let p = poolProximas[saida.length];
      if (!p) {
        p = {};
        poolProximas.push(p);
      }
      p.i = i;
      p.chave = chaves[i];
      p.papel = papeis[i];
      p.x = matrizes[o + 12];
      p.y = matrizes[o + 13];
      p.z = matrizes[o + 14];
      p.guinada = Math.atan2(matrizes[o + 8], matrizes[o]);
      p.altura = Math.hypot(matrizes[o], matrizes[o + 2]) * 1.65;
      p.apoio = apoios[i];
      p.farda = fardas[i];
      p.pose = Math.round(arrEstilo[i * 4]);
      p.distancia = Math.hypot(dx, dz);
      saida.push(p);
    }
    return saida;
  }

  function dadosDoSlot(i) {
    return i >= 0 && i < n ? dadosPessoa(i) : null;
  }

  /** Quem está vivo agora (sem o jogador): chave, categoria e nível de cada um. */
  function listarPessoas() {
    const lista = [];
    for (let i = 0; i < n; i++) {
      if (categorias[i] === 0) continue;
      lista.push({ chave: chaves[i], categoria: categorias[i], nivel: niveis[i] });
    }
    const longe = bonecosCidade.distantes;
    for (let i = 0; i < longe.n; i++) {
      const m = moradoresCidade[longe.k[i]];
      lista.push({ chave: chaveMorador(m), categoria: m.categoria, nivel: 0 });
    }
    return lista;
  }

  function pessoaPorChave(chave) {
    for (let i = 0; i < n; i++) {
      if (chaves[i] === chave && categorias[i] !== 0) return dadosPessoa(i);
    }
    const k = indicePorChaveCidade.get(chave);
    return k === undefined ? null : dadosMorador(k);
  }

  /** Pessoa viva da categoria no nível pedido: a primeira ou, com `perto`, a mais perto desse ponto. */
  function pessoaDaCategoria(categoria, nivel, perto = null) {
    let melhor = -1;
    let melhorD = Infinity;
    for (let i = 0; i < n; i++) {
      if (categorias[i] !== categoria || niveis[i] !== nivel || papeis[i] === PAPEL.JOGADOR) continue;
      if (!perto) return dadosPessoa(i);
      const o = i * 16;
      const d = (matrizes[o + 12] - perto.x) ** 2 + (matrizes[o + 13] - perto.y) ** 2 + (matrizes[o + 14] - perto.z) ** 2;
      if (d < melhorD) {
        melhorD = d;
        melhor = i;
      }
    }
    if (!perto || nivel !== 0) return melhor < 0 ? null : dadosPessoa(melhor);
    const longe = bonecosCidade.distantes;
    let melhorCidade = -1;
    for (let i = 0; i < longe.n; i++) {
      if (moradoresCidade[longe.k[i]].categoria !== categoria) continue;
      const d = (longe.x[i] - perto.x) ** 2 + (longe.y[i] - perto.y) ** 2 + (longe.z[i] - perto.z) ** 2;
      if (d < melhorD) {
        melhorD = d;
        melhorCidade = longe.k[i];
      }
    }
    if (melhorCidade >= 0) return dadosMorador(melhorCidade);
    return melhor < 0 ? null : dadosPessoa(melhor);
  }

  /**
   * Tira o NPC da rotina (o corpo agora é do jogador ou de um retorno) e
   * devolve o fantasma: onde a rotina o desenharia, atualizado a cada quadro.
   */
  function reservar(chave) {
    let fantasma = reservas.get(chave);
    if (!fantasma) {
      fantasma = {
        x: 0, y: 0, z: 0, guinada: 0, escalaInstancia: 1, fasePasso: 0, amplitude: 0,
        pose: POSE.ANDAR, apoio: APOIO.DE_PE, lado: 1, visto: -Infinity,
      };
      reservas.set(chave, fantasma);
    }
    return fantasma;
  }

  /** Devolve a pessoa à rotina. */
  function liberar(chave) {
    reservas.delete(chave);
  }

  /** Corpos fora da rotina a desenhar neste quadro (veja `desenharAtores`). */
  function definirAtores(lista) {
    atores = lista;
  }

  return {
    animar,
    escolherPessoa,
    listarPessoas,
    pessoasProximas,
    dadosDoSlot,
    pessoaPorChave,
    pessoaDaCategoria,
    reservar,
    liberar,
    definirAtores,
    PASSADA_JOGADOR: PASSADA * ESCALA_PESSOA,
    ESCALA_PESSOA,
  };
}
