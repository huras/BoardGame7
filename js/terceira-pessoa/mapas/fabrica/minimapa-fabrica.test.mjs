import test from "node:test";
import assert from "node:assert/strict";
import { vizinhasDe } from "../../hud/minimapa/geometria-minimapa.js";
import { PORTAS_LAB } from "./laboratorio/layout-laboratorio.js";
import { criarPlantaFabrica } from "./minimapa-fabrica.js";

const portasFalsas = () => PORTAS_LAB.map((d) => ({ id: d.id, centro: d.centro, largura: 3.2, estado: d.nivel === 0 ? "fechada" : "trancada" }));

test("cada porta de segurança do laboratório cai na passagem certa", () => {
  const fisicas = portasFalsas();
  const planta = criarPlantaFabrica({ salaEm: () => null, portas: fisicas });
  const comPorta = planta.portas.filter((p) => p.largura !== undefined).map((p) => p.id).sort();
  assert.deepEqual(comPorta, ["acessoLab-servico", "antecamara-lab", "inferior-antecamara", "lab-cofreEntrada"]);
  assert.equal(planta.estadoPorta("acessoLab-servico"), "trancada");
  assert.equal(planta.estadoPorta("antecamara-lab"), "livre");
  assert.equal(planta.estadoPorta("salao-oeste"), "livre");
  fisicas[0].estado = "aberta";
  assert.equal(planta.estadoPorta("acessoLab-servico"), "livre");
});

test("fábrica e laboratório formam um grafo só, e o laboratório tem nomes", () => {
  const planta = criarPlantaFabrica({ salaEm: () => null, portas: portasFalsas() });
  const v = vizinhasDe(planta.portas);
  const visitadas = new Set(["patio"]);
  const fila = ["patio"];
  while (fila.length) for (const n of v.get(fila.shift()) ?? []) if (!visitadas.has(n)) visitadas.add(n), fila.push(n);
  assert.equal(visitadas.size, planta.salas.length);
  assert.equal(planta.salaEm(64, 40), "cofre");
  assert.ok(planta.salas.every((s) => s.nome && s.nome !== s.id));
});
