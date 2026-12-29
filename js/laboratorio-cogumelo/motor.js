import { CONFIG } from "./config.js";
import { CaixaArena } from "./caixa-arena.js";
import { Cogumelo } from "./cogumelo.js";
import { PoolEsporos } from "./pool-esporos.js";
import { FluxoCoracoes } from "./fluxo-coracoes.js";
import { ColisaoPixelPerfeita } from "./colisao-pixel.js";
import { ImpactoVfx } from "./impacto-vfx.js";
import { RenderizadorLab } from "./renderizador.js";
import { EntradaLab } from "./entrada.js";
import { podeIniciarEncaixe } from "./encaixe-coracao.js";

/**
 * Loop com passo fixo + interpolação de render (padrão AAA).
 */
export class MotorLabCogumelo {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {{
   *   aoHud?: (info: {
   *     x: number, y: number, vx: number, vy: number,
   *     fps: number, hits: number,
   *   }) => void,
   * }} [hooks]
   */
  constructor(canvas, hooks = {}) {
    this.canvas = canvas;
    this.ctx =
      canvas.getContext("2d", { alpha: false, desynchronized: true }) ||
      canvas.getContext("2d", { alpha: false });
    this.hooks = hooks;

    this.config = { ...CONFIG };
    this.caixa = new CaixaArena({
      margem: this.config.margemCaixa,
      razao: this.config.razaoCaixa,
      larguraMax: this.config.larguraMaxCaixa,
      alturaMax: this.config.alturaMaxCaixa,
      espessuraBorda: this.config.espessuraBorda,
    });
    this.cogumelo = new Cogumelo(this.caixa, {
      raio: this.config.raioCogumelo,
      hpMax: this.config.hpMax,
      spMax: this.config.spMax,
    });
    this.esporos = new PoolEsporos(this.config.poolEsporos);
    this.coracoes = new FluxoCoracoes(this.config.poolCoracoes);
    this.colisao = new ColisaoPixelPerfeita({
      limiarAlfa: this.config.limiarAlfaColisao,
    });
    this.impactos = new ImpactoVfx(72);
    this.renderizador = new RenderizadorLab(this.ctx);
    this.entrada = new EntradaLab();

    this.vistaW = 0;
    this.vistaH = 0;
    this.dpr = 1;
    this.hits = 0;
    this.flashTela = 0;

    this.acumulador = 0;
    this.ultimoTempo = 0;
    this.raf = 0;
    this.rodando = false;
    this.pausado = false;

    this.estadoAnterior = Cogumelo.criarBufferEstado();
    this.estadoAtual = Cogumelo.criarBufferEstado();
    this.estadoDesenho = Cogumelo.criarBufferEstado();
    this.cogumelo.copiarEstado(this.estadoAnterior);
    this.cogumelo.copiarEstado(this.estadoAtual);

    this._fpsFrames = 0;
    this._fpsTempo = 0;
    this._fps = 0;
    this._hudTempo = 0;

    this.#aoVisibilidade = () => {
      if (document.hidden) this.pausar();
      else this.retomar();
    };
  }

  #aoVisibilidade;

  iniciar() {
    if (this.rodando) return;
    if (!this.ctx) {
      console.error("Canvas 2D indisponível.");
      return;
    }
    this.entrada.ligar();
    document.addEventListener("visibilitychange", this.#aoVisibilidade);
    this.ajustarCanvas();
    this.#resetEstado();
    this.rodando = true;
    this.pausado = false;
    this.ultimoTempo = performance.now();
    this.acumulador = 0;
    this.raf = requestAnimationFrame((t) => this.#quadro(t));
  }

  parar() {
    this.rodando = false;
    cancelAnimationFrame(this.raf);
    this.entrada.desligar();
    document.removeEventListener("visibilitychange", this.#aoVisibilidade);
  }

  pausar() {
    this.pausado = true;
  }

  retomar() {
    if (!this.rodando) return;
    this.pausado = false;
    this.ultimoTempo = performance.now();
    this.acumulador = 0;
  }

  reiniciar() {
    this.#resetEstado();
  }

  #resetEstado() {
    this.cogumelo.reiniciar();
    this.esporos.limpar();
    this.coracoes.limpar();
    this.impactos.limpar();
    this.hits = 0;
    this.flashTela = 0;
    this.cogumelo.copiarEstado(this.estadoAnterior);
    this.cogumelo.copiarEstado(this.estadoAtual);
  }

  ajustarCanvas() {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(1, Math.floor(rect.width));
    const h = Math.max(1, Math.floor(rect.height));
    const pw = Math.floor(w * dpr);
    const ph = Math.floor(h * dpr);

    if (
      this.canvas.width !== pw ||
      this.canvas.height !== ph ||
      this.dpr !== dpr
    ) {
      this.canvas.width = pw;
      this.canvas.height = ph;
      this.dpr = dpr;
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.ctx.imageSmoothingEnabled = true;
    }

    this.vistaW = w;
    this.vistaH = h;
    this.caixa.encaixar(w, h);
    const c = this.caixa.obterCentro();
    const lim = this.caixa.restringir(
      this.cogumelo.x || c.x,
      this.cogumelo.y || c.y,
      this.cogumelo.raio,
    );
    this.cogumelo.x = lim.x;
    this.cogumelo.y = lim.y;
  }

  /**
   * @param {number} agora
   */
  #quadro(agora) {
    if (!this.rodando) return;
    this.raf = requestAnimationFrame((t) => this.#quadro(t));

    if (this.pausado) {
      this.ultimoTempo = agora;
      return;
    }

    try {
      this.#quadroInterno(agora);
    } catch (err) {
      console.error("[lab-cogumelo]", err);
      this._ultimoErro = err;
    }
  }

  /**
   * @param {number} agora
   */
  #quadroInterno(agora) {
    let dt = (agora - this.ultimoTempo) / 1000;
    this.ultimoTempo = agora;
    if (dt > this.config.dtMaxSeg) dt = this.config.dtMaxSeg;

    this._fpsFrames += 1;
    this._fpsTempo += dt;
    if (this._fpsTempo >= 0.5) {
      this._fps = this._fpsFrames / this._fpsTempo;
      this._fpsFrames = 0;
      this._fpsTempo = 0;
    }

    if (this.entrada.consumirReinicio()) this.reiniciar();

    this.acumulador += dt;
    const passo = this.config.passoFixoSeg;
    let passos = 0;
    while (this.acumulador >= passo && passos < this.config.maxPassosPorFrame) {
      this.cogumelo.copiarEstado(this.estadoAnterior);
      this.#passoFixo(passo);
      this.cogumelo.copiarEstado(this.estadoAtual);
      this.acumulador -= passo;
      passos += 1;
    }
    if (passos === this.config.maxPassosPorFrame) {
      this.acumulador = 0;
    }

    const alpha = this.acumulador / passo;
    const desenho = Cogumelo.interpolar(
      this.estadoAnterior,
      this.estadoAtual,
      alpha,
      this.estadoDesenho,
    );
    desenho.raio = this.cogumelo.raio;
    desenho.invencivelSeg = this.cogumelo.invencivelSeg;
    desenho.flashHit = this.cogumelo.flashHit;
    desenho.molhado = this.cogumelo.molhado;

    this.renderizador.desenhar({
      caixa: this.caixa,
      vistaW: this.vistaW,
      vistaH: this.vistaH,
      esporos: this.esporos,
      coracoes: this.coracoes,
      impactos: this.impactos,
      cog: desenho,
      agoraSeg: agora / 1000,
      flashTela: this.flashTela,
      debugHitboxes: this.config.debugHitboxes,
      lenienciaGraus: this.cogumelo.obterLenienciaEncaixe(
        this.config.encaixeLenienciaGraus,
        this.config.lenienciaBonusMaxMolhadoGraus,
      ),
      janelaY: this.config.encaixeJanelaY,
    });

    this._hudTempo += dt * 1000;
    if (this._hudTempo >= this.config.hudIntervaloMs) {
      this._hudTempo = 0;
      this.hooks.aoHud?.({
        x: this.cogumelo.x,
        y: this.cogumelo.y,
        vx: this.cogumelo.vx,
        vy: this.cogumelo.vy,
        fps: this._fps,
        hits: this.hits,
        hp: this.cogumelo.hp,
        hpMax: this.cogumelo.hpMax,
        sp: this.cogumelo.sp,
        spMax: this.cogumelo.spMax,
        molhado: this.cogumelo.molhado,
        leniencia: this.cogumelo.obterLenienciaEncaixe(
          this.config.encaixeLenienciaGraus,
          this.config.lenienciaBonusMaxMolhadoGraus,
        ),
      });
    }
  }

  /**
   * @param {number} dt
   */
  #passoFixo(dt) {
    const eixo = this.entrada.obterEixo();
    this.caixa.atualizar(dt);
    this.cogumelo.atualizar(dt, eixo, this.config);
    this.esporos.atualizar(dt, this.cogumelo, {
      ativa: this.config.trilhaEsporos,
      taxa: this.config.taxaEsporos,
      vida: this.config.vidaEsporoSeg,
    });
    const resultado = this.coracoes.atualizar(
      dt,
      this.caixa,
      this.cogumelo,
      {
        ativo: this.config.coracoesAtivos,
        intervaloMin: this.config.coracaoIntervaloMin,
        intervaloMax: this.config.coracaoIntervaloMax,
        velocidadeMin: this.config.coracaoVelocidadeMin,
        velocidadeMax: this.config.coracaoVelocidadeMax,
        tamanhoMin: this.config.coracaoTamanhoMin,
        tamanhoMax: this.config.coracaoTamanhoMax,
        encaixeLenienciaGraus: this.config.encaixeLenienciaGraus,
        encaixeJanelaY: this.config.encaixeJanelaY,
        ajusteHorizontalAccel: this.config.ajusteHorizontalAccel,
        ajusteHorizontalVxMax: this.config.ajusteHorizontalVxMax,
        ajusteHorizontalFriccao: this.config.ajusteHorizontalFriccao,
        ajusteHorizontalAlcanceY: this.config.ajusteHorizontalAlcanceY,
        ajusteHorizontalAlcanceX: this.config.ajusteHorizontalAlcanceX,
        encaixeVelPenetracao: this.config.encaixeVelPenetracao,
        encaixeProfundidade: this.config.encaixeProfundidade,
        lenienciaBonusMaxMolhadoGraus:
          this.config.lenienciaBonusMaxMolhadoGraus,
        reboteGravidade: this.config.reboteGravidade,
        reboteImpulsoLateral: this.config.reboteImpulsoLateral,
        reboteImpulsoVertical: this.config.reboteImpulsoVertical,
        reboteSpin: this.config.reboteSpin,
        reboteIgnoraSeg: this.config.reboteIgnoraSeg,
        colisaoEntreSi: this.config.coracaoColisaoEntreSi,
        colisaoFatorRaio: this.config.coracaoColisaoFatorRaio,
        colisaoRestituicao: this.config.coracaoCoracaoRestituicao,
        colisaoMassaExpoente: this.config.coracaoColisaoMassaExpoente,
        colisaoVxMax: this.config.coracaoColisaoVxMax,
        colisaoIteracoes: this.config.coracaoColisaoIteracoes,
        rosaACadaVermelhos: this.config.rosaACadaVermelhos,
      },
    );
    const encaixesTotais =
      (resultado.encaixesVermelho || 0) + (resultado.encaixesRosa || 0);
    if (resultado.encaixesVermelho > 0) {
      this.hits += resultado.encaixesVermelho;
      this.flashTela = Math.max(this.flashTela, 0.55);
      this.impactos.explodir(
        this.cogumelo.x,
        this.cogumelo.y,
        this.config.particulasPorHit,
      );
      this.cogumelo.receberDano(
        this.config.danoPorEncaixe * resultado.encaixesVermelho,
        this.config.invencivelAposHitSeg,
        { forcar: true },
      );
      this.cogumelo.squashX = 0.88;
      this.cogumelo.squashY = 1.18;
      this.cogumelo.molhado = Math.max(0, this.cogumelo.molhado - 0.35);
    }
    if (resultado.encaixesRosa > 0) {
      this.hits += resultado.encaixesRosa;
      this.flashTela = Math.max(this.flashTela, 0.35);
      this.impactos.explodir(
        this.cogumelo.x,
        this.cogumelo.y,
        Math.max(8, (this.config.particulasPorHit * 0.75) | 0),
      );
      this.cogumelo.receberCura(
        this.config.curaPorCoracaoRosa * resultado.encaixesRosa,
      );
      this.cogumelo.molhado = Math.max(0, this.cogumelo.molhado - 0.2);
    }
    if (encaixesTotais > 0 && resultado.encaixesVermelho <= 0) {
      this.cogumelo.squashX = 0.9;
      this.cogumelo.squashY = 1.12;
    }

    this.impactos.atualizar(dt);

    if (this.flashTela > 0) {
      this.flashTela = Math.max(0, this.flashTela - dt * 4);
    }

    if (this.config.colisaoPixel && this.config.coracoesAtivos) {
      this.#resolverImpactosForaDoCone();
    }
  }

  /**
   * Impacto fora do cone: molha o pão e rebate o ingrediente pro lado.
   */
  #resolverImpactosForaDoCone() {
    const lenienciaGraus = this.cogumelo.obterLenienciaEncaixe(
      this.config.encaixeLenienciaGraus,
      this.config.lenienciaBonusMaxMolhadoGraus,
    );

    /** @type {typeof this.coracoes.itens} */
    const candidatos = [];
    for (const c of this.coracoes.itens) {
      if (!c.ativa) continue;
      if (c.faseEncaixe !== "caindo") continue;
      if ((c.reboteIgnoradoSeg ?? 0) > 0) continue;
      candidatos.push(c);
    }

    const hits = this.colisao.testarLista(this.cogumelo, candidatos, {
      pararNoPrimeiro: true,
    });
    if (!hits.length) return;

    const hit = hits[0];
    // Ainda no cone → o fluxo cuida do encaixe no próximo passo
    if (
      podeIniciarEncaixe(hit.coracao, this.cogumelo, {
        lenienciaGraus,
        janelaY: this.config.encaixeJanelaY,
      })
    ) {
      return;
    }

    this.coracoes.rebater(hit.coracao, this.cogumelo, this.config);
    this.cogumelo.molharCabeca(
      this.config.molhadoPorRaspão,
      this.config.molhadoMax,
      this.config.cooldownMolharSeg,
    );
    this.cogumelo.ganharSp(this.config.spPorRebote);
    this.flashTela = Math.max(this.flashTela, 0.35);
    this.impactos.explodir(
      hit.x,
      hit.y,
      Math.max(6, (this.config.particulasPorHit / 2) | 0),
    );

    const lado = Math.sign(hit.coracao.x - this.cogumelo.x) || 1;
    this.cogumelo.vx -= lado * 35;
    this.cogumelo.vy += 20;
  }
}
