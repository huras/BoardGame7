/**
 * Card catalog + deck helpers.
 * Add new cards in CATALOGO_CARTAS only — deal/spread logic stays untouched.
 *
 * cor: "verde" | "azul" | "amarelo" | "vermelho" | "branco"
 * Convention: amarelo often locations · branco = items (see tipo)
 * Art files live at assets/cards/playable/<id>/art.png
 * Encounter cards with personagemId use the character portrait instead.
 */
import { obterPersonagem } from "./personagens.js";

export const CORES_CARTA = Object.freeze({
  verde: { id: "verde", nome: "Green" },
  azul: { id: "azul", nome: "Blue" },
  amarelo: { id: "amarelo", nome: "Yellow" },
  vermelho: { id: "vermelho", nome: "Red" },
  branco: { id: "branco", nome: "Item" },
});

/** Pontos de espaço que cada casa do tabuleiro comporta. */
export const CAPACIDADE_TILE = 4;

/** Custo padrão de espaço quando a carta não declara `custoEspaco`. */
export const CUSTO_ESPACO_PADRAO = 1;

export function caminhoArteCarta(cartaId) {
  return `assets/cards/playable/${cartaId}/art.png`;
}

/** @param {{ custoEspaco?: number } | null} carta */
export function custoEspacoDaCarta(carta) {
  const bruto = Number(carta?.custoEspaco);
  if (!Number.isFinite(bruto) || bruto <= 0) return CUSTO_ESPACO_PADRAO;
  return Math.floor(bruto);
}

/** Custo de espaço a partir do id de catálogo (sem instanciar a carta). */
export function custoEspacoDoCatalogo(cartaId) {
  return custoEspacoDaCarta(CATALOGO_CARTAS[cartaId] || null);
}

function arteDaCarta(def) {
  if (def.personagemId) {
    const retrato = obterPersonagem(def.personagemId)?.retrato;
    if (retrato) return retrato;
  }
  return def.arte || caminhoArteCarta(def.id);
}

/**
 * @typedef {{
 *   id: string,
 *   nome: string,
 *   cor: keyof typeof CORES_CARTA,
 *   descricao?: string,
 *   str?: number,
 *   hp?: number,
 *   custoEspaco?: number,
 *   arte?: string,
 * }} DefCarta
 */

/** @type {Record<string, DefCarta>} */
export const CATALOGO_CARTAS = Object.freeze({
  gazelles: {
    id: "gazelles",
    nome: "Gazelles",
    cor: "vermelho",
    str: 1,
    hp: 2,
    comida: true,
    descricao: "Swift herd animals of the open plain. Can be cooked at camp to restore full HP.",
    arte: caminhoArteCarta("gazelles"),
  },
  "angry-goat": {
    id: "angry-goat",
    nome: "Angry Goat",
    cor: "vermelho",
    str: 1,
    hp: 2,
    descricao: "A village goat with a short temper and a harder head.",
    arte: caminhoArteCarta("angry-goat"),
  },
  "wild-boar": {
    id: "wild-boar",
    nome: "Wild Boar",
    cor: "vermelho",
    str: 2,
    hp: 3,
    comida: true,
    descricao: "Tough tusker. Dangerous when cornered. Can be cooked at camp to restore full HP.",
    arte: caminhoArteCarta("wild-boar"),
  },
  lioness: {
    id: "lioness",
    nome: "Lioness",
    cor: "vermelho",
    str: 3,
    hp: 5,
    descricao: "Apex hunter of the twilight savannah.",
    arte: caminhoArteCarta("lioness"),
  },
  lion: {
    id: "lion",
    nome: "Lion",
    cor: "vermelho",
    str: 4,
    hp: 6,
    descricao:
      "Pride male of the twilight savannah. Only appears near Lion Pride territory.",
    arte: "assets/cards/playable/lion/art.jpg",
  },
  "gazelle-herd": {
    id: "gazelle-herd",
    nome: "Gazelle Herd",
    cor: "amarelo",
    tipo: "presence",
    descricao:
      "Presence · A living migration mark. Nearby plains grow thick with gazelles — and the hunters that follow them.",
    arte: caminhoArteCarta("gazelle-herd"),
  },
  "lion-pride": {
    id: "lion-pride",
    nome: "Lion Pride",
    cor: "amarelo",
    tipo: "presence",
    custoEspaco: 2,
    descricao:
      "Presence · Territory claimed by lions. Pride marks keep rival prides away and draw more lions to the hunt.",
    arte: caminhoArteCarta("lion-pride"),
  },
  "isekai-angel": {
    id: "isekai-angel",
    nome: "Anjo do Isekai",
    cor: "amarelo",
    tipo: "encontro",
    personagemId: "isekai-angel",
    descricao:
      "O anjo do limiar. Você morreu atropelado; ela segura a porta do próximo mundo — e cobra um poder em troca.",
  },
  "bantu-village": {
    id: "bantu-village",
    nome: "Aldeia Bantu",
    cor: "amarelo",
    tipo: "local",
    cenaId: "aldeia-bantu",
    descricao:
      "Local · Pátio de barro e milho no crepúsculo, entre casas de palha e acácias.",
    arte: caminhoArteCarta("bantu-village"),
  },
});

let contadorCartas = 0;

export function serializarCarta(carta) {
  if (!carta?.cartaId) return null;
  return {
    cartaId: carta.cartaId,
    hp: carta.hp ?? null,
    str: carta.str ?? null,
  };
}

export function recriarCarta(salvo) {
  const carta = criarInstanciaCarta(salvo?.cartaId);
  if (!carta) return null;
  if (salvo.hp != null) carta.hp = salvo.hp;
  if (salvo.str != null) carta.str = salvo.str;
  return carta;
}

export function criarInstanciaCarta(cartaId) {
  const def = CATALOGO_CARTAS[cartaId];
  if (!def) return null;

  const cor = CORES_CARTA[def.cor];
  if (!cor) {
    console.warn(`[cartas] Invalid color on "${cartaId}":`, def.cor);
    return null;
  }

  contadorCartas += 1;
  return {
    id: `carta-${contadorCartas}`,
    cartaId: def.id,
    nome: def.nome,
    cor: cor.id,
    corNome: cor.nome,
    descricao: def.descricao || "",
    str: def.str ?? null,
    hp: def.hp ?? null,
    custoEspaco: custoEspacoDaCarta(def),
    tipo: def.tipo || null,
    comida: Boolean(def.comida),
    raridade: def.raridade || null,
    personagemId: def.personagemId || null,
    idade: def.idade ?? null,
    grupo: Boolean(def.grupo),
    quest: def.quest || null,
    cenaId: def.cenaId || null,
    permaneceNoTile: Boolean(def.permaneceNoTile),
    arte: arteDaCarta(def),
  };
}

/** Builds a flat deck from a composition list. Unknown ids are skipped. */
export function montarDeck(composicao = []) {
  const deck = [];

  for (const entrada of composicao) {
    const qtd = Number(entrada?.quantidade) || 0;
    if (!entrada?.cartaId || qtd <= 0) {
      console.warn("[cartas] Skipping invalid deck entry:", entrada);
      continue;
    }

    if (!CATALOGO_CARTAS[entrada.cartaId]) {
      console.warn(`[cartas] Unknown card id in deck: "${entrada.cartaId}"`);
      continue;
    }

    for (let i = 0; i < qtd; i += 1) {
      const carta = criarInstanciaCarta(entrada.cartaId);
      if (carta) deck.push(carta);
    }
  }

  return deck;
}

export function embaralhar(lista) {
  const copia = lista.slice();
  for (let i = copia.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia;
}

export function idEspaco(linha, coluna) {
  return `L${linha}-C${coluna}`;
}

export function formatarStatsCarta(carta) {
  const partes = [];
  if (carta.str != null) partes.push(`STR ${carta.str}`);
  if (carta.hp != null) partes.push(`HP ${carta.hp}`);
  return partes.join(" · ");
}

export function rotuloTipoCarta(carta) {
  const tipo = carta?.tipo;
  if (tipo === "local") return "Location";
  if (tipo === "presence") return "Presence";
  if (tipo === "item") return "Item";
  if (tipo === "encontro") return "Encounter";
  if (tipo === "servitor") return "Servitor";
  return carta?.corNome || "Card";
}

export function ehCartaComida(carta) {
  if (!carta) return false;
  if (carta.comida) return true;
  const id = String(carta.cartaId || carta.id || "");
  return Boolean(CATALOGO_CARTAS[id]?.comida);
}
