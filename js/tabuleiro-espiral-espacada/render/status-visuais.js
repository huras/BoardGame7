/**
 * HP em barra, STR em bolinhas vermelhas, EXP em segmentos tipo bateria.
 */

/** Acima disso o olho não separa bem as células → barra contínua. */
export const LIMITE_SEGMENTOS_EXP = 24;

/**
 * @param {HTMLElement | null} elBarra
 * @param {number} hp
 * @param {number} hpMax
 */
export function preencherBarraHp(elBarra, hp, hpMax) {
  if (!elBarra) return;
  const max = Math.max(1, hpMax);
  const pct = Math.max(0, Math.min(100, (hp / max) * 100));
  elBarra.style.width = `${pct}%`;
  elBarra.classList.toggle("hp-barra__preenchimento--baixo", hp / max <= 0.35);
  elBarra.classList.toggle("hp-barra__preenchimento--critico", hp / max <= 0.15);
}

/**
 * Anima a barra/número de HP de um valor a outro (golpe de derrota).
 * @param {{
 *   elBarra: HTMLElement | null,
 *   elNumero?: HTMLElement | null,
 *   elMeter?: HTMLElement | null,
 *   hpDe: number,
 *   hpPara: number,
 *   hpMax: number,
 *   ms?: number,
 *   reduzirMovimento?: boolean,
 * }} opcoes
 */
export function animarBarraHp(opcoes) {
  const {
    elBarra,
    elNumero = null,
    elMeter = null,
    hpDe,
    hpPara,
    hpMax,
    ms = 700,
    reduzirMovimento = false,
  } = opcoes;

  const aplicar = (hp) => {
    const arred = Math.round(hp);
    preencherBarraHp(elBarra, hp, hpMax);
    if (elNumero) elNumero.textContent = String(arred);
    if (elMeter) {
      elMeter.setAttribute("aria-valuenow", String(arred));
      elMeter.classList.add("hp-barra--golpe");
    }
  };

  if (reduzirMovimento || ms <= 0 || !elBarra) {
    aplicar(hpPara);
    elMeter?.classList.remove("hp-barra--golpe");
    return Promise.resolve();
  }

  // Desliga transition CSS pra interpolar quadro a quadro
  const transitionAntes = elBarra.style.transition;
  elBarra.style.transition = "none";

  return new Promise((resolve) => {
    const t0 = performance.now();
    const passo = (agora) => {
      const t = Math.min(1, (agora - t0) / ms);
      const e =
        t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
      aplicar(hpDe + (hpPara - hpDe) * e);
      if (t < 1) requestAnimationFrame(passo);
      else {
        aplicar(hpPara);
        elBarra.style.transition = transitionAntes;
        elMeter?.classList.remove("hp-barra--golpe");
        resolve();
      }
    };
    requestAnimationFrame(passo);
  });
}

/**
 * @param {HTMLElement | null} el
 * @param {number} str STR base
 * @param {number} [bonus] STR extra de objetos (bolinhas douradas no fim)
 */
export function montarBolinhasStr(el, str, bonus = 0) {
  if (!el) return;
  const n = Math.max(0, Math.floor(str));
  const extra = Math.max(0, Math.floor(bonus));
  el.replaceChildren();
  el.setAttribute(
    "aria-label",
    extra ? `STR ${n + extra} (${n} + ${extra} de objetos)` : `STR ${n}`,
  );
  for (let i = 0; i < n + extra; i += 1) {
    const bolinha = document.createElement("span");
    bolinha.className = i < n ? "str-bolinha" : "str-bolinha str-bolinha--bonus";
    bolinha.setAttribute("aria-hidden", "true");
    el.appendChild(bolinha);
  }
}

/**
 * Barra de EXP discreta (1 segmento por ponto do custo do próximo nível).
 * Vira contínua quando o custo passa de {@link LIMITE_SEGMENTOS_EXP}.
 * @param {HTMLElement | null} elTrilho
 * @param {number} exp
 * @param {number} custoProximo
 */
export function montarBarraExp(elTrilho, exp, custoProximo) {
  if (!elTrilho) return;
  const custo = Math.max(1, Math.floor(custoProximo));
  const cheios = Math.max(0, Math.min(custo, Math.floor(exp)));
  elTrilho.replaceChildren();

  if (custo > LIMITE_SEGMENTOS_EXP) {
    elTrilho.classList.add("exp-barra__trilho--continuo");
    elTrilho.classList.remove("exp-barra__trilho--discreto");
    const preenchimento = document.createElement("div");
    preenchimento.className = "exp-barra__preenchimento";
    preenchimento.style.width = `${(cheios / custo) * 100}%`;
    elTrilho.appendChild(preenchimento);
    return;
  }

  elTrilho.classList.add("exp-barra__trilho--discreto");
  elTrilho.classList.remove("exp-barra__trilho--continuo");
  for (let i = 0; i < custo; i += 1) {
    const segmento = document.createElement("span");
    segmento.className = "exp-barra__segmento";
    if (i < cheios) segmento.classList.add("exp-barra__segmento--cheio");
    segmento.setAttribute("aria-hidden", "true");
    elTrilho.appendChild(segmento);
  }
}
