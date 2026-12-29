import * as THREE from "three";
import { medidasCupula } from "./layout-caverna.js";
import { preencherCalor } from "./rocha-caverna.js";

/**
 * Cúpula visível da arena das botas. A colisão continua sendo o teto plano da sala; esta malha
 * fecha o miolo que a casca deixa no teto. O óculo é um recesso aceso, não um furo para o vazio.
 * @param {import("./layout-caverna.js").Sala} sala
 * @param {THREE.Material} material
 */
export function geometriaCupula(sala, material) {
  const { cx, cz, mola, raioEsfera, centroY, oculus } = medidasCupula(sala);
  const aneis = 18;
  const lados = 48;
  const pos = [];
  const idx = [];
  const thetaOculus = Math.asin(THREE.MathUtils.clamp(oculus / raioEsfera, 0, 1));
  const thetaMola = Math.acos(THREE.MathUtils.clamp((mola - centroY) / raioEsfera, -1, 1));
  const yOculus = centroY + Math.cos(thetaOculus) * raioEsfera;

  for (let i = 0; i <= aneis; i += 1) {
    const t = i / aneis;
    const theta = THREE.MathUtils.lerp(thetaOculus, thetaMola, t);
    const y = centroY + Math.cos(theta) * raioEsfera;
    const r = Math.sin(theta) * raioEsfera;
    for (let k = 0; k <= lados; k += 1) {
      const a = (k / lados) * Math.PI * 2;
      pos.push(cx + Math.sin(a) * r, y, cz + Math.cos(a) * r);
    }
  }
  const passo = lados + 1;
  for (let i = 0; i < aneis; i += 1) {
    for (let k = 0; k < lados; k += 1) {
      const a = i * passo + k;
      const b = a + passo;
      idx.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  preencherCalor(geo, sala, 0.12);

  const malha = new THREE.Mesh(geo, material);
  malha.name = `${sala.id}:cupula`;
  malha.castShadow = false;
  malha.receiveShadow = true;
  malha.matrixAutoUpdate = false;
  malha.updateMatrix();

  const matAnel = new THREE.MeshStandardMaterial({
    color: 0x2a211c,
    roughness: 0.7,
    metalness: 0.15,
    emissive: 0xff7a32,
    emissiveIntensity: 0.7,
  });
  const anel = new THREE.Mesh(new THREE.TorusGeometry(oculus, 0.18, 8, 40), matAnel);
  anel.rotation.x = Math.PI / 2;
  anel.position.set(cx, yOculus - 0.05, cz);
  anel.name = `${sala.id}:oculus`;

  const matOlho = new THREE.MeshStandardMaterial({
    color: 0x3a2218,
    roughness: 0.55,
    metalness: 0.05,
    emissive: 0xff9a48,
    emissiveIntensity: 0.95,
    side: THREE.DoubleSide,
  });
  const olho = new THREE.Mesh(new THREE.CircleGeometry(oculus - 0.04, 32), matOlho);
  olho.rotation.x = Math.PI / 2;
  olho.position.set(cx, yOculus + 0.02, cz);
  olho.name = `${sala.id}:olho`;

  const matFuste = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uCor: { value: new THREE.Color(0xffc090) },
      uOpacidade: { value: 0.2 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalVista;
      varying vec3 vVista;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNormalVista = normalize(normalMatrix * normal);
        vVista = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      varying vec3 vNormalVista;
      varying vec3 vVista;
      uniform vec3 uCor;
      uniform float uOpacidade;
      void main() {
        float face = pow(abs(dot(normalize(vNormalVista), normalize(vVista))), 1.8);
        float altura = smoothstep(0.0, 0.18, vUv.y) * smoothstep(1.0, 0.62, vUv.y);
        gl_FragColor = vec4(uCor, uOpacidade * face * altura);
      }
    `,
  });
  const alturaFuste = yOculus - sala.piso - 1.6;
  const fuste = new THREE.Mesh(new THREE.CylinderGeometry(oculus * 0.28, oculus * 1.05, alturaFuste, 24, 1, true), matFuste);
  fuste.position.set(cx, sala.piso + 0.8 + alturaFuste / 2, cz);
  fuste.name = `${sala.id}:fuste`;
  fuste.renderOrder = 2;

  return {
    malha,
    anel,
    olho,
    fuste,
    centro: new THREE.Vector3(cx, yOculus - 0.8, cz),
    liberar() {
      geo.dispose();
      anel.geometry.dispose();
      matAnel.dispose();
      olho.geometry.dispose();
      matOlho.dispose();
      fuste.geometry.dispose();
      matFuste.dispose();
    },
  };
}
