import {
  CHAVES_ARTICULACAO,
  ROTULOS_ARTICULACAO,
  ROTULOS_SEGMENTO,
  SEGMENTOS_OSSO,
} from "./dados.js";
import { distanciaPontoSegmento, pontoNoCirculo } from "./utilitarios.js";

const RAIO_JUNTA_BASE = 14;
const LIMIAR_OSSO_BASE = 16;

/**
 * Hit test: articulações têm prioridade sobre ossos.
 * Ordem invertida = folhas / extremidades primeiro.
 */
export function testarHit(pose, px, py, escala) {
  const raioJunta = RAIO_JUNTA_BASE / Math.max(0.35, escala);
  const limiarOsso = LIMIAR_OSSO_BASE / Math.max(0.35, escala);

  for (let i = CHAVES_ARTICULACAO.length - 1; i >= 0; i--) {
    const chave = CHAVES_ARTICULACAO[i];
    const p = pose[chave];
    if (!p) continue;
    const extra = chave === "pivo" ? 1.25 : 1;
    if (pontoNoCirculo(px, py, p.x, p.y, raioJunta * extra)) {
      return {
        tipo: "junta",
        id: chave,
        rotulo: ROTULOS_ARTICULACAO[chave] || chave,
        ponto: p,
      };
    }
  }

  let melhor = null;
  let melhorDist = Infinity;
  for (const seg of SEGMENTOS_OSSO) {
    const a = pose[seg.a];
    const b = pose[seg.b];
    if (!a || !b) continue;
    const limiar = Math.max(limiarOsso, seg.espessura * 0.65);
    const d = distanciaPontoSegmento(px, py, a.x, a.y, b.x, b.y);
    if (d <= limiar && d < melhorDist) {
      melhorDist = d;
      melhor = {
        tipo: "osso",
        id: seg.id,
        chaveFilho: seg.b,
        rotulo: ROTULOS_SEGMENTO[seg.id] || seg.id,
        ponto: {
          x: (a.x + b.x) * 0.5,
          y: (a.y + b.y) * 0.5,
        },
      };
    }
  }
  return melhor;
}

export function cursorParaHit(hit, arrastando) {
  if (arrastando) return "grabbing";
  if (!hit) return "default";
  return "grab";
}
