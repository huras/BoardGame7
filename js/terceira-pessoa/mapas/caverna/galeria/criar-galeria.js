import * as THREE from "three";
import { criarNaveEstelar } from "../../../naves/estelar/criar-nave-estelar.js";
import { criarAtmosferaGaleria } from "./atmosfera-galeria.js";
import { criarCanion } from "./canion.js";
import { criarDetalhesBaias } from "./detalhes-baia.js";
import { criarEstruturaGaleria } from "./estrutura-galeria.js";
import { aplicarLuzCeu, clonarComCeu, criarLuminarias } from "./iluminacao-galeria.js";
import { criarMaquinaChegada } from "./maquina-chegada.js";
import { SAPATAS } from "../../../naves/estelar/medidas-nave.js";
import { tetoDoPerfil } from "../../../naves/pilotagem/fisica-voo.js";
import { NACELA_VERTICAL, criarServoNacelas, empuxoNave } from "../../../naves/pilotagem/vetorizacao.js";
import { GALERIA, PLATAFORMA, RUMO_NAVE, X_FIM, X_INICIO, visibilidadeCeu } from "./medidas-galeria.js";
import { criarPlataformaGaleria } from "./plataforma-galeria.js";
import { criarVoo } from "./voo-chegada.js";

/**
 * Galeria de hangares: quinze baías abertas para um cânion vulcânico, a Estrela de Fogo na
 * baía 7. Monta, na ordem: cânion (céu e reflexo primeiro, todo material da galeria usa) →
 * materiais com a luz do céu → estrutura → luminárias → detalhes por baía → plataforma → nave.
 * A nave chega voando pelo cânion (`voo-chegada` + `maquina-chegada`), com a protagonista na
 * cabine: as nacelas vetorizam pela aceleração do trajeto, ficam em pé no fim, os tripés abrem na
 * descida e, travada, a pilotagem assume para o desembarque.
 */

const COR_NEBLINA_EXTERNA = 0x77737a;

/** Folga (m) sob as costelas do teto e sob a verga da frente. */
const FOLGA_TETO = 4;
/**
 * Onde a nave pode voar: a galeria inteira (as quinze baías não têm parede entre si), da frente
 * da fachada de serviço até a abertura para o cânion, sob o perfil do teto.
 */
const VOLUME_VOO = Object.freeze({
  xMin: X_INICIO + GALERIA.portico.largura,
  xMax: X_FIM - GALERIA.portico.largura,
  zMin: GALERIA.fundo + GALERIA.fachada.profundidade,
  zMax: GALERIA.frente,
  tetoEm: tetoDoPerfil([
    [GALERIA.fundo, GALERIA.pe - FOLGA_TETO],
    [GALERIA.fundo + GALERIA.chanfro, GALERIA.topo - FOLGA_TETO],
    [GALERIA.frente - GALERIA.chanfro, GALERIA.topo - FOLGA_TETO],
    [GALERIA.frente, GALERIA.pe - GALERIA.verga.altura - FOLGA_TETO],
  ]),
  raio: 7.5,
  /** Do chão sob as sapatas ao topo das nacelas em pé. */
  altura: 12,
});

/**
 * @param {{
 *   fisica: any,
 *   renderer: THREE.WebGLRenderer,
 *   m: Record<string, THREE.Material>,
 *   texturas: { rocha: THREE.Texture, basalto: THREE.Texture, calor: THREE.Texture },
 *   grupoSala: THREE.Group,
 *   colisoes: any[],
 *   fatorCeu: { value: number },
 *   sala: string,
 * }} p
 */
export function criarGaleria({ fisica, renderer, m, texturas, grupoSala, colisoes, fatorCeu, sala }) {
  const canion = criarCanion({ grupo: grupoSala, renderer, texturas, fatorCeu, corNeblina: COR_NEBLINA_EXTERNA });
  const luzCeu = { fatorCeu, reflexo: canion.reflexo };
  const copias = clonarComCeu(m, luzCeu);
  const mg = copias.materiais;
  // Concreto molhado: mais escuro e mais liso que o piso do kit, com poças no shader.
  const pisoMolhado = m.piso.clone();
  pisoMolhado.color.set(0x8c8a88);
  pisoMolhado.roughness = 0.5;
  aplicarLuzCeu(pisoMolhado, { ...luzCeu, molhado: true });

  const estrutura = criarEstruturaGaleria({ grupo: grupoSala, m: mg, pisoMolhado, col: colisoes, luzCeu });
  const luminarias = criarLuminarias({ grupo: grupoSala, m: mg, sala });
  const atmosfera = criarAtmosferaGaleria({ grupo: grupoSala });
  const detalhes = criarDetalhesBaias({ grupo: grupoSala, m: mg, col: colisoes });
  const plataforma = criarPlataformaGaleria({ fisica, grupo: grupoSala, m: mg, col: colisoes, luzCeu, sala });

  /* ---------- nave ---------- */
  const [cx, cz] = PLATAFORMA.centro;
  const nave = criarNaveEstelar();
  nave.grupo.rotation.order = "YXZ";
  grupoSala.add(nave.grupo);
  // Colisão da nave pousada; liga só com ela travada.
  const giroNave = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), RUMO_NAVE);
  const tmp = new THREE.Vector3();
  const criarColisor = (c) => {
    tmp.fromArray(c.centro).applyQuaternion(giroNave);
    const colisor = fisica.adicionarCaixa(
      { x: cx + tmp.x, y: PLATAFORMA.topo + tmp.y, z: cz + tmp.z },
      { x: c.meias[0], y: c.meias[1], z: c.meias[2] },
      { x: giroNave.x, y: giroNave.y, z: giroNave.z, w: giroNave.w },
    );
    fisica.ativarColisor(colisor, false);
    return colisor;
  };
  const caixasNave = [...nave.colisores, ...nave.colisoresEscada];
  const colisoresNave = nave.colisores.map(criarColisor);
  /** Escada: só bloqueia aberta no chão, com a nave parada. */
  const colisoresEscada = nave.colisoresEscada.map(criarColisor);
  const todosColisores = [...colisoresNave, ...colisoresEscada];
  let escadaFirme = false;
  const ancorasNave = nave.ancorasLuz.map((a) => ({ sala, posicao: new THREE.Vector3(), cor: a.cor, intensidade: a.intensidade, alcance: a.alcance, local: a }));

  const maquina = criarMaquinaChegada({ pairar: PLATAFORMA.pairar });
  const voo = criarVoo();
  /** Nacelas da chegada: vetorização pela aceleração do trajeto, servo igual ao da pilotagem. */
  const servoChegada = criarServoNacelas();
  const alvosChegada = [NACELA_VERTICAL, NACELA_VERTICAL];
  let rumoAnteriorVoo = null;
  /** Dados para a câmera de cinema (plataforma, direção do cânion e uma sapata da frente). */
  const cinema = {
    estado: "espera",
    tempo: 0,
    plataforma: new THREE.Vector3(cx, PLATAFORMA.topo, cz),
    paraCanion: new THREE.Vector3(Math.sin(RUMO_NAVE), 0, Math.cos(RUMO_NAVE)),
    sapata: new THREE.Vector3(),
  };
  const sapataCinema = SAPATAS.find(([x, , z]) => x > 0 && z > 0);
  const posicaoNave = new THREE.Vector3();
  const velocidadeNave = new THREE.Vector3();
  const anterior = new THREE.Vector3();
  let naveFirme = false;
  let tempo = 0;

  /** Pose e estado vindos da pilotagem; null enquanto a sequência de chegada manda na nave. */
  let pilotada = null;
  /** Som da pilotagem para o próximo quadro (capota, decolagem, pouso). */
  let eventoPilotada = null;
  /** Garras: fecham só com a nave pousada no deque, de nariz para o cânion. */
  let travasAlvo = 1;
  let travas = 1;
  const posColisor = { x: 0, y: 0, z: 0 };
  const rotColisor = { x: 0, y: 0, z: 0, w: 1 };
  const giroColisor = new THREE.Quaternion();
  const eixoY = new THREE.Vector3(0, 1, 0);
  const estadoPlataforma = { barreira: 0, bloqueando: false, travas: 1, giroflex: false };

  /** Ângulos das nacelas na chegada: empuxo do trajeto, indo para a vertical no fim. */
  function mirarNacelasChegada(dt, pose) {
    const peso = maquina.vertical;
    if (pose && peso < 1) {
      const giro = rumoAnteriorVoo === null || dt <= 0 ? 0 : Math.atan2(Math.sin(pose.rumo - rumoAnteriorVoo), Math.cos(pose.rumo - rumoAnteriorVoo)) / dt;
      rumoAnteriorVoo = pose.rumo;
      const v = empuxoNave({ aceleracao: pose.aceleracao, velocidade: pose.velocidade, rumo: pose.rumo, arfagem: pose.arfagem, giro });
      for (let i = 0; i < 2; i += 1) {
        const erro = Math.atan2(Math.sin(NACELA_VERTICAL - v.alvos[i]), Math.cos(NACELA_VERTICAL - v.alvos[i]));
        alvosChegada[i] = v.alvos[i] + erro * peso;
      }
    } else {
      alvosChegada[0] = alvosChegada[1] = NACELA_VERTICAL;
    }
    servoChegada.atualizar(dt, alvosChegada);
  }

  function posicionarNave(dt = 0) {
    const g = nave.grupo;
    if (pilotada) {
      g.position.copy(pilotada.posicao);
      g.rotation.set(-pilotada.arfagem, pilotada.rumo, pilotada.inclinacao);
      return;
    }
    if (maquina.voando) {
      const pose = voo.pose(maquina.tempoVoo);
      g.position.copy(pose.posicao);
      g.rotation.set(-pose.arfagem, pose.rumo, pose.inclinacao);
      velocidadeNave.copy(pose.velocidade);
      mirarNacelasChegada(dt, pose);
      return;
    }
    mirarNacelasChegada(dt, null);
    // Pairando: balanço leve no ar; a pirueta leva o nariz do fundo (π) ao cânion (RUMO_NAVE).
    const noAr = maquina.altura > 0.01 ? Math.min(1, maquina.altura / 2) : 0;
    const balanco = Math.sin(tempo * 1.3) * 0.18 * noAr;
    g.position.set(cx, PLATAFORMA.topo + maquina.altura + balanco, cz);
    const rumo = Math.PI + (RUMO_NAVE + Math.PI * 2 - Math.PI) * maquina.giro;
    g.rotation.set(Math.sin(tempo * 0.9) * 0.02 * noAr, rumo, Math.sin(tempo * 1.1 + 1) * 0.03 * noAr);
  }
  // Começa já na pose do voo (a vetorização do primeiro trecho, sem o servo correr atrás).
  posicionarNave();
  servoChegada.colocar(alvosChegada[0]);
  anterior.copy(nave.grupo.position);

  const ancoras = [...luminarias.ancoras, ...plataforma.ancoras, ...ancorasNave];
  const quadroNave = { evento: null, motor: 0, giroflex: false, posicao: posicaoNave, velocidade: velocidadeNave };
  /** Lâmpada piscando mais perto (para o zumbido elétrico). */
  const piscando = luminarias.piscando;

  /** Coloca os colisores da nave parada na pose (posição da origem e rumo). */
  function posicionarColisores(p, rumo) {
    giroColisor.setFromAxisAngle(eixoY, rumo);
    rotColisor.x = giroColisor.x;
    rotColisor.y = giroColisor.y;
    rotColisor.z = giroColisor.z;
    rotColisor.w = giroColisor.w;
    for (let i = 0; i < todosColisores.length; i += 1) {
      tmp.fromArray(caixasNave[i].centro).applyQuaternion(giroColisor);
      posColisor.x = p.x + tmp.x;
      posColisor.y = p.y + tmp.y;
      posColisor.z = p.z + tmp.z;
      fisica.posicionarColisor(todosColisores[i], posColisor, rotColisor);
    }
  }

  /** Escada bloqueia só toda aberta e com a nave firme no chão. */
  function atualizarColisoresEscada() {
    const firme = naveFirme && nave.escadaAberta;
    if (firme === escadaFirme) return;
    escadaFirme = firme;
    for (const c of colisoresEscada) fisica.ativarColisor(c, firme);
  }

  /**
   * A nave para a pilotagem: a sequência de chegada larga a nave e quem pilota manda a pose.
   * Só existe depois que ela pousou (`disponivel`).
   */
  const veiculo = {
    grupo: nave.grupo,
    pontos: nave.pontos,
    /** A chegada terminou: dá para embarcar. */
    get disponivel() {
      return pilotada !== null || maquina.estado === "pronta";
    },
    get pilotada() {
      return pilotada !== null;
    },
    /** Assume a nave na pose atual (ela está pousada na plataforma). */
    assumir() {
      if (pilotada) return pilotada;
      const g = nave.grupo;
      pilotada = {
        posicao: g.position.clone(),
        rumo: g.rotation.y,
        arfagem: 0,
        inclinacao: 0,
        motor: maquina.motor,
        capota: maquina.capota,
        nacelas: [NACELA_VERTICAL, NACELA_VERTICAL],
        tripe: 1,
        escada: maquina.escada,
      };
      return pilotada;
    },
    /**
     * Pose e estado do quadro (a pilotagem chama todo quadro).
     * @param {{ x: number, y: number, z: number }} p origem da nave (chão sob as sapatas)
     * @param {{ motor: number, capota: number, nacelas: number[], tripe: number, escada: number }} estado
     */
    definirPose(p, rumo, arfagem, inclinacao, { motor, capota, nacelas, tripe, escada }) {
      if (!pilotada) return;
      pilotada.posicao.set(p.x, p.y, p.z);
      pilotada.rumo = rumo;
      pilotada.arfagem = arfagem;
      pilotada.inclinacao = inclinacao;
      pilotada.motor = motor;
      pilotada.capota = capota;
      pilotada.nacelas[0] = nacelas[0];
      pilotada.nacelas[1] = nacelas[1];
      pilotada.tripe = tripe;
      pilotada.escada = escada;
    },
    /** Escada toda no chão (o desembarque espera por ela). */
    get escadaAberta() {
      return nave.escadaAberta;
    },
    /**
     * Cena de chegada em curso (null depois que a nave travou): estado, tempo no estado e pontos
     * para a câmera de cinema.
     */
    get chegada() {
      if (pilotada || maquina.estado === "pronta") return null;
      return cinema;
    },
    /** Pula a cena de chegada: a nave já pousada e travada. */
    pularChegada() {
      maquina.pular();
    },
    volume: VOLUME_VOO,
    /** Colisores da própria nave (a câmera da pilotagem passa por eles). */
    colisoresProprios: new Set(todosColisores),
    /**
     * Deque com garras: pedindo pouso dentro de `captura` (m, no plano) e até `alturaCaptura` (m)
     * acima do topo, o piloto automático centraliza, vira o nariz para o cânion e desce nos tripés.
     */
    vaga: Object.freeze({ x: cx, z: cz, y: PLATAFORMA.topo, rumo: RUMO_NAVE, captura: 20, alturaCaptura: 30 }),
    posicionarColisores,
    /** Pede um som da nave pilotada ("capota", "decolagem", "pousoPiloto", "toque"). */
    emitir(evento) {
      eventoPilotada = evento;
    },
    /** As garras vão fechar (pousou alinhada no deque). */
    get travando() {
      return travasAlvo === 1;
    },
    /** Liga a colisão da nave parada; as garras fecham se ela pousou no deque, alinhada. */
    ligarColisores(ligado) {
      naveFirme = ligado;
      for (const c of colisoresNave) fisica.ativarColisor(c, ligado);
      atualizarColisoresEscada();
      if (!pilotada) return;
      const p = pilotada.posicao;
      const noDeque = Math.hypot(p.x - cx, p.z - cz) < 3 && Math.abs(p.y - PLATAFORMA.topo) < 0.2;
      const desvio = Math.abs(Math.atan2(Math.sin(pilotada.rumo - RUMO_NAVE), Math.cos(pilotada.rumo - RUMO_NAVE)));
      travasAlvo = ligado && noDeque && desvio < 0.35 ? 1 : 0;
    },
    /** Ponto do mundo a partir de um ponto local da nave (escada, assento). */
    paraMundo(local, alvo = new THREE.Vector3()) {
      nave.grupo.updateWorldMatrix(true, false);
      return alvo.fromArray(local).applyMatrix4(nave.grupo.matrixWorld);
    },
  };

  return {
    ancoras,
    escadas: estrutura.escadas,
    reflexo: canion.reflexo,
    quadroNave,
    veiculo,
    /**
     * @param {number} dt
     * @param {{ visivel: boolean, camera: THREE.Vector3, presenca: number, densidadeNeblina: number,
     *   alturaTela: number, segurarChegada?: boolean }} q
     *   camera: observador do LOD e do zumbido das lâmpadas
     *   presenca: peso da zona externa (0..1) · segurarChegada: a chegada não sai do respiro inicial
     *   (a trilha ainda não pode tocar)
     * @returns {{ lampada: number }}
     */
    atualizar(dt, { visivel, camera, presenca, densidadeNeblina, alturaTela, segurarChegada = false }) {
      tempo += dt;
      if (pilotada) {
        quadroNave.evento = eventoPilotada;
        eventoPilotada = null;
        quadroNave.motor = pilotada.motor;
        quadroNave.giroflex = false;
      } else {
        quadroNave.evento = maquina.atualizar(segurarChegada && maquina.estado === "espera" ? 0 : dt);
        quadroNave.motor = maquina.motor;
        quadroNave.giroflex = maquina.giroflex;
      }
      posicionarNave(dt);
      if (pilotada || !maquina.voando) {
        velocidadeNave.subVectors(nave.grupo.position, anterior).divideScalar(Math.max(dt, 1e-4));
      }
      anterior.copy(nave.grupo.position);

      if (!pilotada && maquina.naveFirme !== naveFirme) {
        naveFirme = maquina.naveFirme;
        for (const c of colisoresNave) fisica.ativarColisor(c, naveFirme);
      }
      if (pilotada) {
        travas += Math.sign(travasAlvo - travas) * Math.min(Math.abs(travasAlvo - travas), dt / 1.3);
        estadoPlataforma.travas = travas;
        plataforma.atualizar(dt, estadoPlataforma);
      } else {
        plataforma.atualizar(dt, maquina);
      }

      if (visivel) {
        canion.atualizar(dt);
        luminarias.atualizar(dt, densidadeNeblina);
        detalhes.atualizar(camera.x);
        atmosfera.atualizar(dt, camera, presenca);
        if (alturaTela) atmosfera.definirEscalaTela(alturaTela);
        if (pilotada) {
          nave.atualizar(dt, { motor: pilotada.motor, abertura: pilotada.capota, nacelas: pilotada.nacelas, tripe: pilotada.tripe, escada: pilotada.escada });
        } else {
          nave.atualizar(dt, { motor: maquina.motor, abertura: maquina.capota, nacelas: servoChegada.angulos, tripe: maquina.tripe, escada: maquina.escada });
        }
      }
      atualizarColisoresEscada();
      nave.grupo.updateWorldMatrix(true, false);
      cinema.estado = maquina.estado;
      cinema.tempo = maquina.tempo;
      cinema.sapata.fromArray(sapataCinema).applyMatrix4(nave.grupo.matrixWorld);
      posicaoNave.setFromMatrixPosition(nave.grupo.matrixWorld);
      for (const a of ancorasNave) {
        a.posicao.copy(a.local.posicao).applyMatrix4(nave.grupo.matrixWorld);
        a.intensidade = a.local.intensidade;
      }

      let lampada = 0;
      for (const p of piscando) {
        const d = Math.hypot(p.x - camera.x, 82 - camera.y, p.z - camera.z);
        lampada = Math.max(lampada, (1 - Math.min(1, d / 110)) * p.brilho);
      }
      return { lampada };
    },
    /**
     * Religa o LOD depois que a câmera deste quadro já está no lugar (cinema da chegada, voo).
     * @param {THREE.Vector3} camera
     */
    sincronizarVista(camera) {
      detalhes.atualizar(camera.x);
    },
    /** Céu que a jogadora enxerga no ponto (0..1), pela mesma conta do shader. */
    ceuEm(p) {
      return visibilidadeCeu(p.x, p.y + 1.2, p.z);
    },
    liberar() {
      for (const c of todosColisores) fisica.removerColisor(c);
      nave.liberar();
      plataforma.liberar();
      detalhes.liberar();
      atmosfera.liberar();
      luminarias.liberar();
      estrutura.liberar();
      canion.liberar();
      pisoMolhado.dispose();
      copias.liberar();
    },
  };
}
