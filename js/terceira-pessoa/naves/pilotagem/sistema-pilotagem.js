import * as THREE from "three";
import { ASAS, CABINES, ELEVACAO_POUSADA, NACELA, PIVO_NACELA, SAPATAS } from "../estelar/medidas-nave.js";
import { criarCameraChegada } from "./camera-chegada.js";
import { criarCameraNave, criarMisturaCamera } from "./camera-nave.js";
import { criarFisicaVoo } from "./fisica-voo.js";
import { criarHudPilotagem } from "./hud-pilotagem.js";
import { criarMaquinaPilotagem } from "./maquina-pilotagem.js";
import { NACELA_VERTICAL, criarServoNacelas, empuxoNave } from "./vetorizacao.js";

const CONFIG = {
  /** Ajuste do corpo sentado no assento (m, espaço da nave): o clipe tem a raiz no chão, sob o quadril. */
  assento: [0, -0.48, -0.05],
  /** Raios do chão saem um pouco acima da origem (entre o chão e a barriga) e vão até aqui. */
  raioChao: { origem: 1.2, alcance: 80 },
  /** Chão bom para pouso: desnível máximo entre as sapatas (m) e normal mínima em y. */
  pouso: { desnivel: 0.6, normal: 0.9 },
  /** Balanço pairando (m e rad/s), some perto do chão. */
  balanco: { altura: 0.16, ritmo: 1.3 },
  mistura: 0.8,
  /** Tremor da câmera no toque. */
  tremorToque: 0.3,
  /** Corpo de pé (cilindro) para achar onde descer: meia altura e raio. */
  corpo: { meiaAltura: 0.85, raio: 0.32 },
  /** Abaixo desta altura (m) as nacelas vão para a vertical (pouso nos tripés). */
  alturaVertical: 7,
  /** Sondas nas pontas das nacelas: distância do pivô ao longo do eixo e raio. */
  sondaNacela: { distancia: NACELA.comprimento / 2 - 0.9, raio: 0.85 },
};

/**
 * Esferas varridas fixas a cada quadro (espaço do solo da nave): nariz, cauda, pontas das asas
 * de trás, barriga e topo da deriva. As pontas das nacelas giram com elas (ver `sondasNacelas`).
 * Batendo no cenário, a nave para no contato e desliza.
 */
const SONDAS = (() => {
  const pontaTras = ASAS.raizX + ASAS.tras.envergadura;
  const zPontaTras = ASAS.tras.zFrente - ASAS.tras.enflechamento - ASAS.tras.ponta / 2;
  const e = ELEVACAO_POUSADA;
  return [
    { local: [0, 2.7 + e, 6.2], raio: 0.8 },
    { local: [0, 3.1 + e, -5.6], raio: 1.0 },
    { local: [pontaTras - 0.4, ASAS.y + e, zPontaTras], raio: 0.7 },
    { local: [-(pontaTras - 0.4), ASAS.y + e, zPontaTras], raio: 0.7 },
    { local: [0, 2.0 + e, PIVO_NACELA[2]], raio: 1.1 },
    { local: [0, 5.6 + e, -4.4], raio: 0.5 },
  ];
})();

const BAIXO = { x: 0, y: -1, z: 0 };

/**
 * Pilotagem da Estrela de Fogo: embarque pelo interagível do mapa, voo VTOL relativo à câmera
 * com as nacelas vetorizando o empuxo, colisão por esferas varridas, pouso nos tripés onde houver
 * chão plano e desembarque pela escada. Também a chegada: ela sentada enquanto o mapa pousa a
 * nave sozinho, com câmera de cinema, e o desembarque automático no fim.
 * Enquanto `controlando`, o jogo não roda a locomoção: senta o corpo com `poseAssento` e deixa a
 * câmera com `atualizarCamera`.
 * @param {{ pai: HTMLElement | null, camera: THREE.PerspectiveCamera, fisica: any }} p
 */
export function criarSistemaPilotagem({ pai, camera, fisica }) {
  const maquina = criarMaquinaPilotagem();
  const voo = criarFisicaVoo();
  const servo = criarServoNacelas();
  const cameraNave = criarCameraNave(camera, fisica);
  const cameraChegada = criarCameraChegada(camera, pai);
  const mistura = criarMisturaCamera(camera);
  const hud = criarHudPilotagem(pai);

  /** @type {any} veículo do mapa enquanto ela está nele */
  let veiculo = null;
  let tempo = 0;
  /** O desembarque em curso veio da chegada (câmera de cinema até ela sair). */
  let saindoDaChegada = false;
  /** Vaga do pouso em curso (pediu pouso sobre ela); null pousa onde estiver. */
  let vagaPouso = null;
  const ultimo = { noChao: true, podePousar: true, sobreVaga: false, altura: 0, velocidade: 0, turbo: 0, chao: 0 };
  const poseVisual = new THREE.Vector3();
  const saida = { evento: null, posicao: new THREE.Vector3(), rumo: 0 };
  const alvosNacelas = [NACELA_VERTICAL, NACELA_VERTICAL];
  const estadoNave = { motor: 0, capota: 0, nacelas: servo.angulos, tripe: 1, escada: 0 };

  const giro = new THREE.Quaternion();
  const eixoY = new THREE.Vector3(0, 1, 0);
  const tmpA = new THREE.Vector3();
  const tmpB = new THREE.Vector3();
  const delta = new THREE.Vector3();
  const origemRaio = { x: 0, y: 0, z: 0 };
  const matrizAssento = new THREE.Matrix4();
  const deslocamentoAssento = new THREE.Matrix4();
  const escalaLixo = new THREE.Vector3();
  const centroCorpo = { x: 0, y: 0, z: 0 };
  const giroAntes = new THREE.Quaternion();
  const normal = { x: 0, y: 0, z: 0 };
  const anteriorPos = new THREE.Vector3();
  const matrizInclinacao = new THREE.Matrix4();
  /** Pontas das nacelas (bocal e entrada, dos dois lados), recalculadas pelo ângulo atual. */
  const sondasNacelas = [0, 1, 2, 3].map(() => ({ local: [0, 0, 0], raio: CONFIG.sondaNacela.raio }));

  function atualizarSondasNacelas() {
    const d = CONFIG.sondaNacela.distancia;
    for (let i = 0; i < 2; i += 1) {
      const a = servo.angulos[i];
      const lado = i === 0 ? 1 : -1;
      for (let k = 0; k < 2; k += 1) {
        const w = k === 0 ? -d : d;
        const s = sondasNacelas[i * 2 + k].local;
        s[0] = PIVO_NACELA[0] * lado;
        s[1] = PIVO_NACELA[1] + ELEVACAO_POUSADA + w * Math.sin(a);
        s[2] = PIVO_NACELA[2] + w * Math.cos(a);
      }
    }
  }

  /** Chão sob as seis sapatas: altura do mais alto e se dá para pousar ali. */
  function medirChao() {
    const p = voo.estado.posicao;
    giro.setFromAxisAngle(eixoY, voo.estado.rumo);
    let maior = -Infinity;
    let menor = Infinity;
    let plano = true;
    for (const [x, , z] of SAPATAS) {
      tmpA.set(x, 0, z).applyQuaternion(giro);
      origemRaio.x = p.x + tmpA.x;
      origemRaio.y = p.y + CONFIG.raioChao.origem;
      origemRaio.z = p.z + tmpA.z;
      const hit = fisica.lancarRaio(origemRaio, BAIXO, CONFIG.raioChao.alcance);
      if (!hit) {
        plano = false;
        continue;
      }
      maior = Math.max(maior, hit.ponto.y);
      menor = Math.min(menor, hit.ponto.y);
      if (hit.normal.y < CONFIG.pouso.normal) plano = false;
    }
    if (maior === -Infinity) return { chao: p.y - CONFIG.raioChao.alcance, plano: false };
    return { chao: maior, plano: plano && maior - menor <= CONFIG.pouso.desnivel };
  }

  /** A nave está sobre a vaga do mapa (perto no plano e não alta demais): pousar vai para ela. */
  function sobreVaga() {
    const v = veiculo.vaga;
    if (!v) return false;
    const p = voo.estado.posicao;
    const altura = p.y - v.y;
    return Math.hypot(p.x - v.x, p.z - v.z) <= v.captura && altura <= v.alturaCaptura && altura >= -0.5;
  }

  /** Varre uma sonda da pose anterior até a nova; guarda o contato mais cedo. */
  function varrer(s, anterior, contato) {
    tmpA.fromArray(s.local).applyQuaternion(giroAntes).add(anterior);
    tmpB.copy(tmpA).add(delta);
    const hit = fisica.varrerEsfera(tmpA, tmpB, s.raio);
    if (hit && hit.fracao < contato.fracao) {
      contato.fracao = hit.fracao;
      contato.bateu = true;
      Object.assign(normal, hit.normal);
    }
  }

  const contato = { fracao: 1, bateu: false };
  /** Varre as sondas da pose anterior até a nova; no contato, recua e tira a velocidade que entra. */
  function colidir(anterior, rumoAnterior) {
    const p = voo.estado.posicao;
    delta.set(p.x - anterior.x, p.y - anterior.y, p.z - anterior.z);
    if (delta.lengthSq() < 1e-8) return;
    giroAntes.setFromAxisAngle(eixoY, rumoAnterior);
    contato.fracao = 1;
    contato.bateu = false;
    for (const s of SONDAS) varrer(s, anterior, contato);
    for (const s of sondasNacelas) varrer(s, anterior, contato);
    if (!contato.bateu) return;
    // A normal da consulta aponta para o obstáculo ou para fora dele: fica a que se opõe ao movimento.
    if (normal.x * delta.x + normal.y * delta.y + normal.z * delta.z > 0) {
      normal.x = -normal.x;
      normal.y = -normal.y;
      normal.z = -normal.z;
    }
    const k = Math.max(0, contato.fracao - 0.02);
    p.x = anterior.x + delta.x * k;
    p.y = anterior.y + delta.y * k;
    p.z = anterior.z + delta.z * k;
    voo.deslizar(normal);
    if (contato.fracao < 0.5 && ultimo.velocidade > 12) cameraNave.tremer(0.25);
  }

  /** Onde ela desce: pé da escada; se estiver tomado, o outro lado, a frente ou a traseira. */
  function pontoDeSaida(alvo) {
    const r = voo.estado.rumo;
    const esc = veiculo.pontos.escada;
    const candidatos = [esc, [-esc[0], 0, esc[2]], [0, 0, 8.5], [0, 0, -8.5]];
    for (const local of candidatos) {
      veiculo.paraMundo(local, alvo);
      alvo.y = voo.estado.posicao.y;
      centroCorpo.x = alvo.x;
      centroCorpo.y = alvo.y + CONFIG.corpo.meiaAltura + 0.1;
      centroCorpo.z = alvo.z;
      if (fisica.cilindroLivre(centroCorpo, CONFIG.corpo.meiaAltura, CONFIG.corpo.raio)) {
        // De costas para a nave: o rumo aponta do centro dela para o ponto.
        return Math.atan2(alvo.x - voo.estado.posicao.x, alvo.z - voo.estado.posicao.z);
      }
    }
    veiculo.paraMundo(esc, alvo);
    alvo.y = voo.estado.posicao.y;
    return r - Math.PI / 2;
  }

  /**
   * Ângulos-alvo das nacelas: no ar, pela vetorização do empuxo; perto do chão e pousando vão para
   * a vertical (pousa nos tripés); parada, em pé.
   */
  function mirarNacelas(r) {
    const s = voo.estado;
    if (maquina.estado !== "voando" && maquina.estado !== "pousando") {
      alvosNacelas[0] = alvosNacelas[1] = NACELA_VERTICAL;
      return;
    }
    const v = empuxoNave({ aceleracao: r.aceleracao, velocidade: s.velocidade, rumo: s.rumo, arfagem: s.arfagem, giro: s.giro });
    // Perto do chão a vertical vence; pousando, sempre.
    const peso = maquina.estado === "pousando" ? 1 : 1 - Math.min(1, ultimo.altura / CONFIG.alturaVertical);
    for (let i = 0; i < 2; i += 1) {
      const erro = Math.atan2(Math.sin(NACELA_VERTICAL - v.alvos[i]), Math.cos(NACELA_VERTICAL - v.alvos[i]));
      alvosNacelas[i] = v.alvos[i] + erro * peso * peso * (3 - 2 * peso);
    }
  }

  function publicarPose() {
    const s = voo.estado;
    const noAr = maquina.estado === "voando" || maquina.estado === "pousando" ? Math.min(1, ultimo.altura / 2) : 0;
    const balanco = Math.sin(tempo * CONFIG.balanco.ritmo) * CONFIG.balanco.altura * noAr;
    poseVisual.set(s.posicao.x, s.posicao.y + balanco, s.posicao.z);
    estadoNave.motor = maquina.motor({ turbo: ultimo.turbo, velocidade: ultimo.velocidade / 45 });
    estadoNave.capota = maquina.capota;
    estadoNave.tripe = maquina.tripe(ultimo.altura);
    estadoNave.escada = maquina.escada;
    veiculo.definirPose(poseVisual, s.rumo, s.arfagem, s.inclinacao, estadoNave);
  }

  /** Assume a nave pousada na pose atual (embarque e fim da chegada). */
  function assumir(v) {
    const pose = v.assumir();
    voo.colocar(pose.posicao, pose.rumo);
    servo.colocar(NACELA_VERTICAL);
    ultimo.noChao = true;
    ultimo.altura = 0;
    ultimo.velocidade = 0;
    ultimo.turbo = 0;
  }

  return {
    get controlando() {
      return maquina.controlando;
    },
    get sentada() {
      return maquina.sentada;
    },
    get estado() {
      return maquina.estado;
    },
    /** Guinada da câmera da nave (para devolver à orbital na saída). */
    get guinadaCamera() {
      return cameraNave.guinada;
    },
    /**
     * Pedido de embarque (o interagível do mapa chama). Devolve se começou.
     * @param {any} v veículo do mapa · @param {number} guinadaAtual guinada da câmera orbital
     */
    embarcar(v, guinadaAtual) {
      if (!v || !v.disponivel || maquina.estado !== "aPe") return false;
      if (!maquina.embarcar()) return false;
      veiculo = v;
      saindoDaChegada = false;
      assumir(v);
      mistura.iniciar(CONFIG.mistura);
      cameraNave.entrar(guinadaAtual);
      return true;
    },
    /**
     * Começa o mapa sentada na cabine, com a cena de chegada pousando a nave (o veículo diz quando
     * travou com `disponivel`). Devolve se começou.
     * @param {any} v veículo do mapa com `chegada`
     */
    iniciarChegada(v) {
      if (!v?.chegada || v.disponivel) return false;
      veiculo = v;
      saindoDaChegada = true;
      maquina.chegar();
      cameraChegada.iniciar();
      return true;
    },
    /**
     * Quadro da pilotagem (antes da câmera). Devolve o evento da máquina e, na saída, onde ela desce.
     * @param {number} dt
     * @param {import("../../entrada-controle.js").EntradaQuadro} e
     */
    atualizar(dt, e) {
      saida.evento = null;
      // Depois que ela desceu, a máquina ainda clareia a tela até voltar a pé.
      if (maquina.estado === "aPe" || !veiculo) return saida;
      tempo += dt;

      if (maquina.estado === "chegando") {
        if (e.interagir || e.cancelar) veiculo.pularChegada();
        const evento = maquina.atualizar(dt, { chegou: veiculo.disponivel });
        saida.evento = evento;
        if (evento === "saindo") {
          assumir(veiculo);
          veiculo.emitir("capota");
          publicarPose();
        }
        return saida;
      }

      if (maquina.pilotavel || maquina.estado === "embarcando") cameraNave.girar(e);
      const subir = (e.pularSegurando ? 1 : 0) - (e.descer ? 1 : 0);

      const evento = maquina.atualizar(dt, {
        interagir: e.interagir,
        subir: maquina.pilotavel ? subir : 0,
        noChao: ultimo.noChao,
        podePousar: ultimo.podePousar,
        escadaAberta: veiculo.escadaAberta,
      });
      saida.evento = evento;
      const s = voo.estado;
      if (evento === "sentou" || evento === "saindo") {
        veiculo.emitir("capota");
      } else if (evento === "decolou") {
        veiculo.ligarColisores(false);
        veiculo.emitir("decolagem");
      } else if (evento === "pousando") {
        vagaPouso = ultimo.sobreVaga ? veiculo.vaga : null;
      } else if (evento === "cancelouPouso") {
        vagaPouso = null;
      } else if (evento === "toque") {
        vagaPouso = null;
        s.velocidade.x = s.velocidade.y = s.velocidade.z = 0;
        veiculo.posicionarColisores(s.posicao, s.rumo);
        veiculo.ligarColisores(true);
        // No deque, alinhada, as garras fecham (o som de pouso com travas).
        veiculo.emitir(veiculo.travando ? "toque" : "pousoPiloto");
        cameraNave.tremer(CONFIG.tremorToque);
      } else if (evento === "saiu") {
        saida.rumo = pontoDeSaida(saida.posicao);
      }

      let resultado = null;
      if (maquina.estado === "voando" || maquina.estado === "pousando") {
        const { chao, plano } = medirChao();
        const anterior = anteriorPos.set(s.posicao.x, s.posicao.y, s.posicao.z);
        const rumoAnterior = s.rumo;
        resultado = voo.atualizar(
          dt,
          { mover: e.mover, subir, turbo: e.correr, guinadaCamera: cameraNave.guinada, pousar: maquina.estado === "pousando", vaga: vagaPouso },
          { chao, volume: veiculo.volume },
        );
        atualizarSondasNacelas();
        colidir(anterior, rumoAnterior);
        ultimo.noChao = resultado.noChao;
        ultimo.sobreVaga = sobreVaga();
        // Sobre a vaga sempre dá: o piloto automático leva até o deque.
        ultimo.podePousar = (resultado.podePousar && plano) || ultimo.sobreVaga;
        ultimo.altura = Math.max(0, s.posicao.y - chao);
        ultimo.velocidade = resultado.velocidadeHorizontal;
        ultimo.turbo = resultado.turbo;
        ultimo.chao = chao;
      } else {
        ultimo.noChao = true;
        ultimo.altura = 0;
        ultimo.velocidade = 0;
        ultimo.turbo = 0;
      }
      mirarNacelas(resultado);
      servo.atualizar(dt, alvosNacelas);
      publicarPose();
      if (evento === "saiu") saindoDaChegada = false;
      if (evento === "desembarcou") veiculo = null;
      return saida;
    },
    /** Câmera da nave e mistura (depois de o mapa mover a nave neste quadro). */
    atualizarCamera(dt, alvo) {
      if (saindoDaChegada && veiculo) {
        cameraChegada.atualizar(dt, veiculo);
        return;
      }
      cameraChegada.encerrar();
      cameraNave.atualizar(dt, { alvo, turbo: ultimo.turbo, ignorar: veiculo?.colisoresProprios ?? null });
    },
    /** Puxa a câmera do quadro a partir da pose guardada (troca de câmera sem corte). */
    misturar(dt) {
      mistura.aplicar(dt);
    },
    /** Começa a mistura a partir da câmera atual (saída: da nave para a orbital). */
    iniciarMistura() {
      cameraChegada.encerrar();
      mistura.iniciar(CONFIG.mistura);
    },
    /** Origem da nave no mundo (alvo da câmera). */
    posicaoNave(alvo) {
      return veiculo ? alvo.copy(veiculo.grupo.position) : alvo;
    },
    /**
     * Põe o grupo do corpo sentado no assento da cabine traseira, acompanhando a nave inteira
     * (rumo, arfagem e inclinação).
     * @param {THREE.Object3D} grupo
     */
    poseAssento(grupo) {
      if (!veiculo) return;
      veiculo.grupo.updateWorldMatrix(true, false);
      const assento = veiculo.pontos.assentos[0];
      deslocamentoAssento.makeTranslation(assento[0] + CONFIG.assento[0], assento[1] + CONFIG.assento[1], assento[2] + CONFIG.assento[2]);
      // O assento reclina junto com a base da capota.
      deslocamentoAssento.multiply(matrizInclinacao.makeRotationX(CABINES.tras.inclinacao));
      matrizAssento.multiplyMatrices(veiculo.grupo.matrixWorld, deslocamentoAssento);
      matrizAssento.decompose(grupo.position, grupo.quaternion, escalaLixo);
    },
    /** Pés do corpo sentado no mundo (para a cápsula ficar junto). */
    pontoAssento(alvo) {
      if (!veiculo) return alvo;
      return veiculo.paraMundo(veiculo.pontos.assentos[0], alvo);
    },
    pontoMirado(alcance, alvo) {
      if (saindoDaChegada) return cameraChegada.pontoMirado(alcance, alvo);
      return cameraNave.pontoMirado(alcance, alvo);
    },
    /** HUD do quadro. */
    atualizarHud(dispositivo) {
      cameraChegada.atualizarHud(dispositivo);
      hud.atualizar({
        estado: maquina.estado,
        pilotavel: maquina.pilotavel,
        escuro: maquina.escuro,
        velocidade: ultimo.velocidade,
        altura: ultimo.altura,
        turbo: ultimo.turbo,
        podePousar: ultimo.podePousar,
        naVaga: maquina.estado === "pousando" ? vagaPouso !== null : ultimo.sobreVaga,
        dispositivo,
      });
    },
    /** Troca de mapa: larga a nave (o mapa velho some junto) e volta a pé. */
    reiniciar() {
      maquina.reiniciar();
      veiculo = null;
      vagaPouso = null;
      saindoDaChegada = false;
      cameraChegada.encerrar();
      hud.esconder();
    },
    liberar() {
      cameraChegada.liberar();
      hud.liberar();
    },
  };
}
