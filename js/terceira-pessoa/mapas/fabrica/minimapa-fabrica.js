import { passagensEntre } from "../../hud/minimapa/geometria-minimapa.js";
import { SALAS } from "./layout-fabrica.js";
import { SALAS_LAB } from "./laboratorio/layout-laboratorio.js";

/** O layout do laboratório não nomeia as salas: os nomes do minimapa ficam aqui. */
const NOMES_LAB = {
  servico: "Corredor de serviço",
  rampa1: "Rampa de descida",
  patamar: "Patamar",
  rampa2: "Rampa inferior",
  inferior: "Corredor inferior",
  antecamara: "Antecâmara",
  lab: "Laboratório",
  cofreEntrada: "Entrada do cofre",
  cofre: "Cofre",
};

/** Distância (m) da porta física ao plano da passagem para as duas serem a mesma. */
const TOLERANCIA_PORTA = 1;

/**
 * Planta da fábrica (e do laboratório a leste) para o minimapa: salas encostadas viram passagem,
 * e as passagens com porta de segurança mostram o estado dela.
 * @param {{
 *   salaEm: (x: number, z: number) => string | null,
 *   portas: { centro: [number, number, number], largura: number, estado: string }[],
 * }} p
 * @returns {import("../../cenario.js").PlantaMinimapa}
 */
export function criarPlantaFabrica({ salaEm, portas: portasFisicas }) {
  const salasLab = SALAS_LAB.map((s) => ({ id: s.id, nome: NOMES_LAB[s.id] ?? s.id, x: s.x, z: s.z }));
  const salas = [...SALAS.map((s) => ({ id: s.id, nome: s.nome, x: s.x, z: s.z })), ...salasLab];
  const portaDe = new Map();
  const portas = passagensEntre(salas).map((passagem) => {
    const fisica = portasFisicas.find((f) => {
      const [x, , z] = f.centro;
      const [plano, ao] = passagem.eixo === "x" ? [x, z] : [z, x];
      return Math.abs(plano - passagem.plano) < TOLERANCIA_PORTA && ao >= passagem.faixa[0] && ao <= passagem.faixa[1];
    });
    if (!fisica) return passagem;
    portaDe.set(passagem.id, fisica);
    return { ...passagem, largura: fisica.largura };
  });

  const salaLabEm = (x, z) => {
    for (const s of salasLab) if (x >= s.x[0] && x < s.x[1] && z >= s.z[0] && z < s.z[1]) return s.id;
    return null;
  };

  return {
    salas,
    portas,
    salaEm: (x, z) => salaEm(x, z) ?? salaLabEm(x, z),
    estadoPorta(id) {
      const estado = portaDe.get(id)?.estado;
      return estado === "trancada" || estado === "liberando" ? estado : "livre";
    },
  };
}
