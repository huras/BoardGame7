import assert from "node:assert/strict";
import { test } from "node:test";
import { criarMaquinaDash } from "./maquina-dash.js";
import { DASH_FOGUETE } from "./perfis-dash.js";

const DT = 1 / 60;

/**
 * Simula `duracao` segundos; `roteiro(t)` devolve `{ apertou, dirX, dirZ, apoiado }`.
 * Devolve a distância percorrida, quantos dashes começaram e os quadros.
 */
function simular(roteiro, duracao, perfil = DASH_FOGUETE) {
  const maquina = criarMaquinaDash(perfil);
  let distancia = 0;
  let inicios = 0;
  const quadros = [];
  for (let i = 0; i * DT < duracao; i += 1) {
    const t = i * DT;
    const { apertou = false, dirX = 0, dirZ = 1, apoiado = true } = roteiro(t);
    maquina.contato(apoiado);
    const s = maquina.passo(DT, { apertou, dirX, dirZ });
    if (s.eventos.comecou) inicios += 1;
    distancia += s.velocidade * DT;
    quadros.push({ t, ativo: s.ativo, velocidade: s.velocidade, dir: { ...s.dir } });
  }
  return { distancia, inicios, quadros, maquina };
}

/** Aperto (borda) nos quadros em que `t` cai em algum dos instantes pedidos. */
const apertosEm = (...instantes) => (t) => instantes.some((x) => Math.abs(t - x) < DT / 2);

test("um dash percorre ~4,6 m em ~0,44 s e para", () => {
  const apertar = apertosEm(0);
  const { distancia, quadros } = simular((t) => ({ apertou: apertar(t) }), 1);
  assert.ok(distancia > 4.2 && distancia < 5, `distância ${distancia.toFixed(2)}`);
  const ativos = quadros.filter((q) => q.ativo).length * DT;
  assert.ok(Math.abs(ativos - DASH_FOGUETE.duracao) < 2 * DT, `duração ${ativos.toFixed(3)}`);
  assert.equal(quadros[0].velocidade, DASH_FOGUETE.velocidadeInicial);
});

test("a direção trava na partida e vem normalizada", () => {
  let dir = { dirX: 3, dirZ: 4 };
  const apertar = apertosEm(0);
  const { quadros } = simular((t) => {
    const pedido = { apertou: apertar(t), ...dir };
    dir = { dirX: -1, dirZ: 0 };
    return pedido;
  }, 0.3);
  const ativo = quadros.filter((q) => q.ativo);
  assert.ok(ativo.every((q) => Math.abs(q.dir.x - 0.6) < 1e-9 && Math.abs(q.dir.z - 0.8) < 1e-9));
});

test("recarga: apertar logo depois não encadeia; o buffer guarda o aperto perto do fim", () => {
  const { duracao, recarga, buffer } = DASH_FOGUETE;
  const cedo = simular((t) => ({ apertou: apertosEm(0, duracao + 0.05)(t) }), 1.2);
  assert.equal(cedo.inicios, 1);
  const noBuffer = simular((t) => ({ apertou: apertosEm(0, duracao + recarga - buffer / 2)(t) }), 1.2);
  assert.equal(noBuffer.inicios, 2);
});

test("no ar só um dash por voo; pousar devolve a carga", () => {
  const { duracao, recarga } = DASH_FOGUETE;
  const espaco = duracao + recarga + 0.05;
  const noAr = simular((t) => ({ apertou: apertosEm(0, espaco, espaco * 2)(t), apoiado: false }), 2);
  assert.equal(noAr.inicios, 1);
  const pousando = simular(
    (t) => ({ apertou: apertosEm(0, espaco)(t), apoiado: t > duracao && t < espaco - 0.02 }),
    2,
  );
  assert.equal(pousando.inicios, 2);
});

test("cancelar (pulo no meio do dash) encerra e começa a recarga", () => {
  const maquina = criarMaquinaDash(DASH_FOGUETE);
  maquina.passo(DT, { apertou: true, dirX: 0, dirZ: 1 });
  assert.ok(maquina.ativo);
  maquina.cancelar();
  assert.equal(maquina.ativo, false);
  const s = maquina.passo(DT, { apertou: true, dirX: 0, dirZ: 1 });
  assert.equal(s.ativo, false);
});
