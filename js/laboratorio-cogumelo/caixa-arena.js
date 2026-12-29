/**
 * Arena retangular com colisão e layout responsivo.
 */
export class CaixaArena {
  /**
   * @param {{
   *   margem?: number,
   *   razao?: number,
   *   larguraMax?: number,
   *   alturaMax?: number,
   *   espessuraBorda?: number,
   * }} [opcoes]
   */
  constructor(opcoes = {}) {
    this.x = 0;
    this.y = 0;
    this.largura = 280;
    this.altura = 180;
    this.margem = opcoes.margem ?? 48;
    this.razao = opcoes.razao ?? 1.45;
    this.larguraMax = opcoes.larguraMax ?? 280;
    this.alturaMax = opcoes.alturaMax ?? 180;
    this.espessuraBorda = opcoes.espessuraBorda ?? 4;
    this.pulso = 0;
  }

  /**
   * Encaixa a caixa no viewport lógico do canvas (compacta, centralizada).
   * @param {number} vistaLargura
   * @param {number} vistaAltura
   */
  encaixar(vistaLargura, vistaAltura) {
    const m = this.margem;
    const disponivelW = Math.max(100, vistaLargura - m * 2);
    const disponivelH = Math.max(100, vistaAltura - m * 2);
    let w = Math.min(this.larguraMax, disponivelW);
    let h = w / this.razao;
    if (h > Math.min(this.alturaMax, disponivelH)) {
      h = Math.min(this.alturaMax, disponivelH);
      w = h * this.razao;
      if (w > disponivelW) {
        w = disponivelW;
        h = w / this.razao;
      }
    }
    this.largura = Math.floor(w);
    this.altura = Math.floor(h);
    this.x = Math.floor((vistaLargura - this.largura) / 2);
    this.y = Math.floor((vistaAltura - this.altura) / 2);
  }

  obterCentro() {
    return {
      x: this.x + this.largura * 0.5,
      y: this.y + this.altura * 0.5,
    };
  }

  obterLimites() {
    return {
      esquerda: this.x,
      direita: this.x + this.largura,
      topo: this.y,
      base: this.y + this.altura,
    };
  }

  /**
   * Clamp rígido (sem rebound).
   * @param {number} px
   * @param {number} py
   * @param {number} raio
   */
  restringir(px, py, raio) {
    return {
      x: Math.max(this.x + raio, Math.min(this.x + this.largura - raio, px)),
      y: Math.max(this.y + raio, Math.min(this.y + this.altura - raio, py)),
    };
  }

  /**
   * Resolve colisão com bordas; opcionalmente reflete velocidade.
   * @param {{ x: number, y: number, vx: number, vy: number, raio: number }} corpo
   * @param {{ rebound: boolean, restituicao: number }} cfg
   * @returns {{ bateu: boolean, normalX: number, normalY: number }}
   */
  resolverCorpo(corpo, cfg) {
    const L = this.x + corpo.raio;
    const R = this.x + this.largura - corpo.raio;
    const T = this.y + corpo.raio;
    const B = this.y + this.altura - corpo.raio;
    let bateu = false;
    let normalX = 0;
    let normalY = 0;

    if (corpo.x < L) {
      corpo.x = L;
      if (cfg.rebound && corpo.vx < 0) corpo.vx = -corpo.vx * cfg.restituicao;
      else if (!cfg.rebound) corpo.vx = Math.max(0, corpo.vx);
      bateu = true;
      normalX = 1;
    } else if (corpo.x > R) {
      corpo.x = R;
      if (cfg.rebound && corpo.vx > 0) corpo.vx = -corpo.vx * cfg.restituicao;
      else if (!cfg.rebound) corpo.vx = Math.min(0, corpo.vx);
      bateu = true;
      normalX = -1;
    }

    if (corpo.y < T) {
      corpo.y = T;
      if (cfg.rebound && corpo.vy < 0) corpo.vy = -corpo.vy * cfg.restituicao;
      else if (!cfg.rebound) corpo.vy = Math.max(0, corpo.vy);
      bateu = true;
      normalY = 1;
    } else if (corpo.y > B) {
      corpo.y = B;
      if (cfg.rebound && corpo.vy > 0) corpo.vy = -corpo.vy * cfg.restituicao;
      else if (!cfg.rebound) corpo.vy = Math.min(0, corpo.vy);
      bateu = true;
      normalY = -1;
    }

    return { bateu, normalX, normalY };
  }

  /**
   * @param {number} dt
   */
  atualizar(dt) {
    this.pulso += dt;
  }
}
