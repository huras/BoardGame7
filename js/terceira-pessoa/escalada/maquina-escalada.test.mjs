import assert from "node:assert/strict";
import { test } from "node:test";
import { CONFIG_ESCALADA, criarMaquinaEscalada } from "./maquina-escalada.js";

const DT = 1 / 60;
const DURACOES = { montar: 0.3, agarrar: 0.2, giroTopo: 0.3 };
const PARAMETROS = {
  ciclos: 6,
  duracaoCiclo: 0.77,
  fasesDescanso: [0.05, 0.42],
  duracaoTopo: 4,
  inicioReversoTopo: 3.3,
  metrosCiclo: 0.44,
  saidaLivre: true,
};
const PARADA = { subir: 0, pular: false, deslizar: false };
const SUBINDO = { subir: 1, pular: false, deslizar: false };
const DESCENDO = { subir: -1, pular: false, deslizar: false };

/** Roda `segundos` com a mesma entrada e devolve os eventos que aconteceram no caminho. */
function rodar(maquina, entrada, segundos) {
  const vistos = new Set();
  for (let t = 0; t < segundos; t += DT) {
    const s = maquina.passo(DT, entrada);
    for (const [nome, valor] of Object.entries(s.eventos)) if (valor) vistos.add(nome);
    if (!s.ativa) break;
  }
  return vistos;
}

function montada(parametros = PARAMETROS) {
  const maquina = criarMaquinaEscalada(DURACOES);
  maquina.agarrar("chao", parametros);
  rodar(maquina, PARADA, DURACOES.montar + 0.05);
  return maquina;
}

test("monta do chão na pegada 0 e passa a subir depois da mistura", () => {
  const maquina = criarMaquinaEscalada(DURACOES);
  const s = maquina.agarrar("chao", PARAMETROS);
  assert.equal(s.estado, "montando");
  assert.equal(s.u, 0);
  assert.ok(s.eventos.agarrou);
  rodar(maquina, SUBINDO, DURACOES.montar - 0.05);
  assert.equal(maquina.estado, "montando");
  assert.equal(maquina.saida.u, 0, "não sobe enquanto mistura");
  rodar(maquina, SUBINDO, 0.1);
  assert.equal(maquina.estado, "subindo");
});

test("não agarra de novo enquanto já está na escada", () => {
  const maquina = montada();
  assert.equal(maquina.agarrar("ar", { ...PARAMETROS, u: 3 }), false);
});

test("subindo, a fase do clipe é a parte fracionária do progresso (travada nos degraus)", () => {
  const maquina = montada();
  rodar(maquina, SUBINDO, 1.3);
  const s = maquina.saida;
  assert.ok(s.u > 1 && s.u < PARAMETROS.ciclos);
  assert.ok(Math.abs(s.fase - (s.u % 1)) < 1e-9);
  assert.ok(Math.abs(s.tempoClipe - s.fase * PARAMETROS.duracaoCiclo) < 1e-9);
});

test("comando cheio sobe no ritmo nativo do clipe (um ciclo por duração)", () => {
  const maquina = montada();
  rodar(maquina, SUBINDO, 1);
  const antes = maquina.saida.u;
  rodar(maquina, SUBINDO, 1);
  const ritmo = maquina.saida.u - antes;
  assert.ok(Math.abs(ritmo - 1 / PARAMETROS.duracaoCiclo) < 0.03, `ritmo ${ritmo}`);
});

test("sem comando para numa fase de descanso, sem congelar no meio do alcance", () => {
  const maquina = montada();
  rodar(maquina, SUBINDO, 1.1);
  rodar(maquina, PARADA, 1.5);
  const { fase } = maquina.saida;
  const perto = PARAMETROS.fasesDescanso.some((f) => Math.abs(f - fase) < 0.01);
  assert.ok(perto, `fase ${fase}`);
});

test("chegando ao topo com comando para cima sai pelo clipe de topo e solta no fim", () => {
  const maquina = montada();
  const eventos = rodar(maquina, SUBINDO, 20);
  assert.ok(eventos.has("saiuTopo"));
  assert.equal(maquina.estado, "fora");
});

test("saindo por cima, o clipe avança do início ao fim no ritmo do topo", () => {
  const maquina = montada({ ...PARAMETROS, ciclos: 1 });
  while (maquina.estado !== "saindoTopo") maquina.passo(DT, SUBINDO);
  assert.equal(maquina.saida.clipe, "topo");
  const t0 = maquina.saida.tempoClipe;
  maquina.passo(DT, PARADA);
  assert.ok(Math.abs(maquina.saida.tempoClipe - t0 - DT * CONFIG_ESCALADA.ritmoTopo) < 1e-9);
});

test("sem espaço no piso de cima, fica no último degrau", () => {
  const maquina = montada({ ...PARAMETROS, saidaLivre: false });
  const eventos = rodar(maquina, SUBINDO, 20);
  assert.equal(eventos.has("saiuTopo"), false);
  assert.equal(maquina.estado, "subindo");
  assert.equal(maquina.saida.u, PARAMETROS.ciclos);
});

test("descendo até a pegada 0 solta embaixo", () => {
  const maquina = montada();
  rodar(maquina, SUBINDO, 1);
  const eventos = rodar(maquina, DESCENDO, 5);
  assert.ok(eventos.has("saiuBase"));
  assert.equal(maquina.estado, "fora");
});

test("pular solta com evento de pulo", () => {
  const maquina = montada();
  rodar(maquina, SUBINDO, 0.5);
  const s = maquina.passo(DT, { subir: 0, pular: true, deslizar: false });
  assert.ok(s.eventos.pulou);
  assert.equal(s.ativa, false);
});

test("C segurado escorrega até o chão com a pose fixa", () => {
  const maquina = montada();
  rodar(maquina, SUBINDO, 3);
  const altura = maquina.saida.u * PARAMETROS.metrosCiclo;
  maquina.passo(DT, { subir: 0, pular: false, deslizar: true });
  assert.equal(maquina.estado, "deslizando");
  assert.equal(maquina.saida.clipe, "deslizar");
  let t = 0;
  const vistos = new Set();
  while (maquina.ativa && t < 5) {
    const s = maquina.passo(DT, { subir: 0, pular: false, deslizar: true });
    for (const [nome, valor] of Object.entries(s.eventos)) if (valor) vistos.add(nome);
    t += DT;
  }
  assert.ok(vistos.has("saiuBase"));
  assert.ok(Math.abs(t - altura / CONFIG_ESCALADA.deslizar) < 0.1, `t ${t}`);
});

test("agarrando no ar começa no progresso pedido, dentro da escada", () => {
  const maquina = criarMaquinaEscalada(DURACOES);
  maquina.agarrar("ar", { ...PARAMETROS, u: 2.4 });
  assert.equal(maquina.estado, "agarrando");
  assert.equal(maquina.saida.u, 2.4);
  const outra = criarMaquinaEscalada(DURACOES);
  outra.agarrar("ar", { ...PARAMETROS, u: 99 });
  assert.equal(outra.saida.u, PARAMETROS.ciclos);
});

test("entrando pelo topo vira, toca o clipe de sair ao contrário e cai no último ciclo", () => {
  const maquina = criarMaquinaEscalada(DURACOES);
  maquina.agarrar("topo", PARAMETROS);
  assert.equal(maquina.saida.clipe, "topo");
  assert.equal(maquina.saida.tempoClipe, PARAMETROS.inicioReversoTopo);
  rodar(maquina, PARADA, DURACOES.giroTopo - 0.05);
  assert.equal(maquina.saida.tempoClipe, PARAMETROS.inicioReversoTopo, "parada enquanto vira");
  rodar(maquina, PARADA, PARAMETROS.inicioReversoTopo / CONFIG_ESCALADA.ritmoTopo + 0.2);
  assert.equal(maquina.estado, "subindo");
  assert.equal(maquina.saida.u, PARAMETROS.ciclos);
  assert.equal(maquina.saida.clipe, "subir");
});

test("soltar sai sem evento", () => {
  const maquina = montada();
  maquina.soltar();
  assert.equal(maquina.ativa, false);
  assert.ok(Object.values(maquina.saida.eventos).every((v) => !v));
});

test("com o bot�o de correr sobe mais r�pido, na mesma escada", () => {
  const normal = montada();
  const rapida = montada();
  rodar(normal, SUBINDO, 1.2);
  rodar(rapida, { ...SUBINDO, rapido: true }, 1.2);
  const razao = rapida.saida.u / normal.saida.u;
  assert.ok(Math.abs(razao - CONFIG_ESCALADA.ritmoRapido) < 0.15, `raz�o ${razao}`);
});
