import { POSE, FERRAMENTA, MAOS_GUARDA, ferramentaDaMao, temEscudo } from "./pessoas/rig-pessoa.js";
import { APOIO, coreografia, codigoCoreografia } from "./pessoas/coreografias.js";
import { criarCorpo, posicionarCorpo, moverCorpo, pontoDeAproximacao } from "./locomocao.js";
import { PAPEL } from "./construtores.js";
import { golpeDaFerramenta, acertaCone, deFrente } from "./combate.js";

const ESTADO = { RECOMPOR: 0, ATINGIDO: 1, CAIDO: 2, LEVANTAR: 3, FUGIR: 4, HOSTIL: 5, GOLPE: 6, DEFESA: 7, MORTO: 8 };
/** Quanto o corpo leva para sumir depois de ficar no chão. */
const DURACAO_SUMIR_MORTO = 1.4;
const DISTANCIA_LARGAR_ITEM = 0.6;
const MAX_COMBATENTES = 8;
const VIDA_CIVIL = 3;
const VIDA_GUARDA = 6;
const DURACAO_ATINGIDO = 0.5;
const DURACAO_QUEDA = 0.6;
const TEMPO_NO_CHAO = 2.2;
const DURACAO_FUGA = 3.5;
const VELOCIDADE_FUGA = 4.6;
const DURACAO_DEFESA = 0.6;
/** Golpe do guarda mais lento que o do jogador: a armada mais longa avisa a estocada. */
const DURACAO_GOLPE_GUARDA = 1.0;
const DANO_GUARDA = 4;
const ALCANCE_GUARDA = 2.3;
const CHANCE_DEFESA = 0.35;
const RAIO_ALERTA = 14;
const DISTANCIA_DESISTE = 25;
const TEMPO_MAXIMO_LUTA = 90;
const VELOCIDADE_APROXIMAR = 3.4;
const VELOCIDADE_RODEAR = 1.3;
/** Ferido mais perto que isso do jogador mostra a barra de vida mesmo sem lutar. */
const DISTANCIA_BARRA = 14;
const ALTURA_PESSOA = 1.7;

/**
 * Pessoas tiradas da rotina pelo combate: quem leva um golpe cambaleia, cai
 * com golpe forte, levanta com a coreografia do chão e foge; os guardas (e
 * os que estão perto) revidam com lança e escudo. No fim, o corpo é entregue
 * a `retornos` e volta sozinho ao lugar.
 */
export function criarCombatentes({ construtores, retornos, itens }) {
  const lista = [];
  /** Chaves de quem morreu: a reserva fica presa e a pessoa não volta à rotina. */
  const mortos = new Set();
  const proximas = [];
  const origemGolpe = { x: 0, y: 0, z: 0, guinada: 0 };
  let jogador = null;

  /** `j` = { ativo, posicao, receberGolpe(golpe, de) }: o corpo contra quem os guardas lutam. */
  function ligarJogador(j) {
    jogador = j;
  }

  function porChave(chave) {
    return lista.find((c) => c.pessoa.chave === chave) ?? null;
  }

  function passada(c) {
    return construtores.PASSADA_JOGADOR * c.pessoa.escala;
  }

  function mudar(c, estado) {
    c.estado = estado;
    c.t = 0;
    c.u = 0;
  }

  function criar(dados) {
    const guarda = dados.farda !== 0 && ferramentaDaMao(dados.ferramenta) === FERRAMENTA.LANCA;
    const corpo = criarCorpo();
    posicionarCorpo(corpo, dados.x, dados.y, dados.z, dados.guinada);
    const c = {
      pessoa: {
        chave: dados.chave,
        categoria: dados.categoria,
        nivel: dados.nivel,
        semente: dados.semente,
        escala: dados.escala,
        escalaInstancia: dados.escalaInstancia,
        farda: dados.farda ?? 0,
        abrigado: !!dados.abrigado,
        origemX: dados.x,
        origemZ: dados.z,
      },
      fantasma: construtores.reservar(dados.chave),
      corpo,
      maos: guarda ? MAOS_GUARDA : dados.ferramenta,
      guarda,
      vida: guarda ? VIDA_GUARDA : VIDA_CIVIL,
      vidaMaxima: guarda ? VIDA_GUARDA : VIDA_CIVIL,
      barra: { chave: dados.chave, x: 0, y: 0, z: 0, altura: 0, vida: 0, maxima: 0 },
      estado: ESTADO.HOSTIL,
      depois: ESTADO.FUGIR,
      t: 0,
      u: 0,
      vidaTotal: 0,
      empurrao: 0,
      fugaX: 0,
      fugaZ: 0,
      espera: 0.6 + Math.random() * 0.8,
      lado: Math.random() < 0.5 ? 1 : -1,
      golpeFeito: false,
      encerrar: false,
      transicao: null,
      atributo: { progresso: 0, poseOrigem: 0, dissolve: 0, codigo: 0 },
      ator: { papel: PAPEL.COMBATE },
    };
    if (dados.apoio === APOIO.TRABALHO && dados.pose !== POSE.SENTINELA) {
      c.transicao = {
        ancora: { x: dados.x, y: dados.y, z: dados.z, guinada: dados.guinada },
        apoio: APOIO.TRABALHO,
        lado: 1,
        progresso: 0,
        poseOrigem: dados.pose,
        ferramentaOrigem: dados.ferramenta,
      };
      mudar(c, ESTADO.RECOMPOR);
    }
    lista.push(c);
    return c;
  }

  /** Tira do slot `p` (de `pessoasProximas`) um combatente novo, ou acha o que já existe. */
  function obter(p) {
    const existente = porChave(p.chave);
    if (existente) return existente;
    if (lista.length >= MAX_COMBATENTES) return null;
    if (p.papel === PAPEL.RETORNO) return doRetorno(p.chave);
    if (p.papel !== PAPEL.NPC) return null;
    const dados = construtores.dadosDoSlot(p.i);
    if (!dados || dados.chave !== p.chave) return null;
    return criar(dados);
  }

  /** Corpo voltando à rotina que levou um golpe: sai dos retornos e volta à luta de onde está. */
  function doRetorno(chave) {
    const estado = retornos.retomar(chave, true);
    if (!estado) return null;
    const corpo = estado.corpo;
    const c = criar({
      ...estado.pessoa,
      x: corpo.x,
      y: corpo.y,
      z: corpo.z,
      guinada: corpo.guinada,
      ferramenta: estado.ferramenta,
      apoio: APOIO.DE_PE,
    });
    Object.assign(c.corpo, corpo);
    return c;
  }

  function direcaoDe(c, de) {
    const dx = c.corpo.x - de.x;
    const dz = c.corpo.z - de.z;
    const d = Math.max(1e-3, Math.hypot(dx, dz));
    c.fugaX = dx / d;
    c.fugaZ = dz / d;
  }

  /** Guardas de rotina perto de (x, y, z) entram na luta. */
  function alertar(x, y, z) {
    construtores.pessoasProximas(x, y, z, RAIO_ALERTA, proximas);
    for (const p of proximas) {
      if (lista.length >= MAX_COMBATENTES) break;
      if (p.papel !== PAPEL.NPC || !p.farda) continue;
      if (p.apoio !== APOIO.DE_PE && p.apoio !== APOIO.TRABALHO) continue;
      const c = obter(p);
      if (c && c.guarda) {
        c.depois = ESTADO.HOSTIL;
        c.encerrar = false;
      }
    }
  }

  /** Golpe do jogador no slot `p`. Devolve "defendido", "acertou" ou null (não valeu). */
  function atingir(p, golpe, de) {
    const c = obter(p);
    if (!c) return null;
    if (c.estado === ESTADO.CAIDO || c.estado === ESTADO.LEVANTAR || c.estado === ESTADO.MORTO) return null;
    direcaoDe(c, de);
    if (c.guarda) c.depois = ESTADO.HOSTIL;
    alertar(c.corpo.x, c.corpo.y, c.corpo.z);
    if (c.estado === ESTADO.RECOMPOR) {
      c.vida -= golpe.dano;
      return "acertou";
    }
    const olhando = { x: c.corpo.x, z: c.corpo.z, guinada: c.corpo.guinada };
    const podeDefender = c.guarda && temEscudo(c.maos) && deFrente(olhando, de, 1.0);
    if (podeDefender && (c.estado === ESTADO.DEFESA || (c.estado === ESTADO.HOSTIL && Math.random() < CHANCE_DEFESA))) {
      mudar(c, ESTADO.DEFESA);
      return "defendido";
    }
    c.vida -= golpe.dano;
    c.empurrao = golpe.empurrao;
    if (c.vida <= 0 || (golpe.derruba && (!c.guarda || c.vida <= 2))) {
      mudar(c, ESTADO.CAIDO);
      c.corpo.guinada = Math.atan2(-c.fugaX, -c.fugaZ);
    } else {
      mudar(c, ESTADO.ATINGIDO);
      c.corpo.guinada = Math.atan2(-c.fugaX, -c.fugaZ);
    }
    return "acertou";
  }

  /** Todos os guardas param de lutar (o jogador caiu ou saiu). */
  function acalmar() {
    for (const c of lista) {
      c.depois = ESTADO.FUGIR;
      c.encerrar = true;
    }
  }

  function devolver(c) {
    lista.splice(lista.indexOf(c), 1);
    retornos.adicionar({
      pessoa: c.pessoa,
      fantasma: c.fantasma,
      corpo: { ...c.corpo },
      carga: false,
      ferramenta: c.maos,
      transicao: null,
    });
  }

  /** Larga no chão, em volta do corpo, a ferramenta da mão e o escudo. */
  function largarItens(c) {
    if (!itens) return;
    const corpo = c.corpo;
    const largarUm = (tipo, desvio) => {
      const g = corpo.guinada + desvio;
      itens.largar(tipo, corpo.x + Math.sin(g) * DISTANCIA_LARGAR_ITEM, corpo.y, corpo.z + Math.cos(g) * DISTANCIA_LARGAR_ITEM, g + Math.PI / 2);
    };
    const mao = ferramentaDaMao(c.maos);
    if (mao !== FERRAMENTA.NENHUMA) largarUm(mao, 0.6);
    if (temEscudo(c.maos)) largarUm(FERRAMENTA.ESCUDO, -0.6);
  }

  /** O corpo sumiu: os itens ficam no chão e a pessoa sai de vez da rotina. */
  function sumirMorto(c) {
    largarItens(c);
    mortos.add(c.pessoa.chave);
    lista.splice(lista.indexOf(c), 1);
  }

  function morto(chave) {
    if (mortos.has(chave)) return true;
    const c = porChave(chave);
    return !!c && c.vida <= 0;
  }

  /** Corpo devolvido no formato de `jogador.soltar()`, para o jogador assumir quem está lutando. */
  function retomar(chave) {
    const c = porChave(chave);
    if (!c || c.vida <= 0) return null;
    lista.splice(lista.indexOf(c), 1);
    let transicao = null;
    if (c.estado === ESTADO.RECOMPOR || c.estado === ESTADO.LEVANTAR) {
      transicao = { ...c.transicao, ancora: { ...c.transicao.ancora } };
    } else if (c.estado === ESTADO.CAIDO) {
      transicao = {
        ancora: { x: c.corpo.x, y: c.corpo.y, z: c.corpo.z, guinada: c.corpo.guinada },
        apoio: APOIO.CHAO,
        lado: 1,
        progresso: 0,
        poseOrigem: POSE.CAIDO,
        ferramentaOrigem: c.maos,
      };
    }
    return {
      pessoa: c.pessoa,
      fantasma: c.fantasma,
      corpo: { ...c.corpo },
      carga: false,
      ferramenta: c.maos,
      transicao,
    };
  }

  function concluirTransicao(c) {
    const t = c.transicao;
    const p = pontoDeAproximacao(t.ancora, t.apoio, c.pessoa.escalaInstancia, t.lado, {});
    posicionarCorpo(c.corpo, p.x, p.y, p.z, p.guinada);
    c.corpo.amplitude = 0;
    c.transicao = null;
  }

  function seguirAdiante(c) {
    if (c.encerrar && !c.guarda) {
      mudar(c, ESTADO.FUGIR);
      return;
    }
    if (c.encerrar || (c.guarda && c.vida <= 0)) {
      devolver(c);
      return;
    }
    mudar(c, c.guarda ? c.depois : ESTADO.FUGIR);
    if (c.estado === ESTADO.FUGIR && jogador) direcaoDe(c, jogador.posicao);
  }

  function atualizarUm(c, dt) {
    c.t += dt;
    c.vidaTotal += dt;
    const corpo = c.corpo;
    const alvo = jogador && jogador.ativo ? jogador.posicao : null;
    const parar = () => moverCorpo(corpo, dt, 0, 0, 0, passada(c), corpo.guinada);

    switch (c.estado) {
      case ESTADO.RECOMPOR: {
        const t = c.transicao;
        t.progresso = Math.min(1, t.progresso + dt / coreografia(t.apoio).duracao);
        if (t.progresso >= 1) {
          concluirTransicao(c);
          if (c.vida <= 0) mudar(c, ESTADO.CAIDO);
          else seguirAdiante(c);
        }
        break;
      }
      case ESTADO.ATINGIDO:
        c.u = Math.min(1, c.t / DURACAO_ATINGIDO);
        moverCorpo(corpo, dt, c.fugaX, c.fugaZ, c.empurrao * (1 - c.u), passada(c), corpo.guinada);
        if (c.u >= 1) seguirAdiante(c);
        break;
      case ESTADO.CAIDO:
        c.u = Math.min(1, c.t / DURACAO_QUEDA);
        if (c.t < 0.35) moverCorpo(corpo, dt, c.fugaX, c.fugaZ, c.empurrao * (1 - c.t / 0.35), passada(c), corpo.guinada);
        else parar();
        if (c.vida <= 0 && c.t > DURACAO_QUEDA + TEMPO_NO_CHAO) {
          mudar(c, ESTADO.MORTO);
        } else if (c.t > DURACAO_QUEDA + TEMPO_NO_CHAO) {
          c.transicao = {
            ancora: { x: corpo.x, y: corpo.y, z: corpo.z, guinada: corpo.guinada },
            apoio: APOIO.CHAO,
            lado: 1,
            progresso: 0,
            poseOrigem: POSE.CAIDO,
            ferramentaOrigem: c.maos,
          };
          mudar(c, ESTADO.LEVANTAR);
        }
        break;
      case ESTADO.LEVANTAR: {
        const t = c.transicao;
        t.progresso = Math.min(1, t.progresso + dt / coreografia(APOIO.CHAO).duracao);
        if (t.progresso >= 1) {
          concluirTransicao(c);
          seguirAdiante(c);
        }
        break;
      }
      case ESTADO.MORTO:
        c.u = Math.min(1, c.t / DURACAO_SUMIR_MORTO);
        parar();
        if (c.u >= 1) sumirMorto(c);
        break;
      case ESTADO.FUGIR:
        moverCorpo(corpo, dt, c.fugaX, c.fugaZ, VELOCIDADE_FUGA, passada(c));
        if (c.t > DURACAO_FUGA) devolver(c);
        break;
      case ESTADO.HOSTIL: {
        if (!alvo || c.encerrar) {
          devolver(c);
          break;
        }
        const dx = alvo.x - corpo.x;
        const dz = alvo.z - corpo.z;
        const d = Math.hypot(dx, dz);
        if (d > DISTANCIA_DESISTE || Math.abs(alvo.y - corpo.y) > 6 || c.vidaTotal > TEMPO_MAXIMO_LUTA) {
          devolver(c);
          break;
        }
        const nx = dx / Math.max(1e-3, d);
        const nz = dz / Math.max(1e-3, d);
        const olhar = Math.atan2(dx, dz);
        c.espera -= dt;
        if (d > ALCANCE_GUARDA - 0.2) {
          const vel = d > 5 ? VELOCIDADE_APROXIMAR * 1.3 : VELOCIDADE_APROXIMAR;
          moverCorpo(corpo, dt, nx, nz, vel, passada(c), olhar);
        } else if (d < 1.1) {
          moverCorpo(corpo, dt, -nx, -nz, VELOCIDADE_RODEAR, passada(c), olhar);
        } else {
          if (Math.random() < dt * 0.3) c.lado = -c.lado;
          moverCorpo(corpo, dt, -nz * c.lado, nx * c.lado, VELOCIDADE_RODEAR, passada(c), olhar);
          if (c.espera <= 0) {
            c.golpeFeito = false;
            mudar(c, ESTADO.GOLPE);
          }
        }
        break;
      }
      case ESTADO.GOLPE: {
        c.u = Math.min(1, c.t / DURACAO_GOLPE_GUARDA);
        const olhar = alvo ? Math.atan2(alvo.x - corpo.x, alvo.z - corpo.z) : corpo.guinada;
        moverCorpo(corpo, dt, 0, 0, 0, passada(c), c.u < 0.3 ? olhar : corpo.guinada);
        const golpe = golpeDaFerramenta(c.maos);
        if (!c.golpeFeito && c.u >= golpe.impacto) {
          c.golpeFeito = true;
          origemGolpe.x = corpo.x;
          origemGolpe.y = corpo.y;
          origemGolpe.z = corpo.z;
          origemGolpe.guinada = corpo.guinada;
          const alcance = { ...golpe, alcance: ALCANCE_GUARDA + 0.3, dano: DANO_GUARDA };
          if (alvo && acertaCone(origemGolpe, alvo, alcance)) {
            const r = jogador.receberGolpe(alcance, origemGolpe);
            if (r === "defendido") {
              c.empurrao = 1.5;
              direcaoDe(c, alvo);
              mudar(c, ESTADO.ATINGIDO);
              c.t = DURACAO_ATINGIDO * 0.4;
              break;
            }
          }
        }
        if (c.u >= 1) {
          c.espera = 1.1 + Math.random() * 1.6;
          mudar(c, ESTADO.HOSTIL);
        }
        break;
      }
      case ESTADO.DEFESA: {
        const olhar = alvo ? Math.atan2(alvo.x - corpo.x, alvo.z - corpo.z) : corpo.guinada;
        moverCorpo(corpo, dt, 0, 0, 0, passada(c), olhar);
        if (c.t > DURACAO_DEFESA) {
          c.espera = Math.min(c.espera, 0.35);
          mudar(c, ESTADO.HOSTIL);
        }
        break;
      }
      default:
        break;
    }
  }

  function atualizar(dt) {
    if (jogador && !jogador.ativo) acalmar();
    for (const c of [...lista]) atualizarUm(c, dt);
  }

  const POSE_DO_ESTADO = {
    [ESTADO.ATINGIDO]: POSE.ATINGIDO,
    [ESTADO.CAIDO]: POSE.CAIDO,
    [ESTADO.MORTO]: POSE.CAIDO,
    [ESTADO.HOSTIL]: POSE.GUARDA,
    [ESTADO.GOLPE]: POSE.GOLPE,
    [ESTADO.DEFESA]: POSE.DEFESA,
    [ESTADO.FUGIR]: POSE.ANDAR,
  };

  function montarAtor(c) {
    const a = c.ator;
    const p = c.pessoa;
    a.chave = p.chave;
    a.categoria = p.categoria;
    a.nivel = p.nivel;
    a.escala = p.escala;
    a.semente = p.semente;
    a.farda = p.farda;
    a.carga = false;
    a.abrigado = false;
    a.ferramenta = c.maos;
    a.tocha = ferramentaDaMao(c.maos) === FERRAMENTA.TOCHA;
    const at = c.atributo;
    at.dissolve = 0;
    const t = c.transicao;
    if (t && (c.estado === ESTADO.RECOMPOR || c.estado === ESTADO.LEVANTAR)) {
      a.x = t.ancora.x;
      a.y = t.ancora.y;
      a.z = t.ancora.z;
      a.guinada = t.ancora.guinada;
      a.fasePasso = 0;
      a.amplitude = 0;
      a.pose = POSE.TRANSICAO;
      at.progresso = t.progresso;
      at.poseOrigem = t.poseOrigem;
      at.codigo = codigoCoreografia(t.apoio, t.lado);
    } else {
      const corpo = c.corpo;
      a.x = corpo.x;
      a.y = corpo.yVisual;
      a.z = corpo.z;
      a.guinada = corpo.guinada;
      a.fasePasso = corpo.fasePasso;
      a.amplitude = corpo.amplitude;
      a.pose = POSE_DO_ESTADO[c.estado] ?? POSE.ANDAR;
      if (c.estado === ESTADO.GOLPE) at.progresso = Math.min(c.u, 0.999);
      else if (c.estado === ESTADO.ATINGIDO || c.estado === ESTADO.CAIDO) at.progresso = c.u;
      else if (c.estado === ESTADO.MORTO) at.progresso = 1;
      else at.progresso = 0;
      if (c.estado === ESTADO.MORTO) at.dissolve = c.u;
      at.poseOrigem = 0;
      at.codigo = 0;
    }
    a.transicao = at;
    return a;
  }

  /** Corpos para `construtores.definirAtores`, depois do jogador e dos retornos. */
  function atores(saida) {
    for (const c of lista) saida.push(montarAtor(c));
    return saida;
  }

  /** Corpos dos combatentes (para carregar o cenário em volta deles). */
  function corpos(saida) {
    for (const c of lista) saida.push(c.corpo);
    return saida;
  }

  function lutandoComJogador(c) {
    if (c.encerrar) return false;
    if (c.estado === ESTADO.HOSTIL || c.estado === ESTADO.GOLPE || c.estado === ESTADO.DEFESA) return true;
    return c.guarda && c.depois === ESTADO.HOSTIL;
  }

  /** Quem mostra barra de vida: ferido perto do jogador ou lutando com ele. */
  function barrasDeVida(saida) {
    saida.length = 0;
    if (!jogador || !jogador.ativo) return saida;
    const alvo = jogador.posicao;
    const limite = DISTANCIA_BARRA * DISTANCIA_BARRA;
    for (const c of lista) {
      if (c.vida <= 0) continue;
      const ferido = c.vida < c.vidaMaxima;
      const dx = c.corpo.x - alvo.x;
      const dz = c.corpo.z - alvo.z;
      const perto = dx * dx + dz * dz < limite && Math.abs(c.corpo.y - alvo.y) < 6;
      if (!lutandoComJogador(c) && !(ferido && perto)) continue;
      const t = c.transicao;
      const emCoreografia = t && (c.estado === ESTADO.RECOMPOR || c.estado === ESTADO.LEVANTAR);
      const b = c.barra;
      b.x = emCoreografia ? t.ancora.x : c.corpo.x;
      b.y = emCoreografia ? t.ancora.y : c.corpo.yVisual;
      b.z = emCoreografia ? t.ancora.z : c.corpo.z;
      b.altura = ALTURA_PESSOA * c.pessoa.escala;
      b.vida = Math.max(0, c.vida);
      b.maxima = c.vidaMaxima;
      saida.push(b);
    }
    return saida;
  }

  return { ligarJogador, atingir, alertar, acalmar, retomar, atualizar, atores, corpos, porChave, barrasDeVida, morto };
}
