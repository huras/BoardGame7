import { PULO_PADRAO } from "./perfis-pulo.js";

const TAU = Math.PI * 2;

/**
 * Velocidade de decolagem (m/s) que leva o ápice a `alturaPulo` segurando o botão:
 * soma a subida com empuxo do foguete (média entre a velocidade inicial e a final) e o ganho
 * do pairar no ápice (a última faixa de velocidade sobe com gravidade reduzida).
 * @param {import("./perfis-pulo.js").PerfilPulo} perfil
 */
export function velocidadeDecolagem(perfil) {
  const { gravidade: g, alturaPulo, apice, foguete } = perfil;
  const a = 1 / (2 * g);
  const b = foguete ? (foguete.duracao * (1 + foguete.fracaoInicial)) / 2 : 0;
  const ganhoApice = apice ? ((apice.faixaVy ** 2) / (2 * g)) * (1 / apice.fator - 1) : 0;
  const c = ganhoApice - alturaPulo;
  return (-b + Math.sqrt(b * b - 4 * a * c)) / (2 * a);
}

/**
 * Regras do eixo vertical do pulo, sem física nem malha: decide decolagem (buffer e coyote),
 * empuxo do foguete, gravidade (soltou, queda, pairar no ápice) e flutuação com combustível.
 * O controlador chama `passo` antes de mover a cápsula e `contato` com o resultado do movimento.
 *
 * Fases: `chao` · `decolagem` (empuxo do foguete; soltar o botão corta) · `subida` · `queda` · `flutuando`.
 * Flutuar: no ar, com o botão segurado e subindo devagar ou caindo, mantém a altura enquanto houver
 * combustível. Segurar desde o pulo começa a flutuar no ápice; soltar pausa e guarda o que sobrou;
 * segurar de novo retoma; pousar reabastece.
 * @param {import("./perfis-pulo.js").PerfilPulo} [perfil]
 */
export function criarMaquinaPulo(perfil = PULO_PADRAO) {
  const vDecolagem = velocidadeDecolagem(perfil);
  const { foguete, flutuar, apice } = perfil;
  /** Aceleração do empuxo que leva da velocidade inicial à de decolagem em `foguete.duracao`. */
  const empuxoFoguete = foguete
    ? (vDecolagem * (1 - foguete.fracaoInicial)) / foguete.duracao + perfil.gravidade
    : 0;
  const combustivelMax = flutuar?.combustivel ?? 0;

  let fase = "chao";
  let apoiado = true;
  let pulando = false;
  /** Soltou o botão desde a decolagem: corta a subida. */
  let soltou = true;
  let buffer = Infinity;
  let desdeApoio = 0;
  let tDecolagem = 0;
  let tBalanco = 0;
  let combustivel = combustivelMax;

  const eventos = {
    decolou: false,
    comecouFlutuar: false,
    parouFlutuar: false,
    semCombustivel: false,
    pousou: false,
  };
  const saida = {
    fase,
    /** Velocidade vertical depois do passo e deslocamento vertical do quadro (integração trapezoidal). */
    vy: 0,
    dy: 0,
    /** No chão: o controlador cuida da rampa e do colar no chão; `vy`/`dy` não valem. */
    noChao: true,
    /** Força das botas (0..1) para efeitos e som. */
    empuxo: 0,
    /** Combustível da flutuação (0..1); 0 em perfis sem flutuação. */
    combustivel: combustivelMax > 0 ? 1 : 0,
    vDecolagem,
    eventos,
  };

  function limparEventos() {
    for (const chave of Object.keys(eventos)) eventos[chave] = false;
  }

  /** Aceleração constante por `dt`: a média das velocidades dá o deslocamento exato. */
  function integrar(aceleracao, dt) {
    const antes = saida.vy;
    saida.vy = antes + aceleracao * dt;
    saida.dy += ((antes + saida.vy) / 2) * dt;
  }

  function gravidadeLivre(segurando) {
    const vy = saida.vy;
    let g = perfil.gravidade;
    if (apice && pulando && !soltou && segurando && Math.abs(vy) < apice.faixaVy) g *= apice.fator;
    else if (vy < 0 && pulando && soltou && perfil.gravidadeQuedaSolta) g *= perfil.gravidadeQuedaSolta;
    else if (vy < 0) g *= perfil.gravidadeQueda;
    else if (pulando && soltou) g *= perfil.gravidadeSoltou;
    return g;
  }

  function integrarLivre(dt, segurando) {
    if (dt <= 0) return;
    integrar(-gravidadeLivre(segurando), dt);
  }

  /** Converge para o alvo com balanço (exponencial; deslocamento pela média do quadro). */
  function integrarFlutuando(dt) {
    tBalanco += dt;
    const { amplitude, frequencia } = flutuar.balanco;
    const alvo = flutuar.vyAlvo + amplitude * Math.sin(tBalanco * TAU * frequencia);
    const antes = saida.vy;
    saida.vy = alvo + (antes - alvo) * Math.exp(-flutuar.resposta * dt);
    saida.dy += ((antes + saida.vy) / 2) * dt;
    return alvo;
  }

  function decolar() {
    pulando = true;
    apoiado = false;
    soltou = false;
    buffer = Infinity;
    desdeApoio = perfil.coyote + 1;
    tDecolagem = 0;
    fase = foguete ? "decolagem" : "subida";
    saida.vy = foguete ? vDecolagem * foguete.fracaoInicial : vDecolagem;
    eventos.decolou = true;
  }

  function podeFlutuar(segurando) {
    return !!flutuar && !apoiado && segurando && combustivel > 0 && saida.vy <= flutuar.vyInicio;
  }

  /**
   * @param {number} dt
   * @param {{ apertou: boolean, segurando: boolean }} botao apertou: borda do quadro; segurando: nível
   * @param {number} vy velocidade vertical atual (o controlador zera ao bater a cabeça)
   */
  function passo(dt, { apertou, segurando }, vy) {
    limparEventos();
    saida.vy = vy;
    saida.dy = 0;
    saida.empuxo = 0;
    buffer = apertou ? 0 : buffer + dt;
    desdeApoio = apoiado ? 0 : desdeApoio + dt;
    if (!segurando) soltou = true;

    if (buffer <= perfil.bufferPulo && desdeApoio <= perfil.coyote && !pulando) decolar();

    if (apoiado && !pulando) {
      fase = "chao";
      saida.noChao = true;
      saida.vy = 0;
      return fechar();
    }
    saida.noChao = false;

    if (fase === "decolagem" && soltou) {
      fase = "subida";
      integrarLivre(dt, segurando);
    } else if (fase === "decolagem") {
      const comEmpuxo = Math.min(dt, foguete.duracao - tDecolagem);
      integrar(empuxoFoguete - perfil.gravidade, comEmpuxo);
      tDecolagem += comEmpuxo;
      saida.empuxo = 1;
      if (tDecolagem >= foguete.duracao - 1e-9) {
        fase = "subida";
        integrarLivre(dt - comEmpuxo, segurando);
      }
    } else if (fase === "flutuando" && !segurando) {
      fase = "queda";
      eventos.parouFlutuar = true;
      integrarLivre(dt, segurando);
    } else if (fase === "flutuando" || podeFlutuar(segurando)) {
      if (fase !== "flutuando") {
        fase = "flutuando";
        eventos.comecouFlutuar = true;
      }
      const tempo = Math.min(dt, combustivel);
      combustivel -= tempo;
      const alvo = integrarFlutuando(tempo);
      saida.empuxo = Math.min(1, Math.max(0.35, 0.55 + (alvo - saida.vy) * 0.5));
      if (combustivel <= 0) {
        combustivel = 0;
        fase = "queda";
        eventos.parouFlutuar = true;
        eventos.semCombustivel = true;
        integrarLivre(dt - tempo, segurando);
      }
    } else {
      integrarLivre(dt, segurando);
    }

    if (saida.vy < -perfil.quedaMaxima) saida.vy = -perfil.quedaMaxima;
    if (fase === "subida" || fase === "queda") fase = saida.vy > 0 ? "subida" : "queda";
    return fechar();
  }

  /**
   * Quadro no ar sem gravidade (dash aéreo): a altura fica parada, a flutuação e o empuxo do
   * foguete são cortados e o combustível fica guardado. O botão continua sendo lido (buffer e
   * "soltou"), então segurar depois do dash volta a flutuar.
   * @param {number} dt
   * @param {{ apertou: boolean, segurando: boolean }} botao
   */
  function suspender(dt, { apertou, segurando }) {
    limparEventos();
    buffer = apertou ? 0 : buffer + dt;
    desdeApoio = apoiado ? 0 : desdeApoio + dt;
    if (!segurando) soltou = true;
    if (fase === "flutuando") eventos.parouFlutuar = true;
    fase = "queda";
    saida.noChao = false;
    saida.vy = 0;
    saida.dy = 0;
    saida.empuxo = 0;
    return fechar();
  }

  function fechar() {
    saida.fase = fase;
    saida.combustivel = combustivelMax > 0 ? combustivel / combustivelMax : 0;
    return saida;
  }

  /**
   * Resultado do movimento da cápsula: pouso, ou saída do chão sem pular (abre o coyote time).
   * @param {boolean} apoiadoNovo
   */
  function contato(apoiadoNovo) {
    const estava = apoiado;
    apoiado = apoiadoNovo;
    if (apoiado && !estava) {
      if (fase === "flutuando") eventos.parouFlutuar = true;
      eventos.pousou = true;
      pulando = false;
      fase = "chao";
      combustivel = combustivelMax;
      tBalanco = 0;
    } else if (!apoiado && estava && !pulando) {
      fase = "queda";
      desdeApoio = 0;
    }
    return fechar();
  }

  /**
   * Solta no ar sem decolar (pulo para trás da escada): já no ar, sem coyote nem buffer, o botão
   * precisa ser apertado de novo. O combustível volta cheio (ela estava presa em algo).
   */
  function soltarNoAr() {
    fase = "queda";
    apoiado = false;
    pulando = false;
    soltou = true;
    buffer = Infinity;
    desdeApoio = perfil.coyote + 1;
    combustivel = combustivelMax;
    tBalanco = 0;
    limparEventos();
    fechar();
  }

  function reiniciar() {
    fase = "chao";
    apoiado = true;
    pulando = false;
    soltou = true;
    buffer = Infinity;
    desdeApoio = 0;
    combustivel = combustivelMax;
    tBalanco = 0;
    limparEventos();
    fechar();
  }

  return {
    passo,
    suspender,
    contato,
    soltarNoAr,
    reiniciar,
    saida,
    get pulando() {
      return pulando;
    },
    get apoiado() {
      return apoiado;
    },
  };
}
