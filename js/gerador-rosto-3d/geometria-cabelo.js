import * as THREE from "three";
import {
  REGISTRO_ESTILOS,
  criarContextoCabelo,
} from "./estilos-cabelo.js";

/**
 * @param {import("./materiais.js").PacoteMateriais} mats
 * @param {THREE.Object3D} pai
 */
export function criarSistemaCabelo(mats, pai) {
  const grupo = new THREE.Group();
  grupo.name = "cabelo";
  pai.add(grupo);

  /** @type {THREE.Mesh[]} */
  let meshes = [];

  /**
   * @param {import("./params.js").ParamsRosto3d} params
   */
  function reconstruir(params) {
    limpar();

    // Só a calota superior (não fecha na frente do rosto)
    const couro = new THREE.Mesh(
      (() => {
        const g = new THREE.SphereGeometry(
          0.42,
          24,
          14,
          0,
          Math.PI * 2,
          0,
          Math.PI * 0.48
        );
        g.scale(1.12, 1.05, 1.1);
        g.translate(0, 0.18, -0.04);
        return g;
      })(),
      mats.cabelo
    );
    couro.name = "couroCabeludo";
    grupo.add(couro);
    meshes.push(couro);

    // Nuca / laterais — meia casca atrás
    const nuca = new THREE.Mesh(
      (() => {
        const g = new THREE.SphereGeometry(
          0.4,
          20,
          12,
          Math.PI * 0.55,
          Math.PI * 0.9,
          Math.PI * 0.35,
          Math.PI * 0.55
        );
        g.scale(1.15, 1.1, 1.05);
        g.translate(0, 0.02, -0.06);
        return g;
      })(),
      mats.cabelo
    );
    nuca.name = "nucaCabelo";
    grupo.add(nuca);
    meshes.push(nuca);

    // Franja: 3 placas na testa (não cobre os olhos)
    const franjaY = 0.22;
    const franjaZ = 0.34;
    for (let i = -1; i <= 1; i++) {
      const f = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, 0.1 + params.franja * 0.08, 0.06),
        mats.cabelo
      );
      f.name = `franja${i + 1}`;
      f.position.set(i * 0.15, franjaY - Math.abs(i) * 0.02, franjaZ);
      f.rotation.x = -0.45;
      f.rotation.z = i * -0.12;
      f.visible = params.franja > 0.08;
      grupo.add(f);
      meshes.push(f);
    }

    const construtor =
      REGISTRO_ESTILOS[params.estiloCabelo] || REGISTRO_ESTILOS.camadasMedias;
    const ctx = criarContextoCabelo(params);
    const geo = construtor(ctx);
    const mechas = new THREE.Mesh(geo, mats.cabelo);
    mechas.name = "cabeloPrincipal";
    grupo.add(mechas);
    meshes.push(mechas);

    if (
      params.corCabeloSecundaria.toLowerCase() !==
      params.corCabelo.toLowerCase()
    ) {
      const streak = new THREE.Mesh(geo.clone(), mats.cabeloSecundario);
      streak.name = "cabeloSecundario";
      streak.scale.set(0.92, 0.98, 0.92);
      streak.position.set(0.01, 0.01, 0.01);
      grupo.add(streak);
      meshes.push(streak);
    }
  }

  function limpar() {
    for (const m of meshes) {
      grupo.remove(m);
      m.geometry.dispose();
    }
    meshes = [];
  }

  return { grupo, reconstruir, descartar: limpar };
}
