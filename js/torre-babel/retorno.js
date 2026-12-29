import * as THREE from "three";
import { POSE, FERRAMENTA, FERRAMENTA_DA_POSE } from "./pessoas/rig-pessoa.js";
import { APOIO, coreografia, codigoCoreografia } from "./pessoas/coreografias.js";
import {
  criarCorpo,
  moverCorpo,
  anguloMaisCurto,
  ladoLivre,
  pontoDeAproximacao,
} from "./locomocao.js";
import { PAPEL } from "./construtores.js";

const ESTADO = { ANDANDO: 0, ALINHANDO: 1, COREOGRAFIA: 2, ENCAIXE: 3, SUMINDO: 4 };
const MAX_RETORNOS = 4;
const VELOCIDADE_RETORNO = 1.5;
/** Perto disso do ponto de pé ao lado do apoio, para e se alinha para deitar ou sentar. */
const CHEGOU = 0.3;
/** Perto disso de quem anda na rotina, emenda o corpo no NPC. */
const DISTANCIA_ENCAIXE = 1.2;
const DURACAO_ALINHAR = 0.45;
const DURACAO_ENCAIXE = 0.4;
const DURACAO_SUMIR = 0.6;
/** Sem chegar mais perto por esse tempo, o corpo está preso atrás de alguma parede. */
const TRAVADO_S = 1.5;
const MELHORA_MINIMA = 0.3;
const TEMPO_MAXIMO = 25;
/** Fantasma não atualizado há mais que isso: a rotina dessa pessoa não está sendo simulada. */
const FANTASMA_VELHO = 0.5;
const DISTANCIA_VISIVEL = 80;

function suave(x) {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
}

/**
 * Corpos que o jogador largou (ao trocar de pessoa ou sair) voltando ao
 * próprio lugar: andam até o apoio, se alinham e tocam a coreografia ao
 * contrário até a pose do NPC; quem andava emenda no NPC em movimento.
 * Fora de vista a pessoa volta na hora; presa atrás de parede, some com dissolve.
 */
export function criarRetornos({ construtores, camera }) {
  const lista = [];
  const frustum = new THREE.Frustum();
  const matriz = new THREE.Matrix4();
  const ponto = new THREE.Vector3();
  const alvo = { x: 0, y: 0, z: 0, guinada: 0 };
  let tempo = 0;

  function passada(r) {
    return construtores.PASSADA_JOGADOR * r.pessoa.escala;
  }

  /** Recebe o que `jogador.soltar()` devolveu. */
  function adicionar(estado) {
    if (!estado) return;
    const corpo = criarCorpo();
    Object.assign(corpo, estado.corpo);
    const r = {
      pessoa: estado.pessoa,
      fantasma: estado.fantasma,
      ferramenta: estado.ferramenta,
      corpo,
      estado: ESTADO.ANDANDO,
      tempoNoEstado: 0,
      vida: 0,
      melhorDistancia: Infinity,
      semMelhora: 0,
      dissolve: 0,
      transicao: null,
      inicio: { x: 0, y: 0, z: 0, guinada: 0, amplitude: 0 },
      atributo: { progresso: 0, poseOrigem: 0, dissolve: 0, codigo: 0 },
      ator: { papel: PAPEL.RETORNO },
    };
    if (estado.transicao && estado.transicao.progresso > 0) {
      r.transicao = estado.transicao;
      mudar(r, ESTADO.COREOGRAFIA);
    }
    lista.push(r);
    if (lista.length > MAX_RETORNOS) {
      const maisAntigo = lista.find((x) => x.estado !== ESTADO.SUMINDO);
      if (maisAntigo) mudar(maisAntigo, ESTADO.SUMINDO);
    }
  }

  function mudar(r, estado) {
    r.estado = estado;
    r.tempoNoEstado = 0;
  }

  /**
   * Tira o corpo da lista e devolve no formato de `jogador.soltar()`, para o
   * jogador retomar. Com `soAndando`, só vale para quem ainda está a caminho.
   */
  function retomar(chave, soAndando = false) {
    const i = lista.findIndex((r) => r.pessoa.chave === chave);
    if (i < 0) return null;
    if (soAndando && lista[i].estado !== ESTADO.ANDANDO && lista[i].estado !== ESTADO.ENCAIXE) return null;
    const [r] = lista.splice(i, 1);
    return {
      pessoa: r.pessoa,
      fantasma: r.fantasma,
      corpo: { ...r.corpo },
      carga: false,
      ferramenta: r.ferramenta,
      transicao: r.estado === ESTADO.COREOGRAFIA ? r.transicao : null,
    };
  }

  function devolver(r) {
    construtores.liberar(r.pessoa.chave);
    lista.splice(lista.indexOf(r), 1);
  }

  function visivel(x, y, z) {
    ponto.set(x, y + 1, z);
    return ponto.distanceTo(camera.position) < DISTANCIA_VISIVEL && frustum.containsPoint(ponto);
  }

  /** Ancora a coreografia no apoio do NPC (onde a rotina o desenha agora). */
  function ancorar(r) {
    const f = r.fantasma;
    const ancora = { x: f.x, y: f.y, z: f.z, guinada: f.guinada };
    r.transicao = {
      ancora,
      apoio: f.apoio,
      lado: f.apoio === APOIO.CAMA || f.apoio === APOIO.BELICHE_ALTO ? ladoLivre(ancora, f.apoio, f.escalaInstancia, f.lado) : 1,
      progresso: 1,
      poseOrigem: f.pose,
      ferramentaOrigem: FERRAMENTA_DA_POSE[f.pose],
    };
  }

  function guardarInicio(r) {
    const c = r.corpo;
    r.inicio.x = c.x;
    r.inicio.y = c.yVisual;
    r.inicio.z = c.z;
    r.inicio.guinada = c.guinada;
    r.inicio.amplitude = c.amplitude;
  }

  function andar(r, dt) {
    const f = r.fantasma;
    const c = r.corpo;
    if (tempo - f.visto > FANTASMA_VELHO) {
      if (visivel(c.x, c.y, c.z)) mudar(r, ESTADO.SUMINDO);
      else devolver(r);
      return;
    }
    const parado = !!coreografia(f.apoio);
    if (parado) {
      if (!r.transicao) ancorar(r);
      pontoDeAproximacao(r.transicao.ancora, r.transicao.apoio, f.escalaInstancia, r.transicao.lado, alvo);
    } else {
      alvo.x = f.x;
      alvo.y = f.y;
      alvo.z = f.z;
      alvo.guinada = f.guinada;
    }
    if (!visivel(c.x, c.y, c.z) && !visivel(alvo.x, alvo.y, alvo.z)) {
      devolver(r);
      return;
    }
    const dx = alvo.x - c.x;
    const dz = alvo.z - c.z;
    const d = Math.hypot(dx, dz);
    if (d < r.melhorDistancia - MELHORA_MINIMA) {
      r.melhorDistancia = d;
      r.semMelhora = 0;
    } else {
      r.semMelhora += dt;
    }
    if (r.semMelhora > TRAVADO_S || r.vida > TEMPO_MAXIMO) {
      mudar(r, ESTADO.SUMINDO);
      return;
    }
    if (parado && d < CHEGOU) {
      guardarInicio(r);
      mudar(r, ESTADO.ALINHANDO);
      return;
    }
    if (!parado && d < DISTANCIA_ENCAIXE) {
      guardarInicio(r);
      mudar(r, ESTADO.ENCAIXE);
      return;
    }
    const velocidade = Math.min(VELOCIDADE_RETORNO, Math.max(0.6, d * 2));
    moverCorpo(c, dt, dx / d, dz / d, velocidade, passada(r));
  }

  /** Desliza o corpo até `alvo`, com o passo morrendo, em `duracao` segundos. */
  function deslizar(r, duracao, amplitudeFinal) {
    const k = suave(r.tempoNoEstado / duracao);
    const c = r.corpo;
    const i = r.inicio;
    c.x = i.x + (alvo.x - i.x) * k;
    c.z = i.z + (alvo.z - i.z) * k;
    c.y = c.yVisual = i.y + (alvo.y - i.y) * k;
    c.guinada = i.guinada + anguloMaisCurto(i.guinada, alvo.guinada) * k;
    c.amplitude = i.amplitude + (amplitudeFinal - i.amplitude) * k;
    return k >= 1;
  }

  function alinhar(r) {
    const t = r.transicao;
    pontoDeAproximacao(t.ancora, t.apoio, r.fantasma.escalaInstancia, t.lado, alvo);
    if (deslizar(r, DURACAO_ALINHAR, 0)) mudar(r, ESTADO.COREOGRAFIA);
  }

  function encaixar(r, dt) {
    const f = r.fantasma;
    alvo.x = f.x;
    alvo.y = f.y;
    alvo.z = f.z;
    alvo.guinada = f.guinada;
    const c = r.corpo;
    c.andado += Math.hypot(alvo.x - c.x, alvo.z - c.z) * Math.min(1, dt * 6);
    c.fasePasso = (c.andado / passada(r)) * Math.PI * 2;
    if (deslizar(r, DURACAO_ENCAIXE, f.amplitude)) devolver(r);
  }

  function deitar(r, dt) {
    const t = r.transicao;
    t.poseOrigem = r.fantasma.pose;
    t.progresso = Math.max(0, t.progresso - dt / coreografia(t.apoio).duracao);
    if (t.progresso <= 0) devolver(r);
  }

  function sumir(r, dt) {
    r.dissolve = Math.min(1, r.dissolve + dt / DURACAO_SUMIR);
    if (!r.transicao || r.transicao.progresso >= 1) moverCorpo(r.corpo, dt, 0, 0, 0, passada(r));
    if (r.dissolve >= 1) devolver(r);
  }

  /** Um quadro de todos os retornos; rode antes de desenhar as pessoas. */
  function atualizar(dt, t) {
    tempo = t;
    camera.updateMatrixWorld();
    matriz.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(matriz);
    for (const r of [...lista]) {
      r.vida += dt;
      r.tempoNoEstado += dt;
      if (r.estado === ESTADO.ANDANDO) andar(r, dt);
      else if (r.estado === ESTADO.ALINHANDO) alinhar(r);
      else if (r.estado === ESTADO.COREOGRAFIA) deitar(r, dt);
      else if (r.estado === ESTADO.ENCAIXE) encaixar(r, dt);
      else sumir(r, dt);
    }
  }

  function montarAtor(r) {
    const a = r.ator;
    const p = r.pessoa;
    a.chave = p.chave;
    a.categoria = p.categoria;
    a.nivel = p.nivel;
    a.escala = p.escala;
    a.semente = p.semente;
    a.farda = p.farda;
    a.carga = false;
    a.tocha = false;
    r.atributo.dissolve = r.dissolve;
    const t = r.transicao;
    if (t && (r.estado === ESTADO.COREOGRAFIA || (r.estado === ESTADO.SUMINDO && t.progresso < 1))) {
      const c = coreografia(t.apoio);
      a.x = t.ancora.x;
      a.y = t.ancora.y;
      a.z = t.ancora.z;
      a.guinada = t.ancora.guinada;
      a.fasePasso = 0;
      a.amplitude = 0;
      a.pose = POSE.TRANSICAO;
      a.ferramenta = t.progresso < (c.soltaFerramenta ?? 0) ? t.ferramentaOrigem : r.ferramenta;
      a.abrigado = p.abrigado;
      r.atributo.progresso = t.progresso;
      r.atributo.poseOrigem = t.poseOrigem;
      r.atributo.codigo = codigoCoreografia(t.apoio, t.lado);
    } else {
      const c = r.corpo;
      a.x = c.x;
      a.y = c.yVisual;
      a.z = c.z;
      a.guinada = c.guinada;
      a.fasePasso = c.fasePasso;
      a.amplitude = c.amplitude;
      a.pose = POSE.ANDAR;
      a.ferramenta = r.ferramenta;
      a.tocha = r.ferramenta === FERRAMENTA.TOCHA;
      a.abrigado = false;
      r.atributo.progresso = 0;
      r.atributo.poseOrigem = 0;
      r.atributo.codigo = 0;
    }
    a.transicao = r.atributo;
    return a;
  }

  /** Corpos para `construtores.definirAtores`, depois do jogador. */
  function atores(saida) {
    for (const r of lista) saida.push(montarAtor(r));
    return saida;
  }

  /** Corpos que andam com colisão (para carregar o cenário em volta deles). */
  function corpos(saida) {
    for (const r of lista) if (r.estado === ESTADO.ANDANDO || r.estado === ESTADO.SUMINDO) saida.push(r.corpo);
    return saida;
  }

  return { adicionar, retomar, atualizar, atores, corpos };
}
