import * as THREE from "three";

/** Variações de tela rachada (cada uma é uma malha instanciada; a tela sorteia uma ao quebrar). */
export const VARIANTES_TELA = 4;

function sorteador(semente) {
  let s = semente >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * LCD estilhaçado: fundo morto, mancha de cristal líquido vazando no ponto do tiro, colunas de
 * pixel travadas, teia de rachaduras radiais com anéis e lascas soltas. A mesma textura serve de
 * cor e de emissivo (a mancha e as colunas ainda brilham fraco).
 */
function desenharTelaRachada(semente) {
  const w = 512;
  const h = 256;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  const r = sorteador(semente);
  ctx.fillStyle = "#020305";
  ctx.fillRect(0, 0, w, h);

  const cx = w * (0.25 + r() * 0.5);
  const cy = h * (0.25 + r() * 0.5);

  // Cristal líquido vazando: manchas coloridas que se espalham do impacto.
  const tons = ["255,40,200", "40,220,255", "255,240,90", "120,90,255"];
  for (let k = 0; k < 4; k += 1) {
    const raio = 30 + r() * 90;
    const ox = cx + (r() - 0.5) * 60;
    const oy = cy + (r() - 0.5) * 40;
    const g = ctx.createRadialGradient(ox, oy, 0, ox, oy, raio);
    const tom = tons[Math.floor(r() * tons.length)];
    g.addColorStop(0, `rgba(${tom},0.55)`);
    g.addColorStop(0.5, `rgba(${tom},0.18)`);
    g.addColorStop(1, `rgba(${tom},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }
  ctx.fillStyle = "#000";
  ctx.beginPath();
  ctx.arc(cx, cy, 10 + r() * 8, 0, Math.PI * 2);
  ctx.fill();

  // Colunas e linhas de pixel travadas.
  for (let k = 0; k < 9; k += 1) {
    const x = Math.floor(r() * w);
    const tom = tons[Math.floor(r() * tons.length)];
    ctx.fillStyle = `rgba(${tom},${0.25 + r() * 0.45})`;
    ctx.fillRect(x, 0, 1 + Math.floor(r() * 3), h);
  }
  for (let k = 0; k < 3; k += 1) {
    ctx.fillStyle = `rgba(255,255,255,${0.08 + r() * 0.12})`;
    ctx.fillRect(0, Math.floor(r() * h), w, 1);
  }

  // Teia: raios tortos saindo do impacto, anéis concêntricos ligando os raios.
  const raios = 12 + Math.floor(r() * 8);
  const angulos = [];
  ctx.lineCap = "round";
  for (let k = 0; k < raios; k += 1) {
    const ang = (k / raios) * Math.PI * 2 + (r() - 0.5) * 0.4;
    angulos.push(ang);
    let x = cx;
    let y = cy;
    let a = ang;
    const passos = 6 + Math.floor(r() * 8);
    ctx.strokeStyle = `rgba(220,232,245,${0.5 + r() * 0.4})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let p = 0; p < passos; p += 1) {
      a += (r() - 0.5) * 0.5;
      const passo = 18 + r() * 34;
      x += Math.cos(a) * passo;
      y += Math.sin(a) * passo;
      ctx.lineTo(x, y);
      ctx.lineWidth = Math.max(0.6, 1.6 - p * 0.15);
    }
    ctx.stroke();
  }
  for (let anel = 1; anel <= 3; anel += 1) {
    const base = anel * (22 + r() * 16);
    ctx.strokeStyle = `rgba(200,215,230,${0.45 - anel * 0.1})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    angulos.forEach((ang, k) => {
      const d = base * (0.8 + r() * 0.4);
      const x = cx + Math.cos(ang) * d;
      const y = cy + Math.sin(ang) * d;
      if (k === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.stroke();
  }
  // Lascas: triângulos claros perto do impacto (vidro solto refletindo).
  for (let k = 0; k < 14; k += 1) {
    const ang = r() * Math.PI * 2;
    const d = 6 + r() * 40;
    const x = cx + Math.cos(ang) * d;
    const y = cy + Math.sin(ang) * d;
    ctx.fillStyle = `rgba(230,240,255,${0.15 + r() * 0.3})`;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (r() - 0.5) * 14, y + (r() - 0.5) * 14);
    ctx.lineTo(x + (r() - 0.5) * 14, y + (r() - 0.5) * 14);
    ctx.fill();
  }

  const textura = new THREE.CanvasTexture(canvas);
  textura.colorSpace = THREE.SRGBColorSpace;
  textura.anisotropy = 4;
  return textura;
}

/**
 * Materiais próprios das instalações (os vivos — lâmpada acesa, tela ligada, aço — vêm do mapa).
 */
export function criarMateriaisInstalacoes() {
  const texturas = [];
  const telasRachadas = [];
  for (let i = 0; i < VARIANTES_TELA; i += 1) {
    const t = desenharTelaRachada(1337 + i * 7919);
    texturas.push(t);
    telasRachadas.push(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: t,
        emissive: 0xffffff,
        emissiveMap: t,
        emissiveIntensity: 0.32,
        roughness: 0.12,
        metalness: 0.35,
      }),
    );
  }
  const lampadaMorta = new THREE.MeshStandardMaterial({ color: 0x2b2e33, roughness: 0.28, metalness: 0.2 });
  const led = new THREE.MeshBasicMaterial({ color: 0xffffff });
  return {
    telasRachadas,
    lampadaMorta,
    led,
    liberar() {
      for (const t of texturas) t.dispose();
      for (const m of telasRachadas) m.dispose();
      lampadaMorta.dispose();
      led.dispose();
    },
  };
}
