import * as THREE from "three";
import {
  obterGeometriaEngrenagem,
  obterGeometriaExtra,
} from "./geometria-engrenagem.js";
import { raioPasso } from "./utilitarios.js";
import { CAMADA } from "./params.js";

/**
 * @typedef {Object} DefPeca
 * @property {string} id
 * @property {string} tipo
 * @property {string} nome
 * @property {number} [dentes]
 * @property {number} [modulo]
 * @property {number} furo
 * @property {number} [espessura]
 * @property {number} [raio]
 * @property {number} [altura]
 * @property {number} massa
 * @property {boolean} [ehDrive]
 * @property {boolean} [ehPonteiroHora]
 * @property {boolean} [ehPonteiroMinuto]
 * @property {boolean} [ehEscape]
 * @property {boolean} [ehAncora]
 */

/** @type {Record<string, DefPeca>} */
export const CATALOGO = {
  eng_36: {
    id: "eng_36",
    tipo: "engrenagem",
    nome: "Engrenagem 36",
    dentes: 36,
    modulo: 0.018,
    furo: 0.035,
    espessura: 0.055,
    massa: 1.2,
  },
  eng_30: {
    id: "eng_30",
    tipo: "engrenagem",
    nome: "Engrenagem 30",
    dentes: 30,
    modulo: 0.018,
    furo: 0.035,
    espessura: 0.055,
    massa: 1.0,
  },
  eng_24: {
    id: "eng_24",
    tipo: "engrenagem",
    nome: "Engrenagem 24",
    dentes: 24,
    modulo: 0.018,
    furo: 0.035,
    espessura: 0.05,
    massa: 0.85,
  },
  pin_12: {
    id: "pin_12",
    tipo: "pinhao",
    nome: "Pinhão 12",
    dentes: 12,
    modulo: 0.018,
    furo: 0.028,
    espessura: 0.06,
    massa: 0.4,
  },
  pin_10: {
    id: "pin_10",
    tipo: "pinhao",
    nome: "Pinhão 10",
    dentes: 10,
    modulo: 0.018,
    furo: 0.028,
    espessura: 0.055,
    massa: 0.35,
  },
  pin_8: {
    id: "pin_8",
    tipo: "pinhao",
    nome: "Pinhão 8",
    dentes: 8,
    modulo: 0.018,
    furo: 0.025,
    espessura: 0.05,
    massa: 0.28,
  },
  cilindro: {
    id: "cilindro",
    tipo: "cilindro",
    nome: "Cilindro / Mola",
    furo: 0.04,
    raio: 0.14,
    altura: 0.1,
    massa: 1.5,
    ehDrive: true,
  },
  escape_15: {
    id: "escape_15",
    tipo: "escape",
    nome: "Roda de escape",
    dentes: 15,
    modulo: 0.02,
    furo: 0.03,
    espessura: 0.045,
    massa: 0.6,
    ehEscape: true,
  },
  ancora: {
    id: "ancora",
    tipo: "ancora",
    nome: "Âncora",
    furo: 0.028,
    raio: 0.13,
    espessura: 0.04,
    massa: 0.45,
    ehAncora: true,
  },
  ponteiro_h: {
    id: "ponteiro_h",
    tipo: "ponteiroHora",
    nome: "Ponteiro hora",
    furo: 0.03,
    massa: 0.15,
    ehPonteiroHora: true,
  },
  ponteiro_m: {
    id: "ponteiro_m",
    tipo: "ponteiroMinuto",
    nome: "Ponteiro minuto",
    furo: 0.025,
    massa: 0.12,
    ehPonteiroMinuto: true,
  },
};

/**
 * @param {DefPeca} def
 * @param {ReturnType<import('./materiais.js').criarMateriais>} materiais
 */
export function criarMalhaPeca(def, materiais) {
  const grupo = new THREE.Group();
  grupo.name = def.id;
  grupo.userData.defId = def.id;
  grupo.userData.tipo = def.tipo;
  grupo.layers.set(CAMADA.pecas);

  let malha;
  if (def.dentes != null && def.modulo != null) {
    const geo = obterGeometriaEngrenagem(
      def.dentes,
      def.modulo,
      def.espessura ?? 0.05,
      def.furo
    );
    malha = new THREE.Mesh(geo, materiais.materialPorTipo(def.tipo));
    grupo.userData.raioPasso = raioPasso(def.dentes, def.modulo);
    grupo.userData.dentes = def.dentes;
    grupo.userData.modulo = def.modulo;
  } else if (def.tipo === "cilindro" || def.tipo === "mola") {
    const geo = obterGeometriaExtra("cilindro", {
      raio: def.raio ?? 0.12,
      altura: def.altura ?? 0.1,
    });
    malha = new THREE.Mesh(geo, materiais.materialPorTipo(def.tipo));
    grupo.userData.raioPasso = def.raio ?? 0.12;
    grupo.userData.dentes = 0;
    grupo.userData.ehDrive = true;
  } else if (def.tipo === "ancora") {
    const geo = obterGeometriaExtra("ancora", {
      raio: def.raio ?? 0.13,
      espessura: def.espessura ?? 0.04,
    });
    malha = new THREE.Mesh(geo, materiais.materialPorTipo(def.tipo));
    grupo.userData.raioPasso = def.raio ?? 0.13;
    grupo.userData.dentes = 0;
    grupo.userData.ehAncora = true;
  } else if (def.tipo === "ponteiroHora") {
    const geo = obterGeometriaExtra("ponteiroHora", {});
    malha = new THREE.Mesh(geo, materiais.ponteiro);
    grupo.userData.raioPasso = 0.05;
    grupo.userData.dentes = 0;
    grupo.userData.ehPonteiroHora = true;
  } else if (def.tipo === "ponteiroMinuto") {
    const geo = obterGeometriaExtra("ponteiroMinuto", {});
    malha = new THREE.Mesh(geo, materiais.ponteiro);
    grupo.userData.raioPasso = 0.05;
    grupo.userData.dentes = 0;
    grupo.userData.ehPonteiroMinuto = true;
  } else {
    const geo = obterGeometriaExtra("cilindro", { raio: 0.08, altura: 0.08 });
    malha = new THREE.Mesh(geo, materiais.latao);
    grupo.userData.raioPasso = 0.08;
    grupo.userData.dentes = 0;
  }

  malha.castShadow = true;
  malha.receiveShadow = true;
  malha.layers.set(CAMADA.pecas);
  grupo.add(malha);

  grupo.userData.furo = def.furo;
  grupo.userData.massa = def.massa;
  grupo.userData.def = def;
  grupo.userData.arrastavel = true;
  grupo.userData.encaixada = false;
  grupo.userData.eixoId = null;
  grupo.userData.angulo = 0;
  grupo.userData.omega = 0;
  if (def.ehDrive) grupo.userData.ehDrive = true;
  if (def.ehEscape) grupo.userData.ehEscape = true;
  if (def.ehAncora) grupo.userData.ehAncora = true;
  if (def.ehPonteiroHora) grupo.userData.ehPonteiroHora = true;
  if (def.ehPonteiroMinuto) grupo.userData.ehPonteiroMinuto = true;
  grupo.userData.instanciaId = `${def.id}_${Math.random().toString(36).slice(2, 8)}`;

  return grupo;
}

/**
 * @param {import('three').Object3D} peca
 */
export function clonarEstadoPeca(peca) {
  return {
    instanciaId: peca.userData.instanciaId,
    defId: peca.userData.defId,
    encaixada: peca.userData.encaixada,
    eixoId: peca.userData.eixoId,
    angulo: peca.userData.angulo,
    omega: peca.userData.omega,
  };
}
