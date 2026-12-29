/**
 * DepthList — Y-sorted draw list.
 * Clear once per frame → push drawables → sort → iterate.
 * Reuses the same backing array to avoid per-frame allocations.
 */
export class ListaProfundidade {
  constructor() {
    /** @type {Array<{sortY: number, camada: number, vinculo: number, tipo: string, ref: any}>} */
    this.entradas = [];
    this._vinculo = 0;
  }

  limpar() {
    this.entradas.length = 0;
    this._vinculo = 0;
  }

  /**
   * @param {number} sortY  - foot Y coordinate in world space (cell units)
   * @param {string} tipo   - entry kind: "terreno" | "obstaculo" | "entidade" | "jogador" | "grama"
   * @param {any}    ref    - the drawable object
   * @param {number} camada - depth layer: 0 = ground, 1 = mid, 2 = top
   */
  empurrar(sortY, tipo, ref, camada = 0) {
    this.entradas.push({
      sortY,
      camada: camada | 0,
      vinculo: this._vinculo++,
      tipo,
      ref,
    });
  }

  ordenar() {
    this.entradas.sort(
      (a, b) => a.camada - b.camada || a.sortY - b.sortY || a.vinculo - b.vinculo
    );
  }
}
