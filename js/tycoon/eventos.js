import {
  LIMIAR_MINERAL,
  LIMIAR_NOTORIEDADE_JUNO,
  LIMIAR_NOTORIEDADE_SABLE,
  empurrarLog,
} from "./estado.js";
import { progressoEtapa } from "./sede.js";

/**
 * Eventos de VN / marcos após uma ação ou fim de dia.
 * @returns {{ tipo: string, chave?: string }[]}
 */
export function coletarEventosTycoon(estado) {
  const fila = [];
  const f = estado.flags;
  const fund = progressoEtapa(estado, "fundacao");
  const estr = progressoEtapa(estado, "estrutura");

  if (!f.visitaSelene && estado.dia >= 2 && fund >= 50) {
    f.visitaSelene = true;
    fila.push({ tipo: "dialogo", chave: "bg-visita-selene" });
  }
  if (!f.visitaMara && estado.dia >= 3 && (fund >= 100 || estr >= 20)) {
    f.visitaMara = true;
    fila.push({ tipo: "dialogo", chave: "bg-visita-mara" });
  }
  if (!f.visitaRook && estado.dia >= 4 && estr >= 40) {
    f.visitaRook = true;
    fila.push({ tipo: "dialogo", chave: "bg-visita-rook" });
  }
  if (!f.visitaWren && estado.flags.sedeAberta) {
    f.visitaWren = true;
    fila.push({ tipo: "dialogo", chave: "bg-visita-wren" });
  }

  if (
    !f.junoRecrutada &&
    f.sedeAberta &&
    estado.notoriedade >= LIMIAR_NOTORIEDADE_JUNO
  ) {
    f.junoRecrutada = true;
    empurrarLog(estado, "Juno chegou pedindo trabalho.");
    fila.push({ tipo: "dialogo", chave: "bg-recruta-juno" });
  }

  if (
    !f.sableRecrutada &&
    f.junoRecrutada &&
    estado.questsFeitas.length >= 1 &&
    estado.notoriedade >= LIMIAR_NOTORIEDADE_SABLE
  ) {
    f.sableRecrutada = true;
    empurrarLog(estado, "Sable apareceu no quadro de missões.");
    fila.push({ tipo: "dialogo", chave: "bg-recruta-sable" });
  }

  if (
    !f.cenaWren &&
    f.visitaWren &&
    estado.afinidade.wren >= 2
  ) {
    f.cenaWren = true;
    fila.push({ tipo: "dialogo", chave: "bg-romance-wren" });
  }
  if (!f.cenaMara && f.visitaMara && estado.afinidade.mara >= 2) {
    f.cenaMara = true;
    fila.push({ tipo: "dialogo", chave: "bg-romance-mara" });
  }
  if (!f.cenaSelene && f.visitaSelene && estado.afinidade.selene >= 2) {
    f.cenaSelene = true;
    fila.push({ tipo: "dialogo", chave: "bg-romance-selene" });
  }
  if (!f.cenaJuno && f.junoRecrutada && estado.afinidade.juno >= 2) {
    f.cenaJuno = true;
    fila.push({ tipo: "dialogo", chave: "bg-romance-juno" });
  }
  if (!f.cenaSable && f.sableRecrutada && estado.afinidade.sable >= 2) {
    f.cenaSable = true;
    fila.push({ tipo: "dialogo", chave: "bg-romance-sable" });
  }

  if (
    !f.mineralBoato &&
    f.sedeAberta &&
    estado.notoriedade >= LIMIAR_MINERAL &&
    estado.questsFeitas.length >= 2
  ) {
    f.mineralBoato = true;
    estado.arco = "mineral";
    empurrarLog(estado, "Boato · mineral sob Vale Cinza");
    fila.push({ tipo: "dialogo", chave: "bg-mineral-boato" });
    fila.push({ tipo: "dialogo", chave: "bg-assembleia" });
    fila.push({ tipo: "dialogo", chave: "bg-cartas-irmas" });
    f.assembleiaFeita = true;
    f.v1Concluido = true;
    estado.arco = "fim-v1";
  }

  return fila;
}

export function aplicarAfinidadeVisita(estado, chave) {
  const mapa = {
    "bg-visita-selene": ["selene", 2],
    "bg-visita-mara": ["mara", 2],
    "bg-visita-rook": ["rook", 1],
    "bg-visita-wren": ["wren", 2],
    "bg-recruta-juno": ["juno", 2],
    "bg-recruta-sable": ["sable", 2],
    "bg-romance-wren": ["wren", 1],
    "bg-romance-mara": ["mara", 1],
    "bg-romance-selene": ["selene", 1],
    "bg-romance-juno": ["juno", 1],
    "bg-romance-sable": ["sable", 1],
  };
  const entry = mapa[chave];
  if (!entry) return;
  const [id, delta] = entry;
  if (estado.afinidade[id] != null) {
    estado.afinidade[id] += delta;
  }
}
