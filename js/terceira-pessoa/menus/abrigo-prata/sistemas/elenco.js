import * as THREE from "three";
import { ELENCO } from "../layout/layout-abrigo.js";
import { criarFabricaPersonagens } from "../personagens/criar-personagem.js";

/** Reúne as duas exploradoras e reveza a atenção entre elas. */
export function criarElenco({ cena }) {
  const fabrica = criarFabricaPersonagens();
  const grupo = new THREE.Group();
  grupo.name = "abrigo-prata:elenco";
  cena.add(grupo);
  const membros = ELENCO.map((cfg) => fabrica.criar(cfg));
  for (const m of membros) grupo.add(m.grupo);

  const alvo = { x: 0, y: 0 };
  let atencao = 0, item = 0, vez = 0, primeira = true;
  return {
    membros,
    selecionar(indice) {
      item = indice;
      if (primeira) {
        primeira = false;
        return;
      }
      atencao = 1;
      membros[vez % membros.length].comportamento.reagir();
      vez += 1;
    },
    iniciar() {
      for (const m of membros) m.comportamento.iniciar();
    },
    atualizar(dt, { ponteiro, reduzido }) {
      atencao = Math.max(0, atencao - dt * 0.5);
      // Ao navegar, os olhares vão de leve para o menu à direita.
      const menu = Math.min(1, atencao * 1.5);
      alvo.x = ponteiro.x * 0.8 + menu * 0.7;
      alvo.y = ponteiro.y * 0.7 + menu * (item - 1.5) * 0.3;
      const intensidade = reduzido ? 0.2 : 1;
      for (const m of membros) m.atualizar(dt, alvo, intensidade);
    },
    liberar() {
      grupo.removeFromParent();
      fabrica.liberar();
    },
  };
}
