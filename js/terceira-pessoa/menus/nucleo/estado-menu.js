/**
 * Máquina de navegação do menu, sem DOM. Recebe comandos e devolve eventos para o anfitrião.
 * @param {Record<string, import("./itens-menu.js").TelaMenu>} telas
 * @param {string} [raiz]
 */
export function criarEstadoMenu(telas, raiz = "principal") {
  const pilha = [{ tela: raiz, indice: telas[raiz].inicial ?? 0 }];
  let modo = "ativo"; // ativo | oculto | saindo

  const topo = () => pilha[pilha.length - 1];
  const itens = () => telas[topo().tela].itens;

  function mover(passo) {
    const n = itens().length;
    topo().indice = (topo().indice + passo + n) % n;
    return { tipo: "selecao", item: itens()[topo().indice] };
  }

  function voltar() {
    if (pilha.length <= 1) return null;
    pilha.pop();
    return { tipo: "tela", tela: topo().tela, voltando: true };
  }

  function confirmar() {
    const item = itens()[topo().indice];
    if (item.ajuste) return { tipo: "ajuste", item, passo: 1, circular: true };
    const acao = item.acao;
    if (acao.startsWith("abrir:")) {
      const tela = acao.slice(6);
      pilha.push({ tela, indice: telas[tela].inicial ?? 0 });
      return { tipo: "tela", tela, voltando: false };
    }
    if (acao === "voltar") return voltar();
    if (acao === "ocultar") {
      modo = "oculto";
      return { tipo: "oculto" };
    }
    modo = "saindo";
    return { tipo: "acao", acao, item };
  }

  /**
   * @param {"cima" | "baixo" | "esquerda" | "direita" | "confirmar" | "voltar" | "qualquer"} comando
   */
  function comando(comando) {
    if (modo === "saindo") return null;
    if (modo === "oculto") {
      modo = "ativo";
      return { tipo: "visivel" };
    }
    switch (comando) {
      case "cima":
        return mover(-1);
      case "baixo":
        return mover(1);
      case "esquerda":
      case "direita": {
        const item = itens()[topo().indice];
        if (!item.ajuste) return null;
        return { tipo: "ajuste", item, passo: comando === "esquerda" ? -1 : 1, circular: item.ajuste.valores.length === 2 };
      }
      case "confirmar":
        return confirmar();
      case "voltar":
        return voltar();
      default:
        return null;
    }
  }

  function selecionar(indice) {
    if (modo !== "ativo" || indice === topo().indice || !itens()[indice]) return null;
    topo().indice = indice;
    return { tipo: "selecao", item: itens()[indice] };
  }

  return {
    comando,
    selecionar,
    get modo() {
      return modo;
    },
    get tela() {
      return topo().tela;
    },
    get definicao() {
      return telas[topo().tela];
    },
    get indice() {
      return topo().indice;
    },
    get item() {
      return itens()[topo().indice];
    },
  };
}
