import { POSE } from "../pessoas/rig-pessoa.js";
import { percursoVaiVem } from "../pessoas/percurso.js";
import { CATEGORIA } from "../catalogo-pessoas.js";
import {
  layoutCidade,
  localParaMundoOlaria,
  estadoCarroca,
  estadoCarrinho,
  CARROCA,
  FASE_CARROCA,
  PESSOAS_POR_OLARIA,
} from "./layout-cidade.js";

const PAUSA_GIRO = 1.1;
const LADO_CARROCEIRO = -1.45;
const pontoA = { x: 0, z: 0 };
const pontoB = { x: 0, z: 0 };
const estadoVeiculo = {};

function parado(e, x, z, guinada, pose) {
  e.x = x;
  e.y = 0;
  e.z = z;
  e.guinada = guinada;
  e.andado = 0;
  e.amplitude = 0;
  e.pose = pose;
  e.carga = false;
}

/** Vai e vem em linha reta de `a` a `b` (mundo), com carga na ida se `comCarga`. */
function vaiVem(t, a, b, velocidade, defasagem, comCarga, e) {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const L = Math.hypot(dx, dz);
  const p = percursoVaiVem(t, L, velocidade, PAUSA_GIRO, defasagem);
  const f = L > 0 ? p.d / L : 0;
  e.x = a.x + dx * f;
  e.y = 0;
  e.z = a.z + dz * f;
  e.guinada = Math.atan2(dx, dz) + Math.PI * p.giro;
  e.andado = p.andado;
  e.amplitude = p.amplitude;
  e.pose = POSE.ANDAR;
  e.carga = comCarga && p.trecho === 0;
}

function emOlaria(o, ponto, saida) {
  return localParaMundoOlaria(o, ponto.x, ponto.z, saida);
}

/**
 * Trabalhadores de uma olaria, sempre na mesma ordem (o índice vira a chave):
 * pisadores, enxadeiro e carregador do barreiro; moldadores; forneiros e
 * carregadores da doca; carroceiros; quem empurra os carrinhos.
 */
function trabalhadoresDaOlaria(o) {
  const lista = [];
  const add = (categoria, semente, calcular) => lista.push({ idx: o.indice, k: lista.length, categoria, semente, escala: 0.92 + semente * 0.16, calcular });

  for (const pis of o.pisadores) {
    add(CATEGORIA.BARREIRO, pis.semente, (t, e) => {
      const theta = pis.fase * Math.PI * 2 + (t * pis.velocidade) / pis.raio;
      localParaMundoOlaria(o, pis.x + Math.sin(theta) * pis.raio, pis.z + Math.cos(theta) * pis.raio, e);
      e.y = 0.03;
      e.guinada = o.angulo + theta + Math.PI / 2;
      e.andado = t * pis.velocidade;
      e.amplitude = 0.8;
      e.pose = POSE.ANDAR;
      e.carga = false;
    });
  }
  add(CATEGORIA.BARREIRO, o.enxada.semente, (t, e) => {
    emOlaria(o, o.enxada, pontoA);
    parado(e, pontoA.x, pontoA.z, o.angulo + o.enxada.guinada, POSE.VARRER);
  });
  add(CATEGORIA.BARREIRO, o.carregadorBarro.semente, (t, e) => {
    emOlaria(o, o.carregadorBarro.a, pontoA);
    emOlaria(o, o.carregadorBarro.b, pontoB);
    vaiVem(t, pontoA, pontoB, 0.8, o.carregadorBarro.semente, true, e);
  });

  for (const md of o.moldadores) {
    add(CATEGORIA.MOLDAGEM, md.semente, (t, e) => {
      emOlaria(o, md, pontoA);
      parado(e, pontoA.x, pontoA.z, o.angulo + Math.PI, POSE.AJOELHAR);
    });
  }

  for (const fr of o.forneiros) {
    add(CATEGORIA.FORNO, fr.semente, (t, e) => {
      emOlaria(o, fr, pontoA);
      parado(e, pontoA.x, pontoA.z, o.angulo, Math.sin(t * 0.21 + fr.semente * 40) > -0.3 ? POSE.MEXER : POSE.PUXAR);
    });
  }
  for (const cd of o.carregadoresDoca) {
    add(CATEGORIA.FORNO, cd.semente, (t, e) => {
      emOlaria(o, cd.a, pontoA);
      emOlaria(o, cd.b, pontoB);
      vaiVem(t, pontoA, pontoB, 0.75, cd.semente, true, e);
    });
  }

  for (const carroca of o.carrocas) {
    add(CATEGORIA.CARROCEIRO, carroca.semente, (t, e) => {
      const v = estadoCarroca(carroca, t, estadoVeiculo);
      const c = Math.cos(v.guinada);
      const s = Math.sin(v.guinada);
      const lz = CARROCA.carroceiro;
      e.x = v.x + LADO_CARROCEIRO * c + lz * s;
      e.y = 0;
      e.z = v.z - LADO_CARROCEIRO * s + lz * c;
      e.guinada = v.guinada;
      e.andado = v.andado;
      e.amplitude = v.movendo;
      const trabalhando = !v.movendo && (v.fase === FASE_CARROCA.CARREGAR || v.fase === FASE_CARROCA.DESCARREGAR);
      e.pose = v.movendo ? POSE.ANDAR : trabalhando ? POSE.PUXAR : POSE.ANDAR;
      e.carga = false;
    });
  }

  for (const carrinho of o.carrinhos) {
    add(CATEGORIA.CARRINHO, carrinho.semente, (t, e) => {
      const v = estadoCarrinho(o, carrinho, t, estadoVeiculo);
      e.x = v.x;
      e.y = 0;
      e.z = v.z;
      e.guinada = v.guinada;
      e.andado = v.andado;
      e.amplitude = v.movendo;
      e.pose = v.movendo ? POSE.EMPURRAR : POSE.PUXAR;
      e.carga = false;
    });
  }

  if (lista.length !== PESSOAS_POR_OLARIA) throw new Error(`olaria com ${lista.length} trabalhadores`);
  return lista;
}

/** Dois carregadores por pátio: da pilha que a carroça deixou até o gancho do guindaste. */
function arrastadoresDoPatio(p) {
  return [0, 1].map((j) => {
    const vaga = p.vagas[j * 5];
    const a = { x: Math.sin(vaga.angulo) * vaga.raio, z: Math.cos(vaga.angulo) * vaga.raio };
    const b = { x: p.coleta.x, z: p.coleta.z };
    const semente = (p.indice * 0.37 + j * 0.53 + 0.11) % 1;
    return {
      idx: 100 + p.indice,
      k: 8 + j,
      categoria: CATEGORIA.PATIO_CARGA,
      semente,
      escala: 0.92 + semente * 0.16,
      calcular: (t, e) => vaiVem(t, a, b, 0.7, semente + j * 0.5, true, e),
    };
  });
}

let cache = null;

/** Todos os moradores da cidade que não operam guindaste (memorizado). */
export function moradoresDaCidade() {
  if (cache) return cache;
  const { olarias, patios } = layoutCidade();
  cache = [...olarias.flatMap(trabalhadoresDaOlaria), ...patios.flatMap(arrastadoresDoPatio)];
  return cache;
}
