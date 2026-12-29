import assert from "node:assert/strict";
import test from "node:test";
import { CAIXA_ELENCO, DISTANCIA_FOCO, ENQUADRAMENTO, paraTela, vistaPara } from "./enquadramento.js";
import { ABRIGO, BANCADA, DIRECAO_SOL, ELENCO, FAIXAS, MONTE, PORTA, alturaTerreno, doMundo, noAbrigo, distanciaElenco, espalharChao, espalharLavoura, interior, meiaLargura, naLavoura } from "./layout-abrigo.js";

const naVista = (vista, aspecto, x, y) => [0.5 + (x - vista.x) / (2 * vista.meia * aspecto), 0.5 - (y - vista.y) / (2 * vista.meia)];
const ASPECTOS = [0.45, 0.56, 0.75, 1, 1.15, 1.33, 16 / 9, 2.4];

test("sol vem do alto e da esquerda", () => {
  assert.ok(Math.abs(Math.hypot(...DIRECAO_SOL) - 1) < 1e-9);
  assert.ok(DIRECAO_SOL[0] < 0 && DIRECAO_SOL[1] > 0.5);
});

test("quadro livre em 16:9 reproduz a referência", () => {
  const vista = vistaPara(16 / 9, 1);
  assert.ok(Math.abs(vista.x) < 1e-9 && Math.abs(vista.y - ENQUADRAMENTO.altura) < 1e-9);
  assert.ok(Math.abs(vista.meia - Math.tan((ENQUADRAMENTO.fov * Math.PI) / 360) * DISTANCIA_FOCO) < 1e-9);
});

test("as duas personagens cabem inteiras em qualquer aspecto", () => {
  for (const aspecto of ASPECTOS) {
    for (const livre of [0, 0.5, 1]) {
      const vista = vistaPara(aspecto, livre);
      const [u0, v1] = naVista(vista, aspecto, CAIXA_ELENCO.x0, CAIXA_ELENCO.y0);
      const [u1, v0] = naVista(vista, aspecto, CAIXA_ELENCO.x1, CAIXA_ELENCO.y1);
      assert.ok(u0 >= 0 && u1 <= 1 && v0 >= 0 && v1 <= 1, `aspecto ${aspecto}, livre ${livre}`);
      assert.ok(Math.abs(vista.x - vista.meia * aspecto) <= meiaLargura(DISTANCIA_FOCO));
    }
  }
});

test("com o menu aberto o elenco libera a direita ou a base", () => {
  for (const aspecto of [4 / 3, 16 / 9, 21 / 9]) {
    assert.ok(naVista(vistaPara(aspecto, 0), aspecto, CAIXA_ELENCO.x1, 1)[0] < 0.66);
  }
  for (const aspecto of [9 / 19.5, 9 / 16, 3 / 4]) {
    assert.ok(naVista(vistaPara(aspecto, 0), aspecto, 0, CAIXA_ELENCO.y0)[1] < 0.7);
  }
});

test("elenco, esteio, bancada e porta seguem a composição sem se sobrepor", () => {
  const [a, b] = ELENCO;
  assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > a.raio + b.raio);
  assert.ok(distanciaElenco(ABRIGO.esteio.x, ABRIGO.esteio.z) > ABRIGO.esteio.raio);
  assert.ok(distanciaElenco(BANCADA.x, BANCADA.z) > BANCADA.largura / 2);
  const u = (x, z) => paraTela(x, 1, z)[0];
  assert.ok(u(ABRIGO.esteio.x, ABRIGO.esteio.z) < u(a.x, a.z) && u(a.x, a.z) < u(b.x, b.z));
  assert.ok(u(b.x, b.z) < u(PORTA[0], PORTA[2]));
  assert.ok(u(MONTE.x, MONTE.z) < u(ABRIGO.esteio.x, ABRIGO.esteio.z));
  for (const c of ELENCO) {
    assert.ok(Math.abs(alturaTerreno(c.x, c.z)) < 1e-6);
    assert.ok(doMundo(c.x, c.z)[0] > c.raio);
  }
  const [x, , z] = noAbrigo(1.3, 0, 2.1);
  const [s, t] = doMundo(x, z);
  assert.ok(Math.abs(s - 1.3) < 1e-9 && Math.abs(t - 2.1) < 1e-9);
});

test("o interior escurece em direção ao fundo", () => {
  assert.equal(interior(-4, -4), 0);
  assert.ok(interior(PORTA[0], PORTA[2]) > interior(ELENCO[1].x, ELENCO[1].z));
});

test("lavoura e miudezas são determinísticas e respeitam o terreno", () => {
  for (const faixa of Object.keys(FAIXAS)) {
    const cheio = espalharLavoura({ faixa });
    assert.ok(cheio.length > 50);
    assert.deepEqual(cheio.slice(0, 10), espalharLavoura({ faixa }).slice(0, 10));
    assert.ok(espalharLavoura({ faixa, densidade: 0.5 }).length < cheio.length * 0.65);
    for (const it of cheio) {
      assert.ok(naLavoura(it.x, it.z) && -it.z >= FAIXAS[faixa].d[0] && -it.z <= FAIXAS[faixa].d[1]);
      assert.equal(it.y, alturaTerreno(it.x, it.z));
    }
  }
  for (const it of espalharChao()) assert.ok(distanciaElenco(it.x, it.z) > 0);
});
