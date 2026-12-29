import * as THREE from "three";
import { BANDO } from "../layout/layout-bando.js";
import { criarFabricaLeoes } from "../leoes/criar-leao.js";

/** Reúne os três leões e distribui a atenção entre eles. */
export function criarBando({ cena, ...opcoes }) {
  const fabrica = criarFabricaLeoes(opcoes);
  const grupo = new THREE.Group();
  grupo.name = "bando-leoes:bando";
  cena.add(grupo);
  const leoes = BANDO.map((cfg) => fabrica.criar(cfg));
  for (const l of leoes) grupo.add(l.grupo);

  const alvo = { x: 0, y: 0 };
  let atencao = 0, item = 0, vez = 0, primeira = true;

  return {
    leoes,
    selecionar(indice) {
      item = indice;
      if (primeira) {
        primeira = false;
        return;
      }
      atencao = 1;
      leoes[vez % leoes.length].comportamento.reagir();
      vez += 1;
    },
    iniciar() {
      for (const l of leoes) l.comportamento.rugir();
    },
    atualizar(dt, { ponteiro, reduzido }) {
      atencao = Math.max(0, atencao - dt * 0.5);
      // Ao navegar, os olhares vão de leve na direção do menu.
      const menu = Math.min(1, atencao * 1.5);
      alvo.x = ponteiro.x * 0.8 - menu * 0.7;
      alvo.y = ponteiro.y * 0.7 + menu * (item - 1.5) * 0.3;
      for (const l of leoes) l.atualizar(dt, alvo, reduzido ? 0.2 : 1);
    },
    liberar() {
      grupo.removeFromParent();
      fabrica.liberar();
    },
  };
}
