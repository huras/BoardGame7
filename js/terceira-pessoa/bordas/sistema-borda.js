import * as THREE from "three";
import { CONFIG_BORDA, detectarBorda, seguirLabio } from "./detector-borda.js";
import { criarMaquinaBorda } from "./maquina-borda.js";

const CONFIG = {
  /** Empurrão ao soltar: para longe da face e um pouco para baixo (m/s). */
  soltar: { fora: 1.4, baixo: -0.6 },
  /** Mãos um pouco para fora da quina (m). */
  folgaMaos: 0.02,
  /** Punho em relação ao lábio: os dedos desta pose sobem até a quina (m). */
  folgaPalma: -0.07,
  /** Afasta o peito da face depois de prender as mãos (m). */
  folgaCorpo: 0,
  /** Folga do contato com o piso no fim da subida (m). */
  folgaPe: 0.01,
  /** Janela final em que o corpo assenta no topo (s). */
  assento: 0.9,
  /** Velocidade mínima para longe da face no pulo da parede (m/s). */
  puloForaMin: 1.7,
  /** Giro do corpo ao contornar o canto (1/s). */
  giroCanto: 12,
  /** Mistura entre a pendurada livre e a braced (1/s). */
  misturaPose: 14,
};

/**
 * Bordas agarráveis: detecta o lábio, pendura, desloca, sobe no pulo, desce ou pula para trás.
 * O corpo é ancorado pelas mãos no lábio. A pendurada livre e a braced usam alturas de mão
 * diferentes; a mistura move a raiz e o encaixe mantém as mãos na quina.
 *
 * @param {{ fisica: any, capsula: any, permitir?: (borda: { labio: { x: number, y: number, z: number } }) => boolean }} p
 *   permitir: filtro opcional do mapa sobre quais bordas dá para agarrar
 */
export function criarSistemaBorda({ fisica, capsula, permitir = null }) {
  const maquina = criarMaquinaBorda();
  let pendurada = null;
  let agarre = null;
  let subida = null;
  let deslocEsq = null;
  let deslocDir = null;
  let descida = null;
  let puloParede = null;

  let borda = null;
  let poseColisor = null;
  const alvo = { posicao: new THREE.Vector3(), rumo: 0 };
  const origem = { posicao: new THREE.Vector3(), rumo: 0 };
  const destino = { posicao: new THREE.Vector3(), rumo: 0, velocidade: new THREE.Vector3() };
  const frente = { x: 0, z: -1 };
  const metricasUso = { maoAltura: 0, maosFrente: 0, maosLado: 0 };
  const velocidadePulo = new THREE.Vector3();
  /** Lado pedido enquanto a tecla segue apertada: no canto a projeção cai e o lado antigo continua. */
  let ladoPedido = 0;

  const mundo = {
    raio: (origemRaio, direcao, alcance) => fisica.lancarRaio(origemRaio, direcao, alcance),
    livre: (centro, meia, raio) => fisica.cilindroLivre(centro, meia, raio),
  };

  function pronto() {
    return !!(pendurada && agarre && subida);
  }

  function rumoDaBorda(normal) {
    return Math.atan2(-normal.x, -normal.z);
  }

  function anguloCurto(de, para) {
    return Math.atan2(Math.sin(para - de), Math.cos(para - de));
  }

  function metricasDoClipe(nome) {
    if (nome === "deslocar-esq" && deslocEsq?.metros) return deslocEsq.metros;
    if (nome === "deslocar-dir" && deslocDir?.metros) return deslocDir.metros;
    if (nome === "descer-borda" && descida?.metros) return descida.metros;
    if (nome === "subir-borda" && subida?.metros) return pendurada.metros;
    return pendurada.metros;
  }

  function copiarMetricas(fonte) {
    metricasUso.maoAltura = fonte.maoAltura;
    metricasUso.maosFrente = fonte.maosFrente;
    metricasUso.maosLado = fonte.maosLado;
  }

  function misturarMetricas(dt, nome) {
    const fonte = metricasDoClipe(nome);
    const k = 1 - Math.exp(-CONFIG.misturaPose * dt);
    metricasUso.maoAltura += (fonte.maoAltura - metricasUso.maoAltura) * k;
    metricasUso.maosFrente += (fonte.maosFrente - metricasUso.maosFrente) * k;
    metricasUso.maosLado += (fonte.maosLado - metricasUso.maosLado) * k;
  }

  /** Raiz aproximada: a pose do corpo ainda acerta as mãos no lábio. */
  function raizPendurada(metros, saida) {
    const n = borda.normal;
    const frenteMaos = metros.maosFrente + CONFIG.folgaMaos;
    saida.set(
      borda.labio.x + n.x * frenteMaos - metros.maosLado * n.z,
      borda.labio.y - metros.maoAltura,
      borda.labio.z + n.z * frenteMaos + metros.maosLado * n.x,
    );
    return saida;
  }

  const maoE = new THREE.Vector3();
  const maoD = new THREE.Vector3();
  const centroMaos = new THREE.Vector3();
  const punho = new THREE.Vector3();
  const ajusteMaos = new THREE.Vector3();
  const contato = new THREE.Vector3();
  let temAjusteMaos = false;
  let topoSaida = null;
  let saidaRestante = 0;

  function maosPresas() {
    if (!borda || !maquina.ativa) return false;
    const estado = maquina.estado;
    if (estado === "subindo") {
      const solta = subida.tempoSolta ?? subida.duracao * 0.45;
      return maquina.saida.tempoClipe <= solta;
    }
    if (estado === "pulandoParede") {
      const solta = puloParede?.tempoSolta ?? 0.2;
      return maquina.saida.tempoClipe <= solta;
    }
    return estado === "agarrando" || estado === "pendurada" || estado === "deslocando" || estado === "descendo";
  }

  /**
   * O retarget muda o alcance das mãos em relação à fonte Mixamo. Depois da pose, desloca a raiz
   * para o meio das mãos cair no lábio, enquanto elas ainda estão presas.
   */
  function encaixarMaos(personagem, peso) {
    if (!borda || !maquina.ativa || peso < 0.35) return;
    if (!maosPresas()) {
      // A correção do retarget some se o alvo volta à medida da fonte: ela segue na subida e no pulo.
      if (temAjusteMaos && (maquina.estado === "subindo" || maquina.estado === "pulandoParede" || maquina.estado === "descendo")) {
        punho.copy(ajusteMaos).multiplyScalar(peso);
        personagem.grupo.position.add(punho);
        alvo.posicao.add(punho);
      }
      return;
    }
    const esquerda = personagem.articulacoes?.LeftHand;
    const direita = personagem.articulacoes?.RightHand;
    if (!esquerda || !direita) return;
    esquerda.getWorldPosition(maoE);
    direita.getWorldPosition(maoD);
    centroMaos.copy(maoE).add(maoD).multiplyScalar(0.5);
    const n = borda.normal;
    punho.set(
      borda.labio.x + n.x * CONFIG.folgaMaos,
      borda.labio.y + CONFIG.folgaPalma,
      borda.labio.z + n.z * CONFIG.folgaMaos,
    );
    punho.sub(centroMaos);
    punho.x += n.x * CONFIG.folgaCorpo;
    punho.z += n.z * CONFIG.folgaCorpo;
    ajusteMaos.copy(punho);
    temAjusteMaos = true;
    punho.multiplyScalar(peso);
    personagem.grupo.position.add(punho);
    alvo.posicao.add(punho);
  }

  /**
   * No fim da subida o clipe ainda está agachado e a curva da fonte deixa o corpo acima do piso.
   * Desce ou sobe a raiz até o contato mais baixo encostar no topo.
   */
  function assentarNoTopo(personagem, peso) {
    if (!borda || maquina.estado !== "subindo" || peso < 0.35) return;
    const duracao = subida.duracao;
    const inicio = Math.max(subida.tempoSolta ?? 0, duracao - CONFIG.assento);
    const t = maquina.saida.tempoClipe;
    if (t < inicio) return;
    const baixo = contatoMaisBaixo(personagem, ["LeftToeBase", "RightToeBase", "LeftFoot", "RightFoot", "LeftHand", "RightHand"]);
    if (!Number.isFinite(baixo)) return;
    const falta = borda.topo + CONFIG.folgaPe - baixo;
    const u = THREE.MathUtils.smoothstep(t, inicio, Math.max(inicio + 1e-3, duracao - 0.08));
    const dy = falta * u * peso;
    personagem.grupo.position.y += dy;
    alvo.posicao.y += dy;
  }

  function contatoMaisBaixo(personagem, nomes) {
    let baixo = Infinity;
    for (const nome of nomes) {
      const osso = personagem.articulacoes?.[nome];
      if (!osso) continue;
      osso.getWorldPosition(contato);
      baixo = Math.min(baixo, contato.y);
    }
    return baixo;
  }

  /** No crossfade para a pose em pé, o pé continua no piso enquanto a raiz sobe. */
  function assentarSaida(personagem) {
    if (topoSaida == null || saidaRestante <= 0) return;
    const baixo = contatoMaisBaixo(personagem, ["LeftToeBase", "RightToeBase", "LeftFoot", "RightFoot"]);
    if (!Number.isFinite(baixo)) return;
    personagem.grupo.position.y += topoSaida + CONFIG.folgaPe - baixo;
  }

  function avancarSaida(dt) {
    if (saidaRestante <= 0) return;
    saidaRestante = Math.max(0, saidaRestante - dt);
    if (saidaRestante <= 0) topoSaida = null;
  }

  function curvaDe(info, t) {
    const curva = info?.raiz;
    if (!curva?.length) return { x: 0, y: 0, z: 0 };
    if (t <= curva[0].t) return curva[0];
    for (let i = 1; i < curva.length; i += 1) {
      if (t <= curva[i].t) {
        const a = curva[i - 1];
        const b = curva[i];
        const u = (t - a.t) / Math.max(1e-5, b.t - a.t);
        return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, z: a.z + (b.z - a.z) * u };
      }
    }
    return curva[curva.length - 1];
  }

  /** Soma a curva local (+X esquerda do corpo, +Z para a face) a partir do instante `desde`. */
  function aplicarCurva(info, t, desde) {
    const d = curvaDe(info, t);
    const o = curvaDe(info, desde);
    const rumo = alvo.rumo;
    const c = Math.cos(rumo);
    const sn = Math.sin(rumo);
    const dx = d.x - o.x;
    const dz = d.z - o.z;
    alvo.posicao.x += dx * c + dz * sn;
    alvo.posicao.y += d.y - o.y;
    alvo.posicao.z += -dx * sn + dz * c;
  }

  function seguirPlataforma() {
    if (!borda?.colisor || !fisica.colisorAtivo(borda.colisor)) return false;
    const agora = fisica.translacaoColisor(borda.colisor);
    if (poseColisor) {
      const dx = agora.x - poseColisor.x;
      const dy = agora.y - poseColisor.y;
      const dz = agora.z - poseColisor.z;
      borda.labio.x += dx;
      borda.labio.y += dy;
      borda.labio.z += dz;
      borda.topo += dy;
    }
    poseColisor = agora;
    return true;
  }

  function atualizarAlvo() {
    const s = maquina.saida;
    if (s.clipe === "subir-borda") {
      raizPendurada(pendurada.metros, alvo.posicao);
      const solta = subida.tempoSolta ?? subida.duracao * 0.45;
      if (s.tempoClipe > solta) aplicarCurva(subida, s.tempoClipe, solta);
    } else if (s.clipe === "descer-borda") {
      raizPendurada(metricasUso, alvo.posicao);
      aplicarCurva(descida, s.tempoClipe, 0);
    } else if (s.clipe === "pular-parede") {
      raizPendurada(metricasUso, alvo.posicao);
      aplicarCurva(puloParede, s.tempoClipe, 0);
    } else {
      raizPendurada(metricasUso, alvo.posicao);
    }
  }

  function parametros() {
    return {
      duracaoAgarre: agarre.duracao,
      tempoMaos: Math.min(agarre.duracao, agarre.tempoMaos || agarre.duracao * 0.7),
      duracaoPendurada: pendurada.duracao,
      duracaoSubida: subida.duracao,
      duracaoDeslocEsq: deslocEsq?.duracao,
      duracaoDeslocDir: deslocDir?.duracao,
      duracaoDescida: descida?.duracao,
      tempoSoltaDescida: descida?.tempoSolta,
      duracaoPulo: puloParede?.duracao,
      tempoLancamento: puloParede?.tempoLancamento,
    };
  }

  /**
   * `mover.x` vem no eixo da câmera. Projeta no lado do corpo para o giro da câmera não inverter
   * o deslocamento. +1 é a direita do corpo.
   */
  function ladoDoCorpo(moverX, guinadaCamera) {
    const sg = Math.sin(guinadaCamera);
    const cg = Math.cos(guinadaCamera);
    const wx = cg * moverX;
    const wz = -sg * moverX;
    // +X do clipe, depois da normalização, é a esquerda do corpo.
    const esqX = Math.cos(alvo.rumo);
    const esqZ = -Math.sin(alvo.rumo);
    const lado = -(wx * esqX + wz * esqZ);
    if (Math.abs(moverX) < 0.2) ladoPedido = 0;
    else if (Math.abs(lado) >= 0.45) ladoPedido = Math.sign(lado);
    return ladoPedido;
  }

  function pesDaPendura() {
    const m = metricasDoClipe(maquina.saida.clipe);
    return m.pesAbaixo ?? pendurada.metros.pesAbaixo;
  }

  function aceitarLabio(proximo) {
    borda.labio.x = proximo.labio.x;
    borda.labio.y = proximo.labio.y;
    borda.labio.z = proximo.labio.z;
    borda.normal.x = proximo.normal.x;
    borda.normal.z = proximo.normal.z;
    borda.topo = proximo.topo;
    if (proximo.colisor && proximo.colisor !== borda.colisor) {
      borda.colisor = proximo.colisor;
      poseColisor = fisica.colisorAtivo(proximo.colisor) ? fisica.translacaoColisor(proximo.colisor) : poseColisor;
    } else if (proximo.colisor) {
      borda.colisor = proximo.colisor;
    }
  }

  function deslocarLabio(dt) {
    if (maquina.estado !== "deslocando" || !borda) return;
    const lado = maquina.saida.lado;
    const clip = lado < 0 ? deslocEsq : deslocDir;
    if (!clip?.metros || !clip.duracao) {
      maquina.pararDeslocamento();
      return;
    }
    const vel = Math.abs(clip.metros.avancoLado) / clip.duracao;
    // Esquerda do corpo anda no +X do clipe; direita, no −X.
    const dist = (lado < 0 ? 1 : -1) * vel * dt;
    const rumo = alvo.rumo;
    const delta = { x: dist * Math.cos(rumo), z: dist * -Math.sin(rumo) };
    const proximo = seguirLabio(borda, delta, mundo, pesDaPendura());
    if (!proximo) {
      maquina.pararDeslocamento();
      return;
    }
    aceitarLabio(proximo);
  }

  function aproximarRumo(dt) {
    if (!borda) return;
    const desejado = rumoDaBorda(borda.normal);
    alvo.rumo += anguloCurto(alvo.rumo, desejado) * Math.min(1, CONFIG.giroCanto * dt);
  }

  function espacoDoPuloLivre() {
    if (!borda) return false;
    const n = borda.normal;
    // A raiz da pendurada fica baixa; o teste sai do lábio para o cilindro não bater no chão.
    const origem = { x: borda.labio.x + n.x * 0.2, y: borda.labio.y - 0.45, z: borda.labio.z + n.z * 0.2 };
    const batida = mundo.raio(origem, { x: n.x, y: 0, z: n.z }, 1.15);
    if (batida && (batida.distancia ?? 1) > 0.08 && Math.abs(batida.normal.y) < 0.55) return false;
    return mundo.livre({ x: borda.labio.x + n.x * 0.85, y: borda.labio.y - 0.35, z: borda.labio.z + n.z * 0.85 }, 0.42, 0.24);
  }

  function medirVelocidadePulo() {
    const t = puloParede?.tempoLancamento ?? maquina.saida.tempoClipe;
    const passo = 1 / 60;
    const a = curvaDe(puloParede, Math.max(0, t - passo));
    const b = curvaDe(puloParede, t);
    const span = Math.max(1e-4, t - Math.max(0, t - passo));
    const lx = (b.x - a.x) / span;
    const ly = (b.y - a.y) / span;
    const lz = (b.z - a.z) / span;
    const rumo = alvo.rumo;
    const c = Math.cos(rumo);
    const sn = Math.sin(rumo);
    let vx = lx * c + lz * sn;
    let vy = ly;
    let vz = -lx * sn + lz * c;
    const n = borda.normal;
    const fora = vx * n.x + vz * n.z;
    if (fora < CONFIG.puloForaMin) {
      vx += n.x * (CONFIG.puloForaMin - fora);
      vz += n.z * (CONFIG.puloForaMin - fora);
    }
    velocidadePulo.set(vx, vy, vz);
  }

  /**
   * @param {number} dt
   * @param {{ e: { mover: { x: number, y: number } }, guinadaCamera: number, apoiado: boolean, velocidade: {x,y,z}, corpo: { posicao: THREE.Vector3, rumo: number } }} q
   */
  function tentarAgarrar(dt, { e, guinadaCamera, apoiado, velocidade, corpo }) {
    maquina.avancarBloqueio(dt);
    if (maquina.ativa || !pronto() || apoiado) return false;
    if (maquina.bloqueio > 0) return false;
    const sg = Math.sin(guinadaCamera);
    const cg = Math.cos(guinadaCamera);
    const mx = e.mover.x;
    const my = e.mover.y;
    const intensidade = Math.hypot(mx, my);
    if (intensidade > 0.2) {
      frente.x = cg * mx - sg * my;
      frente.z = -sg * mx - cg * my;
    } else {
      frente.x = velocidade.x;
      frente.z = velocidade.z;
    }
    const achada = detectarBorda(
      {
        pes: capsula.posicao,
        frente,
        velocidade,
        alturaMaos: pendurada.metros.maoAltura + 0.15,
        pesAbaixo: pendurada.metros.pesAbaixo,
      },
      mundo,
    );
    if (!achada || (permitir && !permitir(achada))) return false;
    borda = { ...achada, labio: { ...achada.labio }, normal: { ...achada.normal } };
    poseColisor = achada.colisor ? fisica.translacaoColisor(achada.colisor) : null;
    if (!maquina.agarrar(parametros())) return false;
    temAjusteMaos = false;
    ajusteMaos.set(0, 0, 0);
    copiarMetricas(pendurada.metros);
    ladoPedido = 0;
    origem.posicao.copy(corpo.posicao);
    origem.rumo = corpo.rumo;
    alvo.rumo = rumoDaBorda(borda.normal);
    atualizarAlvo();
    return true;
  }

  function prepararDestino(eventos) {
    destino.velocidade.set(0, 0, 0);
    if (eventos.subiu) {
      const n = borda.normal;
      destino.posicao.set(
        borda.labio.x - n.x * CONFIG_BORDA.avancoPe,
        borda.topo,
        borda.labio.z - n.z * CONFIG_BORDA.avancoPe,
      );
      destino.rumo = alvo.rumo;
    } else if (eventos.pulou) {
      medirVelocidadePulo();
      destino.posicao.copy(capsula.posicao);
      destino.rumo = alvo.rumo;
      destino.velocidade.copy(velocidadePulo);
    } else if (eventos.soltou) {
      destino.posicao.copy(capsula.posicao);
      destino.rumo = alvo.rumo;
      destino.velocidade.set(borda.normal.x * CONFIG.soltar.fora, CONFIG.soltar.baixo, borda.normal.z * CONFIG.soltar.fora);
    }
  }

  function passo(dt, e, guinadaCamera = 0) {
    if (borda && !seguirPlataforma() && borda.colisor) {
      maquina.soltar();
      prepararDestino({ soltou: true });
      return { ...maquina.saida, eventos: { agarrou: false, subiu: false, soltou: true, pulou: false }, ativa: false, estado: "fora" };
    }
    const lado = ladoDoCorpo(e.mover.x, guinadaCamera);
    let s = maquina.passo(dt, { subir: e.mover.y, pular: e.pular, descer: e.descer, lado });
    if (s.estado === "deslocando") deslocarLabio(dt);
    if (s.estado === "pulandoParede" && !espacoDoPuloLivre()) s = maquina.abortarPulo();
    aproximarRumo(dt);
    if (maquina.ativa) misturarMetricas(dt, maquina.saida.clipe);
    s = maquina.saida;
    if (s.eventos.subiu || s.eventos.soltou || s.eventos.pulou) prepararDestino(s.eventos);
    else atualizarAlvo();
    if (s.eventos.subiu) {
      topoSaida = borda.topo;
      saidaRestante = 0.32;
    }
    return s;
  }

  function acompanharQuadril(quadril) {
    if (!maquina.ativa || !pendurada) return;
    capsula.teleportar(quadril.x, quadril.y - pendurada.metros.quadrilEmPe, quadril.z);
  }

  function soltar() {
    maquina.soltar();
    borda = null;
    poseColisor = null;
    ladoPedido = 0;
    temAjusteMaos = false;
    ajusteMaos.set(0, 0, 0);
    topoSaida = null;
    saidaRestante = 0;
  }

  return {
    definirCorpo(info) {
      soltar();
      pendurada = info.pendurada?.metros ? info.pendurada : null;
      agarre = info["pular-pendurar"] ?? null;
      subida = info["subir-borda"]?.metros ? info["subir-borda"] : null;
      deslocEsq = info["deslocar-esq"]?.raiz ? info["deslocar-esq"] : null;
      deslocDir = info["deslocar-dir"]?.raiz ? info["deslocar-dir"] : null;
      descida = info["descer-borda"]?.raiz ? info["descer-borda"] : null;
      puloParede = info["pular-parede"]?.raiz ? info["pular-parede"] : null;
    },
    tentarAgarrar,
    passo,
    acompanharQuadril,
    encaixarMaos,
    assentarNoTopo,
    assentarSaida,
    avancarSaida,
    soltar,
    alvo,
    origem,
    destino,
    saida: maquina.saida,
    get ativa() {
      return maquina.ativa;
    },
    get estado() {
      return maquina.estado;
    },
    get borda() {
      return borda;
    },
  };
}
