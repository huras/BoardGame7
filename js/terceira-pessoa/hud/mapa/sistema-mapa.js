import { neutralizarEntrada } from "../../entrada-controle.js";
import { criarCamadaPlanta } from "../minimapa/camada-planta.js";
import { criarHudMinimapa } from "../minimapa/hud-minimapa.js";
import { areaDaCaptura, criarCapturaMapa } from "./captura-mapa.js";
import { criarEstadoMapa, areaDeAbertura } from "./estado-mapa.js";
import { criarHudMapa } from "./hud-mapa.js";
import { criarVistaMapa } from "./vista-mapa.js";

/** px/s do mapa andando pelo teclado ou analógico. */
const VELOCIDADE_PAN = 700;
const ZOOM_POR_SEGUNDO = 2.4;

/**
 * Minimapa e mapa aberto (tecla M ou clique no nome da sala). Aberto, o corpo para e a entrada
 * move o mapa.
 * @param {{ pai: HTMLElement | null, entrada: ReturnType<typeof import("../../entrada-controle.js").criarEntradaControle>,
 *   renderer: import("three").WebGLRenderer, cena: import("three").Scene }} opcoes
 */
export function criarSistemaMapa({ pai, entrada, renderer, cena }) {
  const estado = criarEstadoMapa();
  const vista = criarVistaMapa();
  const fotos = criarCapturaMapa({ renderer, cena });
  let cenario = null;
  let camada = null;
  let versao = -1;
  let aberto = false;
  let pedido = false;
  let travadoAntes = false;
  let foto;
  let dispositivo = "teclado";

  const mini = criarHudMinimapa(pai, estado, () => (pedido = true));
  const ponto = { x: 0, z: 0 };
  const tela = { x: 0, y: 0 };

  function centrar() {
    vista.centrarEm(estado.pose.x, estado.pose.z);
  }

  function marcar(px, py) {
    if (estado.alfinete) {
      vista.paraTela(estado.alfinete.x, estado.alfinete.z, tela);
      if (Math.hypot(tela.x - px, tela.y - py) < 14 || Math.hypot(tela.x - px, tela.y - 12 - py) < 12) {
        estado.marcar(null);
        return;
      }
    }
    vista.paraMundo(px, py, ponto);
    const l = estado.limites;
    estado.marcar(Math.min(l.x1, Math.max(l.x0, ponto.x)), Math.min(l.z1, Math.max(l.z0, ponto.z)));
  }

  const hud = criarHudMapa(pai, { vista, aoFechar: () => fechar(), aoCentrar: centrar, aoMarcar: marcar, aoLimpar: () => estado.marcar(null) });

  function fotografar() {
    if (foto !== undefined) return;
    try {
      foto = fotos.capturar(cenario, estado.limites);
    } catch (erro) {
      console.warn("Mapa sem imagem do cenário:", erro);
      foto = null;
    }
  }

  function abrir() {
    if (aberto || !estado.ativo) return;
    aberto = true;
    travadoAntes = entrada.travado;
    entrada.definirMenuAberto(true);
    fotografar();
    hud.mostrar(estado);
    hud.medir();
    vista.abrir(areaDaCaptura(estado.limites), areaDeAbertura(estado), estado.pose, true);
  }

  function fechar(devolverMouse = true) {
    if (!aberto) return;
    aberto = false;
    hud.esconder();
    entrada.definirMenuAberto(false);
    mini.aoMudarNevoa();
    if (devolverMouse && travadoAntes) entrada.travarMouse();
  }

  function comandar(dt, e) {
    dispositivo = e.dispositivo;
    if (e.cancelar || e.alternarMapa) {
      fechar(e.alternarMapa);
      return;
    }
    let zoom = -e.zoom * 0.18;
    if (e.dispositivo === "controle") zoom += ((e.atirar ? 1 : 0) - (e.mirar ? 1 : 0)) * Math.log(ZOOM_POR_SEGUNDO) * dt;
    if (zoom) vista.ampliar(Math.exp(zoom));
    if (e.mover.x || e.mover.y) vista.arrastar(-e.mover.x * VELOCIDADE_PAN * dt, e.mover.y * VELOCIDADE_PAN * dt);
    if (e.dispositivo === "controle") {
      if (e.pular) marcar(vista.largura / 2, vista.altura / 2);
      if (e.interagir) centrar();
      if (e.dash) vista.enquadrarTudo();
    } else {
      if (e.agachar) centrar();
      if (e.pular || e.confirmar) vista.enquadrarTudo();
    }
  }

  return {
    /** @param {import("../../cenario.js").Cenario} novo @param {string} titulo */
    definirCenario(novo, titulo) {
      fechar(false);
      cenario = novo;
      foto = undefined;
      estado.definirPlanta(novo.planta, titulo);
      camada = estado.limites ? criarCamadaPlanta(estado.planta) : null;
      versao = -1;
      pedido = false;
      mini.definirPlanta(camada);
    },
    /** Antes dos outros controles: com o mapa aberto, a entrada fica toda com ele. */
    controlar(dt, e, podeAbrir) {
      const alternar = e.alternarMapa || pedido;
      pedido = false;
      if (aberto) {
        if (!podeAbrir) fechar(false);
        else comandar(dt, e);
        neutralizarEntrada(e);
      } else if (alternar && podeAbrir) {
        dispositivo = e.dispositivo;
        abrir();
        if (aberto) neutralizarEntrada(e);
      } else dispositivo = e.dispositivo;
      e.alternarMapa = false;
    },
    /** @param {Parameters<typeof estado.atualizar>[1]} quadro */
    atualizar(dt, quadro) {
      const mudou = estado.atualizar(dt, quadro);
      if (camada && estado.exploracao.versao !== versao) {
        versao = estado.exploracao.versao;
        camada.reconstruir(estado.exploracao);
        mini.aoMudarNevoa();
      }
      if (aberto && !estado.ativo) fechar(false);
      mini.atualizar(dt, mudou, aberto);
      if (aberto) {
        vista.atualizar(dt);
        hud.desenhar(estado, camada, foto, dispositivo);
      }
    },
    fechar: () => fechar(false),
    get aberto() {
      return aberto;
    },
    liberar() {
      fechar(false);
      mini.liberar();
      hud.liberar();
      fotos.liberar();
    },
  };
}
