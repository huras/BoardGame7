const hex = (cor) => `#${cor.toString(16).padStart(6, "0")}`;
/** Duração do marcador de acerto (s); o crítico fica um pouco mais. */
const DURACAO_ACERTO = { acerto: 0.2, critico: 0.32, ricochete: 0.2 };

/**
 * Mira no centro da tela com o anel em volta (carga do canhão, trava dos mísseis, munição
 * das granadas ou calor da metralhadora) e o marcador de acerto (o "X" que pisca quando o
 * tiro pega num alvo). Cada arma tem a própria retícula (`data-arma`), sempre na tela com o
 * androide: apagada fora da mira (`data-repouso`). Só escreve no DOM quando muda.
 * @param {HTMLElement | null} elemento `[data-mira]` com o SVG do anel
 * @param {HTMLElement | null} [elementoAcerto] `[data-acerto]`
 */
export function criarHudMira(elemento, elementoAcerto = null) {
  let visivel = null;
  let anel = null;
  let cor = null;
  let pulsando = null;
  let arma = null;
  let repouso = null;
  let giro = null;
  let restante = 0;
  let duracao = 1;
  let forcaEscrita = -1;

  return {
    /**
     * @param {{ visivel: boolean, repouso: boolean, anel: number, cor: number, pulsando: boolean, arma: string, giro?: number }} e
     *   repouso: fora da mira (retícula apagada) · giro: rotação da retícula em graus
     */
    atualizar(e) {
      if (!elemento) return;
      if (e.visivel !== visivel) {
        visivel = e.visivel;
        elemento.hidden = !visivel;
      }
      if (!visivel) return;
      const passo = Math.round(e.anel * 100);
      if (passo !== anel) {
        anel = passo;
        elemento.style.setProperty("--carga", String(passo));
      }
      if (e.cor !== cor) {
        cor = e.cor;
        elemento.style.setProperty("--cor-nivel", hex(cor));
      }
      if (e.pulsando !== pulsando) {
        pulsando = e.pulsando;
        elemento.toggleAttribute("data-pulsando", pulsando);
      }
      if (e.arma !== arma) {
        arma = e.arma;
        elemento.dataset.arma = arma;
      }
      if (e.repouso !== repouso) {
        repouso = e.repouso;
        elemento.toggleAttribute("data-repouso", repouso);
      }
      const graus = Math.round(e.giro ?? 0);
      if (graus !== giro) {
        giro = graus;
        elemento.style.setProperty("--giro", `${graus}deg`);
      }
    },
    /** @param {"acerto" | "critico" | "ricochete"} tipo */
    marcarAcerto(tipo) {
      if (!elementoAcerto) return;
      elementoAcerto.dataset.tipo = tipo;
      duracao = DURACAO_ACERTO[tipo] ?? DURACAO_ACERTO.acerto;
      restante = duracao;
    },
    /** Apaga o marcador com o tempo do jogo (pausa junto com ele). */
    atualizarAcerto(dt) {
      if (!elementoAcerto) return;
      restante = Math.max(0, restante - dt);
      const forca = Math.round((restante / duracao) * 20) / 20;
      if (forca === forcaEscrita) return;
      forcaEscrita = forca;
      elementoAcerto.hidden = forca === 0;
      elementoAcerto.style.setProperty("--acerto", String(forca));
    },
    esconder() {
      if (elemento) elemento.hidden = true;
      visivel = false;
      restante = 0;
      if (elementoAcerto) elementoAcerto.hidden = true;
      forcaEscrita = 0;
    },
  };
}
