import * as THREE from "three";
import { EXPLOSAO } from "../destrutiveis/tipos-destrutiveis.js";
import { SO_CENARIO } from "../fisica-personagem.js";
import { criarProjeteisInimigos } from "./arma/projeteis-inimigos.js";
import { criarAudioInimigos } from "./audio-inimigos.js";
import { ARMADILHA } from "./cerebro/armadilha.js";
import { criarEsquadrao } from "./cerebro/esquadrao.js";
import { criarDepuracaoInimigos } from "./depuracao-inimigos.js";
import { lerDificuldade } from "./dificuldade-inimigos.js";
import { criarInimiga } from "./inimigo.js";

export const CAMPO_INIMIGOS = {
  /** Raios de linha de visada por quadro (todas as inimigas revezam). */
  raiosPorQuadro: 4,
  /** Alcance (m) em que o tiro do jogador é ouvido e em que ainda revela a posição dele. */
  ouvirTiro: 30,
  revelarTiro: 16,
  /** Impacto de tiro perto da inimiga (m): ela ouve e vai ver. */
  ouvirImpacto: 7,
  /** Explosão: alcance do som (m) e dano no jogador no centro (cai até a borda). */
  ouvirExplosao: 32,
  danoExplosaoJogador: 55,
  /** Renascimento: espera base (s), escalonamento por inimiga caída e distância mínima do jogador (m). */
  renascer: { espera: 20, escalonar: 5, longeDoJogador: 14 },
  /** Fora da tela a inimiga anima como se estivesse a esta distância (LOD mais barato). */
  distanciaForaDaTela: 1000,
  /** Esfera usada no teste de tela: centro acima dos pés (m) e raio que cobre o braço e o cabelo. */
  esferaTela: { altura: 1, raio: 1.4 },
};

const ALTURA_OLHO_JOGADOR = 1.5;
const ALTURA_PEITO_JOGADOR = 1.1;

/** Sorteio determinístico (mulberry32): a mesma partida se repete nos testes e na depuração. */
function criarSorteio(semente) {
  let s = semente >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Campo das inimigas de um mapa: cria o esquadrão, liga corpos, cérebros e o pool de tiros, e
 * fala com as armas do jogador pela interface de campo extra (impacto, explosão, tiro ouvido,
 * partes para o laser e a granada, travaveis para o míssil). Nunca conta no placar.
 * @param {{
 *   fisica: Awaited<ReturnType<typeof import("../fisica-personagem.js").criarFisicaPersonagem>>,
 *   efeitos: ReturnType<typeof import("../efeitos-mundo.js").criarEfeitosMundo>,
 *   jogador: ReturnType<typeof import("../jogador/jogador-combate.js").criarJogadorCombate>,
 *   animacao: import("./corpo/corpo-inimigo.js").AnimacaoCompartilhada,
 *   navegacao: { grade: object, tatica: object },
 *   definicoes: {
 *     defensoras: { posto: { x: number, y?: number, z: number, rumo: number }, rota?: { x: number, z: number, espera: number }[], armadilha?: boolean }[],
 *     renascer: { x: number, y?: number, z: number, rumo: number }[],
 *   },
 *   armadilha: desligada no posto; abatida, rearma lá mesmo (não usa os pontos de reforço)
 *   impactarCenario: (acerto: object) => void,
 *   dificuldade?: string,
 * }} opcoes
 */
export function criarCampoInimigos({ fisica, efeitos, jogador, animacao, navegacao, definicoes, impactarCenario, dificuldade: idDificuldade }) {
  const dificuldade = lerDificuldade(idDificuldade);
  const grupo = new THREE.Group();
  grupo.name = "inimigas";
  const sorteio = criarSorteio(0x5eed);
  const audio = criarAudioInimigos(efeitos.sintetizador);
  const projeteis = criarProjeteisInimigos({ cena: grupo, fisica, efeitos, jogador, audio, impactarCenario, dificuldade });
  const esquadrao = criarEsquadrao(dificuldade);
  const frenteJogador = { x: 0, z: 1 };
  const { grade, tatica } = navegacao;

  const origem = new THREE.Vector3();
  const destino = new THREE.Vector3();
  const direcao = new THREE.Vector3();
  const centroParte = new THREE.Vector3();
  const posCamera = new THREE.Vector3();
  const tela = new THREE.Frustum();
  const matrizTela = new THREE.Matrix4();
  const esfera = new THREE.Sphere(new THREE.Vector3(), CAMPO_INIMIGOS.esferaTela.raio);
  const quadroInimiga = { vizinhas: null, distanciaCamera: 0, combatePerto: false };

  /** Linha reta livre (só cenário) entre dois pontos. */
  function linhaLivre(a, b) {
    direcao.subVectors(b, a);
    const d = direcao.length();
    if (d < 1e-4) return true;
    direcao.divideScalar(d);
    const hit = fisica.lancarRaio(a, direcao, d, SO_CENARIO);
    return !hit || hit.distancia >= d - 0.08;
  }

  const mundo = {
    fisica,
    animacao,
    efeitos,
    audio,
    projeteis,
    dificuldade,
    grade,
    tatica,
    jogador,
    frenteJogador,
    sorteio,
    /** O jogador (olho) não enxerga o ponto de cobertura na altura de quem se esconde. */
    protegidoDe(p, ameacaX, ameacaZ) {
      origem.set(ameacaX, jogador.posicao.y + ALTURA_OLHO_JOGADOR, ameacaZ);
      destino.set(p.x, (p.y ?? 0) + (p.alta ? 1.45 : 0.95), p.z);
      return !linhaLivre(origem, destino);
    },
    /** De (x, z) na altura `y` acima do piso a inimiga enxerga o peito do jogador. */
    enxergaDe(x, z, y) {
      origem.set(x, grade.pisoDe(grade.celulaDe(x, z)) + y, z);
      return linhaLivre(origem, jogador.peito);
    },
  };

  const inimigas = definicoes.defensoras.map((definicao, id) => {
    const inimiga = criarInimiga({ id, definicao, mundo });
    grupo.add(inimiga.corpo.grupo);
    return inimiga;
  });
  /** Partes por colisor (todas as hitboxes de todas as inimigas). */
  const porHandle = new Map();
  for (const inimiga of inimigas) {
    for (const parte of inimiga.corpo.hitboxes.partes) porHandle.set(parte.colisor.handle, { parte, inimiga });
  }
  const travaveis = inimigas.flatMap((inimiga) =>
    inimiga.corpo.hitboxes.partes.filter((p) => p.travavel).map((parte) => ({ parte, colisor: parte.colisor })),
  );
  const depuracao = criarDepuracaoInimigos({ grupo, grade, tatica, inimigas, esquadrao });

  /** Renascimento: tempo restante por inimiga caída (Infinity = viva). */
  const renascerEm = new Float32Array(inimigas.length).fill(Infinity);
  let proximaVisada = 0;
  let caidas = 0;
  const infoJogador = { x: 0, y: 0, z: 0, frenteX: 0, frenteZ: 1 };

  function medirVisadas() {
    const n = inimigas.length;
    for (let k = 0; k < Math.min(CAMPO_INIMIGOS.raiosPorQuadro, n); k += 1) {
      const inimiga = inimigas[proximaVisada];
      proximaVisada = (proximaVisada + 1) % n;
      if (!inimiga.vivo || inimiga.adormecida) continue;
      if (!jogador.vivo) {
        inimiga.definirLinhaLivre(false);
        continue;
      }
      inimiga.lerOlho(origem);
      const longe = origem.distanceToSquared(jogador.olho) > 36 * 36;
      inimiga.definirLinhaLivre(!longe && (linhaLivre(origem, jogador.olho) || linhaLivre(origem, jogador.peito)));
    }
  }

  function agendarRenascer(i) {
    if (inimigas[i].armadilha) {
      renascerEm[i] = ARMADILHA.rearmar;
      return;
    }
    caidas += 1;
    renascerEm[i] = CAMPO_INIMIGOS.renascer.espera + (caidas - 1) * CAMPO_INIMIGOS.renascer.escalonar;
  }

  /** Desligada abatida volta ao chão do posto, se o jogador estiver longe e sem ver o lugar. */
  function tentarRearmar(inimiga, i) {
    const { posto } = inimiga.definicao;
    const y = posto.y ?? 0;
    const d = Math.hypot(posto.x - jogador.posicao.x, posto.z - jogador.posicao.z);
    destino.set(posto.x, y + 0.5, posto.z);
    if (d < ARMADILHA.rearmarLonge || linhaLivre(jogador.olho, destino)) {
      renascerEm[i] = 2;
      return;
    }
    inimiga.renascer(posto.x, y, posto.z, posto.rumo);
    renascerEm[i] = Infinity;
  }

  function tentarRenascer(dt) {
    for (let i = 0; i < inimigas.length; i += 1) {
      const inimiga = inimigas[i];
      if (inimiga.vivo || inimiga.caida || !Number.isFinite(renascerEm[i])) continue;
      renascerEm[i] -= dt;
      if (renascerEm[i] > 0) continue;
      if (inimiga.armadilha) {
        tentarRearmar(inimiga, i);
        continue;
      }
      // Ponto de reforço longe do jogador e fora da vista dele.
      let escolhido = null;
      for (let k = 0; k < definicoes.renascer.length; k += 1) {
        const p = definicoes.renascer[(i + k) % definicoes.renascer.length];
        const d = Math.hypot(p.x - jogador.posicao.x, p.z - jogador.posicao.z);
        if (d < CAMPO_INIMIGOS.renascer.longeDoJogador) continue;
        destino.set(p.x, (p.y ?? 0) + 1.2, p.z);
        if (linhaLivre(jogador.olho, destino)) continue;
        escolhido = p;
        break;
      }
      if (!escolhido) {
        renascerEm[i] = 2;
        continue;
      }
      inimiga.renascer(escolhido.x, escolhido.y ?? 0, escolhido.z, escolhido.rumo);
      renascerEm[i] = Infinity;
      caidas = Math.max(0, caidas - 1);
    }
  }

  function aoMorrer(inimiga, i) {
    agendarRenascer(i);
    // As companheiras perto ouvem a queda e ficam em alerta.
    for (const outra of inimigas) {
      if (outra === inimiga || !outra.vivo) continue;
      const d = Math.hypot(outra.x - inimiga.x, outra.z - inimiga.z);
      if (d < 20) outra.percepcao.alarmar(jogador.posicao.x, jogador.posicao.y, jogador.posicao.z);
    }
  }

  function registrarImpacto(acerto) {
    const ref = acerto.colisor ? porHandle.get(acerto.colisor.handle) : null;
    // Impacto perto de uma inimiga: ela ouve (mesmo que não seja nela).
    for (const inimiga of inimigas) {
      if (!inimiga.vivo || inimiga === ref?.inimiga) continue;
      const d = Math.hypot(inimiga.x - acerto.ponto.x, inimiga.z - acerto.ponto.z);
      if (d < CAMPO_INIMIGOS.ouvirImpacto) inimiga.percepcao.ouvir(acerto.ponto.x, acerto.ponto.y, acerto.ponto.z, 1 - d / CAMPO_INIMIGOS.ouvirImpacto);
    }
    if (!ref || !ref.parte.atingivel) return null;
    const estavaViva = ref.inimiga.vivo;
    const r = ref.inimiga.receberTiro(ref.parte, acerto);
    if (estavaViva && !ref.inimiga.vivo) aoMorrer(ref.inimiga, inimigas.indexOf(ref.inimiga));
    return r ? { tipo: r.tipo } : null;
  }

  function registrarExplosao(explosao) {
    const { ponto, raio } = explosao;
    let melhor = null;
    inimigas.forEach((inimiga, i) => {
      if (!inimiga.vivo) return;
      const d = Math.hypot(inimiga.x - ponto.x, inimiga.z - ponto.z);
      if (d < CAMPO_INIMIGOS.ouvirExplosao) {
        inimiga.percepcao.ouvir(ponto.x, ponto.y, ponto.z, 1 - d / CAMPO_INIMIGOS.ouvirExplosao);
        if (d < 12) {
          inimiga.lerOlho(origem);
          audio.alarme(origem);
        }
      }
      const r = inimiga.receberExplosao(explosao, EXPLOSAO.dano, EXPLOSAO.impulso);
      if (!r) return;
      if (!inimiga.vivo) aoMorrer(inimiga, i);
      if (!melhor || r.tipo === "abate") melhor = { tipo: r.tipo };
    });
    // O jogador também se machuca na própria explosão (tambor, granada perto demais).
    const dj = jogador.peito.distanceTo(ponto);
    if (dj < raio) {
      const r = jogador.receberDano(CAMPO_INIMIGOS.danoExplosaoJogador * (1 - dj / raio), ponto, 0.9);
      if (r) audio.jogadorAtingido(r.naVida <= 0, 0.9);
    }
    return melhor;
  }

  /** O jogador atirou: quem está em alcance ouve; perto, o som entrega onde ele está. */
  function registrarTiro() {
    const jp = jogador.posicao;
    for (const inimiga of inimigas) {
      if (!inimiga.vivo) continue;
      const d = Math.hypot(inimiga.x - jp.x, inimiga.z - jp.z);
      if (d > CAMPO_INIMIGOS.ouvirTiro) continue;
      inimiga.percepcao.ouvir(jp.x, jp.y, jp.z, 1 - d / CAMPO_INIMIGOS.ouvirTiro, d < CAMPO_INIMIGOS.revelarTiro);
    }
  }

  /** Alguma outra inimiga em combate a menos de `raio` m (o alarme do esquadrão acorda a desligada). */
  function combateAte(inimiga, raio) {
    for (const outra of inimigas) {
      if (outra === inimiga || !outra.vivo || !outra.emCombate) continue;
      if ((outra.x - inimiga.x) ** 2 + (outra.z - inimiga.z) ** 2 < raio * raio) return true;
    }
    return false;
  }

  function parteDoColisor(colisor) {
    return colisor ? (porHandle.get(colisor.handle)?.parte ?? null) : null;
  }

  /** Ímã da granada: o peito da inimiga viva mais perto. */
  function maisProxima(ponto, raioMax, saida) {
    let melhor = null;
    let menor = raioMax * raioMax;
    for (const { parte } of travaveis) {
      if (!parte.atingivel) continue;
      centroParte.copy(parte.centro);
      const d2 = centroParte.distanceToSquared(ponto);
      if (d2 < menor) {
        menor = d2;
        melhor = parte;
        saida.copy(centroParte);
      }
    }
    return melhor;
  }

  /**
   * @param {number} dt
   * @param {{ camera: THREE.Camera, foco: THREE.Vector3 }} quadro
   */
  function atualizar(dt, quadro) {
    const camera = quadro.camera;
    const e = camera.matrixWorld.elements;
    const fx = -e[8];
    const fz = -e[10];
    const n = Math.hypot(fx, fz) || 1;
    frenteJogador.x = fx / n;
    frenteJogador.z = fz / n;
    posCamera.setFromMatrixPosition(camera.matrixWorld);
    audio.atualizarOuvinte(camera);

    matrizTela.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    tela.setFromProjectionMatrix(matrizTela);

    medirVisadas();
    quadroInimiga.vizinhas = inimigas;
    for (const inimiga of inimigas) {
      const p = inimiga.capsula.posicao;
      esfera.center.set(p.x, p.y + CAMPO_INIMIGOS.esferaTela.altura, p.z);
      quadroInimiga.distanciaCamera = tela.intersectsSphere(esfera)
        ? posCamera.distanceTo(p)
        : CAMPO_INIMIGOS.distanciaForaDaTela;
      quadroInimiga.combatePerto = inimiga.adormecida && combateAte(inimiga, ARMADILHA.alarmeCombate);
      inimiga.atualizar(dt, quadroInimiga);
    }
    infoJogador.x = jogador.posicao.x;
    infoJogador.y = jogador.posicao.y;
    infoJogador.z = jogador.posicao.z;
    infoJogador.frenteX = frenteJogador.x;
    infoJogador.frenteZ = frenteJogador.z;
    esquadrao.atualizar(dt, inimigas, infoJogador);
    projeteis.atualizar(dt);
    tentarRenascer(dt);
    depuracao.atualizar(camera);
  }

  /**
   * De volta ao começo: cada uma no posto (abatidas também), tiros e reservas limpos.
   * Sem lista é o campo inteiro (tecla R); com lista, só aquelas (checkpoint de uma arena). O
   * esquadrão zera inteiro de todo jeito: só há uma batalha por vez e ela acabou.
   * @param {typeof inimigas} [lista]
   */
  function reiniciar(lista) {
    projeteis.limpar();
    audio.pararTudo();
    esquadrao.reiniciar();
    if (!lista) {
      tatica.soltarTodos();
      caidas = 0;
    }
    for (const inimiga of lista ?? inimigas) {
      if (lista) tatica.soltar(inimiga.id);
      renascerEm[inimigas.indexOf(inimiga)] = Infinity;
      const { posto } = inimiga.definicao;
      inimiga.renascer(posto.x, posto.y ?? 0, posto.z, posto.rumo);
    }
  }

  /** Eventos da vida do jogador no quadro (sons de escudo e renascer). */
  function eventosJogador(eventos) {
    if (eventos.escudoVoltando) audio.escudoVoltando();
    if (eventos.renasceu) audio.renasceu();
  }

  return {
    grupo,
    marcaAcerto: true,
    registrarImpacto,
    registrarExplosao,
    registrarTiro,
    parteDoColisor,
    maisProxima,
    travaveis,
    reiniciar,
    atualizar,
    eventosJogador,
    inimigas,
    esquadrao,
    /** Grade e pontos táticos assados (depuração e testes no navegador). */
    navegacao,
    depuracao,
    dificuldade,
    get ativo() {
      return inimigas.length > 0;
    },
    /** Quantas estão de pé (HUD e testes). */
    get vivas() {
      return inimigas.reduce((s, i) => s + (i.vivo ? 1 : 0), 0);
    },
    liberar() {
      audio.pararTudo();
      projeteis.liberar();
      depuracao.liberar();
      for (const inimiga of inimigas) inimiga.liberar();
      porHandle.clear();
      grupo.removeFromParent();
    },
  };
}
