import {
  criarEstadoMapaMundoVazio,
  obterNoMapaMundo,
  resolverDestinoNo,
  restaurarEstadoMapaMundo,
} from "../dados/mapa-mundo.js";
import { cortinaEntrada, cortinaSaida, MS_FADE_MAPA } from "./transicao-mapa.js";
import { criarPresenterMapa3d } from "./presenter-3d.js";

/**
 * FSM do tabuleiro mundial (tiles 3D de estágio).
 * @param {HTMLElement} raiz
 * @param {{
 *   obterProgresso: () => import("../exploracao/mundo.js").ProgressoMundo,
 *   obterEstadoMapa: () => { noAtualId: string, presenter: "3d" },
 *   definirEstadoMapa: (e: { noAtualId: string, presenter: "3d" }) => void,
 *   fadeTela: (op: number, ms?: number) => Promise<void> | void,
 *   fadeOst: (ms?: number) => Promise<void> | void,
 *   tocarOstMapa?: () => void,
 *   aoViajar: (destino: ReturnType<typeof resolverDestinoNo>, noId: string) => Promise<void> | void,
 * }} deps
 */
export function criarFaseMapaMundo(raiz, deps) {
  /** @type {ReturnType<typeof criarPresenterMapa3d> | null} */
  let ativo = null;
  let aberta = false;

  function garantirEstado() {
    const atual = deps.obterEstadoMapa?.();
    if (atual?.noAtualId) return restaurarEstadoMapaMundo(atual);
    const criado = criarEstadoMapaMundoVazio();
    deps.definirEstadoMapa(criado);
    return criado;
  }

  function garantirPresenter() {
    if (!ativo) ativo = criarPresenterMapa3d(raiz);
    return ativo;
  }

  function ligarCallbacks(p) {
    p.aoSelecionarNo((id) => {
      const est = garantirEstado();
      est.noAtualId = id;
      deps.definirEstadoMapa(est);
    });
    p.aoConfirmar((id) => {
      void confirmarViagem(id);
    });
  }

  function sincronizarPresenter() {
    const est = garantirEstado();
    const progresso = deps.obterProgresso();
    if (!ativo) return;
    ativo.definirEstado({
      noAtualId: est.noAtualId,
      progresso,
    });
  }

  /**
   * @param {{ noAtualId?: string, comCortina?: boolean }} [opcoes]
   */
  async function abrir(opcoes = {}) {
    const est = garantirEstado();
    est.presenter = "3d";
    if (opcoes.noAtualId && obterNoMapaMundo(opcoes.noAtualId)) {
      est.noAtualId = opcoes.noAtualId;
    }
    deps.definirEstadoMapa(est);

    const comCortina = opcoes.comCortina !== false;
    if (comCortina) {
      await cortinaEntrada({
        fadeTela: deps.fadeTela,
        fadeOst: deps.fadeOst,
        ms: MS_FADE_MAPA,
      });
    }

    ativo = garantirPresenter();
    ligarCallbacks(ativo);
    ativo.montar();
    sincronizarPresenter();
    aberta = true;
    deps.tocarOstMapa?.();

    if (comCortina) {
      await cortinaSaida({ fadeTela: deps.fadeTela, ms: MS_FADE_MAPA });
    }
    await ativo.animarFocoNo?.(est.noAtualId);
  }

  async function fechar(opcoes = {}) {
    if (!aberta) return;
    const comCortina = opcoes.comCortina !== false;
    if (comCortina) {
      await cortinaEntrada({
        fadeTela: deps.fadeTela,
        fadeOst: deps.fadeOst,
        ms: MS_FADE_MAPA,
      });
    }
    ativo?.desmontar();
    aberta = false;
  }

  /**
   * @param {string} noId
   */
  async function confirmarViagem(noId) {
    const no = obterNoMapaMundo(noId);
    const progresso = deps.obterProgresso();
    const destino = resolverDestinoNo(no, progresso);
    if (destino.tipo === "bloqueado") return;

    const est = garantirEstado();
    est.noAtualId = noId;
    deps.definirEstadoMapa(est);

    await fechar({ comCortina: true });
    await deps.aoViajar(destino, noId);
  }

  return {
    abrir,
    fechar,
    estaAberta: () => aberta,
    sincronizar: sincronizarPresenter,
    confirmarViagem,
    dispose() {
      ativo?.dispose();
      ativo = null;
      aberta = false;
    },
  };
}
