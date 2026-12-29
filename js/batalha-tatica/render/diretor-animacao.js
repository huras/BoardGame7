import {
  MS_ATAQUE_APOIO_AVANCO,
  MS_ATAQUE_APOIO_RETORNO,
  MS_ATAQUE_AVANCO,
  MS_ATAQUE_RETORNO,
  MS_CAMERA_INIMIGO_MAX,
  MS_CAMERA_INIMIGO_MIN,
  MS_CAMERA_INIMIGO_POR_TILE,
  MS_CAPTURA,
  MS_ENTRADA_UNIDADE,
  MS_ESPERAR_PULSO,
  MS_FASE_BANNER,
  MS_FLASH_HIT,
  MS_MORTE,
  MS_NIVEL,
  MS_NUMERO_DANO,
  MS_PAUSA_ENTRE_ACOES,
  MS_POR_CELULA,
  MS_XP,
} from "../params.js";
import { TIPOS_EVENTO } from "../historico/tipos-evento.js";
import { calcularMovimento } from "../motor/caminho.js";
import { aplicarEvento } from "../motor/motor-tatica.js";
import { celulaEm, celulaImpassavelPara } from "../dados/terreno.js";
import {
  aguardarMs,
  chaveCelula,
  clonarProfundo,
  lerp,
  suavizar,
  suavizarEntradaSaida,
} from "../utilitarios.js";
import { marcarHitEstrutura } from "./hud-estrutura.js";
import { atualizarFacingUnidade } from "./facing-unidade.js";
import {
  tocarAtaqueUnidade,
  tocarBassClarinetAtaque,
  tocarFlipcard,
  tocarHitAtaqueUnidade,
  tocarNextLevel,
} from "../audio/sfx.js";

/**
 * Diretor de apresentação: anima eventos sem mutar o registro.
 * O estado lógico de exibição acompanha cada evento após sua animação.
 */
export function criarDiretorAnimacao({
  renderizador,
  hud,
  nivelUp,
  aoAposNivel,
  aoAposDerrota,
  aoAposDano,
  aoAposInvocacao,
}) {
  let cancelado = false;
  let ocupado = false;

  function foiCancelado() {
    return cancelado;
  }

  function cancelar() {
    cancelado = true;
    ocupado = false;
    renderizador.limparEfeitos();
    renderizador.limparTravas();
    hud.ocultarBannerFase?.();
  }

  function reiniciarCancelamento() {
    cancelado = false;
  }

  /**
   * @param {object[]} caminho
   * @param {string} unidadeId
   */
  /**
   * Tile livre adjacente para “chegar andando” (preferência: do lado do protagonista).
   * @param {object} estado
   * @param {object} unidade
   */
  function escolherOrigemEntrada(estado, unidade) {
    const key = estado.unidades.find((u) => u.id === "j1" && u.viva);
    const ocupado = new Set(
      estado.unidades
        .filter((u) => u.viva && u.id !== unidade.id)
        .map((u) => chaveCelula(u.x, u.y)),
    );
    const dirs = [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ];
    if (key) {
      dirs.sort((a, b) => {
        const da = Math.abs(unidade.x + a[0] - key.x) + Math.abs(unidade.y + a[1] - key.y);
        const db = Math.abs(unidade.x + b[0] - key.x) + Math.abs(unidade.y + b[1] - key.y);
        return da - db;
      });
    }
    for (const [dx, dy] of dirs) {
      const x = unidade.x + dx;
      const y = unidade.y + dy;
      const cel = celulaEm(estado.mapa, x, y);
      if (celulaImpassavelPara(cel, unidade)) continue;
      if (ocupado.has(chaveCelula(x, y))) continue;
      return { x, y };
    }
    return { x: unidade.x, y: unidade.y };
  }

  /**
   * Agrupa por classe na ordem de aparição (ex.: lobos juntos, rivais juntos).
   * @param {object[]} unidades
   * @returns {object[][]}
   */
  function chaveGrupoEntrada(u) {
    const classe = u.classe || "";
    // Slime Girl entra junto com os blobs; rivais/lobos/slimes em ondas próprias
    if (
      classe === "slimeGirl" ||
      classe === "slimeGirlRosa" ||
      classe === "slimeGirlVerde" ||
      classe === "slime"
    ) {
      return "slime";
    }
    if (classe === "goblinRival") return "goblinRival";
    if (classe === "lobo") return "lobo";
    return classe || u.id || "outro";
  }

  function agruparEntradaPorClasse(unidades) {
    const ordem = [];
    const mapa = new Map();
    for (const u of unidades || []) {
      const chave = chaveGrupoEntrada(u);
      if (!mapa.has(chave)) {
        mapa.set(chave, []);
        ordem.push(chave);
      }
      mapa.get(chave).push(u);
    }
    return ordem.map((k) => mapa.get(k));
  }

  /**
   * Fade-in + passo do tile adjacente até o destino final.
   * Mesma classe entra junta (slimes / lobos / rivais); câmera no centro do grupo.
   * @param {object} estado
   * @param {object[]} unidades
   */
  /**
   * Destino de fuga: tile adjacente longe do herói (espelho da entrada).
   * @param {object} estado
   * @param {object} unidade
   */
  function escolherDestinoFuga(estado, unidade) {
    const key = estado.unidades.find((u) => u.id === "j1" && u.viva);
    const ocupado = new Set(
      estado.unidades
        .filter((u) => u.viva && u.id !== unidade.id)
        .map((u) => chaveCelula(u.x, u.y)),
    );
    const dirs = [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ];
    if (key) {
      // Longe do herói primeiro
      dirs.sort((a, b) => {
        const da =
          Math.abs(unidade.x + a[0] - key.x) + Math.abs(unidade.y + a[1] - key.y);
        const db =
          Math.abs(unidade.x + b[0] - key.x) + Math.abs(unidade.y + b[1] - key.y);
        return db - da;
      });
    }
    for (const [dx, dy] of dirs) {
      const x = unidade.x + dx;
      const y = unidade.y + dy;
      const cel = celulaEm(estado.mapa, x, y);
      if (celulaImpassavelPara(cel, unidade)) continue;
      if (ocupado.has(chaveCelula(x, y))) continue;
      return { x, y };
    }
    return { x: unidade.x, y: unidade.y };
  }

  /**
   * Fuga = espelho da entrada (passo + fade-out).
   * @param {object} estado
   * @param {object} unidade
   */
  async function animarFugaUnidade(estado, unidade) {
    if (!unidade?.id) return;
    const viva = estado.unidades.find((u) => u.id === unidade.id && u.viva);
    if (!viva) return;

    const de = { x: viva.x, y: viva.y };
    const para = escolherDestinoFuga(estado, viva);

    if (renderizador.focarSuave) {
      await renderizador.focarSuave(de.x + 0.5, de.y + 0.5, {
        fracaoX: 0.5,
        fracaoY: 0.5,
      });
      if (foiCancelado()) return;
    }

    renderizador.travarUnidade(viva.id);
    tocarFlipcard();
    await aguardarMs(
      MS_ENTRADA_UNIDADE,
      (t) => {
        const s = suavizarEntradaSaida(t);
        renderizador.definirPosicaoVisual(
          viva.id,
          lerp(de.x, para.x, s),
          lerp(de.y, para.y, s),
        );
        renderizador.definirAlphaUnidade(viva.id, 1 - s);
        renderizador.definirEscalaUnidade?.(viva.id, lerp(1, 0.92, s));
      },
      foiCancelado,
    );
    renderizador.definirAlphaUnidade(viva.id, 0);
    renderizador.definirEscalaUnidade?.(viva.id, 0.92);
    // Mantém trava até UNIDADE_DERROTADA aplicar — evita flash no sync
  }

  async function animarEntradaUnidades(estado, unidades) {
    for (const grupo of agruparEntradaPorClasse(unidades)) {
      if (foiCancelado()) break;

      /** @type {{ id: string, destino: {x:number,y:number}, origem: {x:number,y:number} }[]} */
      const preparadas = [];
      for (const u of grupo) {
        const viva = estado.unidades.find((x) => x.id === u.id && x.viva);
        if (!viva) continue;
        preparadas.push({
          id: viva.id,
          destino: { x: viva.x, y: viva.y },
          origem: escolherOrigemEntrada(estado, viva),
        });
      }
      if (!preparadas.length) continue;

      let somaX = 0;
      let somaY = 0;
      for (const p of preparadas) {
        somaX += p.destino.x + 0.5;
        somaY += p.destino.y + 0.5;
      }
      const focoX = somaX / preparadas.length;
      const focoY = somaY / preparadas.length;
      if (renderizador.focarSuave) {
        await renderizador.focarSuave(focoX, focoY, {
          fracaoX: 0.5,
          fracaoY: 0.5,
        });
        if (foiCancelado()) break;
      }

      for (const p of preparadas) {
        renderizador.travarUnidade(p.id);
        renderizador.definirPosicaoVisual(p.id, p.origem.x, p.origem.y);
        renderizador.definirAlphaUnidade(p.id, 0);
        renderizador.definirEscalaUnidade?.(p.id, 0.92);
      }

      tocarFlipcard();
      await aguardarMs(
        MS_ENTRADA_UNIDADE,
        (t) => {
          const s = suavizarEntradaSaida(t);
          for (const p of preparadas) {
            renderizador.definirPosicaoVisual(
              p.id,
              lerp(p.origem.x, p.destino.x, s),
              lerp(p.origem.y, p.destino.y, s),
            );
            renderizador.definirAlphaUnidade(p.id, s);
            renderizador.definirEscalaUnidade?.(p.id, lerp(0.92, 1, s));
          }
        },
        foiCancelado,
      );

      for (const p of preparadas) {
        renderizador.definirPosicaoVisual(p.id, p.destino.x, p.destino.y);
        renderizador.definirAlphaUnidade(p.id, 1);
        renderizador.definirEscalaUnidade?.(p.id, 1);
        renderizador.destravarUnidade(p.id);
      }
    }
  }

  /**
   * @param {string} unidadeId
   * @param {{ x: number, y: number }[]} caminho
   * @param {{ seguirCamera?: boolean }} [opcoes]
   */
  async function animarCaminho(unidadeId, caminho, opcoes = {}) {
    if (!caminho?.length) return;
    renderizador.travarUnidade(unidadeId);
    const pts = caminho.length === 1 ? caminho : caminho;
    const seguir = Boolean(opcoes.seguirCamera && renderizador.focarSuave);
    const unidade = opcoes.unidade || null;

    if (seguir && !foiCancelado()) {
      const inicio = pts[0];
      await renderizador.focarSuave(inicio.x + 0.5, inicio.y + 0.5, {
        fracaoX: 0.5,
        fracaoY: 0.5,
        duracaoMinMs: MS_CAMERA_INIMIGO_MIN,
        duracaoMaxMs: MS_CAMERA_INIMIGO_MAX,
        duracaoPorTile: MS_CAMERA_INIMIGO_POR_TILE,
      });
    }

    for (let i = 1; i < pts.length; i++) {
      if (foiCancelado()) break;
      const de = pts[i - 1];
      const para = pts[i];
      atualizarFacingUnidade(unidade, para.x - de.x, para.y - de.y);
      await aguardarMs(
        MS_POR_CELULA,
        (t) => {
          const s = suavizarEntradaSaida(t);
          const x = lerp(de.x, para.x, s);
          const y = lerp(de.y, para.y, s);
          renderizador.definirPosicaoVisual(unidadeId, x, y);
          if (seguir && renderizador.panPara) {
            renderizador.panPara(x + 0.5, y + 0.5, 0.28);
          }
        },
        foiCancelado,
      );
      renderizador.definirPosicaoVisual(unidadeId, para.x, para.y);
      if (seguir && renderizador.panPara) {
        renderizador.panPara(para.x + 0.5, para.y + 0.5, 0.45);
      }
    }
    renderizador.destravarUnidade(unidadeId);
  }

  async function animarAtaque(
    atacanteId,
    defensorId,
    {
      dano,
      critico,
      unidadeAtacante = null,
      defensorOculto = false,
      ataqueApoio = false,
      indiceApoio = 0,
    } = {},
  ) {
    const posA = renderizador.obterPosicaoVisual(atacanteId);
    const posD = renderizador.obterPosicaoVisual(defensorId);
    if (!posA || !posD) return;

    const msAvanco = ataqueApoio ? MS_ATAQUE_APOIO_AVANCO : MS_ATAQUE_AVANCO;
    const msRetorno = ataqueApoio ? MS_ATAQUE_APOIO_RETORNO : MS_ATAQUE_RETORNO;
    const picoEscala = ataqueApoio ? 1.05 : 1.08;
    const alcMax = ataqueApoio ? 0.32 : 0.42;

    // Som só em ataque real (não tick de status em si mesmo)
    if (atacanteId !== defensorId) {
      tocarAtaqueUnidade(unidadeAtacante);
    }

    if (
      !ataqueApoio &&
      defensorOculto &&
      atacanteId !== defensorId &&
      renderizador.focarSuave &&
      !foiCancelado()
    ) {
      await renderizador.focarSuave(posD.x + 0.5, posD.y + 0.5, {
        fracaoX: 0.5,
        fracaoY: 0.5,
        duracaoMinMs: MS_CAMERA_INIMIGO_MIN,
        duracaoMaxMs: MS_CAMERA_INIMIGO_MAX,
        duracaoPorTile: MS_CAMERA_INIMIGO_POR_TILE,
      });
    }

    renderizador.travarUnidade(atacanteId);
    const dx = posD.x - posA.x;
    const dy = posD.y - posA.y;
    const dist = Math.max(0.001, Math.hypot(dx, dy));
    const alcance = Math.min(alcMax, dist * 0.45);
    const ox = (dx / dist) * alcance;
    const oy = (dy / dist) * alcance;

    // Vira o sprite na direção do golpe (mundo → billboard relativo à câmera).
    if (atacanteId !== defensorId) {
      atualizarFacingUnidade(unidadeAtacante, dx, dy);
    }

    await aguardarMs(
      msAvanco,
      (t) => {
        const s = suavizarEntradaSaida(t);
        renderizador.definirPosicaoVisual(atacanteId, posA.x + ox * s, posA.y + oy * s);
        renderizador.definirEscalaUnidade(atacanteId, lerp(1, picoEscala, s));
      },
      foiCancelado,
    );

    if (!foiCancelado()) {
      if (atacanteId !== defensorId) {
        tocarHitAtaqueUnidade(unidadeAtacante);
      }
      const off = ataqueApoio
        ? ((indiceApoio % 3) - 1) * 0.18
        : 0;
      const offY = ataqueApoio ? -0.12 - (indiceApoio % 2) * 0.08 : 0;
      if (defensorOculto) {
        // Moita: o jogador vê o golpe acertar “o vazio”
        renderizador.adicionarEfeito({
          tipo: "flash",
          x: posD.x,
          y: posD.y,
          cor: "#c8e8a0",
          duracao: MS_FLASH_HIT + 40,
        });
        renderizador.adicionarEfeito({
          tipo: "anel",
          x: posD.x,
          y: posD.y,
          cor: "rgba(140, 180, 90, 0.9)",
          duracao: MS_FLASH_HIT + 120,
        });
        renderizador.adicionarEfeito({
          tipo: "numero",
          x: posD.x,
          y: posD.y,
          texto: "?!",
          cor: "#e8ffb0",
          duracao: MS_NUMERO_DANO,
        });
        renderizador.adicionarEfeito({
          tipo: "numero",
          x: posD.x + 0.15 + off,
          y: posD.y - 0.2 + offY,
          texto: String(dano),
          cor: "#ffb0b0",
          duracao: MS_NUMERO_DANO,
        });
        renderizador.tremer(critico ? 8 : 5, MS_FLASH_HIT);
      } else {
        renderizador.adicionarEfeito({
          tipo: "flash",
          x: posD.x + off * 0.35,
          y: posD.y + offY * 0.35,
          cor: ataqueApoio
            ? "#d8f0ff"
            : critico
              ? "#ffe08a"
              : "#ffffff",
          duracao: ataqueApoio ? MS_FLASH_HIT - 40 : MS_FLASH_HIT,
        });
        renderizador.adicionarEfeito({
          tipo: "anel",
          x: posD.x,
          y: posD.y,
          cor: ataqueApoio
            ? "rgba(120, 190, 255, 0.8)"
            : critico
              ? "rgba(255, 200, 80, 0.85)"
              : "rgba(232, 120, 120, 0.75)",
          duracao: MS_FLASH_HIT + (ataqueApoio ? 40 : 80),
        });
        renderizador.adicionarEfeito({
          tipo: "numero",
          x: posD.x + off,
          y: posD.y + offY,
          texto: critico ? `${dano}!` : String(dano),
          cor: critico ? "#ffe08a" : ataqueApoio ? "#c8e8ff" : "#ffb0b0",
          duracao: MS_NUMERO_DANO,
        });
        renderizador.tremer(
          ataqueApoio ? (critico ? 4 : 2) : critico ? 7 : 4,
          ataqueApoio ? MS_FLASH_HIT - 60 : MS_FLASH_HIT,
        );
      }
    }

    await aguardarMs(
      msRetorno,
      (t) => {
        const s = suavizarEntradaSaida(t);
        renderizador.definirPosicaoVisual(
          atacanteId,
          posA.x + ox * (1 - s),
          posA.y + oy * (1 - s),
        );
        renderizador.definirEscalaUnidade(atacanteId, lerp(picoEscala, 1, s));
      },
      foiCancelado,
    );

    renderizador.definirPosicaoVisual(atacanteId, posA.x, posA.y);
    renderizador.definirEscalaUnidade(atacanteId, 1);
    renderizador.destravarUnidade(atacanteId);
  }

  async function animarMorte(unidadeId) {
    renderizador.travarUnidade(unidadeId);
    await aguardarMs(
      MS_MORTE,
      (t) => {
        const s = suavizar(t);
        renderizador.definirAlphaUnidade(unidadeId, 1 - s);
        renderizador.definirEscalaUnidade(unidadeId, lerp(1, 0.55, s));
      },
      foiCancelado,
    );
    // Mantém invisível — não reseta alpha (evita “ressuscitar” no diálogo)
    renderizador.definirAlphaUnidade(unidadeId, 0);
    renderizador.destravarUnidade(unidadeId);
  }

  async function animarEsperar(unidadeId) {
    await aguardarMs(
      MS_ESPERAR_PULSO,
      (t) => {
        const s = Math.sin(suavizar(t) * Math.PI);
        renderizador.definirEscalaUnidade(unidadeId, 1 + s * 0.1);
      },
      foiCancelado,
    );
    renderizador.definirEscalaUnidade(unidadeId, 1);
  }

  async function animarExperiencia(unidadeId, evento) {
    const pos = renderizador.obterPosicaoVisual(unidadeId);
    if (pos) {
      const bonus = evento.xpBonusDerrota > 0;
      renderizador.adicionarEfeito({
        tipo: "numero",
        x: pos.x,
        y: pos.y,
        texto: bonus ? `+${evento.xpGanha} XP!` : `+${evento.xpGanha} XP`,
        cor: bonus ? "#ffe08a" : "#9fd4ff",
        duracao: MS_XP,
      });
    }
    await aguardarMs(Math.round(MS_XP * 0.55), null, foiCancelado);
  }

  async function animarUsoItem(ev) {
    const pos =
      renderizador.obterPosicaoVisual(ev.alvoId || ev.unidadeId) ||
      renderizador.obterPosicaoVisual(ev.unidadeId);
    if (!pos) {
      await aguardarMs(280, null, foiCancelado);
      return;
    }
    const timeline = Boolean(ev.desbloqueiaTimeline);
    renderizador.adicionarEfeito({
      tipo: "anel",
      x: pos.x,
      y: pos.y,
      cor: timeline
        ? "rgba(120, 180, 255, 0.95)"
        : "rgba(120, 230, 160, 0.95)",
      duracao: 560,
    });
    renderizador.adicionarEfeito({
      tipo: "numero",
      x: pos.x,
      y: pos.y,
      texto: timeline
        ? "Tempo"
        : ev.cura > 0
          ? `+${ev.cura} HP`
          : ev.nome || "Item",
      cor: timeline ? "#a8d4ff" : "#9effc8",
      duracao: 720,
    });
    await aguardarMs(520, null, foiCancelado);
  }

  async function animarCaptura(ev) {
    const pos =
      renderizador.obterPosicaoVisual(ev.alvoId) ||
      renderizador.obterPosicaoVisual(ev.capturadorId);
    if (!pos) {
      await aguardarMs(MS_CAPTURA * 0.4, null, foiCancelado);
      return;
    }
    renderizador.adicionarEfeito({
      tipo: "anel",
      x: pos.x,
      y: pos.y,
      cor: ev.sucesso
        ? "rgba(120, 220, 180, 0.95)"
        : "rgba(220, 140, 80, 0.9)",
      duracao: MS_CAPTURA,
    });
    renderizador.adicionarEfeito({
      tipo: "numero",
      x: pos.x,
      y: pos.y,
      texto: ev.sucesso ? "Capturado!" : "Falhou!",
      cor: ev.sucesso ? "#9effc8" : "#ffb078",
      duracao: MS_CAPTURA,
    });
    if (ev.sucesso) {
      renderizador.tremer(5, MS_FLASH_HIT);
    }
    await aguardarMs(MS_CAPTURA * 0.7, null, foiCancelado);
  }

  async function animarNivel(estadoLocal, evento) {
    const u = estadoLocal.unidades.find((x) => x.id === evento.unidadeId);
    const pos = renderizador.obterPosicaoVisual(evento.unidadeId);
    if (pos) {
      renderizador.adicionarEfeito({
        tipo: "anel",
        x: pos.x,
        y: pos.y,
        cor: "rgba(120, 200, 255, 0.9)",
        duracao: MS_NIVEL,
      });
      renderizador.adicionarEfeito({
        tipo: "numero",
        x: pos.x,
        y: pos.y,
        texto: `Nv. ${evento.nivelDepois}!`,
        cor: "#ffe08a",
        duracao: MS_NIVEL,
      });
    }
    await aguardarMs(Math.min(420, MS_NIVEL * 0.35), null, foiCancelado);
    if (foiCancelado()) return;
    if (nivelUp?.apresentar && u) {
      await nivelUp.apresentar({
        unidade: u,
        evento,
        cancelado: foiCancelado,
      });
    } else {
      const nome = u?.nome || "Unidade";
      await hud.mostrarBannerFase?.(
        `${nome} subiu para o nível ${evento.nivelDepois}!`,
        "jogador",
        MS_NIVEL,
      );
    }
  }

  async function animarFase(fase, turno) {
    const titulo =
      fase === "jogador"
        ? "Fase do jogador"
        : fase === "aliado"
          ? "Fase aliada"
          : "Fase inimiga";
    tocarNextLevel();
    await hud.mostrarBannerFase?.(titulo, fase, MS_FASE_BANNER, {
      subtitulo: `Turno ${turno}`,
    });
  }

  function caminhoDoMovimento(estado, evento) {
    const unidade = estado.unidades.find((u) => u.id === evento.unidadeId);
    if (!unidade) {
      return [
        { x: evento.deX, y: evento.deY },
        { x: evento.paraX, y: evento.paraY },
      ];
    }
    const { caminhos } = calcularMovimento(estado, unidade);
    const chave = chaveCelula(evento.paraX, evento.paraY);
    return (
      caminhos.get(chave) || [
        { x: evento.deX, y: evento.deY },
        { x: evento.paraX, y: evento.paraY },
      ]
    );
  }

  /**
   * @param {object} estadoAntes
   * @param {object[]} eventos
   * @param {{ caminhosPreferidos?: Map<string, object[]>, aoAtualizarEstado?: (e: object) => void }} [opcoes]
   * @returns {Promise<object>} estado após aplicar eventos visualmente
   */
  async function apresentar(estadoAntes, eventos, opcoes = {}) {
    if (!eventos?.length) return { cancelado: false, estado: estadoAntes };

    reiniciarCancelamento();
    ocupado = true;
    const estadoLocal = clonarProfundo(estadoAntes);
    let turnoAtual = estadoLocal.turno;
    opcoes.aoAtualizarEstado?.(estadoLocal);

    for (let i = 0; i < eventos.length; i++) {
      if (foiCancelado()) break;
      const ev = eventos[i];
      let aplicadoCedo = false;

      switch (ev.tipo) {
        case TIPOS_EVENTO.UNIDADE_MOVIDA: {
          // Stack: vários UNIDADE_MOVIDA com mesmo de/para → anima em paralelo
          /** @type {object[]} */
          const lote = [ev];
          while (i + 1 < eventos.length) {
            const n = eventos[i + 1];
            if (n.tipo !== TIPOS_EVENTO.UNIDADE_MOVIDA) break;
            if (
              n.deX !== ev.deX ||
              n.deY !== ev.deY ||
              n.paraX !== ev.paraX ||
              n.paraY !== ev.paraY
            ) {
              break;
            }
            lote.push(n);
            i += 1;
          }
          const prefKey = `${ev.unidadeId}:${ev.paraX},${ev.paraY}`;
          const caminhoLead =
            opcoes.caminhosPreferidos?.get(prefKey) ||
            caminhoDoMovimento(estadoLocal, ev);
          const movente = estadoLocal.unidades.find(
            (u) => u.id === ev.unidadeId,
          );
          const seguirCamera = movente?.equipe === "inimigo";
          await Promise.all(
            lote.map((movEv) => {
              const chave = `${movEv.unidadeId}:${movEv.paraX},${movEv.paraY}`;
              const caminho =
                opcoes.caminhosPreferidos?.get(chave) || caminhoLead;
              const uMov = estadoLocal.unidades.find(
                (u) => u.id === movEv.unidadeId,
              );
              return animarCaminho(movEv.unidadeId, caminho, {
                seguirCamera: seguirCamera && movEv.unidadeId === ev.unidadeId,
                unidade: uMov,
              });
            }),
          );
          for (const movEv of lote) {
            aplicarEvento(estadoLocal, movEv);
          }
          renderizador.sincronizarComEstado?.(estadoLocal);
          opcoes.aoAtualizarEstado?.(estadoLocal);
          aplicadoCedo = true;
          break;
        }
        case TIPOS_EVENTO.ITEM_COLETADO: {
          const pos = renderizador.obterPosicaoVisual(ev.unidadeId) || {
            x: ev.x,
            y: ev.y,
          };
          renderizador.adicionarEfeito({
            tipo: "anel",
            x: pos.x,
            y: pos.y,
            cor: "rgba(255, 200, 100, 0.9)",
            duracao: 520,
          });
          renderizador.adicionarEfeito({
            tipo: "numero",
            x: pos.x,
            y: pos.y,
            texto: ev.nome || "Item",
            cor: "#ffd078",
            duracao: 700,
          });
          await aguardarMs(420, null, foiCancelado);
          break;
        }
        case TIPOS_EVENTO.ITEM_USADO: {
          await animarUsoItem(ev);
          break;
        }
        case TIPOS_EVENTO.ITEM_EQUIPADO: {
          const posEq = renderizador.obterPosicaoVisual(ev.unidadeId);
          if (posEq) {
            renderizador.adicionarEfeito({
              tipo: "numero",
              x: posEq.x,
              y: posEq.y,
              texto: ev.nome || "Equipado",
              cor: "#ffd078",
              duracao: 520,
            });
          }
          await aguardarMs(280, null, foiCancelado);
          break;
        }
        case TIPOS_EVENTO.UNIDADE_PACIFICADA: {
          const posAlvo =
            renderizador.obterPosicaoVisual(ev.alvoId) ||
            renderizador.obterPosicaoVisual(ev.unidadeId);
          if (posAlvo) {
            renderizador.adicionarEfeito({
              tipo: "anel",
              x: posAlvo.x,
              y: posAlvo.y,
              cor: "rgba(160, 220, 255, 0.9)",
              duracao: 640,
            });
            renderizador.adicionarEfeito({
              tipo: "numero",
              x: posAlvo.x,
              y: posAlvo.y,
              texto: "Calma…",
              cor: "#a8e0ff",
              duracao: 720,
            });
          }
          await aguardarMs(520, null, foiCancelado);
          break;
        }
        case TIPOS_EVENTO.DANO_APLICADO: {
          const atacante = estadoLocal.unidades.find(
            (u) => u.id === ev.atacanteId,
          );
          const defensor = estadoLocal.unidades.find(
            (u) => u.id === ev.defensorId,
          );
          if (defensor?.estrutura) marcarHitEstrutura(defensor.id);
          await animarAtaque(ev.atacanteId, ev.defensorId, {
            dano: ev.dano,
            critico: ev.critico,
            unidadeAtacante: atacante,
            defensorOculto: Boolean(defensor?.ocultaAteCena),
            ataqueApoio: Boolean(ev.ataqueApoio || ev.ataqueGrupo),
            indiceApoio: ev.indiceApoio ?? 0,
          });
          // Reinicia a janela de 2s após o golpe (visível durante o ataque + depois)
          if (defensor?.estrutura) marcarHitEstrutura(defensor.id);
          break;
        }
        case TIPOS_EVENTO.STATUS_APLICADO: {
          await aguardarMs(180, null, foiCancelado);
          break;
        }
        case TIPOS_EVENTO.STATUS_TICK: {
          if (ev.dano > 0) {
            await animarAtaque(ev.unidadeId, ev.unidadeId, {
              dano: ev.dano,
              critico: false,
            });
          } else {
            await aguardarMs(120, null, foiCancelado);
          }
          break;
        }
        case TIPOS_EVENTO.UNIDADE_DERROTADA: {
          if (ev.motivo === "fuga") {
            const fugitiva = estadoLocal.unidades.find(
              (u) => u.id === ev.unidadeId && u.viva,
            );
            if (fugitiva) {
              await animarFugaUnidade(estadoLocal, fugitiva);
            } else {
              renderizador.definirAlphaUnidade(ev.unidadeId, 0);
            }
          } else {
            await animarMorte(ev.unidadeId);
          }
          // Aplica a morte antes de qualquer diálogo — peça some de vez
          aplicarEvento(estadoLocal, ev);
          renderizador.destravarUnidade?.(ev.unidadeId);
          renderizador.sincronizarComEstado?.(estadoLocal);
          opcoes.aoAtualizarEstado?.(estadoLocal);
          if (!foiCancelado() && aoAposDerrota && ev.motivo !== "fuga") {
            const morta = estadoLocal.unidades.find((u) => u.id === ev.unidadeId);
            await aoAposDerrota(ev, estadoLocal, morta);
          }
          break;
        }
        case TIPOS_EVENTO.TERRENO_ALTERADO: {
          aplicarEvento(estadoLocal, ev);
          renderizador.reconstruirTerreno?.(estadoLocal.mapa);
          renderizador.sincronizarComEstado?.(estadoLocal);
          opcoes.aoAtualizarEstado?.(estadoLocal);
          break;
        }
        case TIPOS_EVENTO.UNIDADES_REVELADAS: {
          // Aplica cedo para o canvas desenhar durante a entrada
          aplicarEvento(estadoLocal, ev);
          renderizador.sincronizarComEstado?.(estadoLocal);
          const ocultaAteCena = ev.motivo === "ocultaAteCena";
          for (const u of ev.unidades || []) {
            const viva = estadoLocal.unidades.find((x) => x.id === u.id);
            if (!viva) continue;
            renderizador.travarUnidade(viva.id);
            renderizador.definirAlphaUnidade(viva.id, 0);
            renderizador.definirEscalaUnidade?.(viva.id, 0.92);
            if (ocultaAteCena) {
              // Presente no estado (tooltip/câmera), peça invisível até revelarPeca
              renderizador.definirPosicaoVisual(viva.id, viva.x, viva.y);
            } else {
              const origem = escolherOrigemEntrada(estadoLocal, viva);
              renderizador.definirPosicaoVisual(viva.id, origem.x, origem.y);
            }
          }
          opcoes.aoAtualizarEstado?.(estadoLocal);

          if (ocultaAteCena) {
            break;
          }

          if (ev.motivo === "invocacaoSlimeGirl") {
            tocarBassClarinetAtaque();
            const u = ev.unidades?.[0];
            if (u) {
              renderizador.adicionarEfeito({
                tipo: "anel",
                x: u.x,
                y: u.y,
                cor: "rgba(120, 220, 255, 0.95)",
                duracao: 640,
              });
              renderizador.adicionarEfeito({
                tipo: "numero",
                x: u.x,
                y: u.y,
                texto: "Spawn!",
                cor: "#9ee7ff",
                duracao: 700,
              });
            }
          }

          await animarEntradaUnidades(estadoLocal, ev.unidades || []);

          if (
            ev.motivo === "invocacaoSlimeGirl" &&
            !foiCancelado() &&
            aoAposInvocacao
          ) {
            await aoAposInvocacao(ev, estadoLocal);
          }
          break;
        }
        case TIPOS_EVENTO.EXPERIENCIA_GANHA: {
          const uXp = estadoLocal.unidades.find((x) => x.id === ev.unidadeId);
          // Espiãs ocultas sobem de nível em silêncio (lore) — sem flutuante
          if (!uXp?.ocultaAteCena) {
            await animarExperiencia(ev.unidadeId, ev);
          }
          break;
        }
        case TIPOS_EVENTO.NIVEL_SUBIU: {
          // Aplica antes do overlay — ficha mostra stats já atualizados + pills
          aplicarEvento(estadoLocal, ev);
          renderizador.sincronizarComEstado?.(estadoLocal);
          opcoes.aoAtualizarEstado?.(estadoLocal);
          const uNv = estadoLocal.unidades.find((x) => x.id === ev.unidadeId);
          if (!uNv?.ocultaAteCena) {
            await animarNivel(estadoLocal, ev);
            if (!foiCancelado() && aoAposNivel) {
              await aoAposNivel(ev, estadoLocal);
            }
          }
          break;
        }
        case TIPOS_EVENTO.CAPTURA_RESOLVIDA: {
          await animarCaptura(ev);
          break;
        }
        case TIPOS_EVENTO.UNIDADE_AGIDA: {
          const anterior = eventos[i - 1];
          const veioDeAcao =
            anterior &&
            (anterior.tipo === TIPOS_EVENTO.DANO_APLICADO ||
              anterior.tipo === TIPOS_EVENTO.UNIDADE_DERROTADA ||
              anterior.tipo === TIPOS_EVENTO.EXPERIENCIA_GANHA ||
              anterior.tipo === TIPOS_EVENTO.NIVEL_SUBIU ||
              anterior.tipo === TIPOS_EVENTO.ITEM_COLETADO ||
              anterior.tipo === TIPOS_EVENTO.ITEM_USADO ||
              anterior.tipo === TIPOS_EVENTO.CAPTURA_RESOLVIDA);
          if (!veioDeAcao) await animarEsperar(ev.unidadeId);
          break;
        }
        case TIPOS_EVENTO.TURNO_AVANCOU: {
          turnoAtual = ev.turno;
          break;
        }
        case TIPOS_EVENTO.FASE_MUDOU: {
          const turnoBanner =
            ev.fase === "jogador" ? turnoAtual : estadoLocal.turno;
          await animarFase(ev.fase, turnoBanner);
          if (ev.fase === "jogador" && !foiCancelado()) {
            const key = estadoLocal.unidades.find(
              (u) => u.id === "j1" && u.viva,
            );
            if (key && renderizador.focarSuave) {
              await renderizador.focarSuave(key.x + 0.5, key.y + 0.5, {
                fracaoX: 0.5,
                fracaoY: 0.5,
              });
            }
          }
          break;
        }
        default:
          break;
      }

      if (foiCancelado()) break;

      // Já aplicados cedo no case correspondente
      if (
        !aplicadoCedo &&
        ev.tipo !== TIPOS_EVENTO.UNIDADES_REVELADAS &&
        ev.tipo !== TIPOS_EVENTO.UNIDADE_DERROTADA &&
        ev.tipo !== TIPOS_EVENTO.TERRENO_ALTERADO &&
        ev.tipo !== TIPOS_EVENTO.NIVEL_SUBIU
      ) {
        aplicarEvento(estadoLocal, ev);
        renderizador.sincronizarComEstado?.(estadoLocal);
        opcoes.aoAtualizarEstado?.(estadoLocal);
      }

      // Diálogo pós-dano: só no último golpe do combo (ignora apoios / mid-combo)
      if (
        ev.tipo === TIPOS_EVENTO.DANO_APLICADO &&
        !ev.ataqueApoio &&
        !foiCancelado() &&
        aoAposDano
      ) {
        const mataNesteCombo =
          eventos[i + 1]?.tipo === TIPOS_EVENTO.UNIDADE_DERROTADA &&
          eventos[i + 1]?.unidadeId === ev.defensorId;
        let haMaisGolpeNoAlvo = false;
        for (let j = i + 1; j < eventos.length; j++) {
          const n = eventos[j];
          if (
            n.tipo === TIPOS_EVENTO.DANO_APLICADO &&
            n.defensorId === ev.defensorId
          ) {
            haMaisGolpeNoAlvo = true;
            break;
          }
          if (
            n.tipo === TIPOS_EVENTO.UNIDADE_DERROTADA ||
            n.tipo === TIPOS_EVENTO.UNIDADE_AGIDA ||
            n.tipo === TIPOS_EVENTO.FASE_MUDOU
          ) {
            break;
          }
        }
        if (!mataNesteCombo && !haMaisGolpeNoAlvo) {
          await aguardarMs(180, null, foiCancelado);
          if (!foiCancelado()) await aoAposDano(ev, estadoLocal);
        }
      }

      if (
        ev.tipo === TIPOS_EVENTO.UNIDADE_MOVIDA ||
        ev.tipo === TIPOS_EVENTO.ITEM_COLETADO ||
        ev.tipo === TIPOS_EVENTO.ITEM_USADO ||
        ev.tipo === TIPOS_EVENTO.DANO_APLICADO ||
        ev.tipo === TIPOS_EVENTO.CAPTURA_RESOLVIDA ||
        ev.tipo === TIPOS_EVENTO.UNIDADES_REVELADAS ||
        ev.tipo === TIPOS_EVENTO.FASE_MUDOU
      ) {
        await aguardarMs(MS_PAUSA_ENTRE_ACOES, null, foiCancelado);
      }
    }

    const cancelou = foiCancelado();
    ocupado = false;
    return { cancelado: cancelou, estado: estadoLocal };
  }

  return {
    get ocupado() {
      return ocupado;
    },
    apresentar,
    cancelar,
    /**
     * Fade-in + passo de entrada (ex.: Brekka após tooltip no diálogo).
     * @param {object} estadoFonte
     * @param {object[]} unidades
     */
    revelarEntrada(estadoFonte, unidades) {
      reiniciarCancelamento();
      return animarEntradaUnidades(estadoFonte, unidades);
    },
    /**
     * Fade-out + passo de saída (espelho de revelarEntrada).
     * @param {object} estadoFonte
     * @param {object} unidade
     */
    ocultarSaida(estadoFonte, unidade) {
      reiniciarCancelamento();
      return animarFugaUnidade(estadoFonte, unidade);
    },
  };
}
