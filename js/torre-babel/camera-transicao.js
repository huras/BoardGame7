import * as THREE from "three";
import { atravessaSuperficie } from "./colisao-babel.js";
import { anguloMaisCurto } from "./locomocao.js";

const DURACAO_MIN = 0.6;
const DURACAO_MAX = 1.9;
/** O olhar chega antes da posição: primeiro enquadra a pessoa, depois aproxima. */
const ADIANTO_ALVO = 1.35;
const NEAR_MIN = 0.15;
const NEAR_MAX = 1;
const NEAR_POR_METRO = 0.0025;
const AMOSTRAS_VEU = 32;
const VEU_ANTES = 0.1;
const VEU_DEPOIS = 0.12;
const JUNTAR_TRAVESSIAS = 0.1;
const DURACAO_REDUZIDA = 0.45;
/** Quanto o afastamento (saindo) ou a descida (entrando) adianta sobre o outro eixo do voo. */
const ADIANTO_EIXO = 1.7;
/** Piso da câmera durante o voo (metros acima do chão da savana). */
const ALTURA_MINIMA = 2;

const movimentoReduzido = window.matchMedia?.("(prefers-reduced-motion: reduce)");

function suaveMais(x) {
  const t = Math.min(1, Math.max(0, x));
  return t * t * t * (t * (t * 6 - 15) + 10);
}

/** Rampa suave que começa em `inicio` e termina em `fim` (frações do voo). */
function trecho(k, inicio, fim) {
  return suaveMais((k - inicio) / (fim - inicio));
}

/**
 * Voo de câmera entre dois enquadramentos (órbita da torre, terceira pessoa
 * de alguém). O alvo do olhar chega primeiro. A posição anda em coordenadas
 * cilíndricas em volta do eixo da torre: saindo, primeiro se afasta da
 * fachada e depois sobe; entrando, primeiro desce longe dela e depois se
 * aproxima. Como a torre afina para cima, o caminho fica do lado de fora e
 * nunca desce abaixo do chão. O destino pode se mexer durante o voo. Quando
 * o caminho ainda atravessa parede (entrar numa galeria), um véu escuro cobre
 * a travessia.
 */
export function criarVooCamera(camera, { elVeu = null } = {}) {
  const posInicial = new THREE.Vector3();
  const alvoInicial = new THREE.Vector3();
  const alvo = new THREE.Vector3();
  const direcao = new THREE.Vector3();
  const cilInicial = new THREE.Cylindrical();
  const cilFinal = new THREE.Cylindrical();
  const cil = new THREE.Cylindrical();
  let distInicial = 1;
  const amostra = new THREE.Vector3();
  const anterior = new THREE.Vector3();
  const trechosVeu = [];
  let ativo = false;
  let tempo = 0;
  let duracao = 1;
  let aoTerminar = null;
  let reduzido = false;

  function definirVeu(opacidade) {
    if (!elVeu) return;
    elVeu.style.opacity = opacidade > 0.001 ? opacidade.toFixed(3) : "";
  }

  function definirNear(distancia) {
    const near = THREE.MathUtils.clamp(distancia * NEAR_POR_METRO, NEAR_MIN, NEAR_MAX);
    if (Math.abs(camera.near - near) > 1e-3) {
      camera.near = near;
      camera.updateProjectionMatrix();
    }
  }

  /** Posição da câmera no instante `k` do voo para um destino (posição, alvo). */
  function posicaoNoVoo(k, posDestino, alvoDestino, saida) {
    const eAlvo = suaveMais(Math.min(1, k * ADIANTO_ALVO));
    alvo.lerpVectors(alvoInicial, alvoDestino, eAlvo);
    cilFinal.setFromVector3(posDestino);
    const adiantado = trecho(k, 0, 1 / ADIANTO_EIXO);
    const atrasado = trecho(k, 1 - 1 / ADIANTO_EIXO, 1);
    const saindo = cilFinal.radius >= cilInicial.radius;
    const eRaio = saindo ? adiantado : atrasado;
    const eAltura = saindo ? atrasado : adiantado;
    cil.radius = THREE.MathUtils.lerp(cilInicial.radius, cilFinal.radius, eRaio);
    cil.theta = cilInicial.theta + anguloMaisCurto(cilInicial.theta, cilFinal.theta) * eRaio;
    cil.y = THREE.MathUtils.lerp(cilInicial.y, cilFinal.y, eAltura);
    saida.setFromCylindrical(cil);
    const piso = Math.min(ALTURA_MINIMA, cilInicial.y, cilFinal.y);
    if (saida.y < piso) saida.y = piso;
    return saida;
  }

  /**
   * Trechos do caminho que atravessam parede, piso ou teto, para o véu cobrir
   * a travessia. Travessias próximas viram um trecho só (entrar e sair de uma
   * parede grossa).
   */
  function mapearVeu(posDestino, alvoDestino) {
    trechosVeu.length = 0;
    posicaoNoVoo(0, posDestino, alvoDestino, anterior);
    for (let i = 1; i <= AMOSTRAS_VEU; i++) {
      const k = i / AMOSTRAS_VEU;
      posicaoNoVoo(k, posDestino, alvoDestino, amostra);
      if (atravessaSuperficie(anterior, amostra)) {
        const ultimo = trechosVeu[trechosVeu.length - 1];
        const inicio = (i - 1) / AMOSTRAS_VEU;
        if (ultimo && inicio - ultimo[1] <= JUNTAR_TRAVESSIAS) ultimo[1] = k;
        else trechosVeu.push([inicio, k]);
      }
      anterior.copy(amostra);
    }
  }

  function opacidadeVeu(k) {
    if (reduzido) return 1 - Math.abs(k * 2 - 1);
    let o = 0;
    for (const [a, b] of trechosVeu) {
      const sobe = suaveMais((k - (a - VEU_ANTES)) / VEU_ANTES);
      const desce = 1 - suaveMais((k - b) / VEU_DEPOIS);
      o = Math.max(o, Math.min(sobe, desce));
    }
    return o;
  }

  /**
   * Começa um voo da câmera atual (olhando para `olharDe`) até o
   * enquadramento (`posDestino`, `alvoDestino`). Devolve a duração em segundos.
   */
  function iniciar(olharDe, posDestino, alvoDestino, opcoes = {}) {
    posInicial.copy(camera.position);
    alvoInicial.copy(olharDe);
    cilInicial.setFromVector3(posInicial);
    distInicial = Math.max(0.1, direcao.subVectors(posInicial, alvoInicial).length());
    const distFinal = Math.max(0.1, posDestino.distanceTo(alvoDestino));
    const deslocamento = alvoInicial.distanceTo(alvoDestino);
    reduzido = !!movimentoReduzido?.matches;
    duracao = reduzido
      ? DURACAO_REDUZIDA
      : THREE.MathUtils.clamp(
        0.55 + 0.22 * Math.abs(Math.log(distInicial / distFinal)) + 0.12 * Math.log1p(deslocamento / 5),
        DURACAO_MIN,
        DURACAO_MAX,
      );
    tempo = 0;
    aoTerminar = opcoes.aoTerminar ?? null;
    ativo = true;
    mapearVeu(posDestino, alvoDestino);
    return duracao;
  }

  /** Um quadro do voo até o destino atual; termina chamando `aoTerminar`. */
  function atualizar(dt, posDestino, alvoDestino) {
    if (!ativo) return;
    tempo += dt;
    const k = Math.min(1, tempo / duracao);
    if (reduzido) {
      const cortado = k < 0.5 ? posInicial : posDestino;
      camera.position.copy(cortado);
      alvo.copy(k < 0.5 ? alvoInicial : alvoDestino);
    } else {
      posicaoNoVoo(k, posDestino, alvoDestino, camera.position);
    }
    camera.lookAt(alvo);
    definirNear(camera.position.distanceTo(alvo));
    definirVeu(opacidadeVeu(k));
    if (k >= 1) {
      ativo = false;
      definirVeu(0);
      const fim = aoTerminar;
      aoTerminar = null;
      fim?.();
    }
  }

  /** Interrompe o voo sem chamar `aoTerminar` (outro voo vai começar). */
  function cancelar() {
    ativo = false;
    aoTerminar = null;
    definirVeu(0);
  }

  return {
    iniciar,
    atualizar,
    cancelar,
    get ativo() {
      return ativo;
    },
    get duracao() {
      return duracao;
    },
    /** Para onde a câmera olha neste quadro do voo. */
    get alvo() {
      return alvo;
    },
    /** Distância atual entre a câmera e o que ela olha (para enquadrar sombras). */
    get distancia() {
      return camera.position.distanceTo(alvo);
    },
  };
}
