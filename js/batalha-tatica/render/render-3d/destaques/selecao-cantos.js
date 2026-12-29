import * as THREE from "three";
import { TAMANHO_TILE } from "../coordenadas.js";
import { FRAG_CANTO, VERT_CANTO } from "./shaders-destaque.js";

const Y_LIFT = 0.045;
const TAM_CANTO = TAMANHO_TILE * 0.34;

/**
 * Quatro cantos em L ao redor do tile selecionado.
 * @param {THREE.Group} grupo
 */
export function criarSelecaoCantos(grupo) {
  // Quad local: L via shader (uv)
  const geo = new THREE.PlaneGeometry(TAM_CANTO, TAM_CANTO);
  geo.rotateX(-Math.PI / 2);

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uCor: { value: new THREE.Color(0x7ec8f0) },
      uOpacidade: { value: 0.9 },
    },
    vertexShader: VERT_CANTO,
    fragmentShader: FRAG_CANTO,
    transparent: true,
    depthWrite: false,
    depthTest: true,
  });

  const mesh = new THREE.InstancedMesh(geo, mat, 4);
  mesh.name = "selecao-cantos";
  // Chão: abaixo dos billboards (renderOrder 2)
  mesh.renderOrder = 1;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.count = 0;
  mesh.frustumCulled = false;
  grupo.add(mesh);

  const dummy = new THREE.Object3D();

  /**
   * @param {number | null | undefined} tileX
   * @param {number | null | undefined} tileY
   * @param {(x:number,y:number)=>number} alturaEm
   * @param {number} [pulso] 0..1
   */
  function atualizar(tileX, tileY, alturaEm, pulso = 0.5) {
    if (tileX == null || tileY == null || !Number.isFinite(tileX)) {
      mesh.count = 0;
      return;
    }
    const x = tileX | 0;
    const y = tileY | 0;
    const h = alturaEm(x, y) + Y_LIFT;
    const cx = (x + 0.5) * TAMANHO_TILE;
    const cz = (y + 0.5) * TAMANHO_TILE;
    const inset = TAMANHO_TILE * 0.42;
    const escala = 0.92 + pulso * 0.1;
    mat.uniforms.uOpacidade.value = 0.72 + pulso * 0.22;

    // NW, NE, SE, SW — L do shader abre em +X/−Z local; yaw faz abrir para dentro do tile
    const cantos = [
      { ox: -inset, oz: -inset, yaw: -Math.PI / 2 },
      { ox: inset, oz: -inset, yaw: Math.PI },
      { ox: inset, oz: inset, yaw: Math.PI / 2 },
      { ox: -inset, oz: inset, yaw: 0 },
    ];

    for (let i = 0; i < 4; i++) {
      const c = cantos[i];
      dummy.position.set(cx + c.ox, h, cz + c.oz);
      dummy.rotation.set(0, c.yaw, 0);
      dummy.scale.set(escala, 1, escala);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.count = 4;
    mesh.instanceMatrix.needsUpdate = true;
  }

  function ocultar() {
    mesh.count = 0;
  }

  function prepararAquecimento() {
    atualizar(0, 0, () => 0, 0.5);
  }

  function limpar() {
    grupo.remove(mesh);
    mesh.dispose();
    geo.dispose();
    mat.dispose();
  }

  return { atualizar, ocultar, limpar, prepararAquecimento };
}
