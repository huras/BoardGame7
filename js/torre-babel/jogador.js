import * as THREE from "three";
import { ALTURA_NIVEL, guindastesDoTerraco } from "./geometria-babel.js";
import { alturaPisoColeta, localParaMundo } from "./guindastes.js";
import { pisoEm, lancarCamera, blocosSoltos, ALTURA_BLOCO, LARGURA_BLOCO } from "./colisao-babel.js";
import { geometriaPilhaTijolos } from "./cidade/tijolos.js";
import { fatorAltura } from "./pessoas/corpo-pessoa.js";
import {
  POSE,
  FERRAMENTA,
  ARTICULACAO,
  codificarMaos,
  ferramentaDaMao,
  temEscudo,
} from "./pessoas/rig-pessoa.js";
import {
  APOIO,
  coreografia,
  amostrarQuadril,
  ancoraParaMundo,
  codigoCoreografia,
} from "./pessoas/coreografias.js";
import {
  criarCorpo,
  posicionarCorpo,
  moverCorpo,
  andadoDaFase,
  anguloMaisCurto,
  ladoLivre,
  pontoDeAproximacao,
  pular,
  progressoSalto,
  corpoNoAr,
  voarCorpo,
  VELOCIDADE_ANDAR,
  VELOCIDADE_CORRER,
  VELOCIDADE_VOO,
  VELOCIDADE_VOO_TURBO,
} from "./locomocao.js";
import { PAPEL } from "./construtores.js";
import { criarCombateJogador, ESTADO_COMBATE } from "./combate.js";
import { criarAuraVoo } from "./aura-voo.js";

const FATOR_CARGA = 0.8;
const MAX_BLOCOS = 60;
const ALCANCE_PEGAR = 2.6;
const ALCANCE_ITEM = 1.7;
const DISTANCIA_SOLTAR = 1.5;
const DISTANCIA_LARGAR_ITEM = 0.9;
const ALTURA_OLHOS = 1.65;
const CAMERA_DIST_MIN = 2.5;
const CAMERA_DIST_MAX = 16;
const CAMERA_PITCH_MIN = -0.35;
const CAMERA_PITCH_MAX = 1.25;
const SUAVIZAR_CAMERA = 10;
/** Esfera lançada dos olhos até a câmera: o near plane não chega a tocar a parede. */
const RAIO_CAMERA = 0.25;
const FRACAO_CAMERA_MIN = 0.08;
const DISTANCIA_PADRAO = 6;
const PITCH_PADRAO = 0.35;
/** Câmera com alvo travado: atrás do jogador, virada para o alvo. */
const CAMERA_TRAVADA = { pitch: 0.28, seguir: 7, distancia: 5.2 };

/** Câmera da coreografia: de frente, em três quartos, do lado para onde a pessoa sai. */
const CINEMA = { distancia: 4.2, pitch: 0.28, desvio: 0.55, fimGiro: 0.9, inicioVolta: 0.72, seguir: 3 };
/** Depois que o peso está nos pés, andar acelera o resto da coreografia. */
const ACELERAR_COREOGRAFIA = 2.5;
const RITMO_MOVIMENTO_REDUZIDO = 2;
/** Raio em volta do lugar de origem em que quem saiu da cama de uma casa ainda conta como abrigado. */
const RAIO_ABRIGO = 3;
/** Ferramentas que o jogador continua levando ao levantar; as de mesa ficam para trás. */
const FERRAMENTAS_MANTIDAS = new Set([
  FERRAMENTA.TOCHA,
  FERRAMENTA.LANCA,
  FERRAMENTA.MARTELO,
  FERRAMENTA.SERROTE,
  FERRAMENTA.COLHER_PEDREIRO,
  FERRAMENTA.CONCHA,
]);
const FASE = { LIVRE: 0, TRANSICAO: 1 };
/** Subida (m/s) ao começar a voar, para sair do chão. */
const IMPULSO_DECOLAR = 6;
const ENTRADA_VAZIA = {
  giroX: 0, giroY: 0, roda: 0, golpe: false, defesa: false, travar: false,
  interagir: false, largar: false, largarEscudo: false, esquiva: false,
};

const movimentoReduzido = window.matchMedia?.("(prefers-reduced-motion: reduce)");

function suave(x) {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
}

/** Mãos com que o jogador fica ao assumir: as ferramentas de mesa ficam para trás, o escudo vai junto. */
function maosAoAssumir(valor) {
  const mao = ferramentaDaMao(valor);
  return codificarMaos(FERRAMENTAS_MANTIDAS.has(mao) ? mao : FERRAMENTA.NENHUMA, temEscudo(valor));
}

/**
 * Controle em terceira pessoa de um construtor. Ao assumir alguém deitado,
 * sentado ou trabalhando, a pessoa primeiro levanta (coreografia) e só
 * então anda livre por terraços, galerias e escadas com o controlador do Rapier, carrega
 * blocos, pega ferramentas, luta e a câmera segue sem atravessar paredes.
 */
export function criarJogador({ camera, construtores, grupo, matBloco, disposaveis, entrada, itens, combatentes }) {
  const geoBloco = geometriaPilhaTijolos({
    largura: LARGURA_BLOCO, altura: ALTURA_BLOCO, profundidade: LARGURA_BLOCO, tijolosX: 3, semente: 11,
  });
  const malhaBlocos = new THREE.InstancedMesh(geoBloco, matBloco, MAX_BLOCOS);
  malhaBlocos.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  malhaBlocos.castShadow = true;
  malhaBlocos.receiveShadow = true;
  malhaBlocos.frustumCulled = false;
  malhaBlocos.count = 0;
  grupo.add(malhaBlocos);
  disposaveis.push(geoBloco);

  const combate = criarCombateJogador({ construtores, combatentes });
  const corpo = criarCorpo();
  const transicao = {
    ancora: { x: 0, y: 0, z: 0, guinada: 0 },
    apoio: APOIO.DE_PE,
    lado: 1,
    progresso: 0,
    espera: 0,
    poseOrigem: POSE.ANDAR,
    ferramentaOrigem: FERRAMENTA.NENHUMA,
  };
  const atributoTransicao = { progresso: 0, poseOrigem: 0, dissolve: 0, codigo: 0 };
  const atributoCombate = { progresso: 0, poseOrigem: 0, dissolve: 0, codigo: 0 };
  const atributoSalto = { progresso: 0, poseOrigem: 0, dissolve: 0, codigo: 0 };
  const atributoVoo = { progresso: 0, poseOrigem: 0, dissolve: 0, codigo: 0 };
  const aura = criarAuraVoo(grupo, disposaveis);
  const ator = { papel: PAPEL.JOGADOR, transicao: null };
  const posicao = new THREE.Vector3();
  const olhos = new THREE.Vector3();
  const cameraAlvo = new THREE.Vector3();
  const desejoCamera = new THREE.Vector3();
  const deslocCamera = new THREE.Vector3();
  const aux = new THREE.Object3D();
  const ponto = { x: 0, y: 0, z: 0 };
  const quadril = { x: 0, y: 0, z: 0, giro: 0 };
  const mundo = { x: 0, y: 0, z: 0 };
  const saidaDePe = { x: 0, y: 0, z: 0, guinada: 0 };

  let ativo = false;
  let fase = FASE.LIVRE;
  let pessoa = null;
  let fantasma = null;
  let maos = FERRAMENTA.NENHUMA;
  let maosOriginais = FERRAMENTA.NENHUMA;
  let carga = false;
  let heranca = null;
  let cameraGuinada = 0;
  let cameraPitch = PITCH_PADRAO;
  let cameraDistancia = DISTANCIA_PADRAO;
  let cameraPronta = false;
  let cameraManual = false;
  let itemPerto = null;
  let avisouQueda = false;
  let voando = false;
  /** Rapidez horizontal (0 a 1) e subida (-1 a 1) do voo, suavizadas para a pose. */
  let rapidezVoo = 0;
  let subidaVoo = 0;
  let escalaAura = 1;

  function passada() {
    return construtores.PASSADA_JOGADOR * pessoa.escala;
  }

  function iniciarTransicao(p) {
    const a = transicao.ancora;
    a.x = p.x;
    a.y = p.y;
    a.z = p.z;
    a.guinada = p.guinada;
    transicao.apoio = p.apoio;
    transicao.lado = p.apoio === APOIO.CAMA || p.apoio === APOIO.BELICHE_ALTO
      ? ladoLivre(a, p.apoio, p.escalaInstancia, p.lado)
      : 1;
    transicao.progresso = 0;
    transicao.espera = 0;
    transicao.poseOrigem = p.pose;
    transicao.ferramentaOrigem = p.ferramenta;
    fase = FASE.TRANSICAO;
    amostrarTransicao();
  }

  function iniciarLivre(p) {
    posicionarCorpo(corpo, p.x, p.y, p.z, p.guinada);
    corpo.andado = andadoDaFase(p.fasePasso, passada());
    corpo.amplitude = p.amplitude;
    corpo.fasePasso = p.fasePasso;
    const rapidez = p.amplitude;
    corpo.vx = Math.sin(p.guinada) * rapidez;
    corpo.vz = Math.cos(p.guinada) * rapidez;
    heranca = p.amplitude > 0.05 ? { x: p.x, z: p.z, tempo: p.tempo } : null;
    fase = FASE.LIVRE;
  }

  /** Continua de onde um corpo que voltava ao lugar parou (andando ou no meio da coreografia). */
  function retomar(r) {
    Object.assign(corpo, r.corpo);
    carga = r.carga;
    if (r.transicao) {
      Object.assign(transicao.ancora, r.transicao.ancora);
      transicao.apoio = r.transicao.apoio;
      transicao.lado = r.transicao.lado;
      transicao.progresso = r.transicao.progresso;
      transicao.espera = 0;
      transicao.poseOrigem = r.transicao.poseOrigem;
      transicao.ferramentaOrigem = r.transicao.ferramentaOrigem;
      fase = FASE.TRANSICAO;
      amostrarTransicao();
    } else {
      fase = FASE.LIVRE;
    }
  }

  /**
   * Assume a pessoa `p` (dados de `escolherPessoa`). Quem estava apoiado
   * levanta com a coreografia do apoio; quem andava segue andando. Com
   * `retomada`, continua o corpo de quem estava voltando ao lugar.
   */
  function assumir(p, retomada = null) {
    pessoa = {
      chave: p.chave,
      categoria: p.categoria,
      nivel: p.nivel,
      semente: p.semente,
      escala: p.escala,
      escalaInstancia: p.escalaInstancia,
      farda: p.farda ?? 0,
      abrigado: !!p.abrigado,
      origemX: p.x,
      origemZ: p.z,
    };
    fantasma = construtores.reservar(p.chave);
    carga = false;
    heranca = null;
    maos = maosAoAssumir(p.ferramenta);
    combate.reiniciar();
    avisouQueda = false;
    voando = false;
    rapidezVoo = 0;
    subidaVoo = 0;
    if (retomada) {
      Object.assign(pessoa, retomada.pessoa);
      maos = retomada.ferramenta;
      retomar(retomada);
    } else if (coreografia(p.apoio)) {
      iniciarTransicao(p);
    } else {
      iniciarLivre(p);
    }
    maosOriginais = maos;
    cameraManual = false;
    cameraPronta = false;
    if (fase === FASE.LIVRE) {
      cameraGuinada = corpo.guinada;
      cameraPitch = PITCH_PADRAO;
      cameraDistancia = DISTANCIA_PADRAO;
    } else {
      const fim = guinadaFinal();
      cameraGuinada = fim + Math.PI - CINEMA.desvio * transicao.lado;
      cameraPitch = CINEMA.pitch;
      cameraDistancia = CINEMA.distancia;
    }
    ativo = true;
    calcularCamera(0);
  }

  /** Segura a coreografia por `segundos` (enquanto a câmera ainda está chegando). */
  function atrasar(segundos) {
    if (fase === FASE.TRANSICAO) transicao.espera = Math.max(0, segundos);
  }

  /** Larga o bloco onde está, se houver chão; senão ele some. */
  function largarCarga() {
    if (!carga) return;
    carga = false;
    const piso = pisoEm(corpo.x, corpo.z, corpo.y + 0.2);
    if (!Number.isFinite(piso) || Math.abs(piso - corpo.y) > 1.0) return;
    if (blocosSoltos.length >= MAX_BLOCOS) blocosSoltos.shift();
    blocosSoltos.push({ x: corpo.x, y: piso, z: corpo.z, guinada: corpo.guinada });
  }

  /** Larga no chão, à frente e um pouco para o lado, a ferramenta `tipo`. */
  function largarItem(tipo, desvio = 0) {
    if (tipo === FERRAMENTA.NENHUMA) return;
    const g = corpo.guinada + desvio;
    itens.largar(
      tipo,
      corpo.x + Math.sin(g) * DISTANCIA_LARGAR_ITEM,
      corpo.y,
      corpo.z + Math.cos(g) * DISTANCIA_LARGAR_ITEM,
      corpo.guinada + Math.PI / 2,
    );
  }

  /** O que foi pego no corpo atual fica no chão; o corpo volta para a rotina com as mãos de antes. */
  function devolverMaos() {
    const mao = ferramentaDaMao(maos);
    if (mao !== ferramentaDaMao(maosOriginais)) largarItem(mao, 0.5);
    if (temEscudo(maos) && !temEscudo(maosOriginais)) largarItem(FERRAMENTA.ESCUDO, -0.5);
    maos = maosOriginais;
  }

  /**
   * Solta o corpo atual (para trocar de pessoa ou sair) e devolve tudo o que
   * um retorno precisa para levá-lo de volta ao lugar. A chave continua reservada.
   */
  function soltar() {
    if (!ativo) return null;
    largarCarga();
    if (fase === FASE.LIVRE) devolverMaos();
    combate.reiniciar();
    const estado = {
      pessoa: { ...pessoa },
      fantasma,
      corpo: { ...corpo },
      carga: false,
      ferramenta: maos,
      transicao: fase === FASE.TRANSICAO
        ? { ...transicao, ancora: { ...transicao.ancora } }
        : null,
    };
    ativo = false;
    voando = false;
    pessoa = null;
    fantasma = null;
    itemPerto = null;
    return estado;
  }

  function fontesDeBloco(acao) {
    let melhor = null;
    let melhorDist = ALCANCE_PEGAR;
    for (let i = 0; i < blocosSoltos.length; i++) {
      const b = blocosSoltos[i];
      const d = Math.hypot(b.x - corpo.x, b.z - corpo.z);
      if (d < melhorDist && Math.abs(b.y - corpo.y) < 1.6) {
        melhorDist = d;
        melhor = { tipo: "solto", indice: i };
      }
    }
    const nivel = Math.floor(corpo.y / ALTURA_NIVEL);
    for (let j = Math.max(0, nivel - 1); j <= nivel + 1; j++) {
      for (const g of guindastesDoTerraco(j)) {
        const pilhas = [[0, 0, -g.alcance - 1.9]];
        if (g.temPisoColeta) pilhas.push([g.lado * 1.9, alturaPisoColeta(g), g.alcance + 1.0]);
        for (const [lx, ly, lz] of pilhas) {
          localParaMundo(g, lx, ly, lz, ponto);
          const d = Math.hypot(ponto.x - corpo.x, ponto.z - corpo.z) - 0.8;
          if (d < melhorDist && Math.abs(ponto.y - corpo.y) < 1.6) {
            melhorDist = d;
            melhor = { tipo: "pilha" };
          }
        }
      }
    }
    if (melhor && acao) acao(melhor);
    return melhor;
  }

  /** Pega a ferramenta `item`: escudo vai no braço esquerdo, o resto na mão (a tocha ocupa a esquerda). */
  function pegarItem(item) {
    const tipo = itens.pegar(item);
    let mao = ferramentaDaMao(maos);
    let escudo = temEscudo(maos);
    if (tipo === FERRAMENTA.ESCUDO) {
      if (escudo) largarItem(FERRAMENTA.ESCUDO, -0.6);
      if (mao === FERRAMENTA.TOCHA) {
        largarItem(FERRAMENTA.TOCHA, 0.6);
        mao = FERRAMENTA.NENHUMA;
      }
      escudo = true;
    } else {
      largarItem(mao, 0.6);
      mao = tipo;
      if (tipo === FERRAMENTA.TOCHA && escudo) {
        largarItem(FERRAMENTA.ESCUDO, -0.6);
        escudo = false;
      }
    }
    maos = codificarMaos(mao, escudo);
  }

  function interagir() {
    if (!ativo || fase !== FASE.LIVRE) return;
    if (carga) {
      const fx = corpo.x + Math.sin(corpo.guinada) * DISTANCIA_SOLTAR;
      const fz = corpo.z + Math.cos(corpo.guinada) * DISTANCIA_SOLTAR;
      const piso = pisoEm(fx, fz, corpo.y + 0.2);
      if (!Number.isFinite(piso) || Math.abs(piso - corpo.y) > 1.0) return;
      if (blocosSoltos.length >= MAX_BLOCOS) blocosSoltos.shift();
      blocosSoltos.push({ x: fx, y: piso, z: fz, guinada: corpo.guinada });
      carga = false;
      return;
    }
    const item = itens.maisProximo(corpo.x, corpo.y, corpo.z, ALCANCE_ITEM);
    if (item) {
      pegarItem(item);
      return;
    }
    fontesDeBloco((fonte) => {
      if (fonte.tipo === "solto") blocosSoltos.splice(fonte.indice, 1);
      carga = true;
    });
  }

  function largarDaMao(escudo) {
    if (!ativo || fase !== FASE.LIVRE || carga) return;
    const mao = ferramentaDaMao(maos);
    if (escudo) {
      if (!temEscudo(maos)) return;
      largarItem(FERRAMENTA.ESCUDO, -0.5);
      maos = codificarMaos(mao, false);
    } else if (mao !== FERRAMENTA.NENHUMA) {
      largarItem(mao, 0.5);
      maos = codificarMaos(FERRAMENTA.NENHUMA, temEscudo(maos));
    }
  }

  function querAndar(teclas) {
    return !!teclas && (teclas.frente || teclas.tras || teclas.esquerda || teclas.direita);
  }

  function guinadaFinal() {
    return pontoDeAproximacao(transicao.ancora, transicao.apoio, pessoa.escalaInstancia, transicao.lado, saidaDePe).guinada;
  }

  /** Quadril da coreografia no mundo: alvo da câmera e posição de referência. */
  function amostrarTransicao() {
    amostrarQuadril(transicao.apoio, transicao.progresso, pessoa.escalaInstancia, transicao.lado, quadril);
    ancoraParaMundo(transicao.ancora, quadril.x, quadril.y, quadril.z, mundo);
  }

  function concluirTransicao() {
    const p = pontoDeAproximacao(transicao.ancora, transicao.apoio, pessoa.escalaInstancia, transicao.lado, saidaDePe);
    posicionarCorpo(corpo, p.x, p.y, p.z, p.guinada);
    corpo.andado = 0;
    corpo.amplitude = 0;
    corpo.fasePasso = 0;
    fase = FASE.LIVRE;
  }

  /** Caído no combate: levanta do chão com a coreografia própria. */
  function levantarDoChao() {
    const a = transicao.ancora;
    a.x = corpo.x;
    a.y = corpo.y;
    a.z = corpo.z;
    a.guinada = corpo.guinada;
    transicao.apoio = APOIO.CHAO;
    transicao.lado = 1;
    transicao.progresso = 0;
    transicao.espera = 0;
    transicao.poseOrigem = POSE.CAIDO;
    transicao.ferramentaOrigem = maos;
    cameraManual = true;
    fase = FASE.TRANSICAO;
    amostrarTransicao();
    combate.levantou();
    avisouQueda = false;
  }

  function atualizarTransicao(dt, teclas) {
    if (transicao.espera > 0) {
      transicao.espera -= dt;
    } else {
      const c = coreografia(transicao.apoio);
      let ritmo = movimentoReduzido?.matches ? RITMO_MOVIMENTO_REDUZIDO : 1;
      if (querAndar(teclas) && transicao.progresso >= c.cancelavel) ritmo *= ACELERAR_COREOGRAFIA;
      transicao.progresso = Math.min(1, transicao.progresso + (dt / c.duracao) * ritmo);
    }
    amostrarTransicao();
    if (transicao.progresso >= 1) concluirTransicao();
  }

  function mover(dt, teclas, ent) {
    if (heranca && fantasma && fantasma.visto > heranca.tempo) {
      const intervalo = fantasma.visto - heranca.tempo;
      const vx = (fantasma.x - heranca.x) / intervalo;
      const vz = (fantasma.z - heranca.z) / intervalo;
      if (Math.hypot(vx, vz) < VELOCIDADE_CORRER) {
        corpo.vx = vx;
        corpo.vz = vz;
      }
      heranca = null;
    }
    const frente = (teclas.frente ? 1 : 0) - (teclas.tras ? 1 : 0);
    const lado = (teclas.direita ? 1 : 0) - (teclas.esquerda ? 1 : 0);
    const fx = Math.sin(cameraGuinada);
    const fz = Math.cos(cameraGuinada);
    let dx = fx * frente - fz * lado;
    let dz = fz * frente + fx * lado;
    const tamanho = Math.hypot(dx, dz);
    if (tamanho > 0) {
      dx /= tamanho;
      dz /= tamanho;
    }

    combate.atualizar(dt, carga ? ENTRADA_VAZIA : ent, {
      corpo,
      maos,
      guinadaCamera: cameraGuinada,
      alturaOlhos: alturaOlhos(),
      dx,
      dz,
    });
    if (combate.estado === ESTADO_COMBATE.CAIDO && !avisouQueda) {
      avisouQueda = true;
      largarCarga();
      combatentes.acalmar();
    }
    if (combate.estado === ESTADO_COMBATE.CAIDO && voando) alternarVoo(false);
    if (combate.pedirLevantar) {
      levantarDoChao();
      return;
    }

    const alvo = combate.alvo;
    const virar = combate.guinadaFixa ?? (alvo ? Math.atan2(alvo.x - corpo.x, alvo.z - corpo.z) : null);
    if (ent.voar && combate.estado !== ESTADO_COMBATE.CAIDO) alternarVoo(!voando);
    if (voando) {
      voarJogador(dt, teclas, dx, dz, frente !== 0 || lado !== 0, frente, virar);
      return;
    }
    const impulso = combate.impulso;
    if (impulso.velocidade > 0) {
      moverCorpo(corpo, dt, impulso.dx, impulso.dz, impulso.velocidade, passada(), virar);
      return;
    }
    const fator = combate.fatorVelocidade();
    if (fator === 0) {
      moverCorpo(corpo, dt, 0, 0, 0, passada(), virar);
      return;
    }
    if (ent.esquiva && !alvo && !carga && combate.estado === ESTADO_COMBATE.LIVRE && !pular(corpo) && corpoNoAr(corpo)) {
      alternarVoo(true);
      voarJogador(dt, teclas, dx, dz, frente !== 0 || lado !== 0, frente, virar);
      return;
    }
    const correndo = teclas.correr && !carga && !alvo;
    let velocidade = correndo ? VELOCIDADE_CORRER : VELOCIDADE_ANDAR;
    if (carga) velocidade *= FATOR_CARGA;
    moverCorpo(corpo, dt, dx, dz, velocidade * fator, passada(), virar);
  }

  /** Liga ou desliga o voo; desligando no ar, a pessoa cai como num salto. */
  function alternarVoo(ligar) {
    if (ligar === voando) return;
    voando = ligar;
    corpo.saltando = !ligar;
    corpo.noChao = false;
    if (ligar) corpo.vy = Math.max(corpo.vy, IMPULSO_DECOLAR);
  }

  /**
   * Um quadro de voo: WASD em relação à câmera, Espaço sobe, C (ou Ctrl)
   * desce e Shift é o turbo; andando para a frente, olhar para cima ou para
   * baixo inclina o voo. Descendo até encostar no chão, sem andar, pousa.
   */
  function voarJogador(dt, teclas, dx, dz, andando, frente, virar) {
    const velocidade = teclas.correr ? VELOCIDADE_VOO_TURBO : VELOCIDADE_VOO;
    const vertical = (teclas.subir ? 1 : 0) - (teclas.descer ? 1 : 0);
    const mergulho = -frente * Math.sin(cameraPitch - PITCH_PADRAO);
    const h = andando ? 1 : 0;
    let vx = dx * h;
    let vy = vertical + mergulho;
    let vz = dz * h;
    const tamanho = Math.hypot(vx, vy, vz);
    if (tamanho > 1) {
      vx /= tamanho;
      vy /= tamanho;
      vz /= tamanho;
    }
    const encostou = voarCorpo(corpo, dt, vx * velocidade, vy * velocidade, vz * velocidade, virar ?? cameraGuinada);
    const k = 1 - Math.exp(-6 * dt);
    const rapidez = Math.min(1, Math.hypot(corpo.vx, corpo.vz) / VELOCIDADE_VOO);
    rapidezVoo += (rapidez - rapidezVoo) * k;
    subidaVoo += (THREE.MathUtils.clamp(corpo.vy / VELOCIDADE_VOO, -1, 1) - subidaVoo) * k;
    if (encostou && teclas.descer && !andando) alternarVoo(false);
  }

  /** Câmera de cinema durante a coreografia: começa de frente e volta para trás quando a pessoa fica de pé. */
  function guiarCameraCinema(dt) {
    if (fase !== FASE.TRANSICAO || cameraManual) return;
    const fim = guinadaFinal();
    const volta = suave((transicao.progresso - CINEMA.inicioVolta) / (1 - CINEMA.inicioVolta));
    const inicio = fim + Math.PI - CINEMA.desvio * transicao.lado;
    const alvo = inicio + anguloMaisCurto(inicio, fim + CINEMA.fimGiro * transicao.lado) * volta;
    const k = 1 - Math.exp(-CINEMA.seguir * dt);
    cameraGuinada += anguloMaisCurto(cameraGuinada, alvo) * k;
    cameraDistancia += (THREE.MathUtils.lerp(CINEMA.distancia, DISTANCIA_PADRAO, volta) - cameraDistancia) * k;
    cameraPitch += (THREE.MathUtils.lerp(CINEMA.pitch, PITCH_PADRAO, volta) - cameraPitch) * k;
  }

  /** Mouse (travado ou arrastando) gira a câmera; a roda aproxima. Com alvo travado, a câmera mira o alvo. */
  function guiarCameraComMouse(dt, ent) {
    const alvo = fase === FASE.LIVRE ? combate.alvo : null;
    if (alvo) {
      const k = 1 - Math.exp(-CAMERA_TRAVADA.seguir * dt);
      const guinada = Math.atan2(alvo.x - corpo.x, alvo.z - corpo.z);
      cameraGuinada += anguloMaisCurto(cameraGuinada, guinada) * k;
      cameraPitch += (CAMERA_TRAVADA.pitch - cameraPitch) * k;
      cameraDistancia += (CAMERA_TRAVADA.distancia - cameraDistancia) * k;
      cameraManual = true;
      return;
    }
    if (ent.giroX !== 0 || ent.giroY !== 0) {
      cameraManual = true;
      cameraGuinada -= ent.giroX;
      cameraPitch = THREE.MathUtils.clamp(cameraPitch + ent.giroY * 0.85, CAMERA_PITCH_MIN, CAMERA_PITCH_MAX);
    }
    if (ent.roda !== 0) {
      cameraManual = true;
      cameraDistancia = THREE.MathUtils.clamp(cameraDistancia * Math.exp(ent.roda * 0.001), CAMERA_DIST_MIN, CAMERA_DIST_MAX);
    }
  }

  function alturaOlhos() {
    return ALTURA_OLHOS * pessoa.escala * fatorAltura(pessoa.semente);
  }

  /** Para onde a câmera quer ir (`cameraAlvo`) olhando para `olhos`, sem atravessar paredes. */
  function calcularCamera(dt) {
    guiarCameraCinema(dt);
    if (fase === FASE.TRANSICAO) {
      const acimaDoQuadril = alturaOlhos() - ARTICULACAO.quadril * pessoa.escalaInstancia;
      olhos.set(mundo.x, mundo.y + acimaDoQuadril, mundo.z);
    } else {
      olhos.set(corpo.x, corpo.yVisual + alturaOlhos(), corpo.z);
    }
    const cp = Math.cos(cameraPitch);
    desejoCamera.set(
      olhos.x - Math.sin(cameraGuinada) * cameraDistancia * cp,
      olhos.y + Math.sin(cameraPitch) * cameraDistancia,
      olhos.z - Math.cos(cameraGuinada) * cameraDistancia * cp,
    );
    const fracao = Math.max(FRACAO_CAMERA_MIN, lancarCamera(olhos, desejoCamera, RAIO_CAMERA));
    cameraAlvo.lerpVectors(olhos, desejoCamera, fracao);
  }

  /**
   * Segue `cameraAlvo` (fora dos voos de câmera). A suavização vale para o
   * deslocamento em relação aos olhos, não para a posição no mundo: caindo
   * ou voando rápido, a câmera acompanha o corpo sem ficar para trás.
   */
  function aplicarCamera(dt) {
    if (!ativo) return;
    desejoCamera.subVectors(cameraAlvo, olhos);
    if (!cameraPronta) {
      deslocCamera.copy(desejoCamera);
      cameraPronta = true;
    } else {
      deslocCamera.lerp(desejoCamera, 1 - Math.exp(-SUAVIZAR_CAMERA * dt));
      const maximo = desejoCamera.length();
      if (deslocCamera.length() > maximo) deslocCamera.setLength(maximo);
    }
    camera.position.addVectors(olhos, deslocCamera);
    camera.lookAt(olhos);
  }

  /** O voo de câmera terminou aqui: a perseguição continua sem salto. */
  function assumirCamera() {
    deslocCamera.subVectors(camera.position, olhos);
    cameraPronta = true;
  }

  function desenharBlocos() {
    malhaBlocos.count = blocosSoltos.length;
    blocosSoltos.forEach((b, i) => {
      aux.position.set(b.x, b.y, b.z);
      aux.rotation.set(0, b.guinada, 0);
      aux.updateMatrix();
      malhaBlocos.setMatrixAt(i, aux.matrix);
    });
    malhaBlocos.instanceMatrix.needsUpdate = true;
  }

  function abrigado() {
    return pessoa.abrigado && Math.hypot(corpo.x - pessoa.origemX, corpo.z - pessoa.origemZ) < RAIO_ABRIGO;
  }

  /** Descreve o corpo para `construtores.definirAtores`. */
  function montarAtor() {
    ator.chave = pessoa.chave;
    ator.categoria = pessoa.categoria;
    ator.nivel = pessoa.nivel;
    ator.escala = pessoa.escala;
    ator.semente = pessoa.semente;
    ator.farda = pessoa.farda;
    ator.carga = false;
    if (fase === FASE.TRANSICAO) {
      const a = transicao.ancora;
      const c = coreografia(transicao.apoio);
      ator.x = a.x;
      ator.y = a.y;
      ator.z = a.z;
      ator.guinada = a.guinada;
      ator.fasePasso = 0;
      ator.amplitude = 0;
      ator.pose = POSE.TRANSICAO;
      ator.tocha = false;
      ator.ferramenta = transicao.progresso < (c.soltaFerramenta ?? 0) ? transicao.ferramentaOrigem : maos;
      ator.abrigado = pessoa.abrigado;
      atributoTransicao.progresso = transicao.progresso;
      atributoTransicao.poseOrigem = transicao.poseOrigem;
      atributoTransicao.dissolve = 0;
      atributoTransicao.codigo = codigoCoreografia(transicao.apoio, transicao.lado);
      ator.transicao = atributoTransicao;
      return ator;
    }
    ator.x = corpo.x;
    ator.y = corpo.yVisual;
    ator.z = corpo.z;
    ator.guinada = corpo.guinada;
    ator.fasePasso = corpo.fasePasso;
    ator.amplitude = corpo.amplitude;
    const poseCombate = carga ? null : combate.pose();
    if (voando && poseCombate === null) {
      ator.pose = POSE.VOAR;
      ator.amplitude = subidaVoo;
      ator.carga = carga;
      ator.tocha = ferramentaDaMao(maos) === FERRAMENTA.TOCHA && !carga;
      ator.ferramenta = carga ? FERRAMENTA.NENHUMA : maos;
      ator.abrigado = abrigado();
      atributoVoo.progresso = rapidezVoo;
      ator.transicao = atributoVoo;
      return ator;
    }
    const salto = progressoSalto(corpo);
    ator.pose = poseCombate ?? (salto >= 0 ? POSE.SALTO : POSE.ANDAR);
    ator.carga = carga;
    ator.tocha = ferramentaDaMao(maos) === FERRAMENTA.TOCHA && !carga;
    ator.ferramenta = carga ? FERRAMENTA.NENHUMA : maos;
    ator.abrigado = abrigado();
    if (poseCombate !== null) {
      atributoCombate.progresso = combate.progresso();
      ator.transicao = atributoCombate;
    } else if (salto >= 0) {
      atributoSalto.progresso = salto;
      ator.transicao = atributoSalto;
    } else {
      ator.transicao = null;
    }
    return ator;
  }

  /** Golpe vindo de um guarda; quem está levantando ou fora de controle não leva. */
  function receberGolpe(golpe, de) {
    if (!ativo || fase !== FASE.LIVRE) return "esquivou";
    const r = combate.receberGolpe(golpe, de);
    if (r === "acertou") largarCarga();
    return r;
  }

  function atualizar(dt, teclas) {
    desenharBlocos();
    if (pessoa) escalaAura = pessoa.escalaInstancia;
    aura.atualizar(dt, ativo && voando && fase === FASE.LIVRE, corpo, escalaAura, 1.3 * rapidezVoo, rapidezVoo);
    if (!ativo) return;
    const ent = entrada ? entrada.lerEntrada() : ENTRADA_VAZIA;
    guiarCameraComMouse(dt, ent);
    if (fase === FASE.TRANSICAO) {
      atualizarTransicao(dt, teclas);
    } else {
      if (ent.interagir) interagir();
      if (ent.largar) largarDaMao(false);
      if (ent.largarEscudo) largarDaMao(true);
      mover(dt, teclas, ent);
    }
    calcularCamera(dt);
    if (fase === FASE.TRANSICAO) posicao.set(mundo.x, mundo.y, mundo.z);
    else posicao.set(corpo.x, corpo.y, corpo.z);
    itemPerto = fase === FASE.LIVRE && !carga ? itens.maisProximo(corpo.x, corpo.y, corpo.z, ALCANCE_ITEM) : null;
  }

  return {
    assumir,
    atrasar,
    soltar,
    interagir,
    atualizar,
    aplicarCamera,
    assumirCamera,
    receberGolpe,
    get ativo() {
      return ativo;
    },
    get chave() {
      return pessoa ? pessoa.chave : null;
    },
    get emTransicao() {
      return ativo && fase === FASE.TRANSICAO;
    },
    /** Corpo do jogador como ator, ou null se não há ninguém sob controle. */
    get ator() {
      return ativo ? montarAtor() : null;
    },
    get maos() {
      return maos;
    },
    get carga() {
      return carga;
    },
    get itemPerto() {
      return itemPerto;
    },
    combate,
    posicao,
    olhos,
    cameraAlvo,
    perto: () => fontesDeBloco(null) !== null,
  };
}
