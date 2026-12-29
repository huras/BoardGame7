/**
 * Iluminação e fundo para peças flutuando no espaço (sem placa).
 */

import * as THREE from "three";
import { PARAMETROS as P } from "../dados/parametros.js";

/**
 * @param {*} palco retorno de criarCena
 */
export function aplicarAmbienteEspacial(palco) {
  const { cena, renderer } = palco;

  renderer.setClearColor(P.corEspacoFundo, 1);
  renderer.toneMappingExposure = P.exposicaoEspaco;
  cena.background = new THREE.Color(P.corEspacoFundo);
  cena.fog = new THREE.FogExp2(P.corEspacoFundo, P.densidadeNevoaEspaco);

  if (cena.environment) {
    cena.environmentIntensity = P.intensidadeAmbienteEspaco;
  }

  // Remove hemisfério/sol/contraluz padrão e monta kit espacial
  const remover = [];
  for (const obj of cena.children) {
    if (
      obj.isLight &&
      (obj.isHemisphereLight || obj.isDirectionalLight)
    ) {
      remover.push(obj);
    }
  }
  for (const luz of remover) {
    cena.remove(luz);
    if (luz.dispose) luz.dispose();
  }

  const hemisferio = new THREE.HemisphereLight(0x6a90c8, 0x08060e, 0.55);
  cena.add(hemisferio);

  const chave = new THREE.DirectionalLight(0xe8f0ff, 1.55);
  chave.position.set(-4, 9, 5);
  chave.castShadow = false;
  cena.add(chave);

  const preenchimento = new THREE.DirectionalLight(0x7eb0e8, 0.65);
  preenchimento.position.set(5, 2, -4);
  cena.add(preenchimento);

  const contraluz = new THREE.DirectionalLight(0xc978e8, 0.45);
  contraluz.position.set(2, -3, -6);
  cena.add(contraluz);

  // Brilho de baixo para peças flutuantes (evita silhueta morta)
  const underline = new THREE.DirectionalLight(0x3a5080, 0.35);
  underline.position.set(0, -8, 2);
  cena.add(underline);

  if (typeof palco.renderer?.shadowMap !== "undefined") {
    palco.renderer.shadowMap.enabled = false;
  }

  return {
    hemisferio,
    chave,
    preenchimento,
    contraluz,
    underline,
  };
}
