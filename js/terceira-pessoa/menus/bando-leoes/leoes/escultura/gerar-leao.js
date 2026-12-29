import { gerarPenteado } from "../pelagem/juba.js";
import { atributosPelagem } from "../pelagem/marcas.js";
import { criarAnatomia } from "./anatomia.js";
import { eixoGraduado, malhar } from "../../../comum/escultura/malhador.js";
import { assarOclusao, calcularPesos } from "./pesos.js";
import { criarCampo } from "../../../comum/escultura/sdf.js";

function extrair(campo, anatomia, nome, fino, grosso) {
  const { min, max } = anatomia.caixaCabeca;
  const eixos = [0, 1, 2].map((i) => eixoGraduado(campo.min[i], campo.max[i], min[i], max[i], fino, grosso));
  const malha = malhar(campo, eixos);
  const dados = { nome, ...malha, ...calcularPesos(campo, anatomia, malha.posicao), oclusao: assarOclusao(campo, malha.posicao, malha.normal) };
  return { ...dados, ...atributosPelagem(dados) };
}

/** Mantém só os triângulos que carregam pelo. */
function podarSemPelo(m) {
  const idx = [];
  for (let i = 0; i < m.indice.length; i += 3) {
    const a = m.indice[i], b = m.indice[i + 1], c = m.indice[i + 2];
    if (Math.max(m.pelo[a * 4], m.pelo[b * 4], m.pelo[c * 4]) > 0.0008) idx.push(a, b, c);
  }
  m.indice = Uint32Array.from(idx);
  return m;
}

/**
 * Esculpe, malha e prepara uma variante. As cascas de pelo usam uma malha mais leve da
 * mesma superfície. Só devolve dados transferíveis.
 */
export function gerarLeao(nome, { fino = 0.005, grosso = 0.016, cascas = true, mechas = 2400 } = {}) {
  const anatomia = criarAnatomia(nome);
  const campo = criarCampo(anatomia.pecas, 0.12);
  const corpo = extrair(campo, anatomia, nome, fino, grosso);
  const casca = cascas ? podarSemPelo(extrair(campo, anatomia, nome, Math.max(0.013, fino * 2.6), Math.max(0.036, grosso * 2.2))) : null;
  const penteado = gerarPenteado(nome, corpo, campo, anatomia.variante.macho ? mechas : Math.round(mechas * 0.12));
  return { nome, corpo, casca, penteado, juntas: anatomia.juntas };
}

export const transferiveis = (dados) =>
  [dados.corpo, dados.casca, dados.penteado].flatMap((m) => (m ? Object.values(m).filter(ArrayBuffer.isView).map((a) => a.buffer) : []));
