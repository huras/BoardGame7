import * as THREE from "three";
import { criarSorteio, limitar } from "../../../comum/ruido.js";
import { texturaDados } from "../../../comum/texturas.js";

/** Fios vistos de cima para as cascas: R = altura do fio, G = tom, B = agrupamento. */
export function criarTexturaFios(lado = 256) {
  const s = criarSorteio(91);
  const dados = new Uint8Array(lado * lado * 4);
  const altura = new Float32Array(lado * lado);
  const tom = new Float32Array(lado * lado);
  const grupos = Array.from({ length: 90 }, () => [s() * lado, s() * lado, 0.6 + s() * 0.4]);
  for (let i = 0; i < 16000; i += 1) {
    const g = grupos[Math.floor(s() * grupos.length)];
    const solto = s() < 0.55;
    const cx = solto ? s() * lado : g[0] + (s() + s() - 1) * 22;
    const cy = solto ? s() * lado : g[1] + (s() + s() - 1) * 22;
    const h = (0.45 + s() * 0.55) * (solto ? 0.9 : g[2] + 0.1);
    const t = s();
    const r = 1.8 + s() * 1.2;
    for (let y = -3; y <= 3; y += 1)
      for (let x = -3; x <= 3; x += 1) {
        const px = Math.floor(cx) + x, py = Math.floor(cy) + y;
        const d = Math.hypot(px + 0.5 - cx, py + 0.5 - cy) / r;
        if (d >= 1) continue;
        const k = ((py + lado) % lado) * lado + ((px + lado) % lado);
        const v = h * (1 - d * d * 0.7);
        if (v > altura[k]) {
          altura[k] = v;
          tom[k] = t;
        }
      }
  }
  for (let i = 0; i < lado * lado; i += 1) {
    dados[i * 4] = limitar(altura[i], 0, 1) * 255;
    dados[i * 4 + 1] = tom[i] * 255;
    dados[i * 4 + 2] = s() * 255;
    dados[i * 4 + 3] = 255;
  }
  const t = texturaDados(dados, lado);
  t.anisotropy = 4;
  return t;
}

/**
 * Atlas de mechas: quatro colunas de fios que correm da raiz (v = 0) à ponta (v = 1).
 * R = tom do fio, G = profundidade, A = cobertura.
 */
export function criarAtlasMechas(lado = 512) {
  const s = criarSorteio(57);
  const cob = new Float32Array(lado * lado);
  const tom = new Float32Array(lado * lado).fill(0.5);
  const prof = new Float32Array(lado * lado).fill(0.5);
  const col = lado / 4;
  for (let c = 0; c < 4; c += 1) {
    const fios = [46, 34, 22, 10][c];
    for (let f = 0; f < fios; f += 1) {
      const x0 = (s() * 2 - 1) * 0.42;
      const fim = 0.55 + s() * 0.45;
      const junta = 0.3 + s() * 0.5;
      const fase = s() * 6.28, freq = 3 + s() * 5, amp = 0.01 + s() * 0.04;
      const t = s(), p = f / fios;
      const esp = (c === 3 ? 1.6 : 1.1) + s() * 0.9;
      for (let y = 0; y < lado * fim; y += 1) {
        const v = y / lado;
        const q = v / fim;
        const u = x0 * (1 - junta * q) + Math.sin(v * freq + fase) * amp * q;
        const cx = c * col + (0.5 + u) * col;
        const w = esp * (1 - q * 0.75);
        for (let x = Math.floor(cx - w - 1); x <= cx + w + 1; x += 1) {
          if (x < c * col + 2 || x >= (c + 1) * col - 2) continue;
          const a = limitar(w + 0.5 - Math.abs(x + 0.5 - cx), 0, 1) * limitar((1 - q) * 6, 0, 1);
          const k = y * lado + x;
          if (a > 0.3 || a > cob[k]) {
            tom[k] = t;
            prof[k] = p;
          }
          cob[k] = Math.max(cob[k], a);
        }
      }
    }
  }
  const dados = new Uint8Array(lado * lado * 4);
  for (let i = 0; i < lado * lado; i += 1) {
    dados[i * 4] = tom[i] * 255;
    dados[i * 4 + 1] = prof[i] * 255;
    dados[i * 4 + 2] = 0;
    dados[i * 4 + 3] = cob[i] * 255;
  }
  const t = texturaDados(dados, lado, { repetir: false });
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}
