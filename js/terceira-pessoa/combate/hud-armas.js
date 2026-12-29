import * as THREE from "three";

const hex = (cor) => `#${cor.toString(16).padStart(6, "0")}`;

/**
 * HUD das armas: painel com as quatro armas (tecla, nome, cor, a selecionada em destaque e a
 * que está trocando), linha de status sob a mira e o colchete de trava projetado sobre o alvo.
 * Só escreve no DOM quando algo muda.
 * @param {{ painel?: HTMLElement | null, status?: HTMLElement | null, trava?: HTMLElement | null }} elementos
 * @param {{ id: string, nome: string, cor: number }[]} armas
 */
export function criarHudArmas({ painel = null, status = null, trava = null }, armas) {
  const itens = new Map();
  if (painel) {
    painel.replaceChildren();
    armas.forEach((arma, i) => {
      const item = document.createElement("li");
      item.className = "terceira-pessoa__arma";
      item.dataset.armaId = arma.id;
      item.style.setProperty("--cor-arma", hex(arma.cor));
      const tecla = document.createElement("kbd");
      tecla.textContent = String(i + 1);
      const nome = document.createElement("span");
      nome.textContent = arma.nome;
      item.append(tecla, nome);
      painel.append(item);
      itens.set(arma.id, item);
    });
    painel.hidden = false;
  }

  const projetado = new THREE.Vector3();
  let selecionadaEscrita = null;
  let trocandoEscrita = null;
  let statusEscrito = null;
  let alertaEscrito = null;
  let travaVisivel = null;
  let travaEstado = null;
  let travaX = "";
  let travaY = "";
  let travaFracao = -1;

  function escreverTrava(dados, camera, visivelMira) {
    if (!trava) return;
    let visivel = visivelMira && dados !== null;
    if (visivel) {
      projetado.copy(dados.ponto).project(camera);
      visivel = projetado.z < 1 && Math.abs(projetado.x) <= 1.1 && Math.abs(projetado.y) <= 1.1;
    }
    if (visivel !== travaVisivel) {
      travaVisivel = visivel;
      trava.hidden = !visivel;
    }
    if (!visivel) return;
    const x = `${((projetado.x + 1) * 50).toFixed(2)}%`;
    const y = `${((1 - projetado.y) * 50).toFixed(2)}%`;
    if (x !== travaX) {
      travaX = x;
      trava.style.left = x;
    }
    if (y !== travaY) {
      travaY = y;
      trava.style.top = y;
    }
    const estado = dados.travado ? "travado" : "travando";
    if (estado !== travaEstado) {
      travaEstado = estado;
      trava.dataset.estado = estado;
    }
    const fracao = Math.round(dados.fracao * 20) / 20;
    if (fracao !== travaFracao) {
      travaFracao = fracao;
      trava.style.setProperty("--fracao", String(fracao));
    }
  }

  return {
    /**
     * @param {{
     *   selecionada: string,
     *   trocando: boolean,
     *   status: string,
     *   alerta: boolean,
     *   trava: { ponto: THREE.Vector3, fracao: number, travado: boolean } | null,
     *   camera: THREE.Camera,
     *   miraVisivel: boolean,
     * }} e
     */
    atualizar(e) {
      if (e.selecionada !== selecionadaEscrita) {
        itens.get(selecionadaEscrita)?.removeAttribute("data-ativa");
        itens.get(e.selecionada)?.setAttribute("data-ativa", "");
        selecionadaEscrita = e.selecionada;
      }
      if (e.trocando !== trocandoEscrita) {
        trocandoEscrita = e.trocando;
        painel?.toggleAttribute("data-trocando", e.trocando);
      }
      const texto = e.miraVisivel ? e.status : "";
      if (status && texto !== statusEscrito) {
        statusEscrito = texto;
        status.textContent = texto;
        status.hidden = texto === "";
      }
      if (status && e.alerta !== alertaEscrito) {
        alertaEscrito = e.alerta;
        status.toggleAttribute("data-alerta", e.alerta);
      }
      escreverTrava(e.trava, e.camera, e.miraVisivel);
    },
    esconder() {
      if (painel) {
        painel.hidden = true;
        painel.replaceChildren();
      }
      if (status) status.hidden = true;
      if (trava) trava.hidden = true;
      itens.clear();
    },
  };
}
