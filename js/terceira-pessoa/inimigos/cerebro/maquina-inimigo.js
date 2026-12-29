/**
 * Cérebro de uma inimiga (sem Three.js): máquina de estados que lê a percepção, o papel no
 * esquadrão e consultas táticas (servicos) e devolve uma intenção para o corpo executar.
 *
 * Fora de combate: posto ⇄ patrulha → suspeita → investigar → retornar.
 * Combate (subestados): reagindo → buscarCobertura → abrigada ⇄ espiando, aberto (sem cobertura:
 * estrafa atirando), flanquear (papel do esquadrão), cacar (perdeu de vista: vai atrás com
 * cuidado), recuar (jogador perto demais). Perdeu de vez → procurar → retornar.
 *
 * @typedef {{
 *   estado: string, subestado: string,
 *   mover: boolean, destino: { x: number, z: number }, correr: boolean,
 *   mirar: boolean, olhar: { x: number, y: number, z: number } | null,
 *   querAtirar: boolean, alvoTiro: "jogador" | "conhecida",
 *   alerta: "calma" | "suspeita" | "combate",
 *   agachar: boolean,
 * }} Intencao
 *   agachar: atrás de cobertura baixa (chegando e abrigada); espiando, levanta para atirar
 *
 * @typedef {{
 *   escolherCobertura: (ameacaX: number, ameacaZ: number, faixa: [number, number]) => object | null,
 *   escolherFlanco: (ameacaX: number, ameacaZ: number) => object | null,
 *   coberturaProtege: (ponto: object, ameacaX: number, ameacaZ: number) => boolean,
 *   pontoDeEspiar: (ponto: object, ameacaX: number, ameacaZ: number, saida: { x: number, z: number }) => boolean,
 *   soltarCobertura: () => void,
 *   pontoProximo: (x: number, z: number, raio: number, saida: { x: number, z: number }) => boolean,
 * }} ServicosTaticos
 */

export const CEREBRO = {
  /** Tempo de reação ao avistar (s), antes da dificuldade. */
  reacao: [0.35, 0.6],
  /** Faixas de distância (m) da cobertura por papel. */
  faixa: { frente: [7, 22], pressao: [4, 12], flanco: [5, 16] },
  /** Quanto fica abrigada antes de espiar (s) e quanto espia. */
  abrigada: [0.6, 1.5],
  espiando: [1.6, 3],
  /** Vida baixa (fração): fica mais tempo abrigada e espia menos. */
  vidaBaixa: 0.35,
  /** Sem ver o jogador por isso (s) em combate: vai caçar a última posição. */
  cacarApos: 3,
  /** Atira na última posição conhecida (supressão) até essa idade (s). */
  suprimirAte: 1.4,
  /** Perto demais (m): recua. */
  recuarAbaixoDe: 3.2,
  /** Estrafe em campo aberto: troca de lado a cada (s) e amplitude (m). */
  estrafe: { troca: [0.9, 1.8], amplitude: 2.2 },
  /** Investigar: olha em volta ao chegar (s). Procurar: quantos pontos varre e raio. */
  olharEmVolta: 3,
  procurar: { pontos: 3, raio: 6, espera: [1.2, 2.2] },
  /** Suspeita: sem subir em tanto tempo, desiste; com consciência alta, vai investigar. */
  suspeita: { desistir: 4, investigarAcima: 0.6, investigarApos: 2.2 },
  /** Chegou ao destino a menos disso (m). */
  chegada: 0.6,
  /** Indo para cobertura baixa, agacha a menos disso (m) dela. */
  agacharAntes: 2,
};

/**
 * @param {{
 *   posto: { x: number, z: number, rumo: number },
 *   rota?: { x: number, z: number, espera: number }[] | null,
 *   dificuldade: import("../dificuldade-inimigos.js").Dificuldade,
 *   sorteio: () => number,
 * }} opcoes
 */
export function criarMaquinaInimigo({ posto, rota = null, dificuldade, sorteio }, c = CEREBRO) {
  /** @type {Intencao} */
  const intencao = {
    estado: "posto",
    subestado: "",
    mover: false,
    destino: { x: posto.x, z: posto.z },
    correr: false,
    mirar: false,
    olhar: null,
    querAtirar: false,
    alvoTiro: "jogador",
    alerta: "calma",
    agachar: false,
  };
  const olhar = { x: 0, y: 0, z: 0 };
  const espiar = { x: 0, z: 0 };
  const ponto = { x: 0, z: 0 };
  let estado = rota?.length ? "patrulha" : "posto";
  let sub = "";
  let tempo = 0;
  let limite = 0;
  let indiceRota = 0;
  let cobertura = null;
  let ladoEstrafe = 1;
  let varridos = 0;
  let voltandoDeCombate = false;

  const entre = ([a, b]) => a + (b - a) * sorteio();

  function mudar(novo, novoSub = "") {
    if (estado === "combate" && novo !== "combate") voltandoDeCombate = true;
    if (novo !== "combate" && cobertura) soltar();
    estado = novo;
    sub = novoSub;
    tempo = 0;
  }

  function mudarSub(novo) {
    sub = novo;
    tempo = 0;
  }

  function soltar() {
    cobertura = null;
    servicos?.soltarCobertura();
  }

  /** @type {ServicosTaticos | null} */
  let servicos = null;

  function parar() {
    intencao.mover = false;
    intencao.correr = false;
  }

  function irPara(x, z, correr) {
    intencao.mover = true;
    intencao.destino.x = x;
    intencao.destino.z = z;
    intencao.correr = correr;
  }

  function olharPara(x, y, z) {
    olhar.x = x;
    olhar.y = y;
    olhar.z = z;
    intencao.olhar = olhar;
  }

  function perto(eu, x, z, raio = c.chegada) {
    return (eu.x - x) ** 2 + (eu.z - z) ** 2 < raio * raio;
  }

  /* ---------------- fora de combate ---------------- */

  function atualizarPosto(eu) {
    if (!perto(eu, posto.x, posto.z, 1.2)) irPara(posto.x, posto.z, false);
    else {
      parar();
      // Olha devagar para os lados em volta do rumo do posto.
      const varrer = posto.rumo + Math.sin(tempo * 0.35) * 0.7;
      olharPara(eu.x + Math.sin(varrer) * 10, 1.5, eu.z + Math.cos(varrer) * 10);
    }
  }

  function atualizarPatrulha(eu) {
    const alvo = rota[indiceRota];
    if (sub === "esperando") {
      parar();
      if (tempo > alvo.espera) {
        indiceRota = (indiceRota + 1) % rota.length;
        mudarSub("");
      }
      return;
    }
    if (perto(eu, alvo.x, alvo.z)) mudarSub("esperando");
    else irPara(alvo.x, alvo.z, false);
  }

  function pontoDeInteresse(percepcao) {
    if (percepcao.conhecida.valida && percepcao.conhecida.idade < 8) return percepcao.conhecida;
    if (percepcao.som.valido) return percepcao.som;
    return null;
  }

  function atualizarSuspeita(eu, percepcao) {
    parar();
    const p = pontoDeInteresse(percepcao);
    if (p) olharPara(p.x, 1.3, p.z);
    if (percepcao.consciencia >= c.suspeita.investigarAcima || (tempo > c.suspeita.investigarApos && p)) {
      mudar("investigar");
      return;
    }
    if (tempo > c.suspeita.desistir && !percepcao.suspeita) mudar("retornar");
  }

  function atualizarInvestigar(eu, percepcao) {
    const p = pontoDeInteresse(percepcao);
    if (sub === "") {
      if (!p) {
        mudar("retornar");
        return;
      }
      ponto.x = p.x;
      ponto.z = p.z;
      mudarSub("indo");
    }
    if (sub === "indo") {
      olharPara(ponto.x, 1.3, ponto.z);
      if (perto(eu, ponto.x, ponto.z, 1.5) || eu.semCaminho) mudarSub("olhando");
      else irPara(ponto.x, ponto.z, false);
      return;
    }
    parar();
    const giro = tempo * 1.4;
    olharPara(eu.x + Math.sin(giro) * 8, 1.4, eu.z + Math.cos(giro) * 8);
    if (tempo > c.olharEmVolta) mudar("retornar");
  }

  function atualizarProcurar(eu, percepcao) {
    const k = percepcao.conhecida;
    if (sub === "") {
      ponto.x = k.valida ? k.x : eu.x;
      ponto.z = k.valida ? k.z : eu.z;
      varridos = 0;
      mudarSub("indo");
    }
    if (sub === "indo") {
      intencao.mirar = true;
      olharPara(ponto.x, 1.3, ponto.z);
      if (perto(eu, ponto.x, ponto.z, 1.2) || eu.semCaminho) {
        limite = entre(c.procurar.espera);
        mudarSub("varrendo");
      } else irPara(ponto.x, ponto.z, false);
      return;
    }
    parar();
    intencao.mirar = true;
    const giro = tempo * 1.8 + varridos;
    olharPara(eu.x + Math.sin(giro) * 8, 1.4, eu.z + Math.cos(giro) * 8);
    if (tempo < limite) return;
    varridos += 1;
    if (varridos >= c.procurar.pontos || !servicos.pontoProximo(eu.x, eu.z, c.procurar.raio, ponto)) {
      mudar("retornar");
      return;
    }
    sub = "indo";
    tempo = 0;
  }

  function atualizarRetornar(eu) {
    const alvo = rota?.length ? rota[indiceRota] : posto;
    if (perto(eu, alvo.x, alvo.z, 1.2)) {
      mudar(rota?.length ? "patrulha" : "posto");
      voltandoDeCombate = false;
      return;
    }
    irPara(alvo.x, alvo.z, false);
  }

  /* ---------------- combate ---------------- */

  function ameaca(percepcao, jogador) {
    return percepcao.vendo ? jogador : percepcao.conhecida;
  }

  function podeAtirar(percepcao, esquadrao) {
    if (!esquadrao.temFicha) return false;
    if (percepcao.vendo) {
      intencao.alvoTiro = "jogador";
      return true;
    }
    if (percepcao.conhecida.valida && percepcao.conhecida.idade < c.suprimirAte) {
      intencao.alvoTiro = "conhecida";
      return true;
    }
    return false;
  }

  function procurarCobertura(eu, alvo, papel) {
    const nova = servicos.escolherCobertura(alvo.x, alvo.z, c.faixa[papel] ?? c.faixa.frente);
    if (nova) {
      cobertura = nova;
      mudarSub("buscarCobertura");
    } else {
      cobertura = null;
      limite = entre(c.estrafe.troca);
      mudarSub("aberto");
    }
  }

  function atualizarCombate(dt, eu, percepcao, esquadrao, jogador) {
    intencao.alerta = "combate";
    const alvo = ameaca(percepcao, jogador);
    olharPara(alvo.x, (alvo.y ?? 0) + 1.2, alvo.z);
    const distancia = Math.hypot(alvo.x - eu.x, alvo.z - eu.z);
    const fatorVida = eu.vida < c.vidaBaixa ? 1.6 : 1;

    if (sub === "reagindo") {
      parar();
      intencao.mirar = true;
      if (tempo >= limite) procurarCobertura(eu, alvo, esquadrao.papel);
      return;
    }

    // Perto demais: recua (prioridade sobre o resto).
    if (percepcao.vendo && distancia < c.recuarAbaixoDe && sub !== "recuar") {
      if (cobertura) soltar();
      mudarSub("recuar");
    }
    if (sub === "recuar") {
      const dx = eu.x - alvo.x;
      const dz = eu.z - alvo.z;
      const n = Math.hypot(dx, dz) || 1;
      irPara(eu.x + (dx / n) * 3, eu.z + (dz / n) * 3, false);
      intencao.mirar = true;
      intencao.querAtirar = podeAtirar(percepcao, esquadrao);
      if (distancia > c.recuarAbaixoDe + 2.5 || tempo > 2.5 || eu.semCaminho) procurarCobertura(eu, alvo, esquadrao.papel);
      return;
    }

    // Papel de flanco dado pelo esquadrão: sai da cobertura e contorna.
    if (esquadrao.papel === "flanco" && sub !== "flanquear" && sub !== "espiando" && esquadrao.flancoNovo) {
      const destino = servicos.escolherFlanco(alvo.x, alvo.z);
      if (destino) {
        cobertura = destino;
        mudarSub("flanquear");
      }
    }

    // Perdeu de vista há tempo: vai atrás (com a arma em pé).
    if (!percepcao.vendo && percepcao.tempoSemVer > c.cacarApos * fatorVida && sub !== "cacar" && sub !== "flanquear") {
      if (cobertura) soltar();
      mudarSub("cacar");
    }

    switch (sub) {
      case "buscarCobertura":
      case "flanquear": {
        if (!cobertura) {
          procurarCobertura(eu, alvo, esquadrao.papel);
          return;
        }
        const chegando = perto(eu, cobertura.x, cobertura.z, 2.2);
        irPara(cobertura.x, cobertura.z, !chegando);
        intencao.mirar = chegando;
        intencao.querAtirar = chegando && podeAtirar(percepcao, esquadrao);
        intencao.agachar = sub === "buscarCobertura" && cobertura.alta === false && perto(eu, cobertura.x, cobertura.z, c.agacharAntes);
        if (perto(eu, cobertura.x, cobertura.z)) {
          limite = entre(c.abrigada) * fatorVida;
          mudarSub("abrigada");
        } else if (eu.semCaminho || tempo > 9) {
          soltar();
          procurarCobertura(eu, alvo, esquadrao.papel);
        }
        return;
      }
      case "abrigada": {
        irPara(cobertura.x, cobertura.z, false);
        if (perto(eu, cobertura.x, cobertura.z, 0.35)) parar();
        intencao.mirar = !cobertura.alta;
        intencao.agachar = cobertura.alta === false;
        if (!servicos.coberturaProtege(cobertura, alvo.x, alvo.z)) {
          soltar();
          procurarCobertura(eu, alvo, esquadrao.papel);
          return;
        }
        if (tempo >= limite && esquadrao.temFicha) {
          if (!servicos.pontoDeEspiar(cobertura, alvo.x, alvo.z, espiar)) {
            espiar.x = cobertura.x;
            espiar.z = cobertura.z;
          }
          limite = entre(c.espiando) / fatorVida;
          mudarSub("espiando");
        }
        return;
      }
      case "espiando": {
        if (perto(eu, espiar.x, espiar.z, 0.3)) parar();
        else irPara(espiar.x, espiar.z, false);
        intencao.mirar = true;
        intencao.querAtirar = podeAtirar(percepcao, esquadrao);
        if (eu.atingida || tempo >= limite || !esquadrao.temFicha) {
          limite = entre(c.abrigada) * fatorVida;
          mudarSub(cobertura ? "abrigada" : "aberto");
        }
        return;
      }
      case "aberto": {
        // Estrafa de lado em volta do lugar onde está, atirando; tenta cobertura de tempos em tempos.
        if (tempo >= limite) {
          ladoEstrafe = -ladoEstrafe;
          limite = tempo + entre(c.estrafe.troca);
          if (sorteio() < 0.5) {
            procurarCobertura(eu, alvo, esquadrao.papel);
            if (sub !== "aberto") return;
          }
        }
        const dx = alvo.x - eu.x;
        const dz = alvo.z - eu.z;
        const n = Math.hypot(dx, dz) || 1;
        let fx = -dz / n;
        let fz = dx / n;
        const desejada = c.faixa[esquadrao.papel] ?? c.faixa.frente;
        const aproximar = distancia > desejada[1] ? 0.8 : distancia < desejada[0] ? -0.8 : 0;
        fx = fx * ladoEstrafe + (dx / n) * aproximar;
        fz = fz * ladoEstrafe + (dz / n) * aproximar;
        irPara(eu.x + fx * c.estrafe.amplitude, eu.z + fz * c.estrafe.amplitude, false);
        intencao.mirar = true;
        intencao.querAtirar = podeAtirar(percepcao, esquadrao);
        return;
      }
      case "cacar": {
        const k = percepcao.conhecida;
        intencao.mirar = true;
        intencao.querAtirar = podeAtirar(percepcao, esquadrao);
        if (percepcao.vendo) {
          procurarCobertura(eu, alvo, esquadrao.papel);
          return;
        }
        if (perto(eu, k.x, k.z, 2) || eu.semCaminho) {
          parar();
          return;
        }
        irPara(k.x, k.z, false);
        return;
      }
      default:
        procurarCobertura(eu, alvo, esquadrao.papel);
    }
  }

  /**
   * @param {number} dt
   * @param {{
   *   eu: { x: number, z: number, vida: number, atingida: boolean, semCaminho: boolean },
   *   percepcao: ReturnType<typeof import("./percepcao.js").criarPercepcao>,
   *   esquadrao: { papel: "frente" | "flanco" | "pressao", temFicha: boolean, flancoNovo: boolean },
   *   jogador: { x: number, y: number, z: number },
   *   servicos: ServicosTaticos,
   * }} ctx
   * @returns {Intencao}
   */
  function atualizar(dt, ctx) {
    servicos = ctx.servicos;
    const { eu, percepcao, esquadrao, jogador } = ctx;
    tempo += dt;
    intencao.olhar = null;
    intencao.mirar = false;
    intencao.querAtirar = false;
    intencao.agachar = false;
    intencao.alerta = percepcao.suspeita || voltandoDeCombate ? "suspeita" : "calma";

    if (estado !== "combate" && percepcao.avistado) {
      mudar("combate", "reagindo");
      limite = entre(c.reacao) * dificuldade.reacao;
    } else if (estado === "combate" && !percepcao.avistado) {
      mudar("procurar");
    } else if ((estado === "posto" || estado === "patrulha" || estado === "retornar") && percepcao.suspeita) {
      mudar(percepcao.eventos.ouviu && percepcao.consciencia >= c.suspeita.investigarAcima ? "investigar" : "suspeita");
    }

    switch (estado) {
      case "posto":
        atualizarPosto(eu);
        break;
      case "patrulha":
        atualizarPatrulha(eu);
        break;
      case "suspeita":
        atualizarSuspeita(eu, percepcao);
        break;
      case "investigar":
        atualizarInvestigar(eu, percepcao);
        break;
      case "procurar":
        intencao.alerta = "suspeita";
        atualizarProcurar(eu, percepcao);
        break;
      case "retornar":
        atualizarRetornar(eu);
        break;
      case "combate":
        atualizarCombate(dt, eu, percepcao, esquadrao, jogador);
        break;
    }
    intencao.estado = estado;
    intencao.subestado = sub;
    return intencao;
  }

  return {
    atualizar,
    intencao,
    get estado() {
      return estado;
    },
    get subestado() {
      return sub;
    },
    get cobertura() {
      return cobertura;
    },
    get espiar() {
      return espiar;
    },
    /** Entra direto em combate (desligada que acabou de levantar: vai atrás do jogador). */
    forcarCombate(subestado = "cacar") {
      mudar("combate", subestado);
      voltandoDeCombate = false;
    },
    reiniciar() {
      cobertura = null;
      estado = rota?.length ? "patrulha" : "posto";
      sub = "";
      tempo = 0;
      indiceRota = 0;
      voltandoDeCombate = false;
    },
  };
}
