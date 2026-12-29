/**
 * Tingimento on-change: reescreve SVG → re-bake canvas.
 * Zero custo no laço de render (só drawImage das texturas já bakeadas).
 */

import {
  CHAVES_CABELO,
  CHAVES_IRIS,
  CHAVES_MAMILO,
  CHAVES_PELE,
  COR_CABELO_PADRAO,
  COR_MAMILO_PADRAO,
  COR_OLHO_PADRAO,
  COR_PELE_PADRAO,
  normalizarHex,
  reescreverIrisSvg,
  tingirSvgCabelo,
  tingirSvgMamilo,
  tingirSvgPele,
} from "./cores-personagem.js";
import { bakearSvgXml } from "./recursos.js";

/**
 * @typedef {Object} CoresPersonagem
 * @property {string} pele
 * @property {string} cabelo
 * @property {string} olho
 * @property {string} mamilo
 */

/**
 * @typedef {Object} FonteSvg
 * @property {string} xml
 * @property {number} largura
 * @property {number} altura
 * @property {number} fator
 */

/**
 * @param {import("./recursos.js").PacoteTexturas} pacote
 * @param {Record<string, FonteSvg>} fontesSvg
 */
export function criarMotorTingimento(pacote, fontesSvg) {
  /** @type {CoresPersonagem | null} */
  let aplicadas = null;
  let geracao = 0;
  /** @type {ReturnType<typeof setTimeout> | null} */
  let debounceId = null;

  /**
   * @param {string} chave
   * @param {(xml: string) => string} mutar
   */
  async function rebakeChave(chave, mutar) {
    const fonte = fontesSvg[chave];
    if (!fonte) return;
    const tex = await bakearSvgXml(mutar(fonte.xml), {
      largura: fonte.largura,
      altura: fonte.altura,
      fator: fonte.fator,
    });
    const atual = pacote[chave];
    if (atual) {
      atual.fonte = tex.fonte;
      atual.bw = tex.bw;
      atual.bh = tex.bh;
    } else {
      pacote[chave] = tex;
    }
  }

  /**
   * @param {Partial<CoresPersonagem>} cores
   * @param {{ forcar?: boolean }} [opcoes]
   */
  async function aplicar(cores, opcoes = {}) {
    const pele = normalizarHex(
      cores.pele ?? aplicadas?.pele ?? COR_PELE_PADRAO,
      COR_PELE_PADRAO,
    );
    const cabelo = normalizarHex(
      cores.cabelo ?? aplicadas?.cabelo ?? COR_CABELO_PADRAO,
      COR_CABELO_PADRAO,
    );
    const olho = normalizarHex(
      cores.olho ?? aplicadas?.olho ?? COR_OLHO_PADRAO,
      COR_OLHO_PADRAO,
    );
    const mamilo = normalizarHex(
      cores.mamilo ?? aplicadas?.mamilo ?? COR_MAMILO_PADRAO,
      COR_MAMILO_PADRAO,
    );
    const forcar = Boolean(opcoes.forcar) || !aplicadas;

    const sujaPele = forcar || pele !== aplicadas.pele;
    const sujaCabelo = forcar || cabelo !== aplicadas.cabelo;
    const sujaOlho = forcar || olho !== aplicadas.olho;
    const sujaMamilo = forcar || mamilo !== aplicadas.mamilo;

    if (!sujaPele && !sujaCabelo && !sujaOlho && !sujaMamilo) return;

    const g = ++geracao;
    /** @type {Promise<void>[]} */
    const jobs = [];

    if (sujaPele) {
      for (const chave of CHAVES_PELE) {
        jobs.push(rebakeChave(chave, (xml) => tingirSvgPele(xml, pele)));
      }
    }
    if (sujaMamilo) {
      for (const chave of CHAVES_MAMILO) {
        jobs.push(rebakeChave(chave, (xml) => tingirSvgMamilo(xml, mamilo)));
      }
    }
    if (sujaCabelo) {
      for (const chave of CHAVES_CABELO) {
        jobs.push(rebakeChave(chave, (xml) => tingirSvgCabelo(xml, cabelo)));
      }
    }
    if (sujaOlho) {
      for (const chave of CHAVES_IRIS) {
        jobs.push(rebakeChave(chave, (xml) => reescreverIrisSvg(xml, olho)));
      }
    }

    await Promise.all(jobs);
    if (g !== geracao) return;

    aplicadas = { pele, cabelo, olho, mamilo };
  }

  /**
   * @param {Partial<CoresPersonagem>} cores
   * @param {number} [ms]
   */
  function aplicarDebounced(cores, ms = 40) {
    if (debounceId != null) clearTimeout(debounceId);
    debounceId = setTimeout(() => {
      debounceId = null;
      void aplicar(cores);
    }, ms);
  }

  function obterCores() {
    return aplicadas
      ? { ...aplicadas }
      : {
          pele: COR_PELE_PADRAO,
          cabelo: COR_CABELO_PADRAO,
          olho: COR_OLHO_PADRAO,
          mamilo: COR_MAMILO_PADRAO,
        };
  }

  return {
    aplicar,
    aplicarDebounced,
    obterCores,
  };
}
