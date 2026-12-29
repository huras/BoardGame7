import { SO_CENARIO } from "../../fisica-personagem.js";
import { criarGradeNavegacao } from "./grade-navegacao.js";
import { criarPontosTaticos } from "./pontos-taticos.js";

/** Medidas usadas para assar a grade e as coberturas do térreo. */
export const ASSAR = {
  celula: 0.5,
  /** Raio do cilindro testado em cada célula: cápsula (0,28) mais folga para não raspar quina. */
  raio: 0.36,
  /** Faixa do corpo testada (m acima do piso): abaixo dela a cápsula sobe degrau. */
  corpo: [0.36, 1.65],
  /** Piso aceito (m): mais alto que isso é escada, bancada, passarela. */
  pisoMaximo: 0.3,
  /** Com `pisoEm`: quanto o chão achado pode fugir do esperado (m) antes de virar móvel/vão. */
  toleranciaPiso: 0.3,
  /** Alturas dos raios que medem a cobertura: pernas, meio corpo e cabeça. */
  alturasCobertura: [0.6, 1.15, 1.75],
  /** Distância mínima entre dois pontos de cobertura (m). */
  espacamentoCobertura: 1.2,
};

const BAIXO = { x: 0, y: -1, z: 0 };
const DIRECOES = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

/**
 * Assa a navegação com consultas de física (roda uma vez, ao montar o mapa, depois dos colisores
 * do cenário e dos props): grade livre/bloqueada, piso de cada célula e pontos de cobertura.
 *
 * 2.5D: `pisoEm(x, z)` diz a altura esperada do chão (rampa interpolada, subsolo) ou null fora
 * do andável; o raio desce de lá e aceita o chão perto do esperado. As salas não se empilham,
 * então uma altura por célula basta. Sem `pisoEm`, vale `andavel` com o chão no 0.
 * @param {Awaited<ReturnType<typeof import("../../fisica-personagem.js").criarFisicaPersonagem>>} fisica
 * @param {{
 *   limites: { x: [number, number], z: [number, number] },
 *   andavel?: (x: number, z: number) => boolean,
 *   pisoEm?: (x: number, z: number) => number | null,
 * }} opcoes
 */
export function assarNavegacao(fisica, { limites, andavel = null, pisoEm = null }) {
  const { celula, raio, corpo, pisoMaximo, toleranciaPiso } = ASSAR;
  const [x0, x1] = limites.x;
  const [z0, z1] = limites.z;
  const colunas = Math.round((x1 - x0) / celula);
  const linhas = Math.round((z1 - z0) / celula);
  const bloqueada = new Uint8Array(colunas * linhas);
  const piso = new Float32Array(colunas * linhas);
  const origem = { x: 0, y: 0, z: 0 };
  const centroCorpo = { x: 0, y: (corpo[0] + corpo[1]) / 2, z: 0 };
  const meiaAltura = (corpo[1] - corpo[0]) / 2;
  const esperadoEm = pisoEm ?? ((x, z) => (andavel(x, z) ? 0 : null));

  for (let j = 0; j < linhas; j += 1) {
    for (let i = 0; i < colunas; i += 1) {
      const x = x0 + (i + 0.5) * celula;
      const z = z0 + (j + 0.5) * celula;
      const k = j * colunas + i;
      const esperado = esperadoEm(x, z);
      if (esperado === null) {
        bloqueada[k] = 1;
        continue;
      }
      piso[k] = esperado;
      origem.x = x;
      origem.y = esperado + corpo[1];
      origem.z = z;
      const chao = fisica.lancarRaio(origem, BAIXO, corpo[1] + 0.5, SO_CENARIO);
      const desvio = chao ? chao.ponto.y - esperado : Infinity;
      if (desvio > (pisoEm ? toleranciaPiso : pisoMaximo) || desvio < -Math.min(toleranciaPiso, 0.2)) {
        bloqueada[k] = 1;
        continue;
      }
      piso[k] = chao.ponto.y;
      centroCorpo.x = x;
      centroCorpo.z = z;
      centroCorpo.y = chao.ponto.y + (corpo[0] + corpo[1]) / 2;
      if (!fisica.cilindroLivre(centroCorpo, meiaAltura, raio, SO_CENARIO)) bloqueada[k] = 1;
    }
  }

  const grade = criarGradeNavegacao({ x0, z0, colunas, linhas, celula, bloqueada, piso });
  const pontos = assarCoberturas(fisica, grade);
  return { grade, tatica: criarPontosTaticos(grade, pontos) };
}

/**
 * Coberturas: células livres com um vizinho ortogonal bloqueado cujo obstáculo responde aos raios
 * horizontais das pernas e do meio corpo (cano no alto não conta). Alta se a cabeça também bate.
 * @returns {import("./pontos-taticos.js").PontoCobertura[]}
 */
function assarCoberturas(fisica, grade) {
  const { celula, alturasCobertura, espacamentoCobertura } = ASSAR;
  const alcance = celula + ASSAR.raio + 0.25;
  const pontos = [];
  const balde = new Map();
  const tamBalde = espacamentoCobertura;
  const chaveBalde = (x, z) => `${Math.floor(x / tamBalde)}:${Math.floor(z / tamBalde)}`;
  const c = { x: 0, z: 0 };
  const origem = { x: 0, y: 0, z: 0 };
  const dir = { x: 0, y: 0, z: 0 };

  function longeDosOutros(x, z) {
    const bi = Math.floor(x / tamBalde);
    const bj = Math.floor(z / tamBalde);
    for (let dj = -1; dj <= 1; dj += 1) {
      for (let di = -1; di <= 1; di += 1) {
        const lista = balde.get(`${bi + di}:${bj + dj}`);
        if (!lista) continue;
        for (const p of lista) if (Math.hypot(p.x - x, p.z - z) < espacamentoCobertura) return false;
      }
    }
    return true;
  }

  for (let k = 0; k < grade.total; k += 1) {
    if (!grade.livre(k)) continue;
    const i = k % grade.colunas;
    const j = (k - i) / grade.colunas;
    grade.centro(k, c);
    const base = grade.pisoDe(k);
    for (const [di, dj] of DIRECOES) {
      const ni = i + di;
      const nj = j + dj;
      if (ni < 0 || nj < 0 || ni >= grade.colunas || nj >= grade.linhas) continue;
      if (grade.livre(nj * grade.colunas + ni)) continue;
      dir.x = di;
      dir.z = dj;
      origem.x = c.x;
      origem.z = c.z;
      origem.y = base + alturasCobertura[0];
      const pernas = fisica.lancarRaio(origem, dir, alcance, SO_CENARIO);
      if (!pernas || Math.abs(pernas.normal.y) > 0.3) continue;
      origem.y = base + alturasCobertura[1];
      const meio = fisica.lancarRaio(origem, dir, alcance, SO_CENARIO);
      if (!meio || Math.abs(meio.normal.y) > 0.3) continue;
      if (!longeDosOutros(c.x, c.z)) break;
      origem.y = base + alturasCobertura[2];
      const cabeca = fisica.lancarRaio(origem, dir, alcance, SO_CENARIO);
      const h = Math.hypot(meio.normal.x, meio.normal.z) || 1;
      const p = { x: c.x, y: base, z: c.z, nx: meio.normal.x / h, nz: meio.normal.z / h, alta: !!cabeca, ocupante: -1 };
      pontos.push(p);
      const chave = chaveBalde(c.x, c.z);
      if (!balde.has(chave)) balde.set(chave, []);
      balde.get(chave).push(p);
      break;
    }
  }
  return pontos;
}
