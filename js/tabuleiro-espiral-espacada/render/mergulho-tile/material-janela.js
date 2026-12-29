import * as THREE from "three";

/**
 * Janela com profundidade: o fundo VN fica num plano virtual atrás do tile e é
 * amostrado pelo raio câmera→fragmento (paralaxe real, não deslocamento fixo).
 * `uMistura` troca a arte quadrada do tile pelo fundo; `uSombra` escurece a
 * borda interna como o vão de uma janela. Sem tone mapping: no fim do mergulho
 * o pixel precisa ser idêntico ao da imagem no DOM.
 */

const VERTEX = /* glsl */ `
  varying vec2 vLocal;
  void main() {
    vLocal = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const FRAGMENT = /* glsl */ `
  uniform sampler2D uArte;
  uniform sampler2D uFundo;
  uniform vec4 uArteAjuste;
  uniform vec3 uCamLocal;
  uniform vec2 uMeiaFundo;
  uniform float uMeiaJanela;
  uniform float uProfundidade;
  uniform float uMistura;
  uniform float uSombra;
  varying vec2 vLocal;

  void main() {
    vec2 uvArte = (vLocal / (2.0 * uMeiaJanela) + 0.5) * uArteAjuste.xy + uArteAjuste.zw;

    float cz = max(uCamLocal.z, 1e-4);
    vec2 noFundo = uCamLocal.xy + (vLocal - uCamLocal.xy) * ((cz + uProfundidade) / cz);
    vec2 uvFundo = clamp(noFundo / (2.0 * uMeiaFundo) + 0.5, 0.0, 1.0);

    vec3 cor = mix(texture2D(uArte, uvArte).rgb, texture2D(uFundo, uvFundo).rgb, uMistura);

    vec2 folga = uMeiaJanela - abs(vLocal);
    float borda = min(folga.x, folga.y) / uMeiaJanela;
    cor *= 1.0 - uSombra * (1.0 - smoothstep(0.0, 0.24, borda));

    gl_FragColor = vec4(cor, 1.0);
    #include <colorspace_fragment>
  }
`;

/**
 * @param {{ arte: THREE.Texture, meiaJanela: number, profundidade: number }} p
 */
export function criarMaterialJanela({ arte, meiaJanela, profundidade }) {
  return new THREE.ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    uniforms: {
      uArte: { value: arte },
      uFundo: { value: arte },
      uArteAjuste: {
        value: new THREE.Vector4(arte.repeat.x, arte.repeat.y, arte.offset.x, arte.offset.y),
      },
      uCamLocal: { value: new THREE.Vector3(0, 0, 1) },
      uMeiaFundo: { value: new THREE.Vector2(1, 1) },
      uMeiaJanela: { value: meiaJanela },
      uProfundidade: { value: profundidade },
      uMistura: { value: 0 },
      uSombra: { value: 0 },
    },
    toneMapped: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
}

/**
 * Malha da janela sobre o tampo do tile (XY local, normal +Z → vira o "cima" do tile).
 * Atualiza a câmera em espaço local a cada desenho.
 * @param {THREE.ShaderMaterial} material
 * @param {number} meiaJanela
 */
export function criarMalhaJanela(material, meiaJanela) {
  const geo = new THREE.PlaneGeometry(meiaJanela * 2, meiaJanela * 2);
  const malha = new THREE.Mesh(geo, material);
  malha.name = "janela-mergulho";
  malha.rotation.x = -Math.PI / 2;
  malha.renderOrder = 3;
  malha.raycast = () => {};
  const camLocal = material.uniforms.uCamLocal.value;
  malha.onBeforeRender = (_renderer, _cena, camera) => {
    camLocal.copy(camera.position);
    malha.worldToLocal(camLocal);
  };
  return malha;
}

/**
 * Moldura em relevo nas quatro bordas do tampo (dá leitura de "caixilho").
 * @param {number} meiaJanela
 * @param {THREE.ColorRepresentation} cor
 */
export function criarMoldura(meiaJanela, cor) {
  const largura = 0.028;
  const altura = 0.018;
  const comprimento = meiaJanela * 2 + largura * 2;
  const geo = new THREE.BoxGeometry(comprimento, altura, largura);
  const mat = new THREE.MeshStandardMaterial({
    color: cor,
    metalness: 0.75,
    roughness: 0.32,
    emissive: new THREE.Color(cor).multiplyScalar(0.18),
  });
  const grupo = new THREE.Group();
  grupo.name = "moldura-mergulho";
  const deslocamento = meiaJanela + largura / 2;
  const lados = [
    { x: 0, z: -deslocamento, giro: 0 },
    { x: 0, z: deslocamento, giro: 0 },
    { x: -deslocamento, z: 0, giro: Math.PI / 2 },
    { x: deslocamento, z: 0, giro: Math.PI / 2 },
  ];
  for (const lado of lados) {
    const barra = new THREE.Mesh(geo, mat);
    barra.position.set(lado.x, altura / 2, lado.z);
    barra.rotation.y = lado.giro;
    barra.raycast = () => {};
    grupo.add(barra);
  }
  return {
    grupo,
    material: mat,
    destruir() {
      geo.dispose();
      mat.dispose();
    },
  };
}
