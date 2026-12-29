import * as THREE from "three";
import { criarFbm } from "../../mapas/fuga-palacio/materiais/ruido.js";
import { criarSorteio, limitar, suave } from "./ruido.js";

const byte = (v) => Math.round(limitar(v, 0, 1) * 255);

export function texturaDados(dados, lado, { cor = false, repetir = true } = {}) {
  const t = new THREE.DataTexture(dados, lado, lado, THREE.RGBAFormat);
  t.wrapS = t.wrapT = repetir ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  if (cor) t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

/** Quatro canais de fBm azulejável, para os shaders não calcularem ruído por pixel. */
export function criarTexturaRuido(lado = 256) {
  const canais = [criarFbm(11, 4, 5), criarFbm(23, 8, 4), criarFbm(37, 16, 3), criarFbm(41, 2, 6)];
  const dados = new Uint8Array(lado * lado * 4);
  for (let y = 0; y < lado; y += 1) {
    for (let x = 0; x < lado; x += 1) {
      const i = (y * lado + x) * 4;
      for (let c = 0; c < 4; c += 1) dados[i + c] = byte((canais[c](x / lado, y / lado) - 0.5) * 1.8 + 0.5);
    }
  }
  return texturaDados(dados, lado);
}

/**
 * Gera cor, normal e rugosidade a partir de um campo de altura azulejável.
 * @param {(u: number, v: number, s: { h: number, c: number, r: number }) => void} campo
 */
export function criarSuperficie(campo, lado, forca = 3) {
  const n = lado * lado;
  const altura = new Float32Array(n);
  const cor = new Uint8Array(n * 4);
  const normal = new Uint8Array(n * 4);
  const s = { h: 0, c: 1, r: 0.8 };
  for (let y = 0; y < lado; y += 1) {
    for (let x = 0; x < lado; x += 1) {
      const i = y * lado + x;
      campo(x / lado, y / lado, s);
      altura[i] = s.h;
      cor[i * 4] = byte(s.c);
      cor[i * 4 + 1] = byte(s.r);
      cor[i * 4 + 2] = byte(s.h);
      cor[i * 4 + 3] = 255;
    }
  }
  for (let y = 0; y < lado; y += 1) {
    for (let x = 0; x < lado; x += 1) {
      const i = (y * lado + x) * 4;
      const dx = altura[y * lado + ((x + 1) % lado)] - altura[y * lado + ((x + lado - 1) % lado)];
      const dy = altura[((y + 1) % lado) * lado + x] - altura[((y + lado - 1) % lado) * lado + x];
      const nx = -dx * forca * (lado / 256);
      const ny = -dy * forca * (lado / 256);
      const l = Math.hypot(nx, ny, 1);
      normal[i] = byte((nx / l) * 0.5 + 0.5);
      normal[i + 1] = byte((ny / l) * 0.5 + 0.5);
      normal[i + 2] = byte((1 / l) * 0.5 + 0.5);
      normal[i + 3] = 255;
    }
  }
  return { dados: texturaDados(cor, lado), normal: texturaDados(normal, lado) };
}

/** Células de Worley azulejáveis: devolve a distância ao centro mais próximo e um id. */
export function criarCelulas(semente, periodo) {
  const r = criarSorteio(semente);
  const px = new Float32Array(periodo * periodo);
  const py = new Float32Array(periodo * periodo);
  const id = new Float32Array(periodo * periodo);
  for (let i = 0; i < px.length; i += 1) {
    px[i] = r();
    py[i] = r();
    id[i] = r();
  }
  const saida = { d1: 0, d2: 0, id: 0 };
  return (u, v) => {
    const x = u * periodo;
    const y = v * periodo;
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    saida.d1 = saida.d2 = 9;
    for (let j = -1; j <= 1; j += 1) {
      for (let i = -1; i <= 1; i += 1) {
        const cx = xi + i;
        const cy = yi + j;
        const k = (((cy % periodo) + periodo) % periodo) * periodo + (((cx % periodo) + periodo) % periodo);
        const d = Math.hypot(cx + px[k] - x, cy + py[k] - y);
        if (d < saida.d1) {
          saida.d2 = saida.d1;
          saida.d1 = d;
          saida.id = id[k];
        } else if (d < saida.d2) saida.d2 = d;
      }
    }
    return saida;
  };
}

export function criarTexturaRocha(lado) {
  const a = criarFbm(5, 4, 5);
  const b = criarFbm(9, 16, 3);
  const cel = criarCelulas(3, 6);
  return criarSuperficie(
    (u, v, s) => {
      const w = a(u, v);
      const c = cel((u + w * 0.08) % 1, (v + w * 0.08) % 1);
      const fenda = suave(0, 0.05, c.d2 - c.d1);
      const fino = b(u, v);
      s.h = limitar(0.2 + w * 0.5 + fino * 0.35 + c.id * 0.1 - (1 - fenda) * 0.2, 0, 1);
      s.c = limitar(0.5 + w * 0.45 + fino * 0.2 + c.id * 0.1 - (1 - fenda) * 0.25, 0, 1);
      s.r = 0.75 + fino * 0.2;
    },
    lado,
    4,
  );
}

export function criarTexturaCasca(lado) {
  const a = criarFbm(17, 4, 4);
  const b = criarFbm(19, 16, 3);
  const cel = criarCelulas(21, 8);
  return criarSuperficie(
    (u, v, s) => {
      const w = a(u, v);
      const c = cel((u * 2 + w * 0.1) % 1, v);
      const fenda = suave(0, 0.12, c.d2 - c.d1);
      const fino = b(u, v);
      s.h = limitar(fenda * 0.55 + w * 0.3 + fino * 0.25, 0, 1);
      s.c = 0.4 + s.h * 0.7;
      s.r = 0.88;
    },
    lado,
    5,
  );
}
