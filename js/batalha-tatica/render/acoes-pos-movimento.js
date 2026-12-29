/**
 * Botões flutuantes (Esperar / Voltar) ancorados abaixo da barra de HP
 * da unidade que acabou de se mover.
 *
 * @param {HTMLElement} arena
 * @param {{
 *   aoEsperar?: () => void,
 *   aoCancelar?: () => void,
 * }} [callbacks]
 */
export function criarAcoesPosMovimento(arena, callbacks = {}) {
  const raiz = document.createElement("div");
  raiz.className = "bt-acoes-mapa";
  raiz.hidden = true;
  raiz.setAttribute("role", "group");
  raiz.setAttribute("aria-label", "Ações após mover");
  raiz.innerHTML = `
    <button type="button" class="bt-acoes-mapa-btn bt-acoes-mapa-voltar" data-mapa-voltar
      title="Voltar" aria-label="Voltar ao tile anterior">
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
        <path fill="currentColor" d="M12.2 7.2V3.8L5.8 9.5l6.4 5.7v-3.2c3.4 0 5.8 1.1 7.5 3.6-.7-3.5-3.3-7.4-7.5-7.4z"/>
      </svg>
    </button>
    <button type="button" class="bt-acoes-mapa-btn bt-acoes-mapa-esperar" data-mapa-esperar
      title="Esperar" aria-label="Esperar neste tile">
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
        <path fill="currentColor" d="M6.5 3.5h11v2.1h-1.1l-1.15 2.4A6.6 6.6 0 0 1 18.2 13.8c0 3.5-2.85 6.3-6.35 6.3S5.5 17.3 5.5 13.8c0-2.3 1.2-4.4 2.95-5.6L7.4 5.6H6.5V3.5zm5.35 5.4c-1.05 1.15-1.7 2.7-1.7 4.5 0 2.35 1.75 4 4.05 4s4.05-1.65 4.05-4c0-1.8-.65-3.35-1.7-4.5h-4.7z"/>
      </svg>
    </button>
  `;
  arena.appendChild(raiz);

  const btnVoltar = raiz.querySelector("[data-mapa-voltar]");
  const btnEsperar = raiz.querySelector("[data-mapa-esperar]");

  /** @type {string | null} */
  let unidadeId = null;
  let visivel = false;

  function bloquearPropagacao(ev) {
    ev.stopPropagation();
  }

  for (const btn of [btnVoltar, btnEsperar]) {
    btn.addEventListener("pointerdown", bloquearPropagacao);
    btn.addEventListener("pointerup", bloquearPropagacao);
    btn.addEventListener("click", bloquearPropagacao);
  }

  btnVoltar.addEventListener("click", (ev) => {
    ev.preventDefault();
    if (btnVoltar.disabled) return;
    callbacks.aoCancelar?.();
  });
  btnEsperar.addEventListener("click", (ev) => {
    ev.preventDefault();
    if (btnEsperar.disabled) return;
    callbacks.aoEsperar?.();
  });

  /**
   * @param {{
   *   unidadeId?: string | null,
   *   podeEsperar?: boolean,
   *   podeCancelar?: boolean,
   * }} estado
   */
  function atualizar(estado = {}) {
    const id = estado.unidadeId || null;
    const podeCancelar = Boolean(estado.podeCancelar);
    const podeEsperar = Boolean(estado.podeEsperar);
    const mostrar = Boolean(id && (podeCancelar || podeEsperar));

    unidadeId = mostrar ? id : null;
    visivel = mostrar;
    raiz.hidden = !mostrar;
    raiz.classList.toggle("esta-visivel", mostrar);
    btnVoltar.disabled = !podeCancelar;
    btnVoltar.hidden = !podeCancelar;
    btnEsperar.disabled = !podeEsperar;
    if (!mostrar) {
      raiz.style.transform = "translate(-50%, 0) scale(0.92)";
      raiz.style.opacity = "0";
    }
  }

  /**
   * Reancora no peito/pés da unidade (chamar no frame de desenho).
   * @param {{
   *   obterPosicaoVisual?: (id: string) => { x: number, y: number } | null | undefined,
   *   celulaParaTela?: (x: number, y: number) => { x: number, y: number },
   *   modo?: string,
   * }} renderizador
   */
  function rastrear(renderizador) {
    if (!visivel || !unidadeId || !renderizador?.celulaParaTela) return;

    const visu = renderizador.obterPosicaoVisual?.(unidadeId);
    if (!visu) return;

    // 2D: pe = centro do tile; HP logo abaixo → botões um pouco mais baixo.
    // 3D: celulaParaTela usa altura ~peito; desce até perto dos pés / HP.
    const pe = renderizador.celulaParaTela(visu.x + 0.5, visu.y + 0.5);
    const dy = renderizador.modo === "3d" ? 28 : 16;
    raiz.style.left = `${pe.x}px`;
    raiz.style.top = `${pe.y + dy}px`;
    raiz.style.opacity = "1";
    raiz.style.transform = "translate(-50%, 0) scale(1)";
  }

  function destruir() {
    raiz.remove();
  }

  return { atualizar, rastrear, destruir, el: raiz };
}
