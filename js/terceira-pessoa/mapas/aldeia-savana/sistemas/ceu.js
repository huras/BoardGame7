import * as THREE from "three";

export const DIRECAO_SOL = new THREE.Vector3(0.45, 0.55, 0.35).normalize();
export const COR_NEVOA = 0xd8c4a0;
export const COR_SOL = 0xffd2a0;

const RAIO = 900;

/** Céu de fim de tarde sobre a savana. */
export function criarCeuAldeia({ grupo, renderer }) {
  const geo = new THREE.SphereGeometry(RAIO, 32, 16);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uSol: { value: DIRECAO_SOL },
      uHorizonte: { value: new THREE.Color(0xe8c8a0) },
      uMeio: { value: new THREE.Color(0x8eb4d8) },
      uTopo: { value: new THREE.Color(0x3d6eae) },
    },
    vertexShader: "varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
    fragmentShader: /* glsl */ `
      uniform vec3 uSol, uHorizonte, uMeio, uTopo;
      varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y * 0.5 + 0.5, 0.0, 1.0);
        vec3 cor = mix(uHorizonte, uMeio, smoothstep(0.42, 0.62, h));
        cor = mix(cor, uTopo, smoothstep(0.62, 0.95, h));
        float sol = pow(max(dot(d, uSol), 0.0), 180.0);
        cor += vec3(1.0, 0.82, 0.55) * sol * 1.4;
        gl_FragColor = vec4(cor, 1.0);
      }`,
  });
  const ceu = new THREE.Mesh(geo, mat);
  ceu.frustumCulled = false;
  ceu.renderOrder = -1000;
  ceu.onBeforeRender = (_r, _c, camera) => {
    ceu.position.copy(camera.position);
    ceu.updateMatrixWorld();
  };
  grupo.add(ceu);

  const cena = new THREE.Scene();
  cena.add(new THREE.Mesh(geo, mat));
  const chao = new THREE.Mesh(new THREE.CircleGeometry(RAIO, 16).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x8a7048 }));
  chao.position.y = -40;
  cena.add(chao);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const alvo = pmrem.fromScene(cena, 0.04, 1, RAIO * 1.5);
  pmrem.dispose();
  chao.geometry.dispose();
  chao.material.dispose();

  return {
    reflexo: alvo.texture,
    liberar() {
      ceu.removeFromParent();
      geo.dispose();
      mat.dispose();
      alvo.dispose();
    },
  };
}
