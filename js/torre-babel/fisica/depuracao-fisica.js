import * as THREE from "three";
import { mundoFisico, sincronizarFisica, versaoColisores } from "./mundo-fisico.js";

const TECLA = "F8";

/**
 * Desenha os colisores carregados como linhas por cima da cena. Liga com
 * `?colisao=1` na URL ou alternando com F8. As linhas só são refeitas
 * quando algum colisor entra ou sai.
 */
export function criarDepuracaoFisica(cena) {
  const material = new THREE.LineBasicMaterial({
    vertexColors: true,
    depthTest: false,
    transparent: true,
    opacity: 0.85,
    fog: false,
  });
  const linhas = new THREE.LineSegments(new THREE.BufferGeometry(), material);
  linhas.frustumCulled = false;
  linhas.renderOrder = 999;
  linhas.visible = false;
  cena.add(linhas);

  let ligada = new URLSearchParams(window.location.search).get("colisao") === "1";
  let versaoDesenhada = -1;

  window.addEventListener("keydown", (ev) => {
    if (ev.key !== TECLA) return;
    ev.preventDefault();
    ligada = !ligada;
  });

  function atualizar() {
    linhas.visible = ligada;
    const mundo = mundoFisico();
    if (!ligada || !mundo || versaoColisores() === versaoDesenhada) return;
    versaoDesenhada = versaoColisores();
    sincronizarFisica();
    const { vertices, colors } = mundo.debugRender();
    const nova = new THREE.BufferGeometry();
    nova.setAttribute("position", new THREE.BufferAttribute(vertices, 3));
    nova.setAttribute("color", new THREE.BufferAttribute(colors, 4));
    linhas.geometry.dispose();
    linhas.geometry = nova;
  }

  return {
    atualizar,
    get ligada() {
      return ligada;
    },
  };
}
