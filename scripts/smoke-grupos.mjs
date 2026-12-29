/**
 * Smoke: capacidade, mov min, ataque em grupo, DEF +2/+4, apoio sem double-count, Separar.
 */
import { calcularMovimento } from "../js/batalha-tatica/motor/caminho.js";
import { resolverAtaqueComApoio } from "../js/batalha-tatica/motor/combate.js";
import {
  CAPACIDADE_TILE,
  bonusDefGrupo,
  grupoEstaAgido,
  liderDoGrupo,
  movDoGrupo,
  podePararNoTile,
  podemEmpilhar,
} from "../js/batalha-tatica/motor/grupos.js";
import {
  aplicarEvento,
  obterUnidadesEm,
  podeAgir,
  resolverComando,
} from "../js/batalha-tatica/motor/motor-tatica.js";
import { defEfetiva } from "../js/batalha-tatica/motor/status.js";
import { TIPOS_EVENTO } from "../js/batalha-tatica/historico/tipos-evento.js";

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

function unidadeBase(parcial) {
  return {
    viva: true,
    estrutura: false,
    jaAgida: false,
    ehLiderGrupo: true,
    mov: 5,
    atk: 8,
    def: 2,
    spd: 5,
    hp: 20,
    hpMax: 20,
    alcanceMin: 1,
    alcanceMax: 1,
    equipe: "jogador",
    ...parcial,
  };
}

function mapaPlano(cols = 8, linhas = 8) {
  /** Flat: índice y * colunas + x (como montarCelulas). */
  const celulas = [];
  for (let y = 0; y < linhas; y++) {
    for (let x = 0; x < cols; x++) {
      celulas.push({
        x,
        y,
        terrenoId: "plano",
        custo: 1,
        bloqueia: false,
      });
    }
  }
  return { colunas: cols, linhas, celulas };
}

function estadoCom(unidades, extras = {}) {
  return {
    fase: "jogador",
    encerrada: false,
    turno: 1,
    mapa: mapaPlano(),
    unidades,
    itensChao: [],
    rngEstado: 1,
    ...extras,
  };
}

// --- capacidade / podeParar ---
{
  const a = unidadeBase({ id: "a", x: 2, y: 2 });
  const b = unidadeBase({ id: "b", x: 3, y: 2 });
  const c = unidadeBase({ id: "c", x: 3, y: 2 });
  const full1 = unidadeBase({ id: "f1", x: 5, y: 2 });
  const full2 = unidadeBase({ id: "f2", x: 5, y: 2 });
  const full3 = unidadeBase({ id: "f3", x: 5, y: 2 });
  const d = unidadeBase({ id: "d", x: 1, y: 2 });
  const inimigo = unidadeBase({ id: "e", x: 4, y: 2, equipe: "inimigo" });
  const est = estadoCom([a, b, c, full1, full2, full3, d, inimigo]);

  assert(podePararNoTile(est, a, 3, 2), "deve poder formar trio (2+1)");
  assert(!podePararNoTile(est, d, 5, 2), "tile cheio (3) bloqueia 4º");
  assert(!podePararNoTile(est, a, 4, 2), "hostil bloqueia parada");
  assert(CAPACIDADE_TILE === 3, "capacidade 3");
}

// --- movDoGrupo = min ---
{
  const a = unidadeBase({ id: "a", x: 1, y: 1, mov: 6 });
  const b = unidadeBase({ id: "b", x: 1, y: 1, mov: 3 });
  const c = unidadeBase({ id: "c", x: 1, y: 1, mov: 5 });
  const est = estadoCom([a, b, c]);
  assert(movDoGrupo(est, a) === 3, "mov do grupo = min(6,3,5)");
  const { alcances } = calcularMovimento(est, a);
  assert(alcances.has("1,1"), "origem alcançável");
  // Com mov 3 em terreno custo 1, max Manhattan ~3
  assert(!alcances.has("1,5"), "não alcança 4 passos com mov 3");
  assert(alcances.has("1,4") || alcances.has("4,1") || alcances.has("1,3"), "alcança ~3");
}

// --- DEF +2 / +4 ---
{
  const d1 = unidadeBase({ id: "d1", x: 2, y: 2, def: 4 });
  const d2 = unidadeBase({ id: "d2", x: 2, y: 2, def: 4 });
  const d3 = unidadeBase({ id: "d3", x: 2, y: 2, def: 4 });
  const sozinho = estadoCom([d1]);
  const duo = estadoCom([
    { ...d1 },
    { ...d2 },
  ]);
  const trio = estadoCom([d1, d2, d3]);
  assert(bonusDefGrupo(sozinho, d1) === 0, "solo sem bônus");
  assert(bonusDefGrupo(duo, d1) === 2, "duo +2");
  assert(bonusDefGrupo(trio, d1) === 4, "trio +4");
  assert(defEfetiva(d1, duo) === 6, "defEfetiva duo 4+2");
  assert(defEfetiva(d1, trio) === 8, "defEfetiva trio 4+4");
}

// --- grupo strike 3 hits; apoio não double-count co-tile ---
{
  const lead = unidadeBase({ id: "lead", x: 2, y: 2, atk: 5 });
  const p2 = unidadeBase({ id: "p2", x: 2, y: 2, atk: 5 });
  const p3 = unidadeBase({ id: "p3", x: 2, y: 2, atk: 5 });
  const alvo = unidadeBase({
    id: "alvo",
    x: 3,
    y: 2,
    equipe: "inimigo",
    hp: 100,
    def: 0,
  });
  const est = estadoCom([lead, p2, p3, alvo]);
  const rng = (() => {
    let i = 0;
    const seq = [0.99, 0.99, 0.99, 0.99, 0.99, 0.99];
    return {
      next: () => seq[i++] ?? 0.99,
      finalizar: () => ({ s: 2 }),
    };
  })();
  // Patch: resolverAtaque usa testarChance(rng, ...) — motor passa criarRng.
  // Aqui chamamos resolverAtaqueComApoio com função rng simples.
  const rngFn = Object.assign(() => 0.99, {
    finalizar: () => ({ s: 2 }),
  });
  const evs = resolverAtaqueComApoio(est, lead, { ...alvo }, rngFn, { estado: est });
  const danos = evs.filter((e) => e.tipo === TIPOS_EVENTO.DANO_APLICADO);
  assert(danos.length === 3, `grupo deve dar 3 hits, veio ${danos.length}`);
  assert(danos.filter((d) => d.ataqueGrupo).length === 2, "2 hits marcados ataqueGrupo");
  assert(
    danos.every((d) => !d.ataqueApoio),
    "co-tile não deve contar como apoio",
  );
}

// --- Separar direcionado (quem + tile) ---
{
  const lead = unidadeBase({ id: "lead", x: 3, y: 3 });
  const p2 = unidadeBase({ id: "p2", x: 3, y: 3 });
  const p3 = unidadeBase({ id: "p3", x: 3, y: 3 });
  const est = estadoCom([lead, p2, p3]);
  const fail = resolverComando(est, {
    tipo: "separar",
    unidadeId: "lead",
    alvoId: "p2",
    x: 5,
    y: 5,
  });
  assert(!fail.ok, "diagonal/longe deve falhar");
  const res = resolverComando(est, {
    tipo: "separar",
    unidadeId: "lead",
    alvoId: "p2",
    x: 4,
    y: 3,
  });
  assert(res.ok, `separar ok: ${res.erro || ""}`);
  const movsSep = res.eventos.filter((e) => e.tipo === TIPOS_EVENTO.UNIDADE_MOVIDA);
  assert(movsSep.length === 1, "só o alvo sai");
  assert(movsSep[0].unidadeId === "p2", "evento do p2");
  const cursor = structuredClone(est);
  for (const ev of res.eventos) aplicarEvento(cursor, ev);
  assert(obterUnidadesEm(cursor, 3, 3).map((u) => u.id).sort().join() === "lead,p3", "lead+p3 ficam");
  assert(obterUnidadesEm(cursor, 4, 3).some((u) => u.id === "p2"), "p2 no ortogonal");
  assert(cursor.unidades.find((u) => u.id === "p2").ehLiderGrupo, "ejetado é líder solo");
}

// --- Stack move emite N movimentos ---
{
  const aLead = unidadeBase({ id: "a", x: 2, y: 2, mov: 4, ehLiderGrupo: true });
  const bPass = unidadeBase({ id: "b", x: 2, y: 2, mov: 4, ehLiderGrupo: false });
  const estLead = estadoCom([aLead, bPass]);
  const res = resolverComando(estLead, {
    tipo: "mover",
    unidadeId: "a",
    x: 4,
    y: 2,
  });
  assert(res.ok, `mover grupo: ${res.erro || ""}`);
  const movs = res.eventos.filter((e) => e.tipo === TIPOS_EVENTO.UNIDADE_MOVIDA);
  assert(movs.length === 2, `esperava 2 moves, veio ${movs.length}`);
  assert(movs.every((m) => m.paraX === 4 && m.paraY === 2), "mesmo destino");
}

// --- Capacidade: stack 2 não pousa em stack 2 ---
{
  const a = unidadeBase({ id: "a", x: 1, y: 1, mov: 5 });
  const b = unidadeBase({ id: "b", x: 1, y: 1, mov: 5 });
  const c = unidadeBase({ id: "c", x: 3, y: 1, mov: 5 });
  const d = unidadeBase({ id: "d", x: 3, y: 1, mov: 5 });
  const est = estadoCom([a, b, c, d]);
  assert(!podePararNoTile(est, a, 3, 1), "2+2 excede capacidade");
}

// --- path permite parar em aliado com vaga ---
{
  const a = unidadeBase({ id: "a", x: 1, y: 1, mov: 4 });
  const b = unidadeBase({ id: "b", x: 2, y: 1, mov: 4 });
  const est = estadoCom([a, b]);
  const { alcances } = calcularMovimento(est, a);
  assert(alcances.has("2,1"), "pode parar no tile do aliado");
}

// --- slime/lobo: só rival; slime invocado no herói dono ---
{
  const heroi = unidadeBase({
    id: "j1",
    x: 2,
    y: 2,
    classe: "espadachim",
    equipe: "jogador",
  });
  const mae = unidadeBase({
    id: "sg1",
    x: 4,
    y: 2,
    classe: "slimeGirl",
    equipe: "jogador",
    capturada: true,
  });
  const slime = unidadeBase({
    id: "sl1",
    x: 1,
    y: 2,
    classe: "slime",
    equipe: "jogador",
    invocadoraId: "sg1",
    capturada: true,
  });
  const slimeSolto = unidadeBase({
    id: "sl2",
    x: 0,
    y: 2,
    classe: "slime",
    equipe: "jogador",
    capturada: true,
  });
  const lobo = unidadeBase({
    id: "lo1",
    x: 5,
    y: 2,
    classe: "lobo",
    equipe: "inimigo",
  });
  const rival = unidadeBase({
    id: "rv1",
    x: 6,
    y: 2,
    classe: "goblinRival",
    equipe: "inimigo",
  });
  const goblin = unidadeBase({
    id: "gb1",
    x: 3,
    y: 2,
    classe: "goblinGuerrilha",
    equipe: "jogador",
  });
  const est = estadoCom([heroi, mae, slime, slimeSolto, lobo, rival, goblin]);

  assert(!podemEmpilhar(slime, slimeSolto, est), "slime×slime bloqueado");
  assert(!podePararNoTile(est, slime, goblin.x, goblin.y), "slime×goblin comum bloqueado");
  assert(
    !podePararNoTile(est, slimeSolto, heroi.x, heroi.y),
    "slime sem invocadora não empilha no herói",
  );
  assert(
    podePararNoTile(est, slime, heroi.x, heroi.y),
    "slime invocado empilha no herói dono",
  );
  assert(
    podePararNoTile(est, heroi, slime.x, slime.y),
    "herói empilha no slime que ele comanda",
  );
  assert(
    podemEmpilhar(lobo, rival, est),
    "lobo×rival permitido",
  );
  assert(
    podePararNoTile(
      estadoCom([
        { ...lobo, x: 5, y: 2 },
        { ...rival, x: 6, y: 2 },
      ]),
      lobo,
      6,
      2,
    ),
    "lobo pode parar no rival",
  );
  assert(
    !podePararNoTile(
      estadoCom([
        unidadeBase({ id: "w1", x: 1, y: 1, classe: "lobo", equipe: "inimigo" }),
        unidadeBase({ id: "w2", x: 2, y: 1, classe: "lobo", equipe: "inimigo" }),
      ]),
      unidadeBase({ id: "w1", x: 1, y: 1, classe: "lobo", equipe: "inimigo" }),
      2,
      1,
    ),
    "lobo×lobo bloqueado",
  );
}

// --- Líder: join mantém ocupante; passageiro espera sem cinzar o stack ---
{
  const a = unidadeBase({ id: "a1", x: 2, y: 2, mov: 5, ehLiderGrupo: true });
  const b = unidadeBase({ id: "b1", x: 3, y: 2, mov: 3, ehLiderGrupo: true });
  const est = estadoCom([a, b]);
  const join = resolverComando(est, { tipo: "mover", unidadeId: "b1", x: 2, y: 2 });
  assert(join.ok, `join: ${join.erro || ""}`);
  const cursor = structuredClone(est);
  for (const ev of join.eventos) aplicarEvento(cursor, ev);
  assert(liderDoGrupo(cursor, cursor.unidades[0])?.id === "a1", "ocupante permanece líder");
  const waitB = resolverComando(cursor, { tipo: "esperar", unidadeId: "b1" });
  assert(waitB.ok, `esperar passageiro: ${waitB.erro || ""}`);
  assert(
    waitB.eventos.length === 1 && waitB.eventos[0].unidadeId === "b1",
    "só o passageiro gasta ação",
  );
  for (const ev of waitB.eventos) aplicarEvento(cursor, ev);
  assert(!grupoEstaAgido(cursor, cursor.unidades.find((u) => u.id === "a1")), "stack não cinza");
  assert(podeAgir(cursor, cursor.unidades.find((u) => u.id === "a1")), "líder ainda age");
  const moveLead = resolverComando(cursor, { tipo: "mover", unidadeId: "a1", x: 2, y: 4 });
  assert(moveLead.ok, `líder move stack: ${moveLead.erro || ""}`);
  for (const ev of moveLead.eventos) aplicarEvento(cursor, ev);
  const swap = resolverComando(cursor, {
    tipo: "definirLider",
    unidadeId: "a1",
    alvoId: "b1",
  });
  assert(swap.ok, `trocar líder: ${swap.erro || ""}`);
  for (const ev of swap.eventos) aplicarEvento(cursor, ev);
  assert(liderDoGrupo(cursor, cursor.unidades[0])?.id === "b1", "b1 é líder");
  // b1 já agiu como passageiro — como líder, grupoEstaAgido?
  assert(
    grupoEstaAgido(cursor, cursor.unidades.find((u) => u.id === "b1")),
    "líder com jaAgida cinza o grupo",
  );
  assert(
    !podeAgir(cursor, cursor.unidades.find((u) => u.id === "b1")),
    "líder já agido não age",
  );
}

console.log("smoke-grupos: ok");
