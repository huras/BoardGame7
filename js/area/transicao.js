/**
 * TransitionManager — zoom-in from board tile to canvas area, zoom-out back.
 *
 * Enter: scales the board viewport into the clicked tile centre, then
 *        fades canvas overlay in. ~400ms total.
 * Exit:  fades canvas out, reverses viewport scale.
 */

const DURACAO_ZOOM  = 320;  // ms
const DURACAO_FADE  = 180;  // ms

export class GerenciadorTransicao {
  /**
   * @param {HTMLElement} viewport   - the .viewport element (CSS transform target)
   * @param {HTMLElement} canvasWrap - #area-overlay wrapper that holds the canvas
   */
  constructor(viewport, canvasWrap) {
    this._viewport   = viewport;
    this._canvasWrap = canvasWrap;
  }

  /**
   * Zoom into a tile element then fade in the canvas.
   * @param {HTMLElement} espacoEl - the clicked .espaco element
   * @returns {Promise<void>}
   */
  async entrar(espacoEl) {
    const viewport = this._viewport;
    const wrap     = this._canvasWrap;

    const vRect = viewport.getBoundingClientRect();
    const tRect = espacoEl.getBoundingClientRect();
    const centroX = tRect.left + tRect.width  / 2 - vRect.left;
    const centroY = tRect.top  + tRect.height / 2 - vRect.top;
    const escala  = Math.max(vRect.width / tRect.width, vRect.height / tRect.height) * 1.1;
    const tx = vRect.width  / 2 - centroX;
    const ty = vRect.height / 2 - centroY;

    viewport.style.transition = `transform ${DURACAO_ZOOM}ms cubic-bezier(.4,0,.2,1)`;
    viewport.style.transformOrigin = "50% 50%";
    viewport.style.transform = `translate(${tx}px, ${ty}px) scale(${escala})`;

    await _esperar(DURACAO_ZOOM + 20);

    // Show canvas overlay
    wrap.hidden = false;
    wrap.style.opacity = "0";
    wrap.style.transition = `opacity ${DURACAO_FADE}ms ease`;
    await _esperar(16);
    wrap.style.opacity = "1";
    await _esperar(DURACAO_FADE);
  }

  /**
   * Fade canvas out then zoom board back to normal.
   * @returns {Promise<void>}
   */
  async sair() {
    const viewport = this._viewport;
    const wrap     = this._canvasWrap;

    wrap.style.transition = `opacity ${DURACAO_FADE}ms ease`;
    wrap.style.opacity = "0";
    await _esperar(DURACAO_FADE);
    wrap.hidden = true;

    viewport.style.transition = `transform ${DURACAO_ZOOM}ms cubic-bezier(.4,0,.2,1)`;
    viewport.style.transform  = "";
    await _esperar(DURACAO_ZOOM + 20);
    viewport.style.transition = "";
  }
}

function _esperar(ms) {
  return new Promise((res) => setTimeout(res, ms));
}
