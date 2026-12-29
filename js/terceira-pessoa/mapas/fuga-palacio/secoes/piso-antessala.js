import * as THREE from "three";
import { criarSorteio } from "../../../../manequim-lowpoly/geometria.js";

/** Desenha o piso de mármore com o medalhão dourado da antessala. */
function desenharPiso(lado) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = lado;
  const ctx = canvas.getContext("2d");
  const sorteio = criarSorteio(77);
  const c = lado / 2;
  const r = lado / 2;
  const ouro = "#c8963c";
  const ouroClaro = "#e2b85e";

  ctx.fillStyle = "#efe6d6";
  ctx.fillRect(0, 0, lado, lado);
  // Ladrilhos e veios.
  for (let i = 0; i < 260; i += 1) {
    ctx.strokeStyle = `rgba(150,130,110,${0.05 + sorteio() * 0.1})`;
    ctx.lineWidth = 1 + sorteio() * 2;
    ctx.beginPath();
    let x = sorteio() * lado;
    let y = sorteio() * lado;
    ctx.moveTo(x, y);
    for (let j = 0; j < 6; j += 1) {
      x += (sorteio() - 0.3) * 40;
      y += (sorteio() - 0.5) * 40;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.strokeStyle = "rgba(160,140,115,0.25)";
  ctx.lineWidth = 1.5;
  const passo = lado / 24;
  for (let i = 0; i <= 24; i += 1) {
    ctx.beginPath();
    ctx.moveTo(i * passo, 0);
    ctx.lineTo(i * passo, lado);
    ctx.moveTo(0, i * passo);
    ctx.lineTo(lado, i * passo);
    ctx.stroke();
  }

  ctx.translate(c, c);
  const circulo = (rr, w, cor = ouro) => {
    ctx.strokeStyle = cor;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.arc(0, 0, rr * r, 0, Math.PI * 2);
    ctx.stroke();
  };
  const estrela = (n, r0, r1, w, giro = 0, cor = ouro) => {
    ctx.strokeStyle = cor;
    ctx.lineWidth = w;
    ctx.beginPath();
    for (let i = 0; i <= n * 2; i += 1) {
      const a = giro + (i / (n * 2)) * Math.PI * 2;
      const rr = (i % 2 ? r1 : r0) * r;
      ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.stroke();
  };

  // Raios e losangos externos.
  for (let i = 0; i < 16; i += 1) {
    ctx.save();
    ctx.rotate((i / 16) * Math.PI * 2);
    ctx.strokeStyle = ouro;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0.42 * r, 0);
    ctx.lineTo(0.95 * r, 0);
    ctx.stroke();
    ctx.translate(0.7 * r, 0.12 * r);
    ctx.rotate(Math.PI / 4);
    const l = 0.035 * r;
    ctx.fillStyle = i % 2 ? "#7d93a6" : "#e2d2b4";
    ctx.fillRect(-l, -l, l * 2, l * 2);
    ctx.lineWidth = 5;
    ctx.strokeRect(-l, -l, l * 2, l * 2);
    ctx.restore();
  }
  for (const [rr, w] of [[0.96, 10], [0.93, 4], [0.56, 6], [0.42, 12], [0.39, 4], [0.3, 5], [0.12, 6]]) circulo(rr, w);
  estrela(16, 0.93, 0.56, 3);
  estrela(8, 0.39, 0.2, 7);
  estrela(8, 0.39, 0.2, 4, Math.PI / 8, ouroClaro);
  estrela(12, 0.3, 0.12, 4);
  ctx.fillStyle = ouroClaro;
  ctx.beginPath();
  ctx.arc(0, 0, 0.1 * r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#7fa6c4";
  ctx.beginPath();
  ctx.arc(0, 0, 0.05 * r, 0, Math.PI * 2);
  ctx.fill();
  return canvas;
}

/** Piso polido da antessala; o reflexo da sonda entra depois em `definirReflexo`. */
export function criarPisoAntessala(raio) {
  const textura = new THREE.CanvasTexture(desenharPiso(2048));
  textura.colorSpace = THREE.SRGBColorSpace;
  textura.anisotropy = 8;
  const material = new THREE.MeshStandardMaterial({ map: textura, roughness: 0.18, metalness: 0.08, envMapIntensity: 1.2 });
  const geo = new THREE.CircleGeometry(raio, 64);
  geo.rotateX(-Math.PI / 2);
  const malha = new THREE.Mesh(geo, material);
  malha.receiveShadow = true;
  malha.name = "antessala:piso";
  return {
    malha,
    definirReflexo(reflexo) {
      material.envMap = reflexo;
      material.needsUpdate = true;
    },
    liberar() {
      textura.dispose();
      material.dispose();
      geo.dispose();
    },
  };
}
