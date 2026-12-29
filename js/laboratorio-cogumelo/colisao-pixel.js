import {
  aabbIntersecta,
  aabbIntersecao,
  desenharSilhuetaCogumelo,
  desenharSilhuetaCoracao,
  obterAabbCogumelo,
  obterAabbCoracao,
} from "./formas.js";

/**
 * Colisão pixel-perfect via scratch offscreen:
 * 1) broadphase AABB
 * 2) desenha silhueta A, source-in silhueta B na interseção
 * 3) varre alfa — qualquer pixel > limiar = hit
 *
 * Scratch reutilizado; zero new Canvas no hot path.
 */
export class ColisaoPixelPerfeita {
  /**
   * @param {{ limiarAlfa?: number, padding?: number }} [opcoes]
   */
  constructor(opcoes = {}) {
    this.limiarAlfa = opcoes.limiarAlfa ?? 16;
    this.padding = opcoes.padding ?? 1;

    this.canvas = document.createElement("canvas");
    this.canvas.width = 8;
    this.canvas.height = 8;
    this.ctx = this.canvas.getContext("2d", {
      alpha: true,
      willReadFrequently: true,
    });
    /** @type {ImageData | null} */
    this._imageData = null;
    this._capW = 8;
    this._capH = 8;
  }

  /**
   * @param {{
   *   x: number, y: number, raio: number,
   *   squashX: number, squashY: number, bob: number,
   * }} cogumelo
   * @param {{
   *   x: number, y: number, tamanho: number, rotacao: number, ativa?: boolean,
   * }} coracao
   * @returns {{ hit: boolean, x: number, y: number } | null}
   */
  testar(cogumelo, coracao) {
    if (coracao.ativa === false) return null;

    const aabbCog = obterAabbCogumelo(cogumelo);
    const aabbCor = obterAabbCoracao(coracao);
    if (!aabbIntersecta(aabbCog, aabbCor)) return null;

    const inter = aabbIntersecao(aabbCog, aabbCor);
    if (inter.w <= 0 || inter.h <= 0) return null;

    const pad = this.padding;
    const ox = Math.floor(inter.x) - pad;
    const oy = Math.floor(inter.y) - pad;
    const tw = Math.ceil(inter.w) + pad * 2;
    const th = Math.ceil(inter.h) + pad * 2;
    if (tw < 1 || th < 1) return null;

    this.#garantirTamanho(tw, th);
    const { ctx } = this;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, tw, th);
    ctx.globalCompositeOperation = "source-over";

    // Espaço do scratch = mundo − (ox, oy)
    ctx.save();
    ctx.translate(-ox, -oy);
    desenharSilhuetaCogumelo(ctx, cogumelo, "#ffffff");
    ctx.globalCompositeOperation = "source-in";
    desenharSilhuetaCoracao(ctx, coracao, "#ffffff");
    ctx.restore();
    ctx.globalCompositeOperation = "source-over";

    const img = this.#ler(tw, th);
    const data = img.data;
    const limiar = this.limiarAlfa;
    for (let i = 3; i < data.length; i += 4) {
      if (data[i] > limiar) {
        const pix = (i - 3) / 4;
        const px = pix % tw;
        const py = (pix / tw) | 0;
        return { hit: true, x: ox + px + 0.5, y: oy + py + 0.5 };
      }
    }
    return null;
  }

  /**
   * Testa o cogumelo contra uma lista; para no primeiro hit se `pararNoPrimeiro`.
   * @param {object} cogumelo
   * @param {Array<object>} coracoes
   * @param {{ pararNoPrimeiro?: boolean }} [opcoes]
   * @returns {Array<{ coracao: object, x: number, y: number }>}
   */
  testarLista(cogumelo, coracoes, opcoes = {}) {
    const hits = [];
    const aabbCog = obterAabbCogumelo(cogumelo);
    for (const c of coracoes) {
      if (!c.ativa) continue;
      const aabbCor = obterAabbCoracao(c);
      if (!aabbIntersecta(aabbCog, aabbCor)) continue;
      const r = this.testar(cogumelo, c);
      if (!r) continue;
      hits.push({ coracao: c, x: r.x, y: r.y });
      if (opcoes.pararNoPrimeiro) break;
    }
    return hits;
  }

  /**
   * @param {number} w
   * @param {number} h
   */
  #garantirTamanho(w, h) {
    if (w <= this._capW && h <= this._capH) return;
    const nw = Math.max(this._capW, 1 << (32 - Math.clz32(w)));
    const nh = Math.max(this._capH, 1 << (32 - Math.clz32(h)));
    this.canvas.width = nw;
    this.canvas.height = nh;
    this._capW = nw;
    this._capH = nh;
    this._imageData = null;
  }

  /**
   * @param {number} w
   * @param {number} h
   */
  #ler(w, h) {
    return this.ctx.getImageData(0, 0, w, h);
  }
}
