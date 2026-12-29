import { POSE, FERRAMENTA, TIPO_GOLPE, tipoGolpe, ferramentaDaMao, temEscudo } from "./pessoas/rig-pessoa.js";
import { APOIO } from "./pessoas/coreografias.js";
import { anguloMaisCurto } from "./locomocao.js";
import { atravessaSuperficie } from "./colisao-babel.js";
import { PAPEL } from "./construtores.js";

/** Estados de combate de um corpo (jogador ou NPC). */
export const ESTADO_COMBATE = { LIVRE: 0, GOLPE: 1, DEFESA: 2, ESQUIVA: 3, ATINGIDO: 4, CAIDO: 5 };

/**
 * Golpes por tipo: alcance e meio arco (radianos) do cone de acerto, duração,
 * instante do impacto (fração), dano em quartos de coração e empurrão (m/s).
 */
const GOLPES = {
  [TIPO_GOLPE.SOCO]: { alcance: 1.2, meioArco: 0.75, duracao: 0.42, impacto: 0.4, dano: 1, empurrao: 2.2, avanco: 1.2 },
  [TIPO_GOLPE.ESTOCADA]: { alcance: 2.7, meioArco: 0.38, duracao: 0.62, impacto: 0.42, dano: 2, empurrao: 3.2, avanco: 2.2 },
  [TIPO_GOLPE.LARGO]: { alcance: 1.8, meioArco: 1.1, duracao: 0.66, impacto: 0.42, dano: 2, empurrao: 2.8, avanco: 1.5 },
};
const VARIANTES_COMBO = 3;
/** A partir daqui o clique entra na fila do próximo golpe; daqui o próximo começa. */
const ABRE_COMBO = 0.22;
const EMENDA_COMBO = 0.68;

const VIDA_MAXIMA = 12;
const DANO_SEM_ESCUDO = 0.5;
const INVULNERAVEL_S = 0.6;
const DURACAO_DEFESA_MIN = 0.15;
const DURACAO_ESQUIVA = 0.42;
const VELOCIDADE_ESQUIVA = 6.5;
const DURACAO_ATINGIDO = 0.5;
const DURACAO_QUEDA = 0.6;
const TEMPO_NO_CHAO = 1.6;
const EM_GUARDA_S = 3;
const FATOR_DEFESA = 0.45;

const RAIO_TRAVAR = 15;
const RAIO_SOLTAR = 22;
const CONE_TRAVAR = 1.15;
const PERDIDO_S = 0.4;
const FATOR_CABECA = 0.85;

/** Golpe da ferramenta da mão na variante do combo (a terceira bate mais e derruba). */
export function golpeDaFerramenta(maos, variante = 0) {
  const base = GOLPES[tipoGolpe(maos)];
  const forte = variante >= VARIANTES_COMBO - 1;
  const martelo = ferramentaDaMao(maos) === FERRAMENTA.MARTELO;
  return {
    ...base,
    tipo: tipoGolpe(maos),
    dano: base.dano + (forte ? 1 : 0) + (martelo ? 1 : 0),
    empurrao: base.empurrao * (forte ? 1.6 : 1),
    derruba: forte,
  };
}

/** Verdadeiro se `alvo` está no cone do golpe de quem está em `de` (com guinada). */
export function acertaCone(de, alvo, golpe) {
  const dx = alvo.x - de.x;
  const dz = alvo.z - de.z;
  const d = Math.hypot(dx, dz);
  if (d > golpe.alcance + 0.35 || Math.abs(alvo.y - de.y) > 1.6) return false;
  if (d < 0.5) return true;
  return Math.abs(anguloMaisCurto(de.guinada, Math.atan2(dx, dz))) <= golpe.meioArco;
}

/** Verdadeiro se quem está em `de` olha para `ponto` (para a defesa valer). */
export function deFrente(de, ponto, limite = 1.2) {
  return Math.abs(anguloMaisCurto(de.guinada, Math.atan2(ponto.x - de.x, ponto.z - de.z))) < limite;
}

/** Pessoa que pode ser alvo: NPC de pé (ou parado trabalhando), alguém já em combate ou voltando de uma luta. */
export function alvoValido(p) {
  if (p.papel === PAPEL.COMBATE || p.papel === PAPEL.RETORNO) return true;
  return p.papel === PAPEL.NPC && (p.apoio === APOIO.DE_PE || p.apoio === APOIO.TRABALHO);
}

/**
 * Combate do jogador: golpes com combo, defesa (escudo ou arma), esquiva,
 * golpes recebidos, queda e travamento de alvo. `jogador.js` lê o
 * movimento forçado, para onde virar e a pose; `combatentes` recebe os acertos.
 */
export function criarCombateJogador({ construtores, combatentes }) {
  const proximas = [];
  const candidatos = [];
  const impulso = { dx: 0, dz: 0, velocidade: 0 };
  const origem = { x: 0, y: 0, z: 0, guinada: 0 };
  const visadaDe = { x: 0, y: 0, z: 0 };
  const visadaAte = { x: 0, y: 0, z: 0 };
  let estado = ESTADO_COMBATE.LIVRE;
  let u = 0;
  let tempoNoEstado = 0;
  let variante = 0;
  let filaCombo = false;
  let golpeAtual = null;
  let acertou = false;
  let vida = VIDA_MAXIMA;
  let invulneravel = 0;
  let desdeCombate = Infinity;
  let pedirLevantar = false;
  let alvo = null;
  let perdido = 0;
  let guinadaFixa = null;
  let maos = 0;
  let corpo = null;
  let impulsoRecebido = 0;

  function mudar(novo) {
    estado = novo;
    u = 0;
    tempoNoEstado = 0;
  }

  function reiniciar() {
    mudar(ESTADO_COMBATE.LIVRE);
    vida = VIDA_MAXIMA;
    invulneravel = 0;
    filaCombo = false;
    variante = 0;
    alvo = null;
    desdeCombate = Infinity;
    pedirLevantar = false;
  }

  function olhos(p) {
    return p.y + p.altura * FATOR_CABECA;
  }

  function temVisada(ax, ay, az, bx, by, bz) {
    visadaDe.x = ax;
    visadaDe.y = ay;
    visadaDe.z = az;
    visadaAte.x = bx;
    visadaAte.y = by;
    visadaAte.z = bz;
    return !atravessaSuperficie(visadaDe, visadaAte);
  }

  /** Candidatos a alvo ordenados pelo ângulo em relação à câmera (da esquerda para a direita). */
  function listarCandidatos(guinadaCamera, alturaOlhos) {
    candidatos.length = 0;
    construtores.pessoasProximas(corpo.x, corpo.y, corpo.z, RAIO_TRAVAR, proximas);
    for (const p of proximas) {
      if (!alvoValido(p) || p.distancia < 0.3) continue;
      const angulo = anguloMaisCurto(guinadaCamera, Math.atan2(p.x - corpo.x, p.z - corpo.z));
      if (Math.abs(angulo) > CONE_TRAVAR) continue;
      if (!temVisada(corpo.x, corpo.y + alturaOlhos, corpo.z, p.x, olhos(p), p.z)) continue;
      candidatos.push({ chave: p.chave, x: p.x, y: p.y, z: p.z, altura: p.altura, angulo, distancia: p.distancia });
    }
    candidatos.sort((a, b) => a.angulo - b.angulo);
    return candidatos;
  }

  function travar(guinadaCamera, alturaOlhos) {
    const lista = listarCandidatos(guinadaCamera, alturaOlhos);
    let melhor = null;
    let nota = Infinity;
    for (const c of lista) {
      const n = c.distancia + Math.abs(c.angulo) * 6;
      if (n < nota) {
        nota = n;
        melhor = c;
      }
    }
    alvo = melhor ? { ...melhor } : null;
    perdido = 0;
    return alvo;
  }

  function trocarAlvo(direcao, guinadaCamera, alturaOlhos) {
    if (!alvo) return;
    const lista = listarCandidatos(guinadaCamera, alturaOlhos);
    if (lista.length < 2) return;
    let i = lista.findIndex((c) => c.chave === alvo.chave);
    if (i < 0) i = 0;
    const proximo = lista[(i + (direcao > 0 ? 1 : -1) + lista.length) % lista.length];
    alvo = { ...proximo };
    perdido = 0;
  }

  /** Acompanha o alvo travado pela chave; some de vista ou longe demais, solta. */
  function acompanharAlvo(dt) {
    if (!alvo) return;
    construtores.pessoasProximas(corpo.x, corpo.y, corpo.z, RAIO_SOLTAR, proximas);
    const p = proximas.find((q) => q.chave === alvo.chave);
    if (!p) {
      perdido += dt;
      if (perdido > PERDIDO_S) alvo = null;
      return;
    }
    perdido = 0;
    alvo.x = p.x;
    alvo.y = p.y;
    alvo.z = p.z;
    alvo.altura = p.altura;
  }

  function guinadaParaAlvo() {
    return Math.atan2(alvo.x - corpo.x, alvo.z - corpo.z);
  }

  function iniciarGolpe(guinadaCamera) {
    golpeAtual = golpeDaFerramenta(maos, variante);
    guinadaFixa = alvo ? guinadaParaAlvo() : guinadaCamera;
    acertou = false;
    filaCombo = false;
    desdeCombate = 0;
    mudar(ESTADO_COMBATE.GOLPE);
  }

  function aplicarAcertos() {
    origem.x = corpo.x;
    origem.y = corpo.y;
    origem.z = corpo.z;
    origem.guinada = corpo.guinada;
    construtores.pessoasProximas(corpo.x, corpo.y, corpo.z, golpeAtual.alcance + 1, proximas);
    for (const p of proximas) {
      if (!alvoValido(p)) continue;
      if (!acertaCone(origem, p, golpeAtual)) continue;
      combatentes.atingir(p, golpeAtual, origem);
    }
  }

  /**
   * Um quadro. `entrada` = retrato da entrada; `ctx` = { corpo, maos,
   * guinadaCamera, alturaOlhos, dx, dz } com a direção pedida pelo WASD.
   */
  function atualizar(dt, entrada, ctx) {
    corpo = ctx.corpo;
    maos = ctx.maos;
    tempoNoEstado += dt;
    invulneravel = Math.max(0, invulneravel - dt);
    desdeCombate += dt;
    impulso.velocidade = 0;
    guinadaFixa = null;

    if (entrada.travar) {
      if (alvo) alvo = null;
      else travar(ctx.guinadaCamera, ctx.alturaOlhos);
    }
    if (alvo && entrada.roda !== 0) trocarAlvo(Math.sign(entrada.roda), ctx.guinadaCamera, ctx.alturaOlhos);
    acompanharAlvo(dt);

    switch (estado) {
      case ESTADO_COMBATE.LIVRE:
        if (entrada.golpe) iniciarGolpe(ctx.guinadaCamera);
        else if (entrada.esquiva && alvo) iniciarEsquiva(ctx);
        else if (entrada.defesa) {
          desdeCombate = 0;
          mudar(ESTADO_COMBATE.DEFESA);
        }
        break;
      case ESTADO_COMBATE.GOLPE: {
        const golpe = golpeAtual;
        u = Math.min(1, tempoNoEstado / golpe.duracao);
        guinadaFixa = alvo ? guinadaParaAlvo() : corpo.guinada;
        if (entrada.golpe && u > ABRE_COMBO) filaCombo = true;
        if (!acertou && u >= golpe.impacto) {
          acertou = true;
          aplicarAcertos();
        }
        if (u > golpe.impacto - 0.12 && u < golpe.impacto + 0.1) {
          impulso.dx = Math.sin(corpo.guinada);
          impulso.dz = Math.cos(corpo.guinada);
          impulso.velocidade = golpe.avanco;
        }
        if (filaCombo && u >= EMENDA_COMBO) {
          variante = (variante + 1) % VARIANTES_COMBO;
          iniciarGolpe(ctx.guinadaCamera);
        } else if (u >= 1) {
          variante = 0;
          mudar(ESTADO_COMBATE.LIVRE);
        }
        break;
      }
      case ESTADO_COMBATE.DEFESA:
        desdeCombate = 0;
        guinadaFixa = alvo ? guinadaParaAlvo() : ctx.guinadaCamera;
        if (entrada.golpe) iniciarGolpe(ctx.guinadaCamera);
        else if (entrada.esquiva && alvo) iniciarEsquiva(ctx);
        else if (!entrada.defesa && tempoNoEstado > DURACAO_DEFESA_MIN) mudar(ESTADO_COMBATE.LIVRE);
        break;
      case ESTADO_COMBATE.ESQUIVA:
        u = Math.min(1, tempoNoEstado / DURACAO_ESQUIVA);
        impulso.velocidade = VELOCIDADE_ESQUIVA * (1 - u * 0.6);
        if (alvo) guinadaFixa = guinadaParaAlvo();
        if (u >= 1) mudar(ESTADO_COMBATE.LIVRE);
        break;
      case ESTADO_COMBATE.ATINGIDO:
        u = Math.min(1, tempoNoEstado / DURACAO_ATINGIDO);
        impulso.velocidade = impulsoRecebido * (1 - u);
        guinadaFixa = corpo.guinada;
        if (u >= 1) mudar(ESTADO_COMBATE.LIVRE);
        break;
      case ESTADO_COMBATE.CAIDO:
        u = Math.min(1, tempoNoEstado / DURACAO_QUEDA);
        impulso.velocidade = tempoNoEstado < 0.3 ? impulsoRecebido * (1 - tempoNoEstado / 0.3) : 0;
        guinadaFixa = corpo.guinada;
        if (tempoNoEstado > DURACAO_QUEDA + TEMPO_NO_CHAO) pedirLevantar = true;
        break;
      default:
        break;
    }
  }

  function iniciarEsquiva(ctx) {
    let dx = ctx.dx;
    let dz = ctx.dz;
    if (dx === 0 && dz === 0) {
      dx = -Math.sin(corpo.guinada);
      dz = -Math.cos(corpo.guinada);
    }
    impulso.dx = dx;
    impulso.dz = dz;
    invulneravel = Math.max(invulneravel, DURACAO_ESQUIVA * 0.8);
    desdeCombate = 0;
    mudar(ESTADO_COMBATE.ESQUIVA);
  }

  /**
   * Golpe vindo de `de` ({ x, y, z, guinada }). Devolve "esquivou",
   * "defendido" ou "acertou".
   */
  function receberGolpe(golpe, de) {
    if (!corpo || estado === ESTADO_COMBATE.CAIDO) return "esquivou";
    if (invulneravel > 0 || estado === ESTADO_COMBATE.ESQUIVA) return "esquivou";
    desdeCombate = 0;
    const longe = { dx: corpo.x - de.x, dz: corpo.z - de.z };
    const d = Math.max(1e-3, Math.hypot(longe.dx, longe.dz));
    impulso.dx = longe.dx / d;
    impulso.dz = longe.dz / d;
    if (estado === ESTADO_COMBATE.DEFESA && deFrente(corpo, de)) {
      const escudo = temEscudo(maos);
      vida -= escudo ? 0 : Math.ceil(golpe.dano * DANO_SEM_ESCUDO);
      impulsoRecebido = golpe.empurrao * (escudo ? 0.5 : 0.8);
      invulneravel = INVULNERAVEL_S * 0.5;
      if (vida > 0) return "defendido";
    } else {
      vida -= golpe.dano;
      impulsoRecebido = golpe.empurrao;
    }
    invulneravel = INVULNERAVEL_S;
    if (vida <= 0) {
      vida = 0;
      alvo = null;
      pedirLevantar = false;
      mudar(ESTADO_COMBATE.CAIDO);
    } else {
      mudar(ESTADO_COMBATE.ATINGIDO);
    }
    return "acertou";
  }

  /** O jogador terminou de levantar do chão: vida cheia de novo. */
  function levantou() {
    vida = VIDA_MAXIMA;
    pedirLevantar = false;
    mudar(ESTADO_COMBATE.LIVRE);
  }

  /** Pose e progresso para o ator (null = andar normal). */
  function pose() {
    switch (estado) {
      case ESTADO_COMBATE.GOLPE:
        return POSE.GOLPE;
      case ESTADO_COMBATE.DEFESA:
        return POSE.DEFESA;
      case ESTADO_COMBATE.ESQUIVA:
        return POSE.ESQUIVA;
      case ESTADO_COMBATE.ATINGIDO:
        return POSE.ATINGIDO;
      case ESTADO_COMBATE.CAIDO:
        return POSE.CAIDO;
      default:
        return alvo || desdeCombate < EM_GUARDA_S ? POSE.GUARDA : null;
    }
  }

  function progresso() {
    if (estado === ESTADO_COMBATE.GOLPE) return variante + Math.min(u, 0.999);
    return u;
  }

  /** Fator da velocidade de andar (0 = não anda pelo WASD). */
  function fatorVelocidade() {
    if (estado === ESTADO_COMBATE.LIVRE) return 1;
    if (estado === ESTADO_COMBATE.DEFESA) return FATOR_DEFESA;
    return 0;
  }

  return {
    atualizar,
    receberGolpe,
    reiniciar,
    levantou,
    pose,
    progresso,
    fatorVelocidade,
    impulso,
    soltarAlvo: () => {
      alvo = null;
    },
    get guinadaFixa() {
      return guinadaFixa;
    },
    get alvo() {
      return alvo;
    },
    get vida() {
      return vida;
    },
    vidaMaxima: VIDA_MAXIMA,
    get estado() {
      return estado;
    },
    get pedirLevantar() {
      return pedirLevantar;
    },
    get emCombate() {
      return estado !== ESTADO_COMBATE.LIVRE || desdeCombate < EM_GUARDA_S || !!alvo;
    },
  };
}
