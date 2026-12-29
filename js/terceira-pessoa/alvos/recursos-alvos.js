import * as THREE from "three";

/** Anéis do alvo circular, de fora para dentro. */
export const CORES_ANEIS = ["#f4f1ea", "#23272e", "#2f7fd8", "#e2433a", "#ffcc33"];

function canvasQuadrado(lado) {
  const canvas = document.createElement("canvas");
  canvas.width = lado;
  canvas.height = lado;
  return { canvas, ctx: canvas.getContext("2d") };
}

function texturaDe(canvas) {
  const textura = new THREE.CanvasTexture(canvas);
  textura.colorSpace = THREE.SRGBColorSpace;
  textura.anisotropy = 8;
  return textura;
}

/** Alvo de anéis concêntricos com cruz na mosca (para a tampa do cilindro, UV radial). */
function texturaAneis() {
  const lado = 512;
  const { canvas, ctx } = canvasQuadrado(lado);
  const c = lado / 2;
  CORES_ANEIS.forEach((cor, i) => {
    const r = (c * (CORES_ANEIS.length - i)) / CORES_ANEIS.length;
    ctx.beginPath();
    ctx.arc(c, c, r, 0, Math.PI * 2);
    ctx.fillStyle = cor;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = i === 1 ? "#f4f1ea" : "#23272e";
    ctx.stroke();
  });
  ctx.strokeStyle = "#23272e";
  ctx.lineWidth = 3;
  const cruz = c * 0.07;
  ctx.beginPath();
  ctx.moveTo(c - cruz, c);
  ctx.lineTo(c + cruz, c);
  ctx.moveTo(c, c - cruz);
  ctx.lineTo(c, c + cruz);
  ctx.stroke();
  return texturaDe(canvas);
}

/** Placa do trilho: amarela com borda zebrada e mosca vermelha. */
function texturaPerigo() {
  const lado = 256;
  const { canvas, ctx } = canvasQuadrado(lado);
  ctx.fillStyle = "#ffcf2e";
  ctx.fillRect(0, 0, lado, lado);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, lado, lado);
  ctx.rect(26, 26, lado - 52, lado - 52);
  ctx.clip("evenodd");
  ctx.fillStyle = "#1d1f24";
  for (let x = -lado; x < lado * 2; x += 36) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 18, 0);
    ctx.lineTo(x + 18 - lado, lado);
    ctx.lineTo(x - lado, lado);
    ctx.fill();
  }
  ctx.restore();
  const c = lado / 2;
  for (const [r, cor] of [
    [64, "#f4f1ea"],
    [44, "#1d1f24"],
    [26, "#e2433a"],
  ]) {
    ctx.beginPath();
    ctx.arc(c, c, r, 0, Math.PI * 2);
    ctx.fillStyle = cor;
    ctx.fill();
  }
  return texturaDe(canvas);
}

/** Silhueta de busto (alvo que surge do chão) com anel no peito. */
function texturaSilhueta() {
  const largura = 256;
  const altura = 320;
  const canvas = document.createElement("canvas");
  canvas.width = largura;
  canvas.height = altura;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#c9d2dc";
  ctx.fillRect(0, 0, largura, altura);
  ctx.fillStyle = "#2b3442";
  ctx.beginPath();
  ctx.arc(largura / 2, 92, 52, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(40, altura);
  ctx.quadraticCurveTo(46, 168, largura / 2, 160);
  ctx.quadraticCurveTo(largura - 46, 168, largura - 40, altura);
  ctx.fill();
  ctx.lineWidth = 8;
  ctx.strokeStyle = "#e2433a";
  for (const [y, r] of [
    [92, 22],
    [236, 34],
  ]) {
    ctx.beginPath();
    ctx.arc(largura / 2, y, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  return texturaDe(canvas);
}

/**
 * Texturas, materiais e geometrias unitárias dos alvos, compartilhados por todo o campo.
 * Materiais que piscam no acerto são clonados por alvo (`clonar`), o resto é reaproveitado.
 */
export function criarRecursosAlvos() {
  const disposaveis = [];
  const guardar = (x) => {
    disposaveis.push(x);
    return x;
  };

  const texturas = {
    aneis: guardar(texturaAneis()),
    perigo: guardar(texturaPerigo()),
    silhueta: guardar(texturaSilhueta()),
  };

  const padrao = (opcoes) => guardar(new THREE.MeshStandardMaterial({ roughness: 0.8, metalness: 0, ...opcoes }));
  const mat = {
    madeira: padrao({ color: 0x8a6a4a, roughness: 0.9 }),
    metalEscuro: padrao({ color: 0x3a3f47, roughness: 0.45, metalness: 0.6 }),
    metalClaro: padrao({ color: 0x9aa3ad, roughness: 0.4, metalness: 0.55 }),
    pintura: padrao({ color: 0xe8772e, roughness: 0.55, metalness: 0.25 }),
    aneis: padrao({ map: texturas.aneis, roughness: 0.85 }),
    perigo: padrao({ map: texturas.perigo, roughness: 0.7 }),
    silhueta: padrao({ map: texturas.silhueta, roughness: 0.75 }),
    blindagem: padrao({ color: 0x4b5d73, roughness: 0.32, metalness: 0.75 }),
    droneCorpo: padrao({ color: 0x2a2f38, roughness: 0.4, metalness: 0.5 }),
    orbe: padrao({ color: 0xffffff, roughness: 0.3, metalness: 0.1 }),
    furo: guardar(
      new THREE.MeshBasicMaterial({ color: 0x17120e, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    ),
    rotor: guardar(new THREE.MeshBasicMaterial({ color: 0xdfe6ee, transparent: true, opacity: 0.35, depthWrite: false })),
    luzVermelha: guardar(new THREE.MeshBasicMaterial({ color: 0xff3b30, toneMapped: false })),
    escudo: guardar(
      new THREE.MeshBasicMaterial({ color: 0x5ee7ff, transparent: true, opacity: 0.85, toneMapped: false, depthWrite: false }),
    ),
  };

  const disco = guardar(new THREE.CylinderGeometry(1, 1, 1, 48).rotateX(Math.PI / 2));
  const geo = {
    caixa: guardar(new THREE.BoxGeometry(1, 1, 1)),
    /** Disco de raio 1 e espessura 1, de frente para +Z (tampa da frente com o UV radial). */
    disco,
    hexagono: guardar(new THREE.CylinderGeometry(1, 1, 1, 6).rotateX(Math.PI / 2)),
    cilindro: guardar(new THREE.CylinderGeometry(1, 1, 1, 16)),
    esfera: guardar(new THREE.SphereGeometry(1, 24, 16)),
    furo: guardar(new THREE.CircleGeometry(1, 10)),
    aroHex: guardar(new THREE.TorusGeometry(1, 0.045, 4, 6)),
  };

  return {
    mat,
    geo,
    /** Cópia de um material só para este alvo (pisca sozinho). */
    clonar(material) {
      return guardar(material.clone());
    },
    liberar() {
      for (const d of disposaveis) d.dispose();
    },
  };
}
