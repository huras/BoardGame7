/**
 * Converte texto em português do Brasil numa linha do tempo de visemas.
 * Não depende de three.js, para poder ser testado no Node (scripts/verificar-visemas.mjs).
 *
 * Regras cobertas: h mudo; ch, lh, nh, rr, ss, sc, qu, gu; ç; x pelo contexto; g/c antes de e/i;
 * l em fim de sílaba vira u (Brasil = "brasiu"); t/d antes de som de i viram "tch/dj";
 * vogais nasais (ão, õe, ãe, am, em, an...) sem fechar os lábios; ditongos;
 * tonicidade por acento gráfico ou pela terminação; e/o átonos finais viram i/u.
 */

const VOGAIS = "aáàâãeéêiíoóôõuúü";
const ACENTO_FORTE = "áéíóúâêô";
const TIL = "ãõ";
const FRENTE = "eéêií";

const VISEMA_DA_VOGAL = {
  a: "A", á: "A", à: "A", â: "A", ã: "A",
  e: "E", é: "E", ê: "E",
  i: "I", í: "I", y: "I",
  o: "O", ó: "O", ô: "O", õ: "O",
  u: "U", ú: "U", ü: "U",
};

/** Durações em segundos com velocidade 1. */
const DURACAO = {
  vogal: 0.095,
  tonica: 0.15,
  semivogal: 0.055,
  consoante: 0.065,
  BMP: 0.08,
  FV: 0.075,
  rFraco: 0.05,
};

const PAUSAS = { ",": 0.18, ";": 0.24, ":": 0.24, ".": 0.35, "!": 0.35, "?": 0.35, "…": 0.5 };

const ehVogal = (c) => Boolean(c) && VOGAIS.includes(c);

/**
 * Fonemas de uma palavra (antes de tempo): { visema, tipo, letra, acento }.
 * tipo: "vogal" | "semivogal" | "consoante".
 */
function fonemasDaPalavra(palavra) {
  const w = palavra.toLowerCase();
  const fonemas = [];
  const vogal = (letra, extra = {}) => fonemas.push({ visema: VISEMA_DA_VOGAL[letra], tipo: "vogal", letra, ...extra });
  const semivogal = (visema) => fonemas.push({ visema, tipo: "semivogal", letra: "" });
  const consoante = (visema, letra) => fonemas.push({ visema, tipo: "consoante", letra });

  for (let i = 0; i < w.length; i += 1) {
    const c = w[i];
    const n = w[i + 1];
    const n2 = w[i + 2];
    const fim = i === w.length - 1;

    if (ehVogal(c)) {
      if (c === "ã" && (n === "o" || n === "e")) {
        vogal(c, { nasal: true });
        semivogal(n === "o" ? "U" : "I");
        i += 1;
        continue;
      }
      if (c === "õ" && n === "e") {
        vogal(c, { nasal: true });
        semivogal("I");
        i += 1;
        continue;
      }
      const anterior = fonemas[fonemas.length - 1];
      const ditongo =
        (c === "i" || c === "u") && anterior?.tipo === "vogal" && !ACENTO_FORTE.includes(c);
      if (ditongo) {
        semivogal(VISEMA_DA_VOGAL[c]);
        continue;
      }
      // m/n de fim de sílaba só nasalizam a vogal; os lábios não fecham.
      if ((n === "m" || n === "n") && !ehVogal(n2) && n2 !== "h") {
        vogal(c, { nasal: true });
        if (!n2 && n === "m" && "eé".includes(c)) semivogal("I");
        else if (!n2 && n === "m" && "aâ".includes(c)) semivogal("U");
        i += 1;
        continue;
      }
      vogal(c);
      continue;
    }

    switch (c) {
      case "h":
        break;
      case "c":
        if (n === "h") {
          consoante("CH", "ch");
          i += 1;
        } else {
          consoante("consoante", FRENTE.includes(n) ? "s" : "k");
        }
        break;
      case "ç":
        consoante("consoante", "s");
        break;
      case "l":
        if (n === "h") {
          consoante("L", "lh");
          i += 1;
        } else if (fim || (!ehVogal(n) && n !== "h")) {
          semivogal("U");
        } else {
          consoante("L", "l");
        }
        break;
      case "n":
        if (n === "h") {
          consoante("consoante", "nh");
          i += 1;
        } else {
          consoante("consoante", "n");
        }
        break;
      case "r":
        if (n === "r") {
          consoante("R", "rr");
          i += 1;
        } else {
          consoante("R", fim ? "r-fraco" : "r");
        }
        break;
      case "s":
        if (n === "s") {
          consoante("consoante", "s");
          i += 1;
        } else if (n === "c" && FRENTE.includes(n2)) {
          consoante("consoante", "s");
          i += 1;
        } else if (n === "h") {
          consoante("CH", "sh");
          i += 1;
        } else {
          consoante("consoante", "s");
        }
        break;
      case "q":
        consoante("consoante", "k");
        if (n === "u") {
          if (!FRENTE.includes(n2)) semivogal("QW");
          i += 1;
        }
        break;
      case "g":
        if (n === "u" && ehVogal(n2)) {
          consoante("consoante", "g");
          if (!FRENTE.includes(n2)) semivogal("QW");
          i += 1;
        } else {
          consoante(FRENTE.includes(n) ? "CH" : "consoante", FRENTE.includes(n) ? "j" : "g");
        }
        break;
      case "j":
        consoante("CH", "j");
        break;
      case "x":
        if (i === 1 && w[0] === "e" && ehVogal(n)) consoante("consoante", "z");
        else consoante("CH", "x");
        break;
      case "b":
      case "m":
      case "p":
        consoante("BMP", c);
        break;
      case "f":
      case "v":
        consoante("FV", c);
        break;
      case "w":
        semivogal("QW");
        break;
      case "y":
        vogal("y");
        break;
      default:
        if (/[a-z]/.test(c)) consoante("consoante", c);
    }
  }

  marcarTonica(w, fonemas);
  reduzirAtonasFinais(w, fonemas);
  palatalizar(fonemas);
  return fonemas;
}

/** Acento gráfico manda; sem acento, oxítona se terminar em consoante (fora s/m) ou i/u, senão paroxítona. */
function marcarTonica(w, fonemas) {
  const vogais = fonemas.filter((f) => f.tipo === "vogal");
  if (vogais.length === 0) return;
  const comAcento =
    vogais.find((f) => ACENTO_FORTE.includes(f.letra)) ?? vogais.find((f) => TIL.includes(f.letra));
  if (comAcento) {
    comAcento.tonica = true;
    return;
  }
  const paroxitona = /([aeo]s?|[ae]m|ens)$/.test(w);
  const alvo = paroxitona && vogais.length > 1 ? vogais[vogais.length - 2] : vogais[vogais.length - 1];
  alvo.tonica = true;
}

function reduzirAtonasFinais(w, fonemas) {
  const vogais = fonemas.filter((f) => f.tipo === "vogal");
  const ultima = vogais[vogais.length - 1];
  if (!ultima || ultima.tonica) return;
  if (ultima.letra === "e" && /es?$/.test(w)) {
    ultima.visema = "I";
    ultima.reduzida = true;
  } else if (ultima.letra === "o" && /os?$/.test(w)) {
    ultima.visema = "U";
    ultima.reduzida = true;
  }
}

/** "de", "tia", "noite": t/d antes de som de i soam tchi/dji. */
function palatalizar(fonemas) {
  for (let i = 0; i < fonemas.length - 1; i += 1) {
    const f = fonemas[i];
    if ((f.letra === "t" || f.letra === "d") && fonemas[i + 1].visema === "I") f.visema = "CH";
  }
}

function duracaoDoFonema(f) {
  if (f.tipo === "semivogal") return DURACAO.semivogal;
  if (f.tipo === "vogal") return f.tonica ? DURACAO.tonica : DURACAO.vogal;
  if (f.visema === "BMP") return DURACAO.BMP;
  if (f.visema === "FV") return DURACAO.FV;
  if (f.letra === "r-fraco") return DURACAO.rFraco;
  return DURACAO.consoante;
}

function intensidadeDoFonema(f) {
  if (f.tipo === "semivogal") return 0.7;
  if (f.tipo === "vogal") return f.tonica ? 1 : f.reduzida ? 0.65 : 0.82;
  if (f.letra === "r-fraco") return 0.6;
  return 1;
}

const TOKENS = /\.\.\.|…|[.,;:!?]|[a-záàâãéêíóôõúüçwyk]+/gi;

/**
 * @param {string} texto
 * @param {{ velocidade?: number }} [opcoes]
 * @returns {{
 *   itens: { visema: string, inicio: number, duracao: number, intensidade: number,
 *            palavra: number, tonica: boolean, pausa: boolean, pergunta: boolean }[],
 *   palavras: { texto: string, inicio: number, fim: number }[],
 *   duracao: number,
 * }}
 */
export function textoParaVisemas(texto, { velocidade = 1 } = {}) {
  const escala = 1 / Math.max(0.25, velocidade);
  const itens = [];
  const palavras = [];
  let t = 0;
  let inicioFrase = 0;

  for (const token of texto.match(TOKENS) ?? []) {
    const marca = token === "..." ? "…" : token;
    if (marca in PAUSAS) {
      if (marca === "!") {
        for (let k = inicioFrase; k < itens.length; k += 1) itens[k].intensidade *= 1.15;
      }
      if (marca === "?") {
        const tonicas = itens.slice(inicioFrase).filter((item) => item.tonica);
        const ultima = tonicas[tonicas.length - 1];
        if (ultima) ultima.pergunta = true;
      }
      const duracao = PAUSAS[marca] * escala;
      itens.push({
        visema: "repouso", inicio: t, duracao, intensidade: 1,
        palavra: -1, tonica: false, pausa: true, pergunta: false,
      });
      t += duracao;
      if (".!?…".includes(marca)) inicioFrase = itens.length;
      continue;
    }

    const indice = palavras.length;
    const inicioPalavra = t;
    for (const f of fonemasDaPalavra(token)) {
      const duracao = duracaoDoFonema(f) * escala;
      itens.push({
        visema: f.visema,
        inicio: t,
        duracao,
        intensidade: intensidadeDoFonema(f),
        palavra: indice,
        tonica: Boolean(f.tonica),
        pausa: false,
        pergunta: false,
      });
      t += duracao;
    }
    palavras.push({ texto: token, inicio: inicioPalavra, fim: t });
  }

  return { itens, palavras, duracao: t };
}
