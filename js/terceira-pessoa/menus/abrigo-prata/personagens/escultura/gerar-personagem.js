import { eixoGraduado, eixoUniforme, malhar } from "../../../comum/escultura/malhador.js";
import { criarCampo } from "../../../comum/escultura/sdf.js";
import { criarCabeca, criarCabelo } from "./cabeca.js";
import { criarCorpo } from "./corpo.js";
import { criarMao } from "./mao.js";
import { OSSOS } from "./variantes.js";
import { assarOclusao, pesarCorpo } from "./pesos.js";

function esculpir(pecas, passo, { alcance = 0.05, celula = 0.04, foco } = {}) {
  const campo = criarCampo(pecas, alcance, celula);
  const eixos = [0, 1, 2].map((i) => (foco
    ? eixoGraduado(campo.min[i], campo.max[i], foco.min[i], foco.max[i], passo, passo * 2.4)
    : eixoUniforme(campo.min[i], campo.max[i], passo)));
  return { campo, malha: malhar(campo, eixos, { eps: passo * 0.6, ajuste: passo }) };
}

/** Esculpe todas as partes de uma variante. Só devolve dados transferíveis. */
export function gerarPersonagem(nome, { corpo: pc = 0.008, cabeca: ph = 0.0024, mao: pm = 0.0032 } = {}) {
  const def = criarCorpo(nome);
  const c = esculpir(def.pecas, pc, { alcance: 0.08, celula: 0.06 });
  // Sola plana no chão.
  for (let i = 1; i < c.malha.posicao.length; i += 3) if (c.malha.posicao[i] < 0) c.malha.posicao[i] = 0;
  const corpo = { ...c.malha, ...pesarCorpo(c.campo, def, c.malha) };

  const h = esculpir(criarCabeca(nome), ph, { alcance: 0.03, celula: 0.025, foco: { min: [-0.055, -0.09, 0.04], max: [0.055, 0.03, 0.1] } });
  const cabeca = { ...h.malha, oclusao: assarOclusao(h.campo, h.malha, [0.004, 0.01, 0.022]) };
  const k = esculpir(criarCabelo(nome), ph * 1.3, { alcance: 0.03, celula: 0.03 });
  const cabelo = { ...k.malha, oclusao: assarOclusao(k.campo, k.malha, [0.006, 0.015]) };

  const maos = {};
  for (const [S, l] of [["E", 1], ["D", -1]]) {
    const m = esculpir(criarMao(l), pm, { alcance: 0.03, celula: 0.025 });
    maos[S] = { ...m.malha, oclusao: assarOclusao(m.campo, m.malha, [0.005, 0.012, 0.025]) };
  }
  return { nome, corpo, cabeca, cabelo, maoE: maos.E, maoD: maos.D, juntas: OSSOS.map(([o]) => def.juntas[o]), punhos: { E: def.juntas.punhoE, D: def.juntas.punhoD }, marcos: def.marcos };
}

export const transferiveis = (d) =>
  [d.corpo, d.cabeca, d.cabelo, d.maoE, d.maoD].flatMap((m) => Object.values(m).filter(ArrayBuffer.isView).map((a) => a.buffer));
