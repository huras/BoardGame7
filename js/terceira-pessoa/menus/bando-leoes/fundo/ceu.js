import * as THREE from "three";
import { PALETA } from "../materiais/paleta.js";

/** Céu de fim de tarde. Quase não aparece no quadro, mas ilumina a cena por IBL. */
export function criarCeu({ cena, renderer, atmosfera }) {
  const uniformes = {
    ...atmosfera.uniformes,
    uTopo: { value: new THREE.Color(PALETA.ceuTopo) },
    uHorizonte: { value: new THREE.Color(PALETA.ceuHorizonte) },
    uChao: { value: new THREE.Color(PALETA.capimMeio).multiplyScalar(0.6) },
  };
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: uniformes,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = position;
        gl_Position = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0);
        gl_Position.z = gl_Position.w * 0.99999;
      }`,
    fragmentShader: /* glsl */ `
      ${atmosfera.GLSL}
      uniform vec3 uTopo, uHorizonte, uChao;
      varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        vec3 c = mix(uHorizonte, uTopo, smoothstep(0.0, 0.6, d.y));
        float s = max(dot(d, uDirSol), 0.0);
        c += uCorSol * (pow(s, 8.0) * 0.5 + pow(s, 400.0) * 8.0);
        c = mix(c, uChao, 1.0 - smoothstep(-0.15, 0.0, d.y));
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const geo = new THREE.SphereGeometry(10, 32, 16);
  const ceu = new THREE.Mesh(geo, material);
  ceu.name = "bando-leoes:ceu";
  ceu.frustumCulled = false;
  ceu.renderOrder = -1000;
  cena.add(ceu);

  const cenaAmb = new THREE.Scene();
  cenaAmb.add(new THREE.Mesh(geo, material));
  const pmrem = new THREE.PMREMGenerator(renderer);
  const ambiente = pmrem.fromScene(cenaAmb, 0.03, 0.1, 100);
  pmrem.dispose();

  return {
    reflexo: ambiente.texture,
    liberar() {
      ceu.removeFromParent();
      geo.dispose();
      material.dispose();
      ambiente.dispose();
    },
  };
}
