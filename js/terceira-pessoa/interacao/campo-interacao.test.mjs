import { test } from "node:test";
import assert from "node:assert/strict";
import { MOTIVO_PADRAO, criarCampoInteracao } from "./campo-interacao.js";

const painel = (id, x, z, extra = {}) => ({
  id,
  posicao: { x, y: 1.2, z },
  raio: 1.6,
  rotulo: "Hackear painel",
  interagir() {},
  ...extra,
});

const COM_DRONE = new Set(["drone"]);
const SEM_NADA = new Set();
const olhando = (x, z) => ({ x, z });

test("fora do raio ou de outro andar não aparece", () => {
  const campo = criarCampoInteracao([painel("a", 0, 0)]);
  assert.equal(campo.escolher({ posicao: { x: 3, y: 0, z: 0 }, frente: olhando(-1, 0), capacidades: COM_DRONE }), null);
  assert.equal(campo.escolher({ posicao: { x: 1, y: -4, z: 0 }, frente: olhando(-1, 0), capacidades: COM_DRONE }), null);
  assert.equal(campo.escolher({ posicao: { x: 1, y: 0, z: 0 }, frente: olhando(-1, 0), capacidades: COM_DRONE }).item.id, "a");
});

test("entre dois, vence o que está à frente da câmera mesmo um pouco mais longe", () => {
  const campo = criarCampoInteracao([painel("esquerda", -1, 0), painel("frente", 0, -1.3)]);
  const e = campo.escolher({ posicao: { x: 0, y: 0, z: 0 }, frente: olhando(0, -1), capacidades: COM_DRONE });
  assert.equal(e.item.id, "frente");
});

test("painel de parede só vale pela frente da face", () => {
  const campo = criarCampoInteracao([painel("parede", 0, 0, { normal: { x: 0, z: 1 } })]);
  const frente = campo.escolher({ posicao: { x: 0, y: 0, z: 1 }, frente: olhando(0, -1), capacidades: COM_DRONE });
  const atras = campo.escolher({ posicao: { x: 0, y: 0, z: -1 }, frente: olhando(0, 1), capacidades: COM_DRONE });
  assert.equal(frente.item.id, "parede");
  assert.equal(atras, null);
});

test("sem a capacidade exigida aparece bloqueado com o motivo", () => {
  const campo = criarCampoInteracao([painel("a", 0, 0, { exige: "drone" })]);
  const sem = campo.escolher({ posicao: { x: 1, y: 0, z: 0 }, frente: olhando(-1, 0), capacidades: SEM_NADA });
  assert.equal(sem.bloqueado, true);
  assert.equal(sem.motivo, MOTIVO_PADRAO);
  const com = campo.escolher({ posicao: { x: 1, y: 0, z: 0 }, frente: olhando(-1, 0), capacidades: COM_DRONE });
  assert.equal(com.bloqueado, false);
});

test("indisponível e sem linha de visão ficam de fora", () => {
  let livre = false;
  const campo = criarCampoInteracao([painel("a", 0, 0, { disponivel: () => livre }), painel("b", 0.5, 0)]);
  const p = { posicao: { x: 1, y: 0, z: 0 }, frente: olhando(-1, 0), capacidades: COM_DRONE };
  assert.equal(campo.escolher(p).item.id, "b");
  assert.equal(campo.escolher({ ...p, linhaDeVisao: (item) => item.id !== "b" }), null);
  livre = true;
  assert.equal(campo.escolher({ ...p, linhaDeVisao: (item) => item.id !== "b" }).item.id, "a");
});

test("proximos devolve tudo no raio 3D (varredura)", () => {
  const campo = criarCampoInteracao([painel("a", 0, 0), painel("b", 10, 0), painel("c", 0, 5)]);
  const ids = campo.proximos({ x: 0, y: 1.2, z: 0 }, 6).map((i) => i.id).sort();
  assert.deepEqual(ids, ["a", "c"]);
});
