import assert from "node:assert/strict";
import { test } from "node:test";
import { criarMaquinaPulo } from "./maquina-pulo.js";
import { PULO_FOGUETE, PULO_PADRAO } from "./perfis-pulo.js";

const DT = 1 / 60;

/**
 * Simula a máquina sobre um chão plano em y = 0.
 * `roteiro(t, quadro)` devolve `{ apertou, segurando }` para cada quadro.
 */
function simular(perfil, roteiro, duracao) {
  const maquina = criarMaquinaPulo(perfil);
  let y = 0;
  let vy = 0;
  let topo = 0;
  const quadros = [];
  for (let i = 0; i * DT < duracao; i += 1) {
    const t = i * DT;
    const s = maquina.passo(DT, roteiro(t, i), vy);
    vy = s.vy;
    if (!s.noChao) y += s.dy;
    if (y <= 0 && !s.noChao && vy <= 0) {
      y = 0;
      vy = 0;
    }
    maquina.contato(y <= 0 && vy <= 0.5);
    topo = Math.max(topo, y);
    const { fase, combustivel, eventos } = maquina.saida;
    quadros.push({ t, y, vy, fase, combustivel, eventos: { ...eventos } });
  }
  return { topo, quadros };
}

/** `segurando(t)` diz quando o botão está apertado; o aperto é a borda de subida. */
function roteiroPor(segurando) {
  let antes = false;
  return (t) => {
    const agora = segurando(t);
    const apertou = agora && !antes;
    antes = agora;
    return { apertou, segurando: agora };
  };
}

const segurarAte = (fim) => roteiroPor((t) => t < fim);

test("pulo padrão segurando chega a 1,2 m", () => {
  const { topo } = simular(PULO_PADRAO, segurarAte(10), 2);
  assert.ok(Math.abs(topo - 1.2) < 0.02, `topo ${topo}`);
});

test("pulo-foguete segurando chega perto de 2,6 m, com decolagem de empuxo", () => {
  const { topo, quadros } = simular(PULO_FOGUETE, segurarAte(10), 3);
  assert.ok(Math.abs(topo - 2.6) < 0.08, `topo ${topo}`);
  assert.equal(quadros[0].fase, "decolagem");
  assert.ok(quadros[0].eventos.decolou);
});

test("soltar cedo corta a altura do pulo", () => {
  const cheio = simular(PULO_FOGUETE, segurarAte(10), 3).topo;
  const curto = simular(PULO_FOGUETE, segurarAte(0.05), 3).topo;
  assert.ok(curto < cheio * 0.4, `curto ${curto} cheio ${cheio}`);
  const padraoCurto = simular(PULO_PADRAO, segurarAte(0.05), 2).topo;
  assert.ok(padraoCurto < 0.9, `padrão curto ${padraoCurto}`);
});

test("segurar direto desde o pulo começa a flutuar no ápice", () => {
  const { topo, quadros } = simular(PULO_FOGUETE, segurarAte(10), 3);
  const inicio = quadros.find((q) => q.fase === "flutuando");
  assert.ok(inicio, "não flutuou");
  assert.ok(inicio.eventos.comecouFlutuar);
  assert.ok(topo - inicio.y < 0.1, `começou ${inicio.y} abaixo do topo ${topo}`);
  const flutuando = quadros.filter((q) => q.fase === "flutuando").length * DT;
  assert.ok(Math.abs(flutuando - PULO_FOGUETE.flutuar.combustivel) < 0.05, `flutuou ${flutuando}s`);
});

test("perfil padrão nunca flutua", () => {
  const { quadros } = simular(PULO_PADRAO, roteiroPor((t) => t < 0.1 || t >= 0.3), 2);
  assert.ok(quadros.every((q) => q.fase !== "flutuando"));
});

test("soltar e segurar de novo flutua, mantém a altura e gasta o combustível", () => {
  const { quadros } = simular(PULO_FOGUETE, roteiroPor((t) => t < 0.3 || t >= 0.45), 4);
  const flutuando = quadros.filter((q) => q.fase === "flutuando");
  assert.ok(flutuando.length > 0, "não flutuou");
  const duracao = flutuando.length * DT;
  assert.ok(Math.abs(duracao - PULO_FOGUETE.flutuar.combustivel) < 0.05, `flutuou ${duracao}s`);
  const meio = flutuando[Math.floor(flutuando.length / 3)].y;
  const fim = flutuando[flutuando.length - 1].y;
  assert.ok(fim > 0.5, `caiu demais flutuando: ${fim}`);
  assert.ok(Math.abs(fim - meio) < 0.3, `derivou ${meio} → ${fim}`);
  assert.ok(quadros.some((q) => q.eventos.semCombustivel));
});

test("soltar pausa a flutuação e guarda o combustível; segurar retoma", () => {
  const segurando = (t) => t < 0.3 || (t >= 0.45 && t < 0.85) || t >= 1.0;
  const { quadros } = simular(PULO_FOGUETE, roteiroPor(segurando), 4);
  const pausa = quadros.find((q) => q.t > 0.9 && q.t < 0.95);
  assert.equal(pausa.fase, "queda");
  assert.ok(pausa.combustivel > 0.65 && pausa.combustivel < 0.8, `sobrou ${pausa.combustivel}`);
  const retomou = quadros.find((q) => q.t > 1.05 && q.t < 1.1);
  assert.equal(retomou.fase, "flutuando");
  const total = quadros.filter((q) => q.fase === "flutuando").length * DT;
  assert.ok(Math.abs(total - PULO_FOGUETE.flutuar.combustivel) < 0.06, `total ${total}s`);
});

test("suspender (dash no ar) corta a flutuação, guarda o combustível e segurar depois volta a flutuar", () => {
  const maquina = criarMaquinaPulo(PULO_FOGUETE);
  let vy = 0;
  const passo = (botao) => {
    const s = maquina.passo(DT, botao, vy);
    vy = s.vy;
    maquina.contato(false);
    return s;
  };
  passo({ apertou: true, segurando: true });
  maquina.contato(false);
  for (let i = 0; i < 18; i += 1) passo({ apertou: false, segurando: i < 10 });
  for (let i = 0; i < 40; i += 1) passo({ apertou: i === 0, segurando: true });
  assert.equal(maquina.saida.fase, "flutuando");
  const antes = maquina.saida.combustivel;
  const s = maquina.suspender(DT, { apertou: false, segurando: true });
  assert.ok(s.eventos.parouFlutuar);
  assert.equal(s.vy, 0);
  assert.equal(s.dy, 0);
  assert.equal(s.combustivel, antes);
  for (let i = 0; i < 12; i += 1) maquina.suspender(DT, { apertou: false, segurando: true });
  vy = 0;
  assert.equal(passo({ apertou: false, segurando: true }).fase, "flutuando");
});

test("pousar reabastece o combustível", () => {
  const { quadros } = simular(PULO_FOGUETE, roteiroPor((t) => t < 0.3 || (t >= 0.45 && t < 0.8)), 4);
  const pouso = quadros.findIndex((q) => q.eventos.pousou);
  assert.ok(pouso > 0, "não pousou");
  assert.ok(quadros[pouso - 1].combustivel < 1);
  assert.equal(quadros[pouso].combustivel, 1);
});

test("buffer: apertar pouco antes de pousar pula ao tocar o chão", () => {
  const maquina = criarMaquinaPulo(PULO_PADRAO);
  maquina.contato(false);
  for (let i = 0; i < 20; i += 1) maquina.passo(DT, { apertou: false, segurando: false }, -3);
  const noAr = maquina.passo(DT, { apertou: true, segurando: true }, -3);
  assert.ok(!noAr.eventos.decolou, "pulou no ar");
  maquina.passo(DT, { apertou: false, segurando: true }, -3);
  maquina.contato(true);
  const s = maquina.passo(DT, { apertou: false, segurando: true }, 0);
  assert.ok(s.eventos.decolou);
});

test("coyote: sair da beira e pular logo depois ainda vale; tarde demais não", () => {
  const cedo = criarMaquinaPulo(PULO_PADRAO);
  cedo.contato(false);
  cedo.passo(0.05, { apertou: false, segurando: false }, 0);
  assert.ok(cedo.passo(0.05, { apertou: true, segurando: true }, -1).eventos.decolou);

  const tarde = criarMaquinaPulo(PULO_PADRAO);
  tarde.contato(false);
  for (let i = 0; i < 10; i += 1) tarde.passo(0.05, { apertou: false, segurando: false }, -1);
  assert.ok(!tarde.passo(0.05, { apertou: true, segurando: true }, -3).eventos.decolou);
});
