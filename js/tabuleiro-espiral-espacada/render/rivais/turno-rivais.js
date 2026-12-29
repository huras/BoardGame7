/**
 * Turno dos rivais, um de cada vez, depois do fim do turno do jogador:
 * dado de movimento → IA escolhe o destino → salta casa a casa → no tile,
 * encontra a carta que está lá ou compra uma → luta automática com golpe →
 * level up → acampa. Rival na névoa (ou modo rápido) resolve sem câmera.
 * "Pular" (ou Esc) liga o modo rápido até o fim da rodada.
 */

import { suavizar } from "../../../vitrine-tabuleiro/nucleo/animador.js";
import {
  aplicarDesfechoLuta,
  aplicarNivel,
  podeSubirNivel,
  resolverCombate,
} from "../../dados/combate.js";
import { LIMITE_OBJETOS, ehObjeto, strEfetiva } from "../../dados/objetos.js";
import { PARAMETROS as P } from "../../dados/parametros.js";
import {
  acordarDoDesmaio,
  cartaParaRival,
  verificarDesmaio,
} from "../../dados/rivais.js";
import { acampar, formatarComida } from "../../dados/sobrevivencia.js";
import { ehPlanicie } from "../../dados/tipos-tile.js";
import { escolherAtributoRival, escolherDestinoRival } from "../../nucleo/ia-rival.js";
import { rolarMovimento, rotasComQuique } from "../../nucleo/movimento.js";
import {
  criarEncontroNoTabuleiro,
  reproduzirGolpeDerrota,
  reproduzirGolpeVitoria,
} from "../deck-cartas/index.js";

/** Altura do salto entre casas (mesma do peão). */
const ALTURA_SALTO = 0.22;
/** Pausas da cinemática (ms). */
const PAUSA_DADO_MS = 650;
const PAUSA_CARTA_MS = 550;

/** @typedef {import("../../dados/rivais.js").Rival} Rival */

/**
 * @param {{
 *   palco: { cena: object, camera: object, controles: object, pedirQuadro: () => void },
 *   canvas: HTMLCanvasElement,
 *   raizUi: HTMLElement,
 *   animador: { iniciar: (o: object) => Promise<void> },
 *   residuos: ReturnType<typeof import("../deck-cartas/cartas-residuais.js").criarCartasResiduais>,
 *   pecasRivais: ReturnType<typeof import("./pecas-rivais.js").criarPecasRivais>,
 *   combateHud: { enfrentar: Function },
 *   obterMapa: () => { casas: object[] },
 *   obterGrafo: () => { vizinhos: number[][] },
 *   casaDoJogador: () => number | null,
 *   casaRevelada: (idCasa: number) => boolean,
 *   reduzirMovimento: () => boolean,
 *   anunciar: (texto: string) => void,
 *   definirStatus: (texto: string) => void,
 *   definirDado: (texto: string) => void,
 *   focarCasa: (casa: object) => Promise<void>,
 *   aproximarEncontro: (casa: object, peca: object) => Promise<void>,
 *   afastarEncontro: (casa: object, peca: object) => Promise<void>,
 *   voltarAoJogador: () => Promise<void>,
 *   vincularFundo: (carta: object, casa: object) => object,
 *   pontoNaVaga: (casa: object, quem: "jogador" | "rival") => { x: number, y: number, z: number, plano: string },
 *   definirEncontroAtivo: (encontro: object | null) => void,
 *   aoMudar: () => void,
 * }} deps
 */
export function criarTurnoRivais(deps) {
  const {
    palco,
    canvas,
    raizUi,
    animador,
    residuos,
    pecasRivais,
    combateHud,
    obterMapa,
    obterGrafo,
    casaDoJogador,
    casaRevelada,
    reduzirMovimento,
    anunciar,
    definirStatus,
    definirDado,
  } = deps;

  let rapido = false;
  let emCurso = false;

  const btnPular = document.createElement("button");
  btnPular.type = "button";
  btnPular.className = "pre-encontro__botao turno-rivais__pular";
  btnPular.textContent = "Pular";
  btnPular.title = "Pular as animações dos rivais (Esc)";
  btnPular.setAttribute("aria-keyshortcuts", "Escape");
  btnPular.hidden = true;
  raizUi.appendChild(btnPular);

  function pular() {
    if (!emCurso || rapido) return;
    rapido = true;
    btnPular.hidden = true;
    anunciar("Turno dos rivais acelerado.");
  }
  btnPular.addEventListener("click", pular);
  document.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape" && emCurso) pular();
  });

  /** @param {number} ms */
  function pausa(ms) {
    return rapido ? Promise.resolve() : new Promise((r) => setTimeout(r, ms));
  }

  /**
   * Salta o peão do rival casa a casa (mesmo arco do peão do jogador).
   * @param {Awaited<ReturnType<typeof import("../peao.js").criarPeao>>} peao
   * @param {object[]} casas
   */
  async function saltar(peao, casas) {
    const fim = deps.pontoNaVaga(casas[casas.length - 1], "rival");
    for (let i = 1; i < casas.length; i += 1) {
      const de = i === 1 ? peao.obterPos() : casas[i - 1].mundo;
      const para = i === casas.length - 1 ? fim : casas[i].mundo;
      await animador.iniciar({
        duracao: P.movimentoMsPorCasa,
        easing: suavizar.entradaSaidaCubica,
        aoQuadro: (e) => {
          peao.definirPosicao({
            x: de.x + (para.x - de.x) * e,
            y: Math.sin(e * Math.PI) * ALTURA_SALTO,
            z: de.z + (para.z - de.z) * e,
            plano: "xz",
          });
          palco.pedirQuadro();
        },
      });
    }
  }

  /**
   * Casas bloqueadas para parar: outros rivais e o jogador.
   * @param {Rival} rival
   */
  function casasBloqueadas(rival) {
    const bloqueadas = new Set();
    for (const outro of pecasRivais.listar()) {
      if (outro !== rival) bloqueadas.add(outro.idCasa);
    }
    const idJogador = casaDoJogador();
    if (idJogador != null) bloqueadas.add(idJogador);
    return bloqueadas;
  }

  /**
   * Rival encontra a carta do tile (ou compra uma) e resolve.
   * @param {Rival} rival
   * @param {object} casa
   * @param {boolean} cinematico
   */
  async function resolverTile(rival, casa, cinematico) {
    const item = pecasRivais.obter(casa.id);
    if (!item) return;
    const reencontro = residuos.tem(casa.id);
    const carta = residuos.obterCarta(casa.id) ?? deps.vincularFundo(cartaParaRival(casa), casa);

    if (cinematico) {
      await deps.aproximarEncontro(casa, item.peao);
      if (reencontro) residuos.definirVisivel(casa.id, false);
      const encontro = criarEncontroNoTabuleiro({
        cena: palco.cena,
        camera: palco.camera,
        canvas,
        casa,
        carta,
        pedirQuadro: palco.pedirQuadro,
        controles: palco.controles,
        reduzirMovimento: reduzirMovimento(),
        pularBaralho: reencontro,
        automatico: true,
      });
      deps.definirEncontroAtivo(encontro);
      try {
        await encontro.executar();
        await pausa(PAUSA_CARTA_MS);
      } finally {
        encontro.destruir();
        deps.definirEncontroAtivo(null);
      }
    }

    if (ehObjeto(carta)) {
      const objetos = rival.objetos;
      if (objetos.length < LIMITE_OBJETOS) {
        objetos.push(carta);
        residuos.remover(casa.id);
        anunciar(`${rival.nome} pegou ${carta.nome ?? "um objeto"}.`);
      } else {
        if (reencontro) residuos.definirVisivel(casa.id, true);
        else await residuos.deixarNoTile(casa, carta);
        anunciar(`${rival.nome} deixou ${carta.nome ?? "o objeto"} no tile.`);
      }
    } else {
      const luta = cinematico && !rapido
        ? await combateHud.enfrentar(casa, rival, carta, { automatico: true, papel: "Rival" })
        : resolverCombate({ ...rival, str: strEfetiva(rival) }, carta);
      const efeitos = aplicarDesfechoLuta(rival, luta);

      if (cinematico && !rapido) {
        const golpe = luta.resultado === "derrota" ? reproduzirGolpeDerrota : reproduzirGolpeVitoria;
        if (luta.resultado !== "empate") {
          await golpe({
            cena: palco.cena,
            camera: palco.camera,
            casa,
            carta,
            peao: item.peao,
            pedirQuadro: palco.pedirQuadro,
            reduzirMovimento: reduzirMovimento(),
            aoImpacto: () => pecasRivais.atualizarPlaca(casa.id),
          });
        }
      }

      if (efeitos.descartou) {
        residuos.remover(casa.id);
      } else if (reencontro) {
        residuos.definirVisivel(casa.id, true);
      } else {
        await residuos.deixarNoTile(casa, carta);
      }

      const rotulo =
        luta.resultado === "vitoria" ? "venceu" : luta.resultado === "derrota" ? "perdeu para" : "empatou com";
      let texto = `${rival.nome} ${rotulo} ${carta.nome ?? "a carta"} (${luta.jogador.total} × ${luta.inimigo.total})`;
      if (efeitos.expGanha) texto += ` · +${efeitos.expGanha} EXP`;
      if (efeitos.comidaGanha) texto += ` · +${formatarComida(efeitos.comidaGanha)} comida`;
      if (efeitos.dano) texto += ` · −${efeitos.dano} HP`;
      anunciar(texto);
      definirStatus(texto);
    }

    while (podeSubirNivel(rival)) {
      const escolha = escolherAtributoRival(rival);
      aplicarNivel(rival, escolha);
      anunciar(`${rival.nome} subiu para o nível ${rival.nivel} (+1 ${escolha === "hp" ? "HP" : "STR"}).`);
    }
    if (verificarDesmaio(rival)) anunciar(`${rival.nome} desmaiou e perde o próximo turno.`);
    pecasRivais.atualizarPlaca(casa.id);

    if (cinematico) await deps.afastarEncontro(casa, item.peao);
  }

  /**
   * Um turno completo de um rival.
   * @param {Rival} rival
   * @returns {Promise<boolean>} true se a câmera saiu do jogador
   */
  async function jogarRival(rival) {
    const mapa = obterMapa();
    if (rival.desmaiado) {
      acordarDoDesmaio(rival);
      pecasRivais.atualizarPlaca(rival.idCasa);
      anunciar(`${rival.nome} acorda com ${rival.hp} HP.`);
      return false;
    }

    const origem = rival.idCasa;
    const vistoNaOrigem = casaRevelada(origem) && !rapido;
    let usouCamera = false;
    if (vistoNaOrigem) {
      await deps.focarCasa(mapa.casas[origem]);
      usouCamera = true;
    }

    const dado = rolarMovimento(P.dadoMovimentoFaces);
    const rotuloDado = `1d${P.dadoMovimentoFaces}`;
    definirDado(String(dado));
    definirStatus(`Vez de ${rival.nome} · ${rotuloDado} = ${dado}`);
    anunciar(`${rival.nome} rola ${rotuloDado}: ${dado}.`);
    await pausa(PAUSA_DADO_MS);

    const rota = escolherDestinoRival({
      rotas: rotasComQuique(obterGrafo(), origem, dado),
      rival,
      strRival: strEfetiva(rival),
      cartaEm: (id) => residuos.obterCarta(id),
      bloqueadas: casasBloqueadas(rival),
      limiteObjetos: LIMITE_OBJETOS,
    });

    if (rota) {
      const item = pecasRivais.obter(origem);
      const posOrigem = item?.peao.obterPos();
      pecasRivais.trocarCasa(origem, rota.destino);
      if (item && posOrigem && vistoNaOrigem && !reduzirMovimento()) {
        item.peao.definirPosicao(posOrigem);
        await saltar(item.peao, rota.caminho.map((id) => mapa.casas[id]));
      }
      pecasRivais.sincronizarNevoa();
      deps.aoMudar();
    } else {
      anunciar(`${rival.nome} não tem para onde andar.`);
    }

    const casa = mapa.casas[rival.idCasa];
    if (ehPlanicie(casa)) {
      const cinematico = casaRevelada(casa.id) && !rapido;
      if (cinematico && !usouCamera) usouCamera = true;
      await resolverTile(rival, casa, cinematico);
      deps.aoMudar();
    }

    if (!rival.desmaiado && rival.hp < rival.hpMax && (rival.comida ?? 0) > 0) {
      const { cura } = acampar(rival);
      if (cura > 0) {
        pecasRivais.atualizarPlaca(rival.idCasa);
        anunciar(`${rival.nome} acampou: +${cura} HP.`);
      }
    }
    return usouCamera;
  }

  /**
   * Rodada dos rivais (ordem estável: a de chegada no tabuleiro).
   * @returns {Promise<number>} quantos rivais jogaram
   */
  async function executar() {
    const rivais = pecasRivais.listar();
    if (!rivais.length) return 0;
    emCurso = true;
    rapido = reduzirMovimento();
    btnPular.hidden = rapido;
    let saiuDoJogador = false;
    try {
      for (const rival of rivais) {
        if (!pecasRivais.tem(rival.idCasa)) continue;
        if (await jogarRival(rival)) saiuDoJogador = true;
      }
    } finally {
      emCurso = false;
      btnPular.hidden = true;
      definirDado("—");
    }
    if (saiuDoJogador) await deps.voltarAoJogador();
    return rivais.length;
  }

  return Object.freeze({
    executar,
    get emCurso() {
      return emCurso;
    },
  });
}
