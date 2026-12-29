import { alcanceAtaqueEfetivo } from "../dados/itens.js";
import {
  celulaEm,
  celulaImpassavelPara,
  custoCelulaPara,
} from "../dados/terreno.js";
import { chaveCelula, distanciaManhattan } from "../utilitarios.js";
import { saoAliadosDeEquipe, saoHostis } from "./equipes.js";
import { movDoGrupo, podePararNoTile } from "./grupos.js";

const VIZINHOS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

/**
 * @param {object} estado
 * @param {object} unidade
 * @returns {{ alcances: Map<string, number>, caminhos: Map<string, {x:number,y:number}[]> }}
 */
export function calcularMovimento(estado, unidade) {
  const movEfetivo = movDoGrupo(estado, unidade);
  if (unidade.naoMove || movEfetivo <= 0) {
    const chave = chaveCelula(unidade.x, unidade.y);
    const alcances = new Map([[chave, 0]]);
    const caminhos = new Map([[chave, [{ x: unidade.x, y: unidade.y }]]]);
    return { alcances, caminhos };
  }

  const ocupadas = new Set();
  for (const u of estado.unidades) {
    if (!u.viva || u.ocultaAteCena) continue;
    if (u.id === unidade.id) continue;
    // Hostis bloqueiam passagem; amigos (mesma equipe ou jogador↔aliado) não
    if (!saoAliadosDeEquipe(unidade.equipe, u.equipe)) {
      ocupadas.add(chaveCelula(u.x, u.y));
    }
  }

  const alcances = new Map();
  const origem = new Map();
  const fila = [{ x: unidade.x, y: unidade.y, resto: movEfetivo }];
  alcances.set(chaveCelula(unidade.x, unidade.y), movEfetivo);

  while (fila.length) {
    fila.sort((a, b) => b.resto - a.resto);
    const atual = fila.shift();
    const chaveAtual = chaveCelula(atual.x, atual.y);
    if (atual.resto < (alcances.get(chaveAtual) ?? -1)) continue;

    for (const [dx, dy] of VIZINHOS) {
      const nx = atual.x + dx;
      const ny = atual.y + dy;
      const cel = celulaEm(estado.mapa, nx, ny);
      if (celulaImpassavelPara(cel, unidade)) continue;
      const chaveN = chaveCelula(nx, ny);
      if (ocupadas.has(chaveN)) continue;
      const resto = atual.resto - custoCelulaPara(cel, unidade);
      if (resto < 0) continue;
      const previo = alcances.get(chaveN);
      if (previo != null && previo >= resto) continue;
      alcances.set(chaveN, resto);
      origem.set(chaveN, { x: atual.x, y: atual.y });
      fila.push({ x: nx, y: ny, resto });
    }
  }

  // Para em aliado só se houver capacidade; passagem já é livre
  const chaveOrigem = chaveCelula(unidade.x, unidade.y);
  for (const chave of [...alcances.keys()]) {
    if (chave === chaveOrigem) continue;
    const [x, y] = chave.split(",").map(Number);
    if (!podePararNoTile(estado, unidade, x, y)) {
      alcances.delete(chave);
    }
  }

  const caminhos = new Map();
  for (const chave of alcances.keys()) {
    caminhos.set(chave, reconstruirCaminho(chave, origem, unidade.x, unidade.y));
  }

  return { alcances, caminhos };
}

function reconstruirCaminho(chaveFim, origem, ox, oy) {
  const caminho = [];
  let chave = chaveFim;
  const [fx, fy] = chave.split(",").map(Number);
  let x = fx;
  let y = fy;
  while (!(x === ox && y === oy)) {
    caminho.push({ x, y });
    const ant = origem.get(chave);
    if (!ant) break;
    x = ant.x;
    y = ant.y;
    chave = chaveCelula(x, y);
  }
  caminho.push({ x: ox, y: oy });
  caminho.reverse();
  return caminho;
}

/**
 * Distâncias andáveis (passos ortogonais) a partir de (ox,oy).
 * Ignora unidades — só terreno bloqueante (muro/água). O(tiles).
 * @param {object} estado
 * @param {number} ox
 * @param {number} oy
 * @param {object | null} [unidade] se atravessaAgua, água conta como andável
 * @returns {Map<string, number>}
 */
export function mapaDistanciasAndaveis(estado, ox, oy, unidade = null) {
  /** @type {Map<string, number>} */
  const dist = new Map();
  if (!estado?.mapa) return dist;
  const chave0 = chaveCelula(ox, oy);
  const origemCel = celulaEm(estado.mapa, ox, oy);
  if (celulaImpassavelPara(origemCel, unidade)) return dist;

  const fila = [{ x: ox, y: oy }];
  dist.set(chave0, 0);
  let i = 0;
  while (i < fila.length) {
    const atual = fila[i++];
    const dAtual = dist.get(chaveCelula(atual.x, atual.y)) ?? 0;
    for (const [dx, dy] of VIZINHOS) {
      const nx = atual.x + dx;
      const ny = atual.y + dy;
      const cel = celulaEm(estado.mapa, nx, ny);
      if (celulaImpassavelPara(cel, unidade)) continue;
      const chave = chaveCelula(nx, ny);
      if (dist.has(chave)) continue;
      dist.set(chave, dAtual + 1);
      fila.push({ x: nx, y: ny });
    }
  }
  return dist;
}

/**
 * Células de ataque a partir de (x,y) com alcance min/max.
 * @param {object} estado
 * @param {number} x
 * @param {number} y
 * @param {number} alcanceMin
 * @param {number} alcanceMax
 * @param {string} equipeAtacante
 */
export function calcularAlcanceAtaque(estado, x, y, alcanceMin, alcanceMax, equipeAtacante) {
  const alvos = [];
  const tiles = new Set();
  for (let cy = 0; cy < estado.mapa.linhas; cy++) {
    for (let cx = 0; cx < estado.mapa.colunas; cx++) {
      const dist = distanciaManhattan(x, y, cx, cy);
      if (dist < alcanceMin || dist > alcanceMax) continue;
      tiles.add(chaveCelula(cx, cy));
      const alvo = estado.unidades.find(
        (u) =>
          u.viva &&
          u.x === cx &&
          u.y === cy &&
          !saoAliadosDeEquipe(equipeAtacante, u.equipe),
      );
      if (alvo) alvos.push(alvo);
    }
  }
  return { tiles, alvos };
}

/**
 * União de tiles de ataque a partir de todas as posições de movimento.
 */
export function calcularTilesAtaqueDeMovimento(estado, unidade, alcances) {
  const tiles = new Set();
  const posicoes = [...alcances.keys()].map((k) => {
    const [x, y] = k.split(",").map(Number);
    return { x, y };
  });
  if (!posicoes.length) posicoes.push({ x: unidade.x, y: unidade.y });

  const alcance = alcanceAtaqueEfetivo(unidade);
  for (const pos of posicoes) {
    const r = calcularAlcanceAtaque(
      estado,
      pos.x,
      pos.y,
      alcance.min,
      alcance.max,
      unidade.equipe,
    );
    for (const t of r.tiles) tiles.add(t);
  }
  return tiles;
}

/**
 * Melhor tile alcançável para atacar o alvo: caminho mais curto,
 * empate pelo maior movimento restante (menos gasto).
 * @returns {null | { x: number, y: number, resto: number, caminho: {x:number,y:number}[], passos: number }}
 */
export function encontrarPosicaoAtaque(estado, unidade, alvo, movimento = null) {
  if (!alvo?.viva || !saoHostis(unidade, alvo)) return null;

  const mov = movimento || calcularMovimento(estado, unidade);
  const { alcances, caminhos } = mov;

  /** @type {null | { x: number, y: number, resto: number, caminho: {x:number,y:number}[], passos: number }} */
  let melhor = null;

  const alcance = alcanceAtaqueEfetivo(unidade);
  for (const [chave, resto] of alcances) {
    const [x, y] = chave.split(",").map(Number);
    const dist = distanciaManhattan(x, y, alvo.x, alvo.y);
    if (dist < alcance.min || dist > alcance.max) continue;

    const caminho =
      caminhos.get(chave) || [
        { x: unidade.x, y: unidade.y },
        { x, y },
      ];
    const passos = Math.max(1, caminho.length);
    const cand = { x, y, resto, caminho, passos };

    if (!melhor) {
      melhor = cand;
      continue;
    }
    if (cand.passos < melhor.passos) {
      melhor = cand;
      continue;
    }
    if (cand.passos === melhor.passos && cand.resto > melhor.resto) {
      melhor = cand;
    }
  }

  return melhor;
}
