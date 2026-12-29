import * as THREE from "three";
import { clone as clonarEsqueleto } from "three/examples/jsm/utils/SkeletonUtils.js";
import { capturarPose, criarRetargetMixamo, lerFonteMixamo } from "../../../manequim-lowpoly/retarget-mixamo.js";
import { criarAndroidePrata } from "../../../manequim-lowpoly/malha-androide-prata.js";
import { criarOlharCabeca } from "../../../manequim-lowpoly/expressao/olhar-cabeca.js";
import { criarGrafoLocomocao } from "../../animacao/grafo-locomocao.js";
import { escalarClipes } from "../../animacao/preparar-clipes.js";
import { criarMiraProcedural } from "../../combate/mira-procedural.js";
import { girarNoMundo } from "../../extras/ik-dois-ossos.js";
import { criarHitboxesInimigo } from "./hitboxes-inimigo.js";

/**
 * @typedef {{ molde: THREE.Object3D, analise: ReturnType<typeof import("../../animacao/preparar-clipes.js").prepararClipes> }} AnimacaoCompartilhada
 *   molde: esqueleto Mixamo em repouso (cada inimiga clona o seu); analise: clipes já preparados
 */

/**
 * Nível de detalhe pela distância à câmera: intervalo entre poses (s) e o que ainda roda.
 * Perto tudo roda todo quadro; longe (ou fora da tela) a pose anda a 15 Hz e cabelo/rosto param.
 */
const LOD = [
  { ate: 12, intervalo: 0, cabelo: true },
  { ate: 28, intervalo: 1 / 30, cabelo: true },
  { ate: Infinity, intervalo: 1 / 15, cabelo: false },
];

/** Mola da reação ao golpe: o tronco dobra para longe do tiro e volta. */
const GOLPE = { rigidez: 160, amortecimento: 15, maximo: 0.55, coluna: [["Spine", 0.25], ["Spine1", 0.35], ["Spine2", 0.25], ["Neck", 0.15]] };

/** Cores das luzes (visor e trilhas acesas) por estado de alerta. */
const CORES_ALERTA = {
  calma: new THREE.Color(0x49a6ff),
  suspeita: new THREE.Color(0xffb13b),
  combate: new THREE.Color(0xff3326),
};

const Y = new THREE.Vector3(0, 1, 0);
const cacheInfo = new WeakMap();

/** Clipes escalados para o tamanho do corpo: todas as Pratas têm a mesma escala, então um só. */
function infoEscalada(analise, escala) {
  let porEscala = cacheInfo.get(analise);
  if (!porEscala) {
    porEscala = new Map();
    cacheInfo.set(analise, porEscala);
  }
  const chave = escala.toFixed(5);
  if (!porEscala.has(chave)) porEscala.set(chave, escalarClipes(analise, escala));
  return porEscala.get(chave);
}

/** Materiais emissivos do corpo (visor e luzes): tingidos pelo estado de alerta. */
function coletarLuzes(grupo) {
  const luzes = new Set();
  grupo.traverse((obj) => {
    if (!obj.isMesh) return;
    for (const m of Array.isArray(obj.material) ? obj.material : [obj.material]) {
      if (m?.emissive && m.emissiveIntensity >= 1.4 && m.emissive.getHex() !== 0) luzes.add(m);
    }
  });
  return [...luzes].map((m) => ({ material: m, original: m.emissive.clone() }));
}

/**
 * Corpo de uma inimiga Androide Prata: malha, grafo de locomoção e retarget no próprio esqueleto
 * Mixamo, mira procedural do canhão, olhar, hitboxes nos ossos, reação ao golpe e LOD.
 * Não decide nada: recebe o movimento do controlador e para onde mirar/olhar.
 * @param {{
 *   fisica: Awaited<ReturnType<typeof import("../../fisica-personagem.js").criarFisicaPersonagem>>,
 *   animacao: AnimacaoCompartilhada,
 *   dona: object,
 * }} opcoes
 */
export function criarCorpoInimigo({ fisica, animacao, dona }) {
  const androide = criarAndroidePrata();
  const { grupo, articulacoes, braco, cabelo, rosto } = androide;
  rosto?.definirSeguirCursor?.(false);
  grupo.name = "inimiga-prata";
  grupo.traverse((obj) => {
    if (obj.isMesh) obj.castShadow = true;
  });
  grupo.position.set(0, 0, 0);
  grupo.rotation.set(0, 0, 0);
  grupo.updateMatrixWorld(true);
  const poseRepouso = capturarPose(articulacoes);
  const olhar = criarOlharCabeca(articulacoes);
  let raizEsqueleto = articulacoes.Hips;
  while (raizEsqueleto.parent && raizEsqueleto.parent !== grupo) raizEsqueleto = raizEsqueleto.parent;

  const raizFonte = clonarEsqueleto(animacao.molde);
  const fonte = lerFonteMixamo(raizFonte);
  const retarget = criarRetargetMixamo({ grupo, articulacoes }, fonte, { poseRepouso });
  const grafo = criarGrafoLocomocao(raizFonte, infoEscalada(animacao.analise, retarget.escala));
  const mira = criarMiraProcedural(articulacoes);
  const hitboxes = criarHitboxesInimigo({ fisica, articulacoes, dona });
  braco.definirForma("canhao", 0);
  const canhao = braco.morfos.canhao;
  const luzes = coletarLuzes(grupo);
  const corLuz = CORES_ALERTA.calma.clone();
  const corAlvo = new THREE.Color();

  const golpe = { angulo: 0, velocidade: 0, eixo: new THREE.Vector3(1, 0, 0) };
  const giro = new THREE.Quaternion();
  const colunaGolpe = GOLPE.coluna.map(([nome, fracao]) => ({ no: articulacoes[nome], fracao })).filter((c) => c.no);
  const animacaoSaida = { giroRaiz: 0, fracaoAgachado: 0, especialTerminou: false, raizEspecial: { x: 0, z: 0 }, tempoEspecial: 0 };
  const entradaGrafo = { velocidadeLocal: null, modoMira: false, apoiado: true, velocidadeVertical: 0, agachado: false };
  /** Multiplicador das luzes (0 apagada, 1 normal): a desligada fica escura e pisca. */
  let brilho = 1;
  const entradaMira = { alvo: new THREE.Vector3(), peso: 0, rumo: 0, recuo: 0 };
  const posCabeca = new THREE.Vector3();
  let acumulado = 0;
  let nivelLod = 0;
  let forma = 0;

  /**
   * Golpe recebido: dobra o tronco para longe da direção do tiro.
   * @param {THREE.Vector3} direcao direção do tiro (mundo)
   * @param {number} forca 0..1
   */
  function golpear(direcao, forca) {
    golpe.eixo.crossVectors(Y, direcao);
    if (golpe.eixo.lengthSq() < 1e-6) golpe.eixo.set(1, 0, 0);
    golpe.eixo.normalize();
    golpe.velocidade += 6 + forca * 9;
  }

  function avancarGolpe(dt) {
    const a = -GOLPE.rigidez * golpe.angulo - GOLPE.amortecimento * golpe.velocidade;
    golpe.velocidade += a * dt;
    golpe.angulo = THREE.MathUtils.clamp(golpe.angulo + golpe.velocidade * dt, -GOLPE.maximo, GOLPE.maximo);
  }

  function aplicarGolpe() {
    if (Math.abs(golpe.angulo) < 1e-3) return;
    for (const c of colunaGolpe) girarNoMundo(c.no, giro.setFromAxisAngle(golpe.eixo, golpe.angulo * c.fracao));
  }

  /**
   * Primeira metade do quadro: só o grafo (a virada no lugar devolve o giro para a cápsula e o
   * clipe especial, o root motion). Nos quadros que o LOD pula, giro e root motion saem zerados.
   * @param {number} dt
   * @param {{ velocidadeLocal: {x:number,z:number}, modoMira: boolean, apoiado: boolean, velocidadeVertical: number, agachado?: boolean }} mov
   * @param {number} distanciaCamera
   */
  function animar(dt, mov, distanciaCamera) {
    nivelLod = LOD.findIndex((l) => distanciaCamera < l.ate);
    acumulado += dt;
    animacaoSaida.giroRaiz = 0;
    animacaoSaida.especialTerminou = false;
    animacaoSaida.raizEspecial.x = 0;
    animacaoSaida.raizEspecial.z = 0;
    if (acumulado < LOD[nivelLod].intervalo) return animacaoSaida;
    entradaGrafo.velocidadeLocal = mov.velocidadeLocal;
    entradaGrafo.modoMira = mov.modoMira;
    entradaGrafo.apoiado = mov.apoiado;
    entradaGrafo.velocidadeVertical = mov.velocidadeVertical;
    entradaGrafo.agachado = !!mov.agachado;
    const anim = grafo.atualizar(acumulado, entradaGrafo);
    animacaoSaida.giroRaiz = anim.giroRaiz;
    animacaoSaida.fracaoAgachado = anim.fracaoAgachado;
    animacaoSaida.especialTerminou = anim.especialTerminou;
    animacaoSaida.raizEspecial.x = anim.raizEspecial.x;
    animacaoSaida.raizEspecial.z = anim.raizEspecial.z;
    animacaoSaida.tempoEspecial = anim.tempoEspecial;
    return animacaoSaida;
  }

  /**
   * Segunda metade: pose no lugar, mira, olhar, golpe, braço e hitboxes.
   * @param {number} dt
   * @param {{
   *   posicao: {x:number,y:number,z:number}, rumo: number,
   *   alvoMira: THREE.Vector3 | null, pesoMira: number, recuo: number, olharPara: THREE.Vector3 | null,
   *   formaCanhao: number, alerta: "calma" | "suspeita" | "combate", brilho?: number,
   * }} e
   *   brilho: multiplicador das luzes (padrão 1)
   */
  function posar(dt, e) {
    grupo.position.set(e.posicao.x, e.posicao.y, e.posicao.z);
    grupo.rotation.y = e.rumo;
    avancarGolpe(dt);

    const lod = LOD[nivelLod];
    const passo = acumulado;
    const posou = passo >= lod.intervalo;
    if (posou) {
      acumulado = 0;
      // O retarget lê as matrizes dos pais sob demanda (getWorldQuaternion sobe a cadeia); depois
      // dele só o esqueleto precisa de matriz nova: malhas, cabelo e rosto o renderer atualiza.
      grupo.updateWorldMatrix(true, false);
      olhar.desfazer();
      retarget.aplicar(false);
      raizEsqueleto.updateMatrixWorld(true);
      if (e.alvoMira) entradaMira.alvo.copy(e.alvoMira);
      entradaMira.peso = e.alvoMira ? e.pesoMira : 0;
      entradaMira.rumo = e.rumo;
      entradaMira.recuo = e.recuo;
      mira.atualizar(passo, entradaMira);
      aplicarGolpe();
      if (lod.cabelo) {
        cabelo.atualizar(passo);
        rosto.definirAlvoOlhar(e.olharPara ? olhar.medirAlvo(e.olharPara) : null);
        olhar.aplicar(rosto.atualizar(passo).cabeca);
      }
    }

    if (e.formaCanhao !== forma) {
      forma = e.formaCanhao;
      braco.definirForma("canhao", forma);
    }
    braco.atualizar(dt);
    if (posou) hitboxes.sincronizar();

    corAlvo.copy(CORES_ALERTA[e.alerta] ?? CORES_ALERTA.calma);
    const novoBrilho = e.brilho ?? 1;
    const mudouBrilho = novoBrilho !== brilho;
    brilho = novoBrilho;
    if (!corLuz.equals(corAlvo) || mudouBrilho) {
      corLuz.lerp(corAlvo, 1 - Math.exp(-6 * dt));
      if (Math.abs(corLuz.r - corAlvo.r) + Math.abs(corLuz.g - corAlvo.g) + Math.abs(corLuz.b - corAlvo.b) < 0.01) corLuz.copy(corAlvo);
      for (const l of luzes) l.material.emissive.copy(corLuz).multiplyScalar(brilho);
    }
  }

  return {
    grupo,
    articulacoes,
    hitboxes,
    canhao,
    grafo,
    animar,
    posar,
    golpear,
    /** Cosseno entre o cano e o alvo (1 = cano no alvo). */
    get alinhamento() {
      return mira.alinhamento;
    },
    /** Centro da cabeça no mundo (olhos para a percepção e mira da jogadora no rosto). */
    cabeca(saida = posCabeca) {
      return articulacoes.Head.getWorldPosition(saida);
    },
    get nivelLod() {
      return nivelLod;
    },
    /** Altura da cabeça acima dos pés (m) na última pose: o olho da percepção acompanha agachar e deitar. */
    alturaCabeca() {
      return articulacoes.Head.matrixWorld.elements[13] - grupo.matrixWorld.elements[13];
    },
    /** Há o clipe de levantar do chão (sem ele a desligada nasce de pé). */
    temLevantarDoChao: grafo.duracao("levantar-do-chao") > 0,
    /** Tempo (s do clipe) em que o levantar do chão já está de pé. */
    dePeNoLevantar: animacao.analise["levantar-do-chao"]?.dePe ?? 0,
    /** Volta à pose de repouso e zera molas (renascer). */
    reiniciar() {
      golpe.angulo = 0;
      golpe.velocidade = 0;
      mira.zerar();
      acumulado = 1;
      forma = 0;
      braco.reiniciar();
      braco.definirForma("canhao", 0);
      corLuz.copy(CORES_ALERTA.calma);
      brilho = 1;
      grafo.soltarEspecial();
      for (const l of luzes) l.material.emissive.copy(l.original);
    },
    liberar() {
      grafo.liberar();
      hitboxes.liberar();
      grupo.removeFromParent();
      for (const d of androide.disposaveis) d.dispose();
    },
  };
}
