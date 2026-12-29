/**
 * AreaEngine — game loop, wires all subsystems.
 */

import { GradeArea }         from "./grade.js";
import { RenderizadorArea }  from "./renderizador.js";
import { JogadorArea }       from "./jogador-area.js";
import { GerenciadorInput }  from "./entrada-input.js";
import { gerarTerreno }      from "./terreno.js";
import { gerarObstaculos }   from "./obstaculos.js";
import { gerarEntidades, entidadeMaisProxima } from "./entidades.js";
import { colisoresDasCabanas, jogadorNaPortaCabana, pontoDentroInterior } from "./cabanas.js";
import { gerarMapaInterno, jogadorNaSaidaMapa, jogadorNoPortalEntrada, posicaoRetornoVila } from "./mapas-internos.js";
import { GradeEspacial, circuloVsAabb, resolverCirculoAabb, manterDentroCirculo } from "./colisao.js";
import {
  atualizarHostis,
  aplicarAtaqueJogador,
  aplicarDanoContato,
  hitboxAtaque,
  olharParaHostilProximo,
  COOLDOWN_ATAQUE_S,
  DURACAO_ATAQUE_S,
} from "./combate-area.js";

const COLUNAS_AREA = 32;
const LINHAS_AREA  = 24;
const PASSO_FIXO   = 1 / 60;
const MAX_ACUM     = 0.1;
const LERP_CAMERA  = 0.08;
const FADE_MS      = 220;
const COOLDOWN_TRANSICAO_MS = 700;

export class MotorArea {
  constructor(canvas, opcoes = {}) {
    this._canvas  = canvas;
    this._grade   = new GradeArea(COLUNAS_AREA, LINHAS_AREA);
    this._render  = new RenderizadorArea(canvas, this._grade);
    this._jogador = new JogadorArea();
    this._input   = new GerenciadorInput();
    this._gradeCol = new GradeEspacial(3);
    this._opcoes  = opcoes;

    this._gridTerreno = null;
    this._obstaculos  = [];
    this._entidades   = [];
    this._cabanas = [];
    this._cabanaAtual = null;
    this._entidadeProxima = null;

    this._modoMapa = "overworld";
    this._mapaInternoId = null;
    this._zonaSaida = null;
    this._overworld = null;
    this._fadeOpacidade = 0;
    this._transicionando = false;
    this._portalPerto = null;
    this._bloqueioTransicaoAte = 0;

    this._cartasInteragidas = [];
    this._ativo = false;
    this._raf   = null;
    this._acum  = 0;
    this._ultimo = 0;

    this.aoSair = null;
    this.aoInteragir = null;
    this.aoVitoriaCombate = null;
    this.aoDerrotaCombate = null;
    this.aoFugaCombate = null;
    this.horaAtual = 0.5;

    this._modoCombate = false;
    this._statusJogador = null;
    this._strJogador = 1;
    this._combateResolvido = false;
    this._idEspacoCombate = null;
    this._cartaIdCombate = null;
    this._hitsDoSwing = new Set();

    this._resize = this._aoRedimensionar.bind(this);
    this._loopFn = this._loop.bind(this);
  }

  get modoCombate() {
    return this._modoCombate;
  }

  serializarCombate() {
    if (!this._modoCombate) return null;
    const hostis = this._entidades.filter((e) => e.hostil);
    const primeiro = hostis.find((e) => !e.coletada);
    return {
      tipo: "batalha-area",
      espacoId: this._idEspacoCombate,
      cartaId: this._cartaIdCombate,
      // HP de cada hostil na mesma ordem em que as cartas entraram na área.
      hpCriaturas: hostis.map((e) => e.hp ?? 0),
      hpCriatura: primeiro?.hp ?? 0,
      hpCriaturaMax: primeiro?.hpMax ?? 0,
    };
  }

  /**
   * @param {string} idTile
   * @param {Array<object>} cartas
   * @param {string} [bioma]
   * @param {{
   *   combate?: boolean,
   *   statusJogador?: object,
   *   strJogador?: number,
   *   espacoId?: string,
   *   cartaId?: string,
   *   hpCriaturas?: number[],
   * }} [opcoes]
   */
  async entrar(idTile, cartas, bioma = "savana", opcoes = {}) {
    this._idTile = idTile;
    this._bioma  = bioma;
    this._cartas = cartas;
    this._cartasInteragidas = [];
    this._modoMapa = "overworld";
    this._mapaInternoId = null;
    this._overworld = null;
    this._modoCombate = Boolean(opcoes.combate);
    this._statusJogador = opcoes.statusJogador || null;
    this._strJogador = opcoes.strJogador ?? opcoes.statusJogador?.str ?? 1;
    this._combateResolvido = false;
    this._idEspacoCombate = opcoes.espacoId || idTile;
    this._cartaIdCombate =
      opcoes.cartaId || cartas.find((c) => c?.hostil)?.cartaId || null;

    const botaoAtaque = document.getElementById("area-ataque");
    if (botaoAtaque) {
      botaoAtaque.hidden = !this._modoCombate;
    }
    document.documentElement.classList.toggle("esta-em-area-combate", this._modoCombate);

    this._aoRedimensionar();

    const spawnX = COLUNAS_AREA / 2;
    const spawnY = LINHAS_AREA  * 0.75;
    this._jogador.x = spawnX;
    this._jogador.y = spawnY;
    this._jogador.vx = 0;
    this._jogador.vy = 0;
    this._jogador.invulnRestante = 0;
    this._jogador.ataqueRestante = 0;
    this._jogador.ataqueCooldown = 0;
    this._jogador.flashDano = 0;

    const spawn = { x: spawnX, y: spawnY, raio: 3.5 };

    this._gridTerreno = gerarTerreno(idTile, COLUNAS_AREA, LINHAS_AREA, bioma);
    this._obstaculos  = gerarObstaculos(idTile, COLUNAS_AREA, LINHAS_AREA, this._gridTerreno, spawn, bioma);
    this._entidades   = gerarEntidades(cartas, COLUNAS_AREA, LINHAS_AREA, idTile, spawn);
    this._cabanas = [];
    this._zonaSaida = null;
    this._cabanaAtual = null;

    if (this._modoCombate && Array.isArray(opcoes.hpCriaturas)) {
      let indice = 0;
      for (const e of this._entidades) {
        if (!e.hostil) continue;
        const salvo = opcoes.hpCriaturas[indice];
        indice += 1;
        if (salvo == null) continue;
        e.hp = Math.max(0, Number(salvo));
        if (e.hp <= 0) e.coletada = true;
      }
    }

    this._reconstruirColisores();
    this._grade.seguir(spawnX, spawnY, 1);
    this._render.iniciarParticulas(COLUNAS_AREA, LINHAS_AREA);

    this._input.montar();
    window.addEventListener("resize", this._resize);
    this._ativo  = true;
    this._ultimo = performance.now();
    this._raf    = requestAnimationFrame(this._loopFn);
  }

  destruir() {
    this._ativo = false;
    if (this._raf) {
      cancelAnimationFrame(this._raf);
      this._raf = null;
    }
    this._input.desmontar();
    window.removeEventListener("resize", this._resize);
    const botaoAtaque = document.getElementById("area-ataque");
    if (botaoAtaque) botaoAtaque.hidden = true;
    document.documentElement.classList.remove("esta-em-area-combate");
  }

  _loop(agora) {
    if (!this._ativo) return;
    this._raf = requestAnimationFrame(this._loopFn);

    let dt = (agora - this._ultimo) / 1000;
    this._ultimo = agora;
    if (dt > MAX_ACUM) dt = MAX_ACUM;
    this._acum += dt;

    while (this._acum >= PASSO_FIXO) {
      this._atualizar(PASSO_FIXO);
      this._acum -= PASSO_FIXO;
    }

    this._desenhar(this._acum / PASSO_FIXO);
  }

  _atualizar(dt) {
    if (this._transicionando || this._combateResolvido) return;

    if (this._input.consumirSair()) {
      if (this._modoCombate) {
        this._resolverCombate({ fuga: true });
        return;
      }
      if (this._modoMapa === "interno") {
        this._sairMapaInterno();
        return;
      }
      this._finalizar();
      return;
    } else if (this._modoMapa === "overworld" && this._verificarSaidaBorda()) {
      if (this._modoCombate) {
        this._resolverCombate({ fuga: true });
        return;
      }
      this._finalizar();
      return;
    }

    const intencao = this._input.obterIntencao();
    this._jogador.atualizar(dt, intencao);

    this._resolverColisoes();

    const prendido = this._grade.prender(this._jogador.x, this._jogador.y, this._jogador.raio);
    this._jogador.x = prendido.x;
    this._jogador.y = prendido.y;

    this._grade.seguir(this._jogador.x, this._jogador.y, LERP_CAMERA);

    this._portalPerto = this._obterPortalProximo();

    if (!this._modoCombate) {
      if (this._modoMapa === "overworld") {
        this._verificarEntradaMapaInterno();
      } else {
        this._verificarSaidaMapaInterno();
      }
    }

    for (const e of this._entidades) {
      if (e.flashHit > 0) e.flashHit = Math.max(0, e.flashHit - dt);
    }

    if (this._modoCombate) {
      this._atualizarCombate(dt);
      return;
    }

    this._entidadeProxima = entidadeMaisProxima(
      this._entidades,
      this._jogador.x,
      this._jogador.y
    );

    if (this._input.consumirInteragir() && this._entidadeProxima) {
      this._interagirComEntidade(this._entidadeProxima);
    }
  }

  _atualizarCombate(dt) {
    this._entidadeProxima = null;

    if (
      this._input.consumirAtaque() &&
      this._jogador.ataqueCooldown <= 0 &&
      this._jogador.ataqueRestante <= 0
    ) {
      olharParaHostilProximo(this._jogador, this._entidades);
      this._jogador.ataqueRestante = DURACAO_ATAQUE_S;
      this._jogador.ataqueCooldown = COOLDOWN_ATAQUE_S;
      this._hitsDoSwing = new Set();
    }

    if (this._jogador.ataqueRestante > 0) {
      const dano = Math.max(1, Number(this._strJogador) || 1);
      aplicarAtaqueJogador(
        this._entidades,
        this._jogador,
        dano,
        this._hitsDoSwing
      );
    }

    // Consume interact so it doesn't queue for later
    this._input.consumirInteragir();

    const { contactou } = atualizarHostis(this._entidades, this._jogador, dt);

    if (
      contactou &&
      this._jogador.invulnRestante <= 0 &&
      this._statusJogador &&
      !this._statusJogador.derrotado
    ) {
      const dano = Math.max(1, Number(contactou.str) || 1);
      this._statusJogador.receberDano(dano);
      aplicarDanoContato(this._jogador, contactou);
    }

    const vivos = this._entidades.filter((e) => e.hostil && !e.coletada && e.hp > 0);
    if (!vivos.length) {
      this._resolverCombate({ vitoria: true });
      return;
    }

    if (this._statusJogador?.derrotado) {
      this._resolverCombate({ vitoria: false, derrota: true });
    }
  }

  _resolverCombate(resultado) {
    if (this._combateResolvido) return;
    this._combateResolvido = true;

    if (resultado.fuga && typeof this.aoFugaCombate === "function") {
      this.aoFugaCombate();
    } else if (resultado.vitoria && typeof this.aoVitoriaCombate === "function") {
      this.aoVitoriaCombate();
    } else if (typeof this.aoDerrotaCombate === "function") {
      this.aoDerrotaCombate();
    }

    this._finalizar();
  }

  _reconstruirColisores() {
    this._gradeCol.limpar();
    for (const obs of this._obstaculos) {
      this._gradeCol.inserir(obs);
    }
    if (this._modoMapa === "interno") {
      for (const obs of colisoresDasCabanas(this._cabanas)) {
        this._gradeCol.inserir(obs);
      }
    }
  }

  _transicaoPermitida() {
    return !this._transicionando && performance.now() >= this._bloqueioTransicaoAte;
  }

  _obterPortalProximo() {
    if (this._modoMapa !== "overworld" || !this._transicaoPermitida()) return null;
    for (const ent of this._entidades) {
      if (!ent.portal || !ent.mapaInternoId) continue;
      if (jogadorNoPortalEntrada(this._jogador.x, this._jogador.y, ent.portal, this._jogador.raio)) {
        return ent;
      }
    }
    return null;
  }

  _verificarEntradaMapaInterno() {
    if (!this._transicaoPermitida() || !this._portalPerto?.mapaInternoId) return;
    this._entrarMapaInterno(this._portalPerto);
  }

  _verificarSaidaMapaInterno() {
    if (!this._transicaoPermitida() || !this._zonaSaida) return;
    if (jogadorNaSaidaMapa(this._jogador.x, this._jogador.y, this._zonaSaida, this._jogador.raio)) {
      this._sairMapaInterno();
    }
  }

  async _entrarMapaInterno(entidadeVila) {
    if (this._transicionando || !entidadeVila?.mapaInternoId) return;

    this._overworld = {
      gridTerreno: this._gridTerreno,
      obstaculos: this._obstaculos,
      entidades: this._entidades,
      retorno: posicaoRetornoVila(entidadeVila.portal),
    };

    const mapa = gerarMapaInterno(entidadeVila.mapaInternoId, {
      entidadeVila: {
        cartaId: entidadeVila.cartaId,
        nome: entidadeVila.nome,
        arte: entidadeVila.arte,
        cenaId: entidadeVila.mapaInternoId,
      },
    });
    if (!mapa) return;

    await this._executarTransicao(() => {
      this._modoMapa = "interno";
      this._mapaInternoId = mapa.id;
      this._gridTerreno = mapa.gridTerreno;
      this._obstaculos = mapa.obstaculos;
      this._cabanas = mapa.cabanas;
      this._entidades = mapa.entidades;
      this._zonaSaida = mapa.saida;
      this._cabanaAtual = null;
      this._jogador.x = mapa.spawn.x;
      this._jogador.y = mapa.spawn.y;
      this._jogador.vx = 0;
      this._jogador.vy = 0;
      this._reconstruirColisores();
      this._grade.seguir(this._jogador.x, this._jogador.y, 1);
    });
  }

  async _sairMapaInterno() {
    if (this._transicionando || !this._overworld) return;

    const retorno = this._overworld.retorno;

    await this._executarTransicao(() => {
      this._modoMapa = "overworld";
      this._mapaInternoId = null;
      this._gridTerreno = this._overworld.gridTerreno;
      this._obstaculos = this._overworld.obstaculos;
      this._entidades = this._overworld.entidades;
      this._cabanas = [];
      this._zonaSaida = null;
      this._cabanaAtual = null;
      this._jogador.x = retorno.x;
      this._jogador.y = retorno.y;
      this._jogador.vx = 0;
      this._jogador.vy = 0;
      this._reconstruirColisores();
      this._grade.seguir(this._jogador.x, this._jogador.y, 1);
    });
  }

  async _executarTransicao(aplicar) {
    this._transicionando = true;
    this._jogador.vx = 0;
    this._jogador.vy = 0;

    await this._animarFade(1);
    aplicar();
    await this._animarFade(0);

    this._transicionando = false;
    this._bloqueioTransicaoAte = performance.now() + COOLDOWN_TRANSICAO_MS;
  }

  _animarFade(alvo) {
    const inicio = this._fadeOpacidade;
    const duracao = FADE_MS;
    const comeco = performance.now();

    return new Promise((resolver) => {
      const passo = (agora) => {
        const t = Math.min(1, (agora - comeco) / duracao);
        this._fadeOpacidade = inicio + (alvo - inicio) * t;
        if (t < 1) {
          requestAnimationFrame(passo);
        } else {
          this._fadeOpacidade = alvo;
          resolver();
        }
      };
      requestAnimationFrame(passo);
    });
  }

  _resolverColisoes() {
    const r = this._jogador.raio;
    let cx = this._jogador.x;
    let cy = this._jogador.y;
    const candidatos = this._gradeCol.consultar(cx, cy, r + 1);

    for (const obs of candidatos) {
      if (circuloVsAabb(cx, cy, r, obs.colX, obs.colY, obs.colLarg, obs.colAlt)) {
        const antesX = this._jogador.x;
        const antesY = this._jogador.y;
        const corr = resolverCirculoAabb(
          this._jogador.x, this._jogador.y, r,
          obs.colX, obs.colY, obs.colLarg, obs.colAlt
        );
        this._jogador.x = corr.x;
        this._jogador.y = corr.y;
        cx = corr.x;
        cy = corr.y;
        if (corr.x !== antesX) this._jogador.vx = 0;
        if (corr.y !== antesY) this._jogador.vy = 0;
      }
    }

    if (this._modoMapa !== "interno") return;

    let cabanaAtiva = null;
    for (const cabana of this._cabanas) {
      if (pontoDentroInterior(this._jogador.x, this._jogador.y, cabana.interior)) {
        cabanaAtiva = cabana;
        break;
      }
    }
    if (!cabanaAtiva && this._cabanaAtual) {
      const anterior = this._cabanas.find((c) => c.id === this._cabanaAtual);
      if (anterior && jogadorNaPortaCabana(this._jogador.x, this._jogador.y, anterior)) {
        cabanaAtiva = anterior;
      }
    }

    if (cabanaAtiva && !jogadorNaPortaCabana(this._jogador.x, this._jogador.y, cabanaAtiva)) {
      const corr = manterDentroCirculo(
        this._jogador.x,
        this._jogador.y,
        r,
        cabanaAtiva.interior.cx,
        cabanaAtiva.interior.cy,
        cabanaAtiva.interior.r
      );
      this._jogador.x = corr.x;
      this._jogador.y = corr.y;
    }

    this._cabanaAtual = cabanaAtiva?.id ?? null;
  }

  _verificarSaidaBorda() {
    const margem = 0.2;
    const j = this._jogador;
    return (
      j.x <= margem ||
      j.y <= margem ||
      j.x >= COLUNAS_AREA - margem ||
      j.y >= LINHAS_AREA  - margem
    );
  }

  _interagirComEntidade(entidade) {
    if (!entidade.persistente) {
      entidade.coletada = true;
    }
    this._cartasInteragidas.push(entidade.cartaId);
    if (typeof this.aoInteragir === "function") {
      this.aoInteragir(entidade.cartaId);
    }
  }

  _finalizar() {
    this._ativo = false;
    cancelAnimationFrame(this._raf);
    this._raf = null;
    this._input.desmontar();
    window.removeEventListener("resize", this._resize);
    if (typeof this.aoSair === "function") {
      this.aoSair(this._cartasInteragidas);
    }
  }

  _desenhar(alfa) {
    const estado = {
      gridTerreno: this._gridTerreno,
      obstaculos:  this._obstaculos,
      entidades:   this._entidades,
      cabanas:     this._cabanas,
      jogador:     this._jogador,
      colunas:     COLUNAS_AREA,
      linhas:      LINHAS_AREA,
      entidadeProxima: this._entidadeProxima,
      portalPerto: this._portalPerto,
      modoMapa: this._modoMapa,
      mapaInternoId: this._mapaInternoId,
      modoCombate: this._modoCombate,
      hitboxAtaque:
        this._modoCombate && this._jogador.ataqueRestante > 0
          ? hitboxAtaque(this._jogador)
          : null,
      hora:        this.horaAtual,
      fade:        this._fadeOpacidade,
      alfa,
    };
    this._render.desenhar(estado, PASSO_FIXO);
  }

  _aoRedimensionar() {
    const rect = this._canvas.parentElement?.getBoundingClientRect();
    const w = rect?.width  || window.innerWidth;
    const h = rect?.height || window.innerHeight;
    this._render.redimensionar(w, h);
  }
}
