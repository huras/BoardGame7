import assert from "node:assert/strict";
import test from "node:test";
import { CAIXA_BANDO, DISTANCIA_FOCO, ENQUADRAMENTO, paraTela, vistaPara } from "./enquadramento.js";
import { BANDO, DIRECAO_SOL, FAIXAS, alturaTerreno, distanciaCorpos, espalharArbustos, espalharCapim, espalharHastes, meiaLargura } from "./layout-bando.js";

/** Projeta um ponto do plano de foco na vista, em 0..1 com v para baixo. */
function naVista(vista, aspecto, x, y) {
  return [0.5 + (x - vista.x) / (2 * vista.meia * aspecto), 0.5 - (y - vista.y) / (2 * vista.meia)];
}

test("olhos de cada leão caem no ponto planejado do quadro de referência", () => {
  assert.equal(BANDO.length, 3);
  assert.equal(BANDO.filter((l) => l.variante === "macho").length, 1);
  for (const l of BANDO) {
    const [u, v] = paraTela(...l.olhos);
    assert.ok(Math.abs(u - l.u) < 1e-6 && Math.abs(v - l.v) < 1e-6);
    assert.ok(l.escala > 0.8 && l.escala < 1.5);
  }
  const [macho, esquerda, direita] = BANDO;
  assert.ok(esquerda.olhos[0] < macho.olhos[0] && macho.olhos[0] < direita.olhos[0]);
});

test("sol vem de trás e da direita, baixo no céu", () => {
  assert.ok(Math.abs(Math.hypot(...DIRECAO_SOL) - 1) < 1e-9);
  assert.ok(DIRECAO_SOL[0] > 0 && DIRECAO_SOL[2] < 0 && DIRECAO_SOL[1] > 0 && DIRECAO_SOL[1] < 0.6);
});

test("terreno é plano sob o bando e sobe ao fundo", () => {
  for (const l of BANDO) assert.ok(Math.abs(alturaTerreno(l.x, l.z)) < 0.03);
  assert.ok(alturaTerreno(0, -40) > alturaTerreno(0, -15));
  assert.ok(alturaTerreno(0, -FAIXAS.longe) > 10);
});

test("quadro livre em 16:9 reproduz a referência", () => {
  const vista = vistaPara(16 / 9, 1);
  assert.ok(Math.abs(vista.x) < 1e-9 && Math.abs(vista.y - ENQUADRAMENTO.altura) < 1e-9);
  assert.ok(Math.abs(vista.meia - Math.tan((ENQUADRAMENTO.fov * Math.PI) / 360) * DISTANCIA_FOCO) < 1e-9);
});

test("com o menu aberto o bando vai para a direita ou para cima", () => {
  const cx = (CAIXA_BANDO.x0 + CAIXA_BANDO.x1) / 2, cy = (CAIXA_BANDO.y0 + CAIXA_BANDO.y1) / 2;
  for (const aspecto of [4 / 3, 16 / 9, 21 / 9]) {
    const vista = vistaPara(aspecto, 0);
    assert.ok(naVista(vista, aspecto, cx, cy)[0] > 0.58);
    assert.ok(naVista(vista, aspecto, CAIXA_BANDO.x0, cy)[0] > 0.25);
  }
  for (const aspecto of [9 / 19.5, 9 / 16, 3 / 4]) {
    assert.ok(naVista(vistaPara(aspecto, 0), aspecto, cx, cy)[1] < 0.35);
  }
});

test("o bando cabe em qualquer aspecto e a vegetação cobre a vista", () => {
  for (const aspecto of [0.45, 0.75, 1, 1.15, 1.33, 1.78, 2.4]) {
    for (const livre of [0, 0.5, 1]) {
      const vista = vistaPara(aspecto, livre);
      // As patas podem ficar fora do quadro; do peito para cima, nunca.
      const [u0, v1] = naVista(vista, aspecto, CAIXA_BANDO.x0, CAIXA_BANDO.y0 + 0.3);
      const [u1, v0] = naVista(vista, aspecto, CAIXA_BANDO.x1, CAIXA_BANDO.y1);
      assert.ok(u0 >= 0 && u1 <= 1 && v0 >= 0 && v1 <= 1, `aspecto ${aspecto}, livre ${livre}`);
      const borda = Math.max(Math.abs(vista.x - vista.meia * aspecto + 0.3), Math.abs(vista.x + vista.meia * aspecto + 0.3));
      assert.ok(borda <= meiaLargura(DISTANCIA_FOCO), `borda exposta em ${aspecto}`);
    }
  }
});

test("capim é determinístico, escala com a densidade e respeita as faixas", () => {
  for (const faixa of ["frente", "perto", "meio"]) {
    const [d0, d1] = FAIXAS[faixa];
    const cheio = espalharCapim({ faixa, densidade: 1 });
    assert.deepEqual(cheio.slice(0, 20), espalharCapim({ faixa, densidade: 1 }).slice(0, 20));
    assert.ok(espalharCapim({ faixa, densidade: 0.5 }).length < cheio.length * 0.6);
    for (const it of cheio) {
      assert.ok(-it.z >= d0 && -it.z <= d1);
      assert.equal(it.y, alturaTerreno(it.x, it.z));
      assert.ok(it.altura > 0);
      if (faixa === "perto") assert.ok(distanciaCorpos(it.x, it.z) >= -0.05);
    }
  }
});

test("hastes e arbustos ficam fora dos corpos", () => {
  for (const it of [...espalharHastes(), ...espalharArbustos()]) {
    assert.ok(distanciaCorpos(it.x, it.z) > 0);
    assert.equal(it.y, alturaTerreno(it.x, it.z));
  }
});
