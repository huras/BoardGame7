import * as THREE from "three";

/** Texturas desenhadas em canvas: placar, sinalização e rede. Sem DOM (testes), devolve null. */

function tela(w, h, desenhar) {
  if (typeof document === "undefined") return null;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  desenhar(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

const SEGMENTOS = { 0: "abcdef", 1: "bc", 2: "abged", 3: "abgcd", 4: "fgbc", 5: "afgcd", 6: "afgedc", 7: "abc", 8: "abcdefg", 9: "abcdfg" };
function digito(g, n, x, y, w, h, cor) {
  const e = w * 0.18;
  const r = { a: [e, 0, w - 2 * e, e], b: [w - e, e, e, h / 2 - e * 1.5], c: [w - e, h / 2 + e / 2, e, h / 2 - e * 1.5], d: [e, h - e, w - 2 * e, e], e: [0, h / 2 + e / 2, e, h / 2 - e * 1.5], f: [0, e, e, h / 2 - e * 1.5], g: [e, h / 2 - e / 2, w - 2 * e, e] };
  for (const k of "abcdefg") {
    g.fillStyle = SEGMENTOS[n].includes(k) ? cor : "rgba(255,255,255,0.05)";
    const [a, b, c, d] = r[k];
    g.fillRect(x + a, y + b, c, d);
  }
}
function numero(g, txt, x, y, w, h, cor) {
  [...txt].forEach((ch, i) => {
    if (ch === ":") {
      g.fillStyle = cor;
      g.fillRect(x + i * w * 1.3 + w * 0.4, y + h * 0.3, w * 0.2, w * 0.2);
      g.fillRect(x + i * w * 1.3 + w * 0.4, y + h * 0.62, w * 0.2, w * 0.2);
    } else digito(g, ch, x + i * w * 1.3, y, w, h, cor);
  });
}

export function texturaPlacar() {
  return tela(1024, 512, (g, w, h) => {
    g.fillStyle = "#0c1016";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "#3a4656";
    g.lineWidth = 8;
    g.strokeRect(10, 10, w - 20, h - 20);
    g.fillStyle = "#1f3d6e";
    g.fillRect(24, 24, w - 48, 70);
    g.fillStyle = "#f2f2ee";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = "bold 40px Arial, sans-serif";
    g.fillText("UNIVERSIDADE", w / 2, 61);
    g.font = "bold 38px Arial, sans-serif";
    g.fillText("CASA", 190, 140);
    g.fillText("VISITANTE", w - 190, 140);
    numero(g, "42", 80, 180, 100, 170, "#ff5a3c");
    numero(g, "38", w - 310, 180, 100, 170, "#ff5a3c");
    numero(g, "8:24", 372, 150, 56, 100, "#ffc23c");
    g.fillStyle = "#c8ccd2";
    g.font = "bold 26px Arial, sans-serif";
    g.fillText("PERÍODO", w / 2, 300);
    numero(g, "3", w / 2 - 22, 325, 44, 76, "#6cff8a");
    g.fillStyle = "#c8ccd2";
    g.fillText("FALTAS", 150, 420);
    g.fillText("FALTAS", w - 230, 420);
    numero(g, "2", 230, 390, 34, 60, "#ffc23c");
    numero(g, "3", w - 150, 390, 34, 60, "#ffc23c");
  });
}

export function texturaSaida() {
  return tela(256, 112, (g, w, h) => {
    g.fillStyle = "#0f9a4a";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "#eafff0";
    g.lineWidth = 5;
    g.strokeRect(8, 8, w - 16, h - 16);
    g.fillStyle = "#f4fff6";
    g.font = "bold 58px Arial, sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText("SAÍDA", w / 2, h / 2 + 3);
  });
}

/** Faixa com o nome da universidade. */
export function texturaFaixa() {
  return tela(1024, 160, (g, w, h) => {
    g.fillStyle = "#1f3a66";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#d0a640";
    g.fillRect(0, h - 18, w, 10);
    g.fillRect(0, 8, w, 6);
    g.fillStyle = "#f4f1e8";
    g.font = "bold 76px Georgia, serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText("UNIVERSIDADE", w / 2, h / 2);
  });
}

/** Estandarte vertical de campeonato. */
export function texturaEstandarte() {
  return tela(256, 512, (g, w, h) => {
    g.fillStyle = "#8e2a26";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "#e0b850";
    g.lineWidth = 8;
    g.strokeRect(14, 14, w - 28, h - 28);
    g.fillStyle = "#f4ecd8";
    g.textAlign = "center";
    g.beginPath();
    for (let i = 0; i < 10; i += 1) {
      const r = i % 2 ? 30 : 70, a = -Math.PI / 2 + (i * Math.PI) / 5;
      g.lineTo(w / 2 + Math.cos(a) * r, 150 + Math.sin(a) * r);
    }
    g.fill();
    g.font = "bold 32px Georgia, serif";
    g.fillText("CAMPEÕES", w / 2, 290);
    g.font = "bold 30px Arial, sans-serif";
    g.fillText("BASQUETE", w / 2, 350);
    g.fillStyle = "#e0b850";
    g.fillRect(70, 400, w - 140, 8);
  });
}

/** Malha da rede da cesta. */
export function texturaRede() {
  const t = tela(128, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.strokeStyle = "#ffffff";
    g.lineWidth = 9;
    g.beginPath();
    g.moveTo(0, 0); g.lineTo(w, h);
    g.moveTo(w, 0); g.lineTo(0, h);
    g.stroke();
  });
  if (t) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(12, 5);
  }
  return t;
}
