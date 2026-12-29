import * as THREE from "three";
import { ANIMAIS, alturaTerreno } from "../layout/layout-savana.js";
import { geometriaAntilope, geometriaElefante, geometriaGirafa } from "./modelos.js";

const MODELOS = { elefante: geometriaElefante, girafa: geometriaGirafa, antilope: geometriaAntilope };

/** Animais pastando na planície, com passos lentos. */
export function criarFauna({ cena, materiais }) {
  const grupo = new THREE.Group();
  grupo.name = "savana-lunar:fauna";
  const geos = Object.fromEntries(Object.entries(MODELOS).map(([k, f]) => [k, f()]));
  const animais = ANIMAIS.map((a, i) => {
    const m = new THREE.Mesh(geos[a.tipo], materiais.animal);
    m.scale.setScalar(a.altura * 1.15);
    m.castShadow = true;
    grupo.add(m);
    return { m, a, fase: i * 1.7 };
  });
  cena.add(grupo);

  function atualizar(dt, tempo) {
    for (const { m, a, fase } of animais) {
      // Vai e volta devagar em torno do ponto de origem.
      const t = tempo * 0.05 + fase;
      const desvio = Math.sin(t) * a.altura * 0.8;
      const sentido = Math.cos(t) >= 0 ? 0 : Math.PI;
      const x = a.x + Math.cos(a.giro) * desvio;
      const z = a.z - Math.sin(a.giro) * desvio;
      const passo = Math.abs(Math.sin(tempo * 2.2 + fase)) * a.altura * 0.012;
      m.position.set(x, alturaTerreno(x, z) + passo, z);
      const alvo = a.giro + sentido;
      if (dt === 0) m.rotation.y = alvo;
      else {
        let d = alvo - m.rotation.y;
        d = Math.atan2(Math.sin(d), Math.cos(d));
        m.rotation.y += d * Math.min(1, dt * 0.8);
      }
    }
  }
  atualizar(0, 0);

  return {
    atualizar,
    liberar() {
      cena.remove(grupo);
      for (const g of Object.values(geos)) g.dispose();
    },
  };
}
