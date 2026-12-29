/**
 * Toca a linha do tempo de visemas com coarticulação por dominância (modelo de Cohen-Massaro):
 * cada visema tem um peso que é 1 dentro do seu intervalo e cai suavemente antes (antecipação)
 * e depois (soltura); a boca é a média ponderada das formas ativas. Fechamentos (B/M/P) e F/V têm
 * dominância alta, então aparecem mesmo em fala rápida; vogais se misturam com os vizinhos.
 */
import { VISEMAS } from "./visemas.js";
import { criarBoca } from "./pose-rosto.js";
import { textoParaVisemas } from "./texto-para-visemas.js";

const BOCA_NEUTRA = criarBoca();
const CAMPOS = Object.keys(BOCA_NEUTRA);
const JANELA = 0.35;
const PESO_BASE_REPOUSO = 0.02;

/** Peso temporal: 1 dentro de [inicio, fim], queda gaussiana fora. */
function envelope(t, inicio, fim, antecipa, solta) {
  if (t < inicio) {
    const d = (inicio - t) / antecipa;
    return Math.exp(-2.5 * d * d);
  }
  if (t > fim) {
    const d = (t - fim) / solta;
    return Math.exp(-2.5 * d * d);
  }
  return 1;
}

const suavizar = (atual, alvo, taxa, dt) => atual + (alvo - atual) * (1 - Math.exp(-taxa * dt));

/**
 * @param {{ aoEvento?: (evento: { tipo: "palavra" | "tonica" | "fim", indice?: number, texto?: string }) => void }} [opcoes]
 */
export function criarMotorFala({ aoEvento } = {}) {
  let linha = null;
  let t = 0;
  let primeiroAtivo = 0;
  let ultimaPalavra = -1;
  let ultimaTonica = -1;

  const mistura = criarBoca();
  const estado = {
    /** Deslocamento da boca em relação à neutra (para somar na pose). */
    boca: criarBoca(),
    falando: false,
    visemaAtual: "repouso",
    palavraAtual: -1,
    /** 0..1, pico nas sílabas tônicas: usado para sobrancelha e aceno de cabeça. */
    enfase: 0,
    /** 0..1, sobe na última tônica de uma pergunta. */
    pergunta: 0,
  };
  for (const campo of CAMPOS) estado.boca[campo] = 0;

  function falar(texto, { velocidade = 1 } = {}) {
    linha = textoParaVisemas(texto, { velocidade });
    t = -0.08;
    primeiroAtivo = 0;
    ultimaPalavra = -1;
    ultimaTonica = -1;
    return linha;
  }

  function parar() {
    if (!linha) return;
    linha = null;
    aoEvento?.({ tipo: "fim" });
  }

  function acumular(visema, peso, somaPesos) {
    if (peso <= 1e-4) return somaPesos;
    const forma = VISEMAS[visema].boca;
    for (const campo of CAMPOS) {
      mistura[campo] += peso * (forma[campo] ?? BOCA_NEUTRA[campo]);
    }
    return somaPesos + peso;
  }

  function atualizar(dt) {
    for (const campo of CAMPOS) mistura[campo] = 0;
    const repouso = VISEMAS.repouso;
    let somaPesos = acumular("repouso", PESO_BASE_REPOUSO, 0);
    let melhorPeso = 0;
    let melhorVisema = "repouso";
    let alvoEnfase = 0;
    let alvoPergunta = estado.pergunta > 0.01 && linha ? 1 : 0;
    // Selo labial: B/M/P precisam encostar os lábios, então além da dominância a abertura é puxada a zero.
    let selo = 0;

    if (linha) {
      t += dt;
      const { itens, duracao } = linha;

      somaPesos = acumular(
        "repouso",
        repouso.dominancia * envelope(t, -Infinity, 0, repouso.antecipa, repouso.solta),
        somaPesos,
      );
      somaPesos = acumular(
        "repouso",
        repouso.dominancia * envelope(t, duracao, Infinity, repouso.antecipa, repouso.solta),
        somaPesos,
      );

      while (primeiroAtivo < itens.length && itens[primeiroAtivo].inicio + itens[primeiroAtivo].duracao + JANELA < t) {
        primeiroAtivo += 1;
      }
      for (let i = primeiroAtivo; i < itens.length; i += 1) {
        const item = itens[i];
        if (item.inicio - JANELA > t) break;
        const dados = VISEMAS[item.visema];
        const fim = item.inicio + item.duracao;
        const peso = dados.dominancia * item.intensidade * envelope(t, item.inicio, fim, dados.antecipa, dados.solta);
        somaPesos = acumular(item.visema, peso, somaPesos);
        if (item.visema === "BMP") {
          selo = Math.max(selo, envelope(t, item.inicio, fim, dados.antecipa * 0.6, dados.solta * 0.6));
        }

        const dentro = t >= item.inicio && t <= fim;
        if (peso > melhorPeso && !item.pausa) {
          melhorPeso = peso;
          melhorVisema = item.visema;
        }
        if (dentro && item.palavra !== ultimaPalavra && item.palavra >= 0) {
          ultimaPalavra = item.palavra;
          estado.palavraAtual = item.palavra;
          aoEvento?.({ tipo: "palavra", indice: item.palavra, texto: linha.palavras[item.palavra].texto });
        }
        if (dentro && item.tonica) {
          alvoEnfase = Math.max(alvoEnfase, Math.sin(Math.PI * (t - item.inicio) / item.duracao) * item.intensidade);
          if (ultimaTonica !== i) {
            ultimaTonica = i;
            aoEvento?.({ tipo: "tonica", indice: item.palavra });
          }
        }
        if (dentro && item.pergunta) alvoPergunta = 1;
      }

      if (t > duracao + JANELA) {
        linha = null;
        estado.palavraAtual = -1;
        aoEvento?.({ tipo: "fim" });
      }
    }

    for (const campo of CAMPOS) {
      let alvo = mistura[campo] / somaPesos - BOCA_NEUTRA[campo];
      if (campo === "abertura") alvo *= 1 - selo;
      estado.boca[campo] = suavizar(estado.boca[campo], alvo, campo === "abertura" ? 48 : 32, dt);
    }
    estado.enfase = suavizar(estado.enfase, Math.min(1, alvoEnfase), 18, dt);
    estado.pergunta = suavizar(estado.pergunta, alvoPergunta, alvoPergunta > estado.pergunta ? 10 : 2.5, dt);
    estado.falando = Boolean(linha);
    estado.visemaAtual = estado.falando ? melhorVisema : "repouso";
    return estado;
  }

  return {
    falar,
    parar,
    atualizar,
    get falando() {
      return Boolean(linha);
    },
    get linha() {
      return linha;
    },
  };
}
