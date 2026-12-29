/**
 * AreaRenderer — draws the full exploration area each frame.
 *
 * Pipeline (per frame):
 *   1. Clear canvas
 *   2. Render terrain floor tiles (pre-baked into offscreen canvas on first render)
 *   3. Push all mid/top objects into DepthList, sort by Y
 *   4. Draw sorted list
 *   5. Draw HUD overlay
 */

import { ListaProfundidade } from "./profundidade.js";
import { COR_CHAO, COR_CHAO_SOMBRA } from "./terreno.js";
import {
  desenharObstaculo,
  desenharJogador,
  desenharEntidade,
  desenharCabanasInterior,
  desenharMinimap,
  desenharHudSair,
  desenharHudMapa,
  desenharHitboxAtaque,
} from "./sprites.js";
import { SistemaParticulas } from "./particulas.js";

export class RenderizadorArea {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {GradeArea} grade
   */
  constructor(canvas, grade) {
    this.canvas = canvas;
    this.grade  = grade;
    this.ctx    = canvas.getContext("2d", { alpha: false });

    /** Cached offscreen canvas with baked terrain. Invalidated on resize. */
    this._terrOff = null;
    this._terrCols = 0;
    this._terrLins = 0;

    this._lista = new ListaProfundidade();
    this._tempo = 0;
    this._particulas = null;

    this.dpr = window.devicePixelRatio || 1;
    this.largura  = canvas.width;
    this.altura   = canvas.height;
  }

  /** Initialise particle system with world dimensions. Called by motor after terrain gen. */
  iniciarParticulas(colunas, linhas) {
    this._particulas = new SistemaParticulas(colunas, linhas);
  }

  /** Call after canvas element is resized. Re-bakes terrain on next frame. */
  redimensionar(largura, altura) {
    this.dpr = window.devicePixelRatio || 1;
    const w = Math.round(largura * this.dpr);
    const h = Math.round(altura * this.dpr);
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width  = w;
      this.canvas.height = h;
      this.canvas.style.width  = `${largura}px`;
      this.canvas.style.height = `${altura}px`;
    }
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.largura = largura;
    this.altura  = altura;
    this.grade.dpr = this.dpr;
    this.grade.organizar(largura, altura);
    this._terrOff = null;
  }

  /**
   * Main draw call — called every frame by AreaEngine.
   * @param {object} estado - complete snapshot of game state
   * @param {number} dt     - delta time in seconds
   */
  desenhar(estado, dt) {
    this._tempo += dt;
    const ctx  = this.ctx;
    const grade = this.grade;
    const tc   = grade.tamanhoCelula;

    ctx.clearRect(0, 0, this.largura, this.altura);

    // 1 — terrain floor (baked offscreen)
    this._desenharChao(ctx, estado.gridTerreno, grade);

    // 2 — collect drawables into depth list
    this._lista.limpar();

    for (const obs of estado.obstaculos) {
      this._lista.empurrar(obs.y, "obstaculo", obs, 1);
    }
    if (estado.modoMapa === "interno" && estado.cabanas?.length) {
      for (const cab of estado.cabanas) {
        this._lista.empurrar(cab.hy, "cabana", cab, 1);
      }
    }
    for (const ent of estado.entidades) {
      if (!ent.coletada) {
        this._lista.empurrar(ent.y + 0.5, "entidade", ent, 1);
      }
    }
    this._lista.empurrar(estado.jogador.footY, "jogador", estado.jogador, 1);

    this._lista.ordenar();

    // 3 — draw sorted list
    for (const entrada of this._lista.entradas) {
      const { tipo, ref } = entrada;

      if (tipo === "obstaculo") {
        const sx = grade.paraTelaX(ref.x);
        const sy = grade.paraTelaY(ref.y);
        desenharObstaculo(ctx, sx, sy, tc, ref);

      } else if (tipo === "cabana") {
        desenharCabanasInterior(ctx, grade, tc, [ref]);

      } else if (tipo === "entidade") {
        const sx = grade.paraTelaX(ref.x);
        const sy = grade.paraTelaY(ref.y);
        const prox = estado.entidadeProxima === ref;
        desenharEntidade(ctx, sx, sy, tc, ref, prox, this._tempo, estado.portalPerto);

      } else if (tipo === "jogador") {
        const sx = grade.paraTelaX(ref.x);
        const sy = grade.paraTelaY(ref.footY);
        desenharJogador(ctx, sx, sy, tc, ref.direcao, ref.animFrame, {
          invuln: (ref.invulnRestante || 0) > 0,
          flashDano: (ref.flashDano || 0) > 0,
        });
      }
    }

    if (estado.hitboxAtaque) {
      desenharHitboxAtaque(ctx, grade, tc, estado.hitboxAtaque);
    }

    // 4 — Particles
    if (this._particulas) {
      const hora = estado.hora ?? 0.5;
      this._particulas.atualizar(dt, hora);
      this._particulas.desenhar(ctx, grade, this._tempo);
    }

    // 5 — Day/night ambient tint
    this._aplicarTinteAmbiente(ctx, estado.hora ?? 0.5);

    // 6 — HUD
    desenharHudMapa(
      ctx,
      this.largura,
      this.altura,
      tc,
      estado.modoMapa,
      estado.modoCombate
    );
    desenharMinimap(
      ctx,
      estado.jogador.x, estado.jogador.y,
      estado.colunas, estado.linhas,
      this.largura
    );

    if (estado.fade > 0) {
      ctx.save();
      ctx.fillStyle = `rgba(0,0,0,${Math.min(1, estado.fade)})`;
      ctx.fillRect(0, 0, this.largura, this.altura);
      ctx.restore();
    }
  }

  // ---------------------------------------------------------------------------

  /**
   * Overlay a translucent colour to simulate time-of-day lighting.
   * `hora` is normalised [0, 1]: 0 = midnight, 0.25 = dawn, 0.5 = noon, 0.75 = dusk, 1 = midnight.
   */
  _aplicarTinteAmbiente(ctx, hora) {
    let cor = null;
    let alpha = 0;

    if (hora < 0.2) {
      // Deep night → blue-black
      cor = "#0a0820";
      alpha = 0.55 - hora * 0.5;
    } else if (hora < 0.3) {
      // Dawn → warm orange tinge
      const t = (hora - 0.2) / 0.1;
      cor = "#f06820";
      alpha = (1 - t) * 0.3;
    } else if (hora < 0.7) {
      // Day → clear (no tint or very slight warm)
      cor = "#f0e8c0";
      alpha = 0.04;
    } else if (hora < 0.8) {
      // Dusk → amber
      const t = (hora - 0.7) / 0.1;
      cor = "#e05810";
      alpha = t * 0.28;
    } else {
      // Night
      cor = "#0a0820";
      alpha = (hora - 0.8) / 0.2 * 0.5;
    }

    if (alpha > 0 && cor) {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = cor;
      ctx.fillRect(0, 0, this.largura, this.altura);
      ctx.restore();
    }
  }

  _desenharChao(ctx, gridTerreno, grade) {
    if (!gridTerreno) return;
    const tc = grade.tamanhoCelula;
    const linhas = gridTerreno.length;
    const colunas = linhas > 0 ? gridTerreno[0].length : 0;

    if (
      !this._terrOff ||
      this._terrCols !== colunas ||
      this._terrLins !== linhas ||
      this._terrTc !== tc
    ) {
      this._assar(gridTerreno, colunas, linhas, tc, grade);
    }

    const ox = Math.round(grade.offsetX);
    const oy = Math.round(grade.offsetY);
    ctx.drawImage(this._terrOff, ox, oy);
  }

  _assar(gridTerreno, colunas, linhas, tc, grade) {
    const offW = colunas * tc;
    const offH = linhas  * tc;
    const off  = new OffscreenCanvas(offW, offH);
    const octx = off.getContext("2d");

    for (let l = 0; l < linhas; l++) {
      for (let c = 0; c < colunas; c++) {
        const tipo = gridTerreno[l][c];
        octx.fillStyle = COR_CHAO[tipo] ?? "#3a4030";
        octx.fillRect(c * tc, l * tc, tc, tc);

        // Subtle variation: alternate shade
        if ((c + l) % 2 === 0) {
          octx.fillStyle = COR_CHAO_SOMBRA[tipo] ?? "#2e3428";
          octx.fillRect(c * tc + tc * 0.45, l * tc + tc * 0.45, tc * 0.55, tc * 0.55);
        }
      }
    }

    this._terrOff  = off;
    this._terrCols = colunas;
    this._terrLins = linhas;
    this._terrTc   = tc;
  }
}
