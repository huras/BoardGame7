import test from "node:test";
import assert from "node:assert/strict";
import { GALERIA, PLATAFORMA, baiaEm } from "./medidas-galeria.js";
import { alturaPorticoRolante, detalheDaBaiaVisivel, topoPorticoRolante } from "./detalhes-baia.js";
import { VOO } from "./voo-chegada.js";

test("o pórtico rolante sobe até perto das costelas do teto", () => {
  const sobCostela = GALERIA.topo - GALERIA.costela.espessura;
  const topo = topoPorticoRolante();
  assert.ok(topo < sobCostela - 1, "o carro passa das costelas");
  assert.ok(topo > sobCostela - 3, "o pórtico fica curto demais para o teto");
  assert.ok(alturaPorticoRolante() > GALERIA.pe - 4, "a viga fica abaixo do vão livre da frente");
});

test("na chegada o detalhe da baía 7 segue a câmera no hangar, não a nave no cânion", () => {
  // Primeiro plano: câmera na boca da baía 7, olhando o cânion (plataforma + 26 m ao sul, 5 m a oeste).
  const xCameraChao = PLATAFORMA.centro[0] - 5;
  const xNaveLonge = VOO.pontos[0][0];
  assert.equal(baiaEm(xCameraChao), GALERIA.baiaEstrela);
  assert.equal(baiaEm(xNaveLonge), GALERIA.baias, "o X da nave longe prende na última baía");
  assert.equal(detalheDaBaiaVisivel(GALERIA.baiaEstrela, xCameraChao), true);
  assert.equal(
    detalheDaBaiaVisivel(GALERIA.baiaEstrela, xNaveLonge),
    false,
    "LOD pelo X da nave esconderia o chão que a câmera está filmando",
  );
});
