import {
  calcularMovimento,
  calcularTilesAtaqueDeMovimento,
} from "../motor/caminho.js";

/**
 * Pins de alcance inimigo (multi-seleção) + preview temporário no hover.
 * União cacheada por assinatura — não recalcula em frames ociosos.
 */
export function criarPinsAlcanceInimigo() {
  /** @type {Set<string>} */
  const idsFixos = new Set();
  /** Hover temporário (não sticky). */
  let idHover = null;
  /** @type {Set<string>} */
  let tilesMovimento = new Set();
  /** @type {Set<string>} */
  let tilesAtaque = new Set();
  /** @type {Map<string, number>} */
  let pesoMovimento = new Map();
  /** @type {Map<string, number>} */
  let pesoAtaque = new Map();
  let assinatura = "";

  function idsAtivos() {
    /** @type {Set<string>} */
    const ids = new Set(idsFixos);
    if (idHover) ids.add(idHover);
    return ids;
  }

  function assinaturaDoEstado(estado) {
    const ids = idsAtivos();
    let s = `${ids.size}|h:${idHover || ""}|`;
    for (const id of ids) s += id + ",";
    s += "#";
    const unidades = estado?.unidades;
    if (!unidades) return s;
    for (let i = 0; i < unidades.length; i++) {
      const u = unidades[i];
      if (!u.viva) continue;
      s += `${u.id}:${u.x},${u.y},${u.jaAgida ? 1 : 0};`;
    }
    return s;
  }

  function limparTiles() {
    tilesMovimento = new Set();
    tilesAtaque = new Set();
    pesoMovimento = new Map();
    pesoAtaque = new Map();
  }

  function acrescentarPeso(mapa, chave) {
    mapa.set(chave, (mapa.get(chave) || 0) + 1);
  }

  /**
   * @param {object} estado
   * @param {{ forcar?: boolean }} [opcoes]
   * @returns {boolean}
   */
  function sincronizar(estado, opcoes = {}) {
    if (!estado) return false;

    let removeu = false;
    if (idsFixos.size) {
      for (const id of [...idsFixos]) {
        const u = estado.unidades.find(
          (n) => n.id === id && n.viva && n.equipe === "inimigo",
        );
        if (!u) {
          idsFixos.delete(id);
          removeu = true;
        }
      }
    }
    if (idHover) {
      const h = estado.unidades.find(
        (n) => n.id === idHover && n.viva && n.equipe === "inimigo",
      );
      if (!h) {
        idHover = null;
        removeu = true;
      }
    }

    const ids = idsAtivos();
    if (!ids.size) {
      const havia = tilesMovimento.size > 0 || tilesAtaque.size > 0;
      limparTiles();
      assinatura = "";
      return havia || removeu;
    }

    const nova = assinaturaDoEstado(estado);
    if (!opcoes.forcar && nova === assinatura) return false;
    assinatura = nova;

    limparTiles();
    for (const id of ids) {
      const inimigo = estado.unidades.find((n) => n.id === id);
      if (!inimigo) continue;
      const mov = calcularMovimento(estado, inimigo);
      for (const chave of mov.alcances.keys()) {
        tilesMovimento.add(chave);
        acrescentarPeso(pesoMovimento, chave);
      }
      const atk = calcularTilesAtaqueDeMovimento(
        estado,
        inimigo,
        mov.alcances,
      );
      for (const chave of atk) {
        tilesAtaque.add(chave);
        acrescentarPeso(pesoAtaque, chave);
      }
    }
    return true;
  }

  /**
   * @returns {boolean} true se ficou ligado
   */
  function alternar(inimigo, estado) {
    if (!inimigo?.id) return false;
    if (idsFixos.has(inimigo.id)) idsFixos.delete(inimigo.id);
    else idsFixos.add(inimigo.id);
    assinatura = "";
    sincronizar(estado, { forcar: true });
    return idsFixos.has(inimigo.id);
  }

  /**
   * Preview de alcance no hover (não pin sticky).
   * @param {object | null} inimigo
   * @param {object} estado
   * @returns {boolean} mudou
   */
  function definirHover(inimigo, estado) {
    const novo =
      inimigo?.viva && inimigo.equipe === "inimigo" ? inimigo.id : null;
    if (novo === idHover) return false;
    idHover = novo;
    assinatura = "";
    sincronizar(estado, { forcar: true });
    return true;
  }

  function tem(id) {
    return idsFixos.has(id);
  }

  function limpar() {
    if (!idsFixos.size && !idHover && !tilesMovimento.size && !tilesAtaque.size) {
      return;
    }
    idsFixos.clear();
    idHover = null;
    limparTiles();
    assinatura = "";
  }

  function quantidade() {
    return idsFixos.size;
  }

  function obterIds() {
    return idsFixos;
  }

  function obterIdHover() {
    return idHover;
  }

  function obterTiles() {
    return {
      tilesMovimento,
      tilesAtaque,
      pesoMovimento,
      pesoAtaque,
    };
  }

  return {
    alternar,
    definirHover,
    sincronizar,
    limpar,
    tem,
    quantidade,
    obterIds,
    obterIdHover,
    obterTiles,
  };
}
