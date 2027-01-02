import * as THREE from "three";
import { criarMaquinaDash } from "./dash/maquina-dash.js";
import { criarMaquinaPulo } from "./pulo/maquina-pulo.js";
import { PULO_PADRAO } from "./pulo/perfis-pulo.js";

const CONFIG = {
  aceleracao: 9,
  frenagem: 11,
  /** Giro do corpo (rad/s) parado e correndo, e na mira. */
  giro: { parado: 14, correndo: 7.5, mira: 12 },
  /** Para trás, na mira, o andar toca invertido: não passa dessa fração do andar. */
  limiteTras: 1.15,
  /** Descida extra por segundo no chão, para não perder o contato em degraus e bordas. */
  colarNoChao: 0.6,
  /** Chão em que dá para andar (cos de ~45°, o limite de rampa da cápsula). */
  normalAndavel: 0.7,
  /** Virar no lugar na mira: ângulo para virar grande, pequeno e espera antes do pequeno. */
  virada: { grande: THREE.MathUtils.degToRad(60), pequena: THREE.MathUtils.degToRad(28), espera: 0.35 },
  /** Agachada: fração da velocidade nativa do clipe agachado (passo cauteloso, não o do arquivo). */
  agachado: 0.62,
  /** Disparada sem o clipe próprio: fração da corrida nativa (a passada acelera junto). */
  disparada: 1.45,
  /** No ar, o teto horizontal das androides fica esta fração acima do mesmo passo no chão. */
  noAr: 1.5,
};

/** Teto horizontal no ar em relação ao chão: só as androides ganham velocidade. */
export function ganhoArDe(personagem) {
  return personagem?.androide ? CONFIG.noAr : 1;
}

function anguloMaisCurto(de, para) {
  return Math.atan2(Math.sin(para - de), Math.cos(para - de));
}

/**
 * Jogabilidade do personagem: velocidade relativa à câmera com aceleração e frenagem,
 * giro com taxa máxima, modos livre e mira. O eixo vertical (pulo, gravidade, foguete,
 * flutuação) segue o perfil de pulo do corpo, interpretado pela máquina de pulo; corpos com
 * perfil de dash ganham a arrancada horizontal (que suspende a gravidade no ar).
 * @param {ReturnType<ReturnType<typeof import("./fisica-personagem.js").criarFisicaPersonagem>["criarCapsula"]>} capsula
 * @param {{ andar: number, correr: number, disparada?: number | null, estrafeAndar: number, estrafeCorrer: number }} velocidades m/s nativas dos clipes
 * @param {{ pulo?: import("./pulo/perfis-pulo.js").PerfilPulo, dash?: import("./dash/perfis-dash.js").PerfilDash | null, corridaPadrao?: boolean, ganhoAr?: number }} [movimento]
 *   ganhoAr: multiplicador do teto horizontal no ar (padrão: o das androides)
 *   corridaPadrao: sem o botão de correr o passo já é a corrida e o botão dá a disparada (jogadora);
 *   sem ela, anda e o botão corre (defensoras em patrulha)
 */
export function criarControladorMovimento(
  capsula,
  velocidades,
  { pulo: perfil = PULO_PADRAO, dash: perfilDash = null, corridaPadrao = false, ganhoAr = CONFIG.noAr } = {},
) {
  let atuais = velocidades;
  let passoBase = corridaPadrao ? atuais.correr : atuais.andar;
  let passoRapido = corridaPadrao
    ? (atuais.disparada ?? atuais.correr * CONFIG.disparada)
    : atuais.correr;
  const velocidade = new THREE.Vector3();
  const desejada = new THREE.Vector3();
  const maquina = criarMaquinaPulo(perfil);
  const dash = perfilDash ? criarMaquinaDash(perfilDash) : null;
  let rumo = Math.PI;
  let apoiado = true;
  let tempoDesalinhado = 0;
  const normalChao = new THREE.Vector3(0, 1, 0);
  const vPulo = maquina.saida.vDecolagem;
  const botaoPulo = { apertou: false, segurando: false };

  const saida = {
    posicao: capsula.posicao,
    rumo,
    velocidade,
    velocidadeLocal: { x: 0, z: 0 },
    apoiado: true,
    pulou: false,
    pousou: false,
    modoMira: false,
    correndo: 0,
    pedirVirada: 0,
    movendo: false,
    vPulo,
    /** Estado do pulo: fase, empuxo das botas, combustível da flutuação e eventos do quadro. */
    pulo: maquina.saida,
    /** O perfil tem flutuação (mostra o combustível). */
    flutua: !!perfil.flutuar,
    /** Estado do dash (ativo, direção, empuxo do propulsor e eventos) ou null sem dash. */
    dash: dash?.saida ?? null,
  };

  /**
   * @param {number} dt
   * @param {ReturnType<ReturnType<typeof import("./entrada-controle.js").criarEntradaControle>["lerEntrada"]>} entrada
   * @param {number} guinadaCamera
   * @param {{ virando: boolean }} animacao
   * @param {boolean} [forcarMira] mira sem o botão (tiro do quadril): o corpo segue a câmera e estrafa
   * @param {{ agachado?: boolean, semPulo?: boolean }} [postura]
   *   agachado: teto de velocidade agachada, sem dash nem pulo; semPulo: o pulo do quadro só levantou
   * @param {number | null} [rumoMira] na mira, o corpo vira para este rumo em vez da câmera (auto-mira)
   */
  function atualizar(dt, entrada, guinadaCamera, animacao, forcarMira = false, postura = null, rumoMira = null) {
    const agachado = !!postura?.agachado;
    const semPulo = agachado || !!postura?.semPulo;
    saida.pulou = false;
    saida.pousou = false;
    saida.pedirVirada = 0;
    const mira = entrada.mirar || forcarMira;
    saida.modoMira = mira;

    // Direção pedida no mundo, relativa à câmera (frente = para onde a câmera olha).
    const sg = Math.sin(guinadaCamera);
    const cg = Math.cos(guinadaCamera);
    const mx = entrada.mover.x;
    const my = entrada.mover.y;
    desejada.set(cg * mx - sg * my, 0, -sg * mx - cg * my);
    const intensidade = Math.min(1, Math.hypot(mx, my));
    saida.movendo = intensidade > 0.05;

    // Na mira não há disparada: o passo rápido fica só para a locomoção livre.
    const rapido = entrada.correr && !(mira && corridaPadrao);
    let maxima = agachado ? atuais.agachado * CONFIG.agachado : rapido ? passoRapido : passoBase;
    if (mira && intensidade > 0.05) {
      // Na mira, a máxima segue a velocidade nativa da direção (frente/lado/trás) do blend.
      const sr = Math.sin(rumo);
      const cr = Math.cos(rumo);
      const frente = (desejada.x * sr + desejada.z * cr) / intensidade;
      const lado = Math.abs(desejada.x * cr - desejada.z * sr) / intensidade;
      let vFrente;
      let vLado;
      if (agachado) {
        vFrente = frente < 0 ? atuais.agachadoLado * CONFIG.agachado : maxima;
        vLado = atuais.agachadoLado * CONFIG.agachado;
      } else {
        vFrente = frente < 0 ? atuais.andar * CONFIG.limiteTras : maxima;
        vLado = entrada.correr || corridaPadrao ? atuais.estrafeCorrer : atuais.estrafeAndar;
      }
      maxima = (Math.abs(frente) * vFrente + lado * vLado) / (Math.abs(frente) + lado);
    }
    // O teto do chão vale até sair do apoio; no ar o mesmo comando segue o ganho do corpo.
    if (!apoiado) maxima *= ganhoAr;
    desejada.multiplyScalar(maxima);
    if (animacao.virando) desejada.multiplyScalar(0.25);

    // Dash: sai para onde o comando aponta (sem comando, para a frente do corpo). Pular no chão
    // no meio dele encerra o dash e o embalo vai junto no pulo.
    if (dash) {
      if (dash.ativo && apoiado && entrada.pular && !semPulo) dash.cancelar();
      const semComando = !saida.movendo;
      dash.passo(dt, {
        apertou: entrada.dash && !agachado,
        dirX: semComando ? Math.sin(rumo) : desejada.x,
        dirZ: semComando ? Math.cos(rumo) : desejada.z,
      });
      if (dash.saida.eventos.comecou && !mira) rumo = Math.atan2(dash.saida.dir.x, dash.saida.dir.z);
    }
    const arrancando = !!dash?.ativo;

    if (arrancando) {
      velocidade.x = dash.saida.dir.x * dash.saida.velocidade;
      velocidade.z = dash.saida.dir.z * dash.saida.velocidade;
    } else {
      // Aceleração exponencial, com mais pegada para frear; no ar, as taxas do perfil de pulo
      // (sem comando só o arrasto age; indo a favor e mais rápido que o pedido, o embalo se conserva).
      const indo = desejada.lengthSq() > velocidade.x ** 2 + velocidade.z ** 2;
      let taxa;
      if (apoiado) taxa = indo ? CONFIG.aceleracao : CONFIG.frenagem;
      else {
        const ar = maquina.saida.fase === "flutuando" ? perfil.flutuar.ar : perfil.ar;
        const aFavor = desejada.x * velocidade.x + desejada.z * velocidade.z >= 0;
        taxa = !saida.movendo ? ar.arrasto : !aFavor ? ar.frenagem : indo ? ar.aceleracao : ar.arrasto;
      }
      const k = 1 - Math.exp(-taxa * dt);
      velocidade.x += (desejada.x - velocidade.x) * k;
      velocidade.z += (desejada.z - velocidade.z) * k;
    }

    // Giro do corpo.
    const horizontal = Math.hypot(velocidade.x, velocidade.z);
    let rumoAlvo = rumo;
    let taxaGiro = THREE.MathUtils.lerp(CONFIG.giro.parado, CONFIG.giro.correndo, Math.min(1, horizontal / atuais.correr));
    if (mira) {
      rumoAlvo = rumoMira ?? guinadaCamera + Math.PI;
      taxaGiro = CONFIG.giro.mira;
    } else if (intensidade > 0.1) {
      rumoAlvo = Math.atan2(desejada.x, desejada.z);
    }
    const falta = anguloMaisCurto(rumo, rumoAlvo);
    const parado = horizontal < 0.25 && !saida.movendo;
    if (mira && parado && apoiado && !animacao.virando) {
      // Parado na mira o corpo não gira deslizando: vira no lugar com passos.
      tempoDesalinhado = Math.abs(falta) > CONFIG.virada.pequena ? tempoDesalinhado + dt : 0;
      if (Math.abs(falta) > CONFIG.virada.grande || tempoDesalinhado > CONFIG.virada.espera) {
        saida.pedirVirada = falta;
        tempoDesalinhado = 0;
      }
    } else if (!animacao.virando) {
      tempoDesalinhado = 0;
      const passo = taxaGiro * dt;
      rumo += THREE.MathUtils.clamp(falta * (1 - Math.exp(-taxaGiro * dt)), -passo, passo);
    }

    // Eixo vertical: decolagem, empuxo, gravidade e flutuação vêm da máquina de pulo; no dash
    // aéreo a altura fica parada.
    botaoPulo.apertou = entrada.pular && !semPulo;
    botaoPulo.segurando = entrada.pularSegurando && !semPulo;
    const pulo = arrancando && !apoiado ? maquina.suspender(dt, botaoPulo) : maquina.passo(dt, botaoPulo, velocidade.y);
    saida.pulou = pulo.eventos.decolou;
    let dy;
    if (pulo.noChao) {
      // No chão, o passo segue o plano da rampa (sobe e desce na velocidade horizontal pedida);
      // o empurrão para baixo é só o bastante para o controlador continuar vendo o chão.
      velocidade.y = 0;
      const declive = normalChao.y > CONFIG.normalAndavel ? -(velocidade.x * normalChao.x + velocidade.z * normalChao.z) / normalChao.y : 0;
      dy = (declive - CONFIG.colarNoChao) * dt;
    } else {
      velocidade.y = pulo.vy;
      dy = pulo.dy;
    }
    // Colar no chão só fora do pulo ou já descendo sem flutuar (a flutuação paira perto do chão).
    // Subindo (pulo ou impulso da escada) não cola, senão o chão puxa o corpo de volta.
    capsula.definirColar(velocidade.y <= 0 && (!maquina.pulando || pulo.fase !== "flutuando"));

    const r = capsula.mover(velocidade.x * dt, dy, velocidade.z * dt);
    apoiado = r.apoiado && velocidade.y <= 0.5;
    maquina.contato(apoiado);
    dash?.contato(apoiado);
    normalChao.set(r.normalChao.x, r.normalChao.y, r.normalChao.z);
    if (r.bateuTeto && velocidade.y > 0) velocidade.y = 0;
    saida.pousou = pulo.eventos.pousou;
    if (saida.pousou) capsula.definirColar(true);

    // Bateu em parede: tira só a parte da velocidade que entra nela (desliza no muro, não acumula contra ele).
    // Degrau que o autostep subiu também aparece como parede, mas aí a cápsula avançou.
    for (const n of r.paredes) {
      const entra = velocidade.x * n.x + velocidade.z * n.z;
      const pedido = -entra * dt;
      const avancou = -(r.x * n.x + r.z * n.z);
      if (entra < 0 && avancou < pedido * 0.5) {
        velocidade.x -= n.x * entra;
        velocidade.z -= n.z * entra;
      }
    }

    const sr = Math.sin(rumo);
    const cr = Math.cos(rumo);
    saida.velocidadeLocal.z = velocidade.x * sr + velocidade.z * cr;
    saida.velocidadeLocal.x = velocidade.x * cr - velocidade.z * sr;
    if (arrancando) {
      // A passada não acompanha o dash (as pernas girariam três vezes mais rápido): a animação
      // vê no máximo a corrida e o corpo desliza.
      const local = Math.hypot(saida.velocidadeLocal.x, saida.velocidadeLocal.z);
      const escala = local > passoRapido ? passoRapido / local : 1;
      saida.velocidadeLocal.x *= escala;
      saida.velocidadeLocal.z *= escala;
    }
    saida.rumo = rumo;
    saida.apoiado = apoiado;
    saida.correndo = THREE.MathUtils.clamp((horizontal - passoBase) / (passoRapido - passoBase), 0, 1);
    saida.normalChao = normalChao;
    return saida;
  }

  return {
    atualizar,
    /** Giro que vem da animação (virada no lugar): a cápsula acompanha o quadril. */
    aplicarGiroRaiz(giro) {
      rumo += giro;
      saida.rumo = rumo;
    },
    teleportar(x, y, z, novoRumo = rumo) {
      capsula.teleportar(x, y, z);
      velocidade.set(0, 0, 0);
      apoiado = true;
      maquina.reiniciar();
      dash?.reiniciar();
      rumo = novoRumo;
      saida.rumo = rumo;
    },
    /** Solta no ar com esta velocidade (pulo para trás da escada): sem decolagem nem coyote. */
    impulsionar(vx, vy, vz, novoRumo = rumo) {
      velocidade.set(vx, vy, vz);
      apoiado = false;
      maquina.soltarNoAr();
      dash?.reiniciar();
      capsula.definirColar(false);
      rumo = novoRumo;
      saida.rumo = rumo;
    },
    get rumo() {
      return rumo;
    },
    definirRumo(novoRumo) {
      rumo = Math.atan2(Math.sin(novoRumo), Math.cos(novoRumo));
      saida.rumo = rumo;
    },
    definirVelocidades(novas) {
      atuais = novas;
      passoBase = corridaPadrao ? atuais.correr : atuais.andar;
      passoRapido = corridaPadrao ? (atuais.disparada ?? atuais.correr * CONFIG.disparada) : atuais.correr;
    },
  };
}
