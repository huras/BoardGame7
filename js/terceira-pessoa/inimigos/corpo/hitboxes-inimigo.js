import * as THREE from "three";
import { MULTIPLICADOR_ZONA, SEGMENTOS, medirSegmento, meiaAlturaCapsula } from "./segmentos-corpo.js";

/**
 * Hitboxes nos ossos: uma cápsula só de consulta por segmento (a cabeça é bola), medida na pose
 * de repouso e reposicionada a cada pose nova. As armas do jogador (COM_ALVOS) enxergam; os tiros
 * das inimigas e os corpos dinâmicos não.
 * Cada parte segue a interface das partes de alvo (`objeto`, `atingivel`, `travavel`, `forma`), para
 * a granada grudar, o míssil travar e o laser saber que acertou alguém.
 * @param {{
 *   fisica: Awaited<ReturnType<typeof import("../../fisica-personagem.js").criarFisicaPersonagem>>,
 *   articulacoes: Record<string, THREE.Object3D>,
 *   dona: object,
 * }} opcoes dona: a inimiga (quem leva o dano)
 */
export function criarHitboxesInimigo({ fisica, articulacoes, dona }) {
  const centro = new THREE.Vector3();
  const rotacao = new THREE.Quaternion();
  const pos = { x: 0, y: 0, z: 0 };
  const rot = { x: 0, y: 0, z: 0, w: 1 };
  let ligadas = true;

  const partes = SEGMENTOS.map((s) => {
    const comprimento = medirSegmento(s, articulacoes, centro, rotacao);
    const forma =
      s.zona === "cabeca"
        ? { tipo: "bola", raio: s.raio }
        : { tipo: "capsula", meiaAltura: meiaAlturaCapsula(comprimento, s.raio), raio: s.raio };
    const colisor = fisica.adicionarHitbox(forma, "alvo");
    return {
      segmento: s,
      nome: s.nome,
      zona: s.zona,
      multiplicador: MULTIPLICADOR_ZONA[s.zona],
      objeto: articulacoes[s.de],
      /** Centro da cápsula no mundo (o osso fica na base do segmento): mira da trava e do ímã. */
      centro: centro.clone(),
      forma,
      colisor,
      atingivel: true,
      travavel: !!s.travavel,
      dona,
    };
  });
  const porHandle = new Map(partes.map((p) => [p.colisor.handle, p]));

  /** Leva as cápsulas para a pose atual (matrizes de mundo dos ossos atualizadas). */
  function sincronizar() {
    if (!ligadas) return;
    for (const p of partes) {
      medirSegmento(p.segmento, articulacoes, centro, rotacao);
      p.centro.copy(centro);
      pos.x = centro.x;
      pos.y = centro.y;
      pos.z = centro.z;
      rot.x = rotacao.x;
      rot.y = rotacao.y;
      rot.z = rotacao.z;
      rot.w = rotacao.w;
      fisica.posicionarColisor(p.colisor, pos, rot);
    }
  }

  return {
    partes,
    sincronizar,
    /** Parte dona do colisor (ou null se não for desta inimiga). */
    parteDoColisor(colisor) {
      return colisor ? (porHandle.get(colisor.handle) ?? null) : null;
    },
    /** Morta: some dos raios (o ragdoll assume) e as partes deixam de ser atingíveis. */
    ligar(sim) {
      ligadas = sim;
      for (const p of partes) {
        p.atingivel = sim;
        fisica.ativarColisor(p.colisor, sim);
      }
    },
    liberar() {
      for (const p of partes) fisica.removerColisor(p.colisor);
      porHandle.clear();
    },
  };
}
