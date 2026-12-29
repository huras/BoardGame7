/**
 * Revelação de texto caractere a caractere, com respiro em pontuação.
 * O texto completo fica num nó só para leitores de tela (o visível é aria-hidden).
 */

const PAUSA_VIRGULA = 5;
const PAUSA_FINAL = 12;

/**
 * Peso (em "caracteres") do respiro após `ch`.
 * @param {string} ch
 * @param {string | undefined} proximo
 */
function pausaApos(ch, proximo) {
  if (proximo && !/\s/.test(proximo)) return 0;
  if (ch === "," || ch === ";" || ch === ":") return PAUSA_VIRGULA;
  if (ch === "." || ch === "!" || ch === "?" || ch === "…") return PAUSA_FINAL;
  return 0;
}

/**
 * @param {{ elVisivel: HTMLElement, elLeitor: HTMLElement, msPorCaractere: number, instantaneo?: boolean }} p
 */
export function criarMaquinaEscrever({ elVisivel, elLeitor, msPorCaractere, instantaneo = false }) {
  let idQuadro = 0;
  let texto = "";
  let mostrados = 0;
  /** @type {(() => void) | null} */
  let concluir = null;

  function parar() {
    cancelAnimationFrame(idQuadro);
    idQuadro = 0;
  }

  function finalizar() {
    parar();
    mostrados = texto.length;
    elVisivel.textContent = texto;
    const fim = concluir;
    concluir = null;
    fim?.();
  }

  /**
   * @param {string} novo
   * @returns {Promise<void>} resolve quando a linha termina (natural ou completada)
   */
  function escrever(novo) {
    parar();
    concluir?.();
    texto = novo;
    mostrados = 0;
    elLeitor.textContent = novo;
    elVisivel.textContent = "";
    if (instantaneo || !novo) {
      elVisivel.textContent = novo;
      mostrados = novo.length;
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      concluir = resolve;
      let credito = 0;
      let ultimo = performance.now();
      let espera = 0;
      const passo = (agora) => {
        credito += (agora - ultimo) / msPorCaractere;
        ultimo = agora;
        while (credito >= 1 && mostrados < texto.length) {
          if (espera > 0) {
            const gasto = Math.min(espera, credito);
            espera -= gasto;
            credito -= gasto;
            continue;
          }
          const ch = texto[mostrados];
          mostrados += 1;
          credito -= 1;
          espera = pausaApos(ch, texto[mostrados]);
        }
        elVisivel.textContent = texto.slice(0, mostrados);
        if (mostrados >= texto.length) {
          finalizar();
          return;
        }
        idQuadro = requestAnimationFrame(passo);
      };
      idQuadro = requestAnimationFrame(passo);
    });
  }

  return Object.freeze({
    escrever,
    /** Mostra a linha inteira de uma vez (primeiro clique do jogador). */
    completar: finalizar,
    get escrevendo() {
      return mostrados < texto.length;
    },
    destruir: parar,
  });
}
