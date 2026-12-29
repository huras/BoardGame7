import assert from "node:assert/strict";
import { test } from "node:test";
import { DIFICULDADES } from "../dificuldade-inimigos.js";
import { CEREBRO, criarMaquinaInimigo } from "./maquina-inimigo.js";
import { PERCEPCAO, avaliarVisao, criarPercepcao } from "./percepcao.js";

const normal = DIFICULDADES.normal;
const alvo = { x: 0, y: 0, z: 20 };

function verPor(percepcao, segundos, visao, linhaLivre = true, dt = 0.05) {
  for (let t = 0; t < segundos; t += dt) {
    percepcao.limparEventos();
    percepcao.atualizar(dt, { visao, linhaLivre, alvo, velocidadeAlvo: 0 });
  }
}

test("visão: cone, alcance, periferia e proximidade às costas", () => {
  const frente = { frenteX: 0, frenteZ: 1, dy: 0 };
  assert.equal(avaliarVisao({ ...frente, dx: 0, dz: 10 }).fator, 1);
  assert.equal(avaliarVisao({ ...frente, dx: 0, dz: PERCEPCAO.alcance + 1 }).noCone, false);
  const borda = avaliarVisao({ ...frente, dx: Math.tan(PERCEPCAO.meioCone * 0.99) * 10, dz: 10 });
  assert.ok(borda.noCone && borda.fator < 0.4);
  assert.equal(avaliarVisao({ ...frente, dx: 0, dz: -10 }).noCone, false);
  assert.equal(avaliarVisao({ ...frente, dx: 0, dz: -1.5 }).noCone, true);
});

test("consciência sobe com o tempo à vista, instantânea de perto, e não sobe sem linha de visada", () => {
  const p = criarPercepcao(normal);
  const longe = avaliarVisao({ dx: 0, dz: 20, dy: 0, frenteX: 0, frenteZ: 1 });
  verPor(p, 0.3, longe);
  assert.ok(p.consciencia > 0 && p.consciencia < 1 && !p.avistado);
  verPor(p, 5, longe);
  assert.ok(p.avistado);

  const q = criarPercepcao(normal);
  q.atualizar(0.016, { visao: avaliarVisao({ dx: 0, dz: 3, dy: 0, frenteX: 0, frenteZ: 1 }), linhaLivre: true, alvo, velocidadeAlvo: 0 });
  assert.ok(q.avistado && q.eventos.avistou);

  const r = criarPercepcao(normal);
  verPor(r, 3, longe, false);
  assert.equal(r.consciencia, 0);
});

test("som: suspeita e ponto para investigar; tiro do jogador vira posição conhecida", () => {
  const p = criarPercepcao(normal);
  p.ouvir(5, 0, 8, 0.8, true);
  assert.ok(p.suspeita && p.som.valido && p.conhecida.valida);
  assert.equal(p.som.x, 5);
});

test("memória: perde de vista, esquece depois do tempo e a consciência cai devagar", () => {
  const p = criarPercepcao(normal);
  const perto = avaliarVisao({ dx: 0, dz: 3, dy: 0, frenteX: 0, frenteZ: 1 });
  verPor(p, 0.1, perto);
  assert.ok(p.avistado);
  const nada = { noCone: false, distancia: 99, fator: 0 };
  p.limparEventos();
  p.atualizar(0.05, { visao: nada, linhaLivre: false, alvo, velocidadeAlvo: 0 });
  assert.ok(p.eventos.perdeu);
  verPor(p, PERCEPCAO.esquecer + 0.2, nada, false);
  assert.equal(p.avistado, false);
  const antes = p.consciencia;
  verPor(p, PERCEPCAO.segurar + 2, nada, false);
  assert.ok(p.consciencia < antes);
});

/** Servicos táticos falsos: uma cobertura fixa (ou nenhuma). */
function servicosFalsos({ comCobertura = true } = {}) {
  const cobertura = { x: 5, z: 0, nx: 0, nz: 1, alta: false };
  return {
    escolherCobertura: () => (comCobertura ? cobertura : null),
    escolherFlanco: () => null,
    coberturaProtege: () => true,
    pontoDeEspiar: (p, ax, az, saida) => {
      saida.x = p.x;
      saida.z = p.z;
      return true;
    },
    soltarCobertura: () => {},
    pontoProximo: (x, z, r, saida) => {
      saida.x = x + 1;
      saida.z = z;
      return true;
    },
  };
}

function falsaPercepcao(extra = {}) {
  return {
    avistado: false,
    vendo: false,
    suspeita: false,
    consciencia: 0,
    tempoSemVer: Infinity,
    conhecida: { x: 0, y: 0, z: 20, valida: false, idade: Infinity },
    som: { x: 0, z: 0, valido: false },
    eventos: { ouviu: false },
    ...extra,
  };
}

test("máquina: do posto à suspeita, combate com reação, cobertura, espiar e atirar", () => {
  const m = criarMaquinaInimigo({ posto: { x: 0, z: 0, rumo: 0 }, dificuldade: normal, sorteio: () => 0 });
  const eu = { x: 0, z: 0, vida: 1, atingida: false, semCaminho: false };
  const jogador = { x: 0, y: 0, z: 20 };
  const servicos = servicosFalsos();
  const esquadrao = { papel: "frente", temFicha: true, flancoNovo: false };
  const passo = (percepcao) => m.atualizar(0.1, { eu, percepcao, esquadrao, jogador, servicos });

  assert.equal(passo(falsaPercepcao()).estado, "posto");
  const desconfiada = falsaPercepcao({ suspeita: true, consciencia: 0.4, som: { x: 3, z: 3, valido: true } });
  const i1 = passo(desconfiada);
  assert.equal(i1.estado, "suspeita");
  assert.equal(i1.alerta, "suspeita");

  const vendo = falsaPercepcao({ avistado: true, vendo: true, suspeita: true, consciencia: 1, tempoSemVer: 0 });
  let i = passo(vendo);
  assert.equal(i.estado, "combate");
  assert.equal(i.subestado, "reagindo");
  assert.equal(i.querAtirar, false, "não atira durante a reação");
  for (let t = 0; t < CEREBRO.reacao[1] + 0.2; t += 0.1) i = passo(vendo);
  assert.equal(i.subestado, "buscarCobertura");
  assert.equal(i.mover, true);
  assert.equal(i.destino.x, 5);

  eu.x = 5;
  i = passo(vendo);
  assert.equal(i.subestado, "abrigada");
  for (let t = 0; t < CEREBRO.abrigada[1] + 0.2; t += 0.1) i = passo(vendo);
  assert.equal(i.subestado, "espiando");
  i = passo(vendo);
  assert.equal(i.querAtirar, true);
  assert.equal(i.alvoTiro, "jogador");

  esquadrao.temFicha = false;
  i = passo(vendo);
  assert.equal(i.querAtirar, false, "sem ficha não atira");
});

test("visão: jogador agachado é visto mais devagar e sentido só bem de perto", () => {
  const frente = { frenteX: 0, frenteZ: 1, dy: 0 };
  const emPe = avaliarVisao({ ...frente, dx: 0, dz: 10 });
  const agachado = avaliarVisao({ ...frente, dx: 0, dz: 10, agachado: true });
  assert.ok(agachado.fator < emPe.fator);
  assert.equal(agachado.fator, PERCEPCAO.fatorAgachado);
  assert.equal(avaliarVisao({ ...frente, dx: 0, dz: -1.5, agachado: true }).noCone, false);
  assert.equal(avaliarVisao({ ...frente, dx: 0, dz: -1, agachado: true }).noCone, true);

  const p = criarPercepcao(normal);
  p.atualizar(0.016, { visao: avaliarVisao({ ...frente, dx: 0, dz: 3, agachado: true }), linhaLivre: true, alvo, velocidadeAlvo: 0 });
  assert.equal(p.avistado, false, "agachado a 3 m não é instantâneo");
});

/** Leva a máquina do posto até abrigada na cobertura dos servicos falsos. */
function levarAteAbrigada(servicos) {
  const m = criarMaquinaInimigo({ posto: { x: 0, z: 0, rumo: 0 }, dificuldade: normal, sorteio: () => 0 });
  const eu = { x: 0, z: 0, vida: 1, atingida: false, semCaminho: false };
  const jogador = { x: 0, y: 0, z: 20 };
  const esquadrao = { papel: "frente", temFicha: true, flancoNovo: false };
  const vendo = falsaPercepcao({ avistado: true, vendo: true, suspeita: true, consciencia: 1, tempoSemVer: 0 });
  const passo = () => m.atualizar(0.1, { eu, percepcao: vendo, esquadrao, jogador, servicos });
  let i;
  for (let t = 0; t < CEREBRO.reacao[1] + 0.2; t += 0.1) i = passo();
  return { m, eu, esquadrao, passo, i };
}

test("máquina: agacha chegando e abrigada na cobertura baixa e levanta para espiar", () => {
  const servicos = servicosFalsos();
  const { eu, passo } = levarAteAbrigada(servicos);
  eu.x = 0;
  let i = passo();
  assert.equal(i.subestado, "buscarCobertura");
  assert.equal(i.agachar, false, "longe da cobertura corre em pé");
  eu.x = 3.5;
  i = passo();
  assert.equal(i.agachar, true, "nos últimos 2 m já agacha");
  eu.x = 5;
  i = passo();
  assert.equal(i.subestado, "abrigada");
  assert.equal(i.agachar, true);
  for (let t = 0; t < CEREBRO.abrigada[1] + 0.2; t += 0.1) i = passo();
  assert.equal(i.subestado, "espiando");
  assert.equal(i.agachar, false, "espiando levanta para atirar");
});

test("máquina: atrás de cobertura alta fica em pé", () => {
  const servicos = servicosFalsos();
  const alta = { x: 5, z: 0, nx: 0, nz: 1, alta: true };
  servicos.escolherCobertura = () => alta;
  const { eu, passo } = levarAteAbrigada(servicos);
  eu.x = 5;
  const i = passo();
  assert.equal(i.subestado, "abrigada");
  assert.equal(i.agachar, false);
});

test("máquina: forcarCombate entra caçando (desligada que levantou)", () => {
  const m = criarMaquinaInimigo({ posto: { x: 0, z: 0, rumo: 0 }, dificuldade: normal, sorteio: () => 0 });
  m.forcarCombate();
  const eu = { x: 0, z: 0, vida: 1, atingida: false, semCaminho: false };
  const percepcao = falsaPercepcao({ avistado: true, consciencia: 1, tempoSemVer: 0.5, conhecida: { x: 0, y: 0, z: 10, valida: true, idade: 0 } });
  const i = m.atualizar(0.1, { eu, percepcao, esquadrao: { papel: "frente", temFicha: true, flancoNovo: false }, jogador: { x: 0, y: 0, z: 10 }, servicos: servicosFalsos() });
  assert.equal(i.estado, "combate");
  assert.equal(i.subestado, "cacar");
  assert.equal(i.mover, true);
});

test("máquina: sem cobertura estrafa no aberto; perdeu de vez vai procurar e volta ao posto", () => {
  const m = criarMaquinaInimigo({ posto: { x: 0, z: 0, rumo: 0 }, dificuldade: normal, sorteio: () => 0 });
  const eu = { x: 0, z: 0, vida: 1, atingida: false, semCaminho: false };
  const jogador = { x: 0, y: 0, z: 15 };
  const servicos = servicosFalsos({ comCobertura: false });
  const esquadrao = { papel: "frente", temFicha: true, flancoNovo: false };
  const vendo = falsaPercepcao({ avistado: true, vendo: true, suspeita: true, consciencia: 1, tempoSemVer: 0 });
  let i;
  for (let t = 0; t < 1; t += 0.1) i = m.atualizar(0.1, { eu, percepcao: vendo, esquadrao, jogador, servicos });
  assert.equal(i.subestado, "aberto");
  assert.equal(i.mover, true);
  assert.equal(i.querAtirar, true);

  const perdida = falsaPercepcao({ conhecida: { x: 2, y: 0, z: 2, valida: true, idade: 7 } });
  i = m.atualizar(0.1, { eu, percepcao: perdida, esquadrao, jogador, servicos });
  assert.equal(i.estado, "procurar");
  for (let k = 0; k < 400 && i.estado === "procurar"; k += 1) {
    i = m.atualizar(0.1, { eu, percepcao: perdida, esquadrao, jogador, servicos });
    if (i.mover) {
      eu.x = i.destino.x;
      eu.z = i.destino.z;
    }
  }
  assert.equal(i.estado, "retornar");
  for (let k = 0; k < 5; k += 1) {
    i = m.atualizar(0.1, { eu, percepcao: perdida, esquadrao, jogador, servicos });
    if (i.mover) {
      eu.x = i.destino.x;
      eu.z = i.destino.z;
    }
  }
  assert.equal(i.estado, "posto");
});
