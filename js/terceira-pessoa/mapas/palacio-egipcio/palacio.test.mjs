import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { criarFisicaPersonagem } from "../../fisica-personagem.js";
import { PONTO_INICIAL, PONTOS, ROTA_PUBLICA } from "./layout/layout-palacio.js";
import { criarRecursosPalacio } from "./materiais/materiais.js";
import { montarPredioPalacio } from "./predio-palacio.js";

let fisica, recursos, predio, colisoresAntes;

before(async () => {
  fisica = await criarFisicaPersonagem();
  colisoresAntes = fisica.mundo.colliders.len();
  recursos = criarRecursosPalacio({ qualidade: 0.5 });
  predio = montarPredioPalacio({ fisica, recursos });
});

after(() => {
  predio.liberar();
  assert.equal(fisica.mundo.colliders.len(), colisoresAntes);
  recursos.liberar();
});

function andar(cap, alvo) {
  for (let i = 0; i < 1800; i += 1) {
    const dx = alvo[0] - cap.posicao.x;
    const dz = alvo[2] - cap.posicao.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.18) {
      for (let k = 0; k < 12; k += 1) cap.mover(0, -0.05, 0);
      return true;
    }
    const p = Math.min(d, 0.07);
    cap.mover((dx / d) * p, -0.05, (dz / d) * p);
  }
  return false;
}

test("o chão do pátio responde ao raio", () => {
  const hit = fisica.lancarRaio({ x: 0, y: 2, z: 6.4 }, { x: 0, y: -1, z: 0 }, 5);
  assert.ok(hit);
  assert.ok(Math.abs(hit.ponto.y) < 0.08);
  assert.equal(predio.planta.salaEm(0, 6.4), "patio");
});

test("a cápsula percorre a rota pública", () => {
  predio.portas.get("hipostilo-cozinha")?.abrir(true);
  predio.portas.get("cozinha-depositos")?.abrir(true);
  const cap = fisica.criarCapsula();
  cap.teleportar(PONTO_INICIAL[0], PONTO_INICIAL[1] + 0.05, PONTO_INICIAL[2]);
  ROTA_PUBLICA.forEach((p, i) => {
    assert.ok(andar(cap, p), `parou antes do ponto ${i} ${p} em ${JSON.stringify(cap.posicao)}`);
  });
  cap.liberar();
});

test("a porta dos aposentos começa fechada", () => {
  const porta = predio.portas.get("trono-antessala");
  assert.equal(porta.aberta, false);
  const hit = fisica.lancarRaio({ x: -7.4, y: 1.2, z: -17.3 }, { x: -1, y: 0, z: 0 }, 3);
  assert.ok(hit);
  porta.abrir(true);
  assert.equal(fisica.lancarRaio({ x: -7.4, y: 1.2, z: -17.3 }, { x: -1, y: 0, z: 0 }, 3), null);
  porta.fechar(true);
});

test("pontos nomeados existem", () => {
  assert.ok(predio.pontos.inicio);
  assert.ok(PONTOS.trono);
});
