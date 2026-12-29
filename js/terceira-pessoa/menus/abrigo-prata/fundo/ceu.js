import * as THREE from "three";
import { PALETA } from "../materiais/paleta.js";

/** Céu claro de meio-dia, com uma faixa de vegetação no horizonte para a iluminação ambiente. */
export function criarCeu({ cena, renderer, atmosfera }) {
  const u = (c, k = 1) => ({ value: new THREE.Color(c).multiplyScalar(k) });
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      ...atmosfera.uniformes,
      uTopo: u(PALETA.ceuTopo, 1.3),
      uHorizonte: u(PALETA.ceuHorizonte, 1.5),
      uChao: u(PALETA.solo, 0.7),
      uVerde: u(PALETA.folha, 0.6),
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = position;
        gl_Position = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0);
        gl_Position.z = gl_Position.w * 0.99999;
      }`,
    fragmentShader: /* glsl */ `
      ${atmosfera.GLSL}
      uniform vec3 uTopo, uHorizonte, uChao, uVerde;
      varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        vec3 c = mix(uHorizonte, uTopo, smoothstep(0.0, 0.7, d.y));
        float s = max(dot(d, uDirSol), 0.0);
        c += uCorSol * (pow(s, 6.0) * 0.3 + pow(s, 300.0) * 6.0);
        c = mix(c, uVerde, (1.0 - smoothstep(0.02, 0.16, d.y)) * 0.85);
        c = mix(c, uChao, 1.0 - smoothstep(-0.12, 0.0, d.y));
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const geo = new THREE.SphereGeometry(10, 32, 16);
  const ceu = new THREE.Mesh(geo, material);
  ceu.name = "abrigo-prata:ceu";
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
