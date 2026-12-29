import {
  aplicarGanhoXp,
  xpNecessarioParaSubir,
} from "./experiencia.js";

export class StatusJogador {
  #hpMax;
  #hp;
  #str;
  #nivel;
  #xp;
  #aoAtualizar;

  constructor({ hp = 10, str = 1, nivel = 1, xp = 0, aoAtualizar } = {}) {
    this.#hpMax = hp;
    this.#hp = hp;
    this.#str = str;
    this.#nivel = Math.max(1, Math.floor(Number(nivel) || 1));
    this.#xp = Math.max(0, Math.floor(Number(xp) || 0));
    this.#aoAtualizar = aoAtualizar;
    this.#notificar();
  }

  get hp() {
    return this.#hp;
  }

  get hpMax() {
    return this.#hpMax;
  }

  get str() {
    return this.#str;
  }

  get nivel() {
    return this.#nivel;
  }

  get xp() {
    return this.#xp;
  }

  get xpProximo() {
    return xpNecessarioParaSubir(this.#nivel);
  }

  get derrotado() {
    return this.#hp <= 0;
  }

  estado() {
    return {
      hp: this.#hp,
      hpMax: this.#hpMax,
      str: this.#str,
      nivel: this.#nivel,
      xp: this.#xp,
      xpProximo: this.xpProximo,
      derrotado: this.derrotado,
    };
  }

  receberDano(valor) {
    const dano = Math.max(0, Number(valor) || 0);
    this.#hp = Math.max(0, this.#hp - dano);
    this.#notificar();
    return this.#hp;
  }

  curar(valor) {
    const cura = Math.max(0, Number(valor) || 0);
    this.#hp = Math.min(this.#hpMax, this.#hp + cura);
    this.#notificar();
    return this.#hp;
  }

  restaurarCompleto() {
    this.#hp = this.#hpMax;
    this.#notificar();
    return this.#hp;
  }

  /**
   * @param {number} quantidade
   * @returns {ReturnType<typeof aplicarGanhoXp>}
   */
  ganharXp(quantidade) {
    const rascunho = {
      nivel: this.#nivel,
      xp: this.#xp,
      hp: this.#hp,
      hpMax: this.#hpMax,
      str: this.#str,
    };
    const resultado = aplicarGanhoXp(rascunho, quantidade);
    this.#nivel = rascunho.nivel;
    this.#xp = rascunho.xp;
    this.#hp = rascunho.hp;
    this.#hpMax = rascunho.hpMax;
    this.#str = rascunho.str;
    this.#notificar();
    return resultado;
  }

  restaurarEstado({ hp, hpMax, str, nivel, xp } = {}) {
    if (hpMax != null) {
      this.#hpMax = Math.max(1, Number(hpMax) || this.#hpMax);
    }
    if (str != null) {
      this.#str = Math.max(0, Number(str) || 0);
    }
    if (nivel != null) {
      this.#nivel = Math.max(1, Math.floor(Number(nivel) || 1));
    }
    if (xp != null) {
      this.#xp = Math.max(0, Math.floor(Number(xp) || 0));
    }
    if (hp != null) {
      this.#hp = Math.max(0, Math.min(this.#hpMax, Number(hp) || 0));
    }

    // Consome XP excedente (ex.: curva antiga / save corrompido)
    let guard = 0;
    while (this.#xp >= xpNecessarioParaSubir(this.#nivel) && guard < 99) {
      this.#xp -= xpNecessarioParaSubir(this.#nivel);
      this.#nivel += 1;
      this.#hpMax += 1;
      this.#str += 1;
      this.#hp = Math.min(this.#hpMax, this.#hp + 1);
      guard += 1;
    }

    this.#notificar();
    return this.estado();
  }

  #notificar() {
    this.#aoAtualizar?.(this.estado());
  }
}
