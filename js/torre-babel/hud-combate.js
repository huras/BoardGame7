import * as THREE from "three";
import { NOME_FERRAMENTA, FERRAMENTA, ferramentaDaMao, temEscudo } from "./pessoas/rig-pessoa.js";

const QUARTOS_POR_CORACAO = 4;
const ACIMA_DA_CABECA = 0.35;

/**
 * HUD do personagem controlado: corações (em quartos), o que está na mão
 * direita e no braço esquerdo, a dica de pegar e o marcador do alvo travado.
 */
export function criarHudCombate({ camera, canvas }) {
  const elHud = document.querySelector("[data-hud]");
  const elVida = document.querySelector("[data-hud-vida]");
  const elMao = document.querySelector("[data-hud-mao]");
  const elEscudo = document.querySelector("[data-hud-escudo]");
  const elDica = document.querySelector("[data-hud-dica]");
  const elAlvo = document.querySelector("[data-hud-alvo]");
  const elMira = document.querySelector("[data-hud-mira]");
  const elBarras = document.querySelector("[data-hud-barras]");
  const ponto = new THREE.Vector3();
  const barras = [];
  const coracoes = [];
  let visivel = null;
  let ultimaVida = -1;
  let ultimaMao = "";
  let ultimoEscudo = "";
  let ultimaDica = "";

  function mostrar(el, sim) {
    if (el && el.hidden === sim) el.hidden = !sim;
  }

  function montarCoracoes(total) {
    if (!elVida || coracoes.length === total) return;
    elVida.replaceChildren();
    coracoes.length = 0;
    for (let i = 0; i < total; i++) {
      const c = document.createElement("span");
      c.className = "torre-inf__coracao";
      c.textContent = "♥";
      elVida.append(c);
      coracoes.push(c);
    }
  }

  function desenharVida(vida, maxima) {
    if (vida === ultimaVida) return;
    ultimaVida = vida;
    montarCoracoes(Math.ceil(maxima / QUARTOS_POR_CORACAO));
    coracoes.forEach((c, i) => {
      const quartos = Math.max(0, Math.min(QUARTOS_POR_CORACAO, vida - i * QUARTOS_POR_CORACAO));
      c.dataset.quartos = String(quartos);
    });
    elVida?.setAttribute("aria-label", `Vida: ${vida} de ${maxima} quartos de coração`);
  }

  function trocarTexto(el, texto, anterior) {
    if (el && texto !== anterior) el.textContent = texto;
    return texto;
  }

  function posicionarAlvo(alvo) {
    if (!elAlvo) return;
    if (!alvo) {
      mostrar(elAlvo, false);
      return;
    }
    ponto.set(alvo.x, alvo.y + (alvo.altura ?? 1.7) + ACIMA_DA_CABECA, alvo.z).project(camera);
    if (ponto.z > 1 || Math.abs(ponto.x) > 1.1 || Math.abs(ponto.y) > 1.1) {
      mostrar(elAlvo, false);
      return;
    }
    const rect = canvas.getBoundingClientRect();
    const x = (ponto.x * 0.5 + 0.5) * rect.width;
    const y = (-ponto.y * 0.5 + 0.5) * rect.height;
    elAlvo.style.transform = `translate(${x}px, ${y}px)`;
    mostrar(elAlvo, true);
  }

  function barra(i) {
    if (i < barras.length) return barras[i];
    const el = document.createElement("div");
    el.className = "torre-inf__barra-vida";
    el.hidden = true;
    const cheia = document.createElement("span");
    cheia.className = "torre-inf__barra-vida-cheia";
    el.append(cheia);
    elBarras.append(el);
    const b = { el, cheia, fracao: -1 };
    barras.push(b);
    return b;
  }

  /** Barras de vida (lista de { x, y, z, altura, vida, maxima }) acima da cabeça de cada um. */
  function posicionarBarras(lista) {
    if (!elBarras) return;
    const rect = canvas.getBoundingClientRect();
    let n = 0;
    for (const alvo of lista) {
      ponto.set(alvo.x, alvo.y + alvo.altura + ACIMA_DA_CABECA, alvo.z).project(camera);
      if (ponto.z > 1 || Math.abs(ponto.x) > 1.1 || Math.abs(ponto.y) > 1.1) continue;
      const b = barra(n++);
      const x = (ponto.x * 0.5 + 0.5) * rect.width;
      const y = (-ponto.y * 0.5 + 0.5) * rect.height;
      b.el.style.transform = `translate(${x}px, ${y}px)`;
      const fracao = alvo.maxima > 0 ? alvo.vida / alvo.maxima : 0;
      if (fracao !== b.fracao) {
        b.fracao = fracao;
        b.el.style.setProperty("--vida", fracao.toFixed(3));
        b.el.dataset.critica = fracao <= 0.34 ? "1" : "0";
      }
      mostrar(b.el, true);
    }
    for (let i = n; i < barras.length; i++) mostrar(barras[i].el, false);
  }

  function atualizar(jogador, mouseTravado, vidas = []) {
    const ativo = jogador.ativo && !jogador.emTransicao;
    if (visivel !== ativo) {
      visivel = ativo;
      mostrar(elHud, ativo);
      if (!ativo) {
        mostrar(elAlvo, false);
        mostrar(elMira, false);
      }
    }
    posicionarBarras(ativo ? vidas : []);
    if (!ativo) return;
    const combate = jogador.combate;
    desenharVida(combate.vida, combate.vidaMaxima);
    const maos = jogador.maos;
    const mao = jogador.carga ? "Bloco de arenito" : NOME_FERRAMENTA[ferramentaDaMao(maos)] ?? "—";
    ultimaMao = trocarTexto(elMao, mao, ultimaMao);
    const escudo = temEscudo(maos) ? NOME_FERRAMENTA[FERRAMENTA.ESCUDO] : "Sem escudo";
    ultimoEscudo = trocarTexto(elEscudo, escudo, ultimoEscudo);
    const item = jogador.itemPerto;
    const dica = item ? `E · pegar ${(NOME_FERRAMENTA[item.tipo] ?? "item").toLowerCase()}` : "";
    ultimaDica = trocarTexto(elDica, dica, ultimaDica);
    mostrar(elDica, dica !== "");
    posicionarAlvo(combate.alvo);
    mostrar(elMira, mouseTravado && !combate.alvo);
  }

  return { atualizar };
}
