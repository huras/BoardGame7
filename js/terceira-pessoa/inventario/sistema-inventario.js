import { criarHudInventario } from "./hud-inventario.js";
import { criarInventario } from "./inventario.js";

/**
 * Inventário do jogador (tecla I): cada corpo guarda o próprio equipamento. Aberto, o corpo para
 * e só a câmera responde, para ver o personagem de todos os lados.
 * @param {{
 *   pai: HTMLElement | null,
 *   entrada: { definirMenuAberto: (aberto: boolean) => void },
 *   camera: { inspecionar: (rumo: number | null) => void },
 * }} opcoes
 */
export function criarSistemaInventario({ pai, entrada, camera }) {
  const inventarios = new WeakMap();
  let atual = null;
  let aberto = false;
  const hud = criarHudInventario(pai, { aoFechar: fechar });

  function abrir(rumo) {
    if (!atual || aberto) return;
    aberto = true;
    entrada.definirMenuAberto(true);
    camera.inspecionar(rumo);
    hud.mostrar(atual);
  }

  function fechar() {
    if (!aberto) return;
    aberto = false;
    hud.esconder();
    entrada.definirMenuAberto(false);
    camera.inspecionar(null);
  }

  /** Zera as ações do corpo enquanto o painel está aberto; a câmera continua livre. */
  function neutralizar(e) {
    e.mover.x = 0;
    e.mover.y = 0;
    e.correr = false;
    e.pular = false;
    e.pularSegurando = false;
    e.dash = false;
    e.mirar = false;
    e.atirar = false;
    e.descer = false;
    e.agachar = false;
    e.zerarPlacar = false;
    e.arma = -1;
    e.trocarArma = 0;
    e.detonar = false;
    e.interagir = false;
    e.escanear = false;
    e.lanterna = false;
    e.cancelar = false;
    e.confirmar = false;
    e.alternarEspectador = false;
  }

  return {
    /** @param {import("../personagem-jogavel.js").PersonagemJogavel} personagem */
    definirPersonagem(personagem) {
      if (!inventarios.has(personagem)) {
        inventarios.set(personagem, criarInventario(personagem.pecas, { naMochila: personagem.mochilaInicial ?? [] }));
      }
      atual = inventarios.get(personagem);
      if (aberto) hud.mostrar(atual);
    },
    /**
     * @param {object} e retrato da entrada
     * @param {{ podeAbrir: boolean, rumo: number }} contexto
     */
    atualizar(e, { podeAbrir, rumo }) {
      if (aberto) {
        if (!podeAbrir || e.alternarInventario || e.cancelar) fechar();
        neutralizar(e);
      } else if (e.alternarInventario && podeAbrir) {
        abrir(rumo);
        neutralizar(e);
      }
    },
    /** Veste um item que o corpo atual tem. Devolve se o item ficou vestido. */
    vestir(id) {
      if (!atual) return false;
      if (Object.values(atual.equipados).includes(id)) return true;
      const lugar = atual.mochila.indexOf(id);
      if (lugar < 0) return false;
      atual.equipar(lugar);
      if (aberto) hud.mostrar(atual);
      return true;
    },
    fechar,
    get aberto() {
      return aberto;
    },
    get atual() {
      return atual;
    },
    /** Espada e escudo de aço vestidos juntos. */
    kitEspadaEscudo() {
      return atual?.equipados.arma === "espada-aco" && atual?.equipados.escudo === "escudo-aco";
    },
    liberar() {
      fechar();
      hud.liberar();
    },
  };
}
