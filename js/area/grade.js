/**
 * AreaGrid — cell↔screen coordinate mapping + follow camera.
 * Ported from Pokemon AI `grid.js`. All units in cell-space unless noted.
 */
export class GradeArea {
  /**
   * @param {number} colunas - world width in cells
   * @param {number} linhas  - world height in cells
   */
  constructor(colunas, linhas) {
    this.colunas = colunas;
    this.linhas = linhas;

    this.tamanhoCelula = 1;
    this.offsetX = 0;
    this.offsetY = 0;
    this.cameraX = colunas / 2;
    this.cameraY = linhas / 2;
    this.larguraVista = 0;
    this.alturaVista = 0;
    this.dpr = 1;
  }

  /**
   * Recompute cell size from viewport dimensions.
   * `celulasPorTela` is the approximate cell count along the shorter axis.
   */
  organizar(largura, altura, celulasPorTela = 24) {
    this.larguraVista = largura;
    this.alturaVista = altura;
    const bruto = Math.min(largura / celulasPorTela, altura / celulasPorTela);
    // Even pixel size keeps sprites crisp.
    this.tamanhoCelula = Math.max(2, Math.floor(bruto) & ~1);
    this._atualizarOffsets();
  }

  /**
   * Lerp camera toward world position. blend = 1 → instant snap.
   * @param {number} x
   * @param {number} y
   * @param {number} blend 0..1
   */
  seguir(x, y, blend = 1) {
    const t = Math.min(1, Math.max(0, blend));
    this.cameraX += (x - this.cameraX) * t;
    this.cameraY += (y - this.cameraY) * t;
    this._atualizarOffsets();
  }

  _atualizarOffsets() {
    const rawX = this.larguraVista / 2 - this.cameraX * this.tamanhoCelula;
    const rawY = this.alturaVista / 2 - this.cameraY * this.tamanhoCelula;
    const dpr = this.dpr > 0 ? this.dpr : 1;
    this.offsetX = Math.round(rawX * dpr) / dpr;
    this.offsetY = Math.round(rawY * dpr) / dpr;
  }

  /** World-cell x → canvas pixel x */
  paraTelaX(cx) {
    return this.offsetX + cx * this.tamanhoCelula;
  }

  /** World-cell y → canvas pixel y */
  paraTelaY(cy) {
    return this.offsetY + cy * this.tamanhoCelula;
  }

  /** Canvas pixel → world cell coordinates */
  paraCelula(sx, sy) {
    return {
      x: (sx - this.offsetX) / this.tamanhoCelula,
      y: (sy - this.offsetY) / this.tamanhoCelula,
    };
  }

  /** Clamp position (with radius) inside world bounds. */
  prender(x, y, raio) {
    return {
      x: Math.min(Math.max(x, raio), this.colunas - raio),
      y: Math.min(Math.max(y, raio), this.linhas - raio),
    };
  }

  /** Returns the cell AABB visible on canvas with padding in cells. */
  limitesVisiveis(padding = 2) {
    return {
      minX: Math.floor(-this.offsetX / this.tamanhoCelula) - padding,
      minY: Math.floor(-this.offsetY / this.tamanhoCelula) - padding,
      maxX: Math.ceil((this.larguraVista - this.offsetX) / this.tamanhoCelula) + padding,
      maxY: Math.ceil((this.alturaVista - this.offsetY) / this.tamanhoCelula) + padding,
    };
  }
}
