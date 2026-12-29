import * as THREE from "three";

const COR_FUNDO = 0xf1f3f6;

function criarTexturaPlacas() {
  const lado = 512;
  const canvas = document.createElement("canvas");
  canvas.width = lado;
  canvas.height = lado;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, lado, lado);
  ctx.strokeStyle = "#e2e4e7";
  ctx.lineWidth = 4;
  ctx.strokeRect(0, 0, lado, lado);
  const textura = new THREE.CanvasTexture(canvas);
  textura.colorSpace = THREE.SRGBColorSpace;
  textura.wrapS = THREE.RepeatWrapping;
  textura.wrapT = THREE.RepeatWrapping;
  textura.anisotropy = 8;
  return textura;
}

/**
 * Estúdio claro com parede, piso e luzes. O grupo gira junto com a câmera,
 * então a parede fica sempre atrás do modelo e a luz principal sempre na frente.
 */
export function criarEstudio() {
  const grupo = new THREE.Group();
  const disposaveis = [];

  const largura = 16;
  const placa = 0.62;
  const textura = criarTexturaPlacas();
  textura.repeat.set(largura / placa, largura / placa);
  const material = new THREE.MeshStandardMaterial({
    color: COR_FUNDO,
    map: textura,
    roughness: 0.95,
    metalness: 0,
  });
  const geo = new THREE.PlaneGeometry(largura, largura);
  disposaveis.push(textura, material, geo);

  const recuo = 0.62;
  const parede = new THREE.Mesh(geo, material);
  parede.position.set(0, largura / 2, -recuo);
  parede.receiveShadow = true;
  const piso = new THREE.Mesh(geo, material);
  piso.rotation.x = -Math.PI / 2;
  piso.position.z = largura / 2 - recuo;
  piso.receiveShadow = true;
  grupo.add(parede, piso);

  const principal = new THREE.DirectionalLight(0xfffaf5, 2.7);
  principal.position.set(1.7, 2.5, 3.6);
  principal.target.position.set(0, 0.85, 0);
  principal.castShadow = true;
  principal.shadow.mapSize.set(2048, 2048);
  principal.shadow.camera.near = 0.5;
  principal.shadow.camera.far = 9;
  principal.shadow.camera.left = -1.4;
  principal.shadow.camera.right = 1.4;
  principal.shadow.camera.top = 1.6;
  principal.shadow.camera.bottom = -1.6;
  principal.shadow.bias = -0.0004;
  principal.shadow.normalBias = 0.004;
  principal.shadow.radius = 4;
  grupo.add(principal, principal.target);

  const contorno = new THREE.DirectionalLight(0xdbe8ff, 0.5);
  contorno.position.set(-2.4, 1.6, 0.6);
  grupo.add(contorno);
  grupo.add(new THREE.HemisphereLight(0xffffff, 0xc9bdb6, 1.45));

  disposaveis.push(principal);
  return { grupo, disposaveis, corFundo: new THREE.Color(COR_FUNDO) };
}
