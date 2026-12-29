import * as THREE from "three";
import { criarSorteio } from "../../../menus/comum/ruido.js";
import { criarTexturaAcacia, criarTexturaRochaSavana } from "../../../menus/comum/texturas-savana.js";
import { aplicarNeblinaDistante } from "../terreno/horizonte.js";

function tela(lado) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = lado;
  return { canvas, ctx: canvas.getContext("2d") };
}

function textura(canvas, repetir = true) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = repetir ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.anisotropy = 8;
  return t;
}

function pintarPalha(lado = 256) {
  const { canvas, ctx } = tela(lado);
  const s = criarSorteio(19);
  ctx.fillStyle = "#8a6a42";
  ctx.fillRect(0, 0, lado, lado);
  for (let i = 0; i < 900; i += 1) {
    const x = s() * lado;
    const tom = 110 + s() * 70;
    ctx.strokeStyle = `rgb(${tom},${tom * 0.78},${tom * 0.48})`;
    ctx.lineWidth = 1 + s() * 1.4;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + (s() - 0.5) * 8, lado);
    ctx.stroke();
  }
  return textura(canvas);
}

function pintarMadeira(lado = 256) {
  const { canvas, ctx } = tela(lado);
  const s = criarSorteio(23);
  ctx.fillStyle = "#6a4a30";
  ctx.fillRect(0, 0, lado, lado);
  for (let y = 0; y < lado; y += 3) {
    ctx.strokeStyle = `rgba(${70 + s() * 40},${48 + s() * 24},${28},0.55)`;
    ctx.beginPath();
    ctx.moveTo(0, y + s() * 2);
    ctx.lineTo(lado, y + (s() - 0.5) * 4);
    ctx.stroke();
  }
  return textura(canvas);
}

function pintarPoste(lado = 256) {
  const { canvas, ctx } = tela(lado);
  ctx.fillStyle = "#5c4030";
  ctx.fillRect(0, 0, lado, lado);
  ctx.strokeStyle = "#d8c8a8";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(lado * 0.5, lado * 0.28, lado * 0.16, lado * 0.18, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "#2a2018";
  ctx.beginPath();
  ctx.ellipse(lado * 0.44, lado * 0.26, 6, 8, 0, 0, Math.PI * 2);
  ctx.ellipse(lado * 0.56, lado * 0.26, 6, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#c8b090";
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i += 1) {
    const y = lado * (0.52 + i * 0.1);
    ctx.beginPath();
    ctx.moveTo(lado * 0.28, y);
    ctx.lineTo(lado * 0.5, y + 10);
    ctx.lineTo(lado * 0.72, y);
    ctx.stroke();
  }
  const t = textura(canvas, true);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

function pintarPedra(lado = 128) {
  const { canvas, ctx } = tela(lado);
  const s = criarSorteio(41);
  ctx.fillStyle = "#8a7d70";
  ctx.fillRect(0, 0, lado, lado);
  for (let i = 0; i < 220; i += 1) {
    const tom = 110 + s() * 50;
    ctx.fillStyle = `rgb(${tom},${tom - 8},${tom - 18})`;
    ctx.beginPath();
    ctx.ellipse(s() * lado, s() * lado, 4 + s() * 10, 3 + s() * 7, s() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  return textura(canvas);
}

function pintarChao(lado = 1024) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = lado;
  const ctx = canvas.getContext("2d");
  const s = criarSorteio(7);
  const img = ctx.createImageData(lado, lado);
  const grade = 64;
  const nos = Array.from({ length: (grade + 1) * (grade + 1) }, () => s());
  const ruido = (x, y) => {
    const gx = (x / lado) * grade;
    const gy = (y / lado) * grade;
    const x0 = Math.floor(gx);
    const y0 = Math.floor(gy);
    const tx = gx - x0;
    const ty = gy - y0;
    const i = (yy, xx) => nos[(yy % grade) * (grade + 1) + (xx % grade)];
    const a = i(y0, x0) * (1 - tx) + i(y0, x0 + 1) * tx;
    const b = i(y0 + 1, x0) * (1 - tx) + i(y0 + 1, x0 + 1) * tx;
    return a * (1 - ty) + b * ty;
  };
  for (let y = 0; y < lado; y += 1) {
    for (let x = 0; x < lado; x += 1) {
      const n = s();
      const mancha = ruido(x, y) * 0.65 + ruido(x * 2.3, y * 2.3) * 0.35;
      const i = (y * lado + x) * 4;
      img.data[i] = 112 + mancha * 28 + n * 16;
      img.data[i + 1] = 88 + mancha * 20 + n * 12;
      img.data[i + 2] = 46 + mancha * 10 + n * 8;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  for (let i = 0; i < 9000; i += 1) {
    const tom = 70 + s() * 70;
    ctx.fillStyle = `rgba(${tom + 28},${tom + 8},${tom * 0.45},${0.18 + s() * 0.35})`;
    ctx.fillRect(s() * lado, s() * lado, 1 + s() * 2.5, 1 + s() * 2);
  }
  ctx.lineCap = "round";
  for (let i = 0; i < 1800; i += 1) {
    const x = s() * lado;
    const y = s() * lado;
    const tom = 90 + s() * 50;
    ctx.strokeStyle = `rgba(${tom + 20},${tom + 16},${tom * 0.4},0.45)`;
    ctx.lineWidth = 0.8 + s();
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (s() - 0.5) * 7, y - 3 - s() * 8);
    ctx.stroke();
  }
  for (let i = 0; i < 420; i += 1) {
    const tom = 100 + s() * 40;
    ctx.fillStyle = `rgb(${tom},${tom - 8},${tom - 22})`;
    ctx.beginPath();
    ctx.ellipse(s() * lado, s() * lado, 1.2 + s() * 2.4, 0.8 + s() * 1.6, s() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  return textura(canvas);
}

function pintarPele(lado = 128) {
  const { canvas, ctx } = tela(lado);
  const s = criarSorteio(31);
  ctx.fillStyle = "#c4ae88";
  ctx.fillRect(0, 0, lado, lado);
  for (let i = 0; i < 90; i += 1) {
    ctx.fillStyle = `rgba(${120 + s() * 40},${96 + s() * 30},${64},0.28)`;
    ctx.beginPath();
    ctx.ellipse(s() * lado, s() * lado, 6 + s() * 14, 3 + s() * 8, s(), 0, Math.PI * 2);
    ctx.fill();
  }
  return textura(canvas);
}

/** Materiais da aldeia: chão seco, palha, madeira, postes e peles. */
export function criarMateriaisAldeia() {
  const disposaveis = [];
  const guardar = (x) => {
    disposaveis.push(x);
    return x;
  };
  const solo = guardar(pintarChao());
  solo.repeat.set(1, 1);
  const acacia = guardar(criarTexturaAcacia(256));
  const rocha = criarTexturaRochaSavana(256);
  guardar(rocha.dados);
  guardar(rocha.normal);
  const palha = guardar(pintarPalha());
  const madeira = guardar(pintarMadeira());
  const poste = guardar(pintarPoste());
  const pele = guardar(pintarPele());
  const pedraTex = guardar(pintarPedra());
  palha.repeat.set(3, 6);
  madeira.repeat.set(2, 2);
  poste.repeat.set(1, 2);

  const mat = (op) => guardar(new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0, ...op }));
  return {
    materiais: {
      chao: mat({ map: solo, color: 0xffffff, vertexColors: true, roughness: 0.96 }),
      palha: mat({ map: palha, color: 0xd2ae78, side: THREE.DoubleSide }),
      madeira: mat({ map: madeira, color: 0xc4a078, side: THREE.DoubleSide }),
      poste: mat({ map: poste, color: 0xe0d0b4 }),
      entalhe: mat({ color: 0x2a221c, roughness: 0.85 }),
      pele: mat({ map: pele, color: 0xd8c8a8, side: THREE.DoubleSide }),
      pedra: mat({ map: pedraTex, normalMap: rocha.normal, color: 0xc4b8a8 }),
      folha: mat({ map: acacia, color: 0x8aaa55, alphaTest: 0.4, side: THREE.DoubleSide, transparent: false }),
      capim: mat({ color: 0x8a7a38, vertexColors: true, side: THREE.DoubleSide }),
      fogo: guardar(new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 1.6, 0.4) })),
      montanha: aplicarNeblinaDistante(mat({ map: solo, color: 0xffffff, vertexColors: true, roughness: 0.96 }), true),
      arvoreDistante: aplicarNeblinaDistante(mat({ color: 0xffffff, vertexColors: true, flatShading: true })),
    },
    texturas: { solo, acacia },
    liberar() {
      for (const d of disposaveis) d.dispose?.();
    },
  };
}
