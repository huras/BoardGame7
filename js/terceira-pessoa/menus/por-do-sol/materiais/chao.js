import { criarFbm, criarRuidoPeriodico } from "../../../mapas/fuga-palacio/materiais/ruido.js";
import { criarSorteio, limitar, misturar, suave } from "../../comum/ruido.js";
import { criarCelulas, texturaDados } from "../../comum/texturas.js";

const byte = (v) => Math.round(limitar(v, 0, 1) * 255);

/**
 * Chão de mata visto de perto, azulejável: terra granulada, cascalho, pedras, gravetos,
 * folhas secas e manchas de musgo e capim.
 * `cor` é o albedo; em `dados`, r é a rugosidade, g a oclusão, b a altura e a a máscara de capim.
 */
export function criarTexturaChao(lado) {
  const n = lado * lado;
  const s = criarSorteio(6061);
  const altura = new Float32Array(n);
  const rgb = new Float32Array(n * 3);
  const rug = new Float32Array(n);
  const capim = new Float32Array(n);
  const graoFino = new Float32Array(n);
  const k = lado / 1024;
  const volta = (v) => ((v % lado) + lado) % lado;

  const grande = criarFbm(61, 4, 4);
  const medio = criarFbm(63, 12, 4);
  const fino = criarFbm(65, 96, 2);
  const graos = criarRuidoPeriodico(67, 256);
  const torroes = criarCelulas(69, 24);

  // Camadas de baixa frequência calculadas numa grade menor.
  const L = 256;
  const baixa = new Float32Array(L * L * 4);
  for (let y = 0; y < L; y += 1) {
    for (let x = 0; x < L; x += 1) {
      const u = x / L;
      const v = y / L;
      const g = grande(u, v);
      const m = medio(u, v);
      const t = torroes((u + (m - 0.5) * 0.06 + 1) % 1, (v + (g - 0.5) * 0.06 + 1) % 1);
      const o = (y * L + x) * 4;
      baixa[o] = g;
      baixa[o + 1] = m;
      baixa[o + 2] = suave(0, 0.05, t.d2 - t.d1);
      baixa[o + 3] = 1 - suave(0.2, 0.9, t.d1);
    }
  }
  const amostra = [0, 0, 0, 0];

  for (let y = 0; y < lado; y += 1) {
    const fy = (y / lado) * L;
    const y0 = Math.floor(fy);
    const ty = fy - y0;
    const y1 = (y0 + 1) % L;
    for (let x = 0; x < lado; x += 1) {
      const i = y * lado + x;
      const u = x / lado;
      const v = y / lado;
      const fx = u * L;
      const x0 = Math.floor(fx);
      const tx = fx - x0;
      const x1 = (x0 + 1) % L;
      const a = (y0 * L + x0) * 4;
      const b = (y0 * L + x1) * 4;
      const c = (y1 * L + x0) * 4;
      const d = (y1 * L + x1) * 4;
      for (let j = 0; j < 4; j += 1) amostra[j] = misturar(misturar(baixa[a + j], baixa[b + j], tx), misturar(baixa[c + j], baixa[d + j], tx), ty);
      const g = amostra[0];
      const m = amostra[1];
      const fenda = amostra[2];
      const torrao = amostra[3];
      const f = fino(u, v);
      const grao = suave(0.55, 0.9, graos(u * 256 + m * 20, v * 256 + g * 20));
      const px = s();
      graoFino[i] = f * 0.7 + px * 0.3;
      altura[i] = 0.1 + g * 0.14 + m * 0.12 + torrao * 0.06 * fenda + grao * 0.04 + f * 0.05 + px * 0.01;
      const tom = 0.5 + g * 0.4 + (m - 0.5) * 0.7 + (f - 0.5) * 0.6 + grao * 0.2 + (px - 0.5) * 0.2 - (1 - fenda) * 0.12;
      const musgo = suave(0.5, 0.6, g * 0.55 + m * 0.45 + (f - 0.5) * 0.2);
      rgb[i * 3] = misturar(0.44, 0.34, musgo) * tom;
      rgb[i * 3 + 1] = misturar(0.33, 0.35, musgo) * tom;
      rgb[i * 3 + 2] = misturar(0.23, 0.15, musgo) * tom;
      rug[i] = 0.9 + px * 0.08;
      capim[i] = musgo * 0.5;
    }
  }

  /** Pinta uma peça com volta nas bordas. */
  const peca = (cx, cy, rx, ry, ang, { cor, h, r = 0.85, perfil = 0.5, veio = 0, folha = false, c = 0, curva = 0 }) => {
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    const ex = Math.ceil(Math.abs(ca) * rx + Math.abs(sa) * ry * (1 + Math.abs(curva)) + 2);
    const ey = Math.ceil(Math.abs(sa) * rx + Math.abs(ca) * ry * (1 + Math.abs(curva)) + 2);
    const ix = Math.floor(cx);
    const iy = Math.floor(cy);
    const base = altura[volta(iy) * lado + volta(ix)];
    const fase = s() * 6.28;
    for (let oy = -ey; oy <= ey; oy += 1) {
      const linha = volta(iy + oy) * lado;
      for (let ox = -ex; ox <= ex; ox += 1) {
        const lx = (ox * ca + oy * sa) / rx;
        if (lx <= -1.2 || lx >= 1.2) continue;
        let ly = (-ox * sa + oy * ca) / ry;
        let d;
        if (folha) {
          if (lx <= -1 || lx >= 1) continue;
          ly -= curva * (lx * lx - 0.3);
          if (ly <= -1 || ly >= 1) continue;
          const larg = Math.sqrt(1 - lx * lx) * (1 - lx * 0.25);
          d = Math.abs(ly) / Math.max(larg, 1e-3);
        } else {
          const r2 = lx * lx + ly * ly;
          if (r2 > 1.4) continue;
          const a = Math.atan2(ly, lx);
          d = Math.sqrt(r2) / (1 + 0.1 * Math.sin(a * 3 + fase) + 0.05 * Math.sin(a * 7 + fase * 2));
        }
        if (d >= 1) continue;
        const i = linha + volta(ix + ox);
        const hh = base + h * (1 - d * d) ** perfil + 0.015;
        if (!folha && hh < altura[i]) continue;
        altura[i] = folha ? Math.max(hh, altura[i] + 0.003) : hh;
        let luz = 0.8 + 0.25 * (1 - d) + (graoFino[i] - 0.5) * 0.45;
        if (veio) luz *= Math.abs(ly) < 0.07 ? 1 + veio : 1 - Math.max(0, Math.sin(lx * 12 + Math.abs(ly) * 4)) * veio * 0.5;
        if (folha && !veio) luz *= 0.7 + (lx * 0.5 + 0.5) * 0.6;
        rgb[i * 3] = cor[0] * luz;
        rgb[i * 3 + 1] = cor[1] * luz;
        rgb[i * 3 + 2] = cor[2] * luz;
        rug[i] = r;
        capim[i] = c;
      }
    }
  };

  const sortear = (lista) => lista[Math.floor(s() * lista.length)];
  const variar = (c, a = 0.25) => {
    const t = 1 - a / 2 + s() * a;
    return [c[0] * t, c[1] * t, c[2] * t];
  };
  const ponto = () => [s() * lado, s() * lado];

  for (let i = 0; i < 3000; i += 1) {
    const [x, y] = ponto();
    const rr = (1.2 + s() ** 2 * 4) * k;
    peca(x, y, rr * 1.25, rr, s() * 6.28, { cor: variar([0.48, 0.4, 0.33], 0.6), h: 0.03 + s() * 0.04, r: 0.72 });
  }
  for (let i = 0; i < 55; i += 1) {
    const [x, y] = ponto();
    const rr = (7 + s() ** 2.2 * 24) * k;
    peca(x, y, rr * (1 + s() * 0.6), rr, s() * 6.28, { cor: variar([0.5, 0.43, 0.4], 0.4), h: 0.1 + (rr / k) * 0.006, r: 0.65, perfil: 0.35 });
  }
  for (let i = 0; i < 40; i += 1) {
    const [x, y] = ponto();
    peca(x, y, (25 + s() * 60) * k, (1.4 + s() * 1.6) * k, s() * 6.28, { cor: variar([0.34, 0.24, 0.17]), h: 0.07, r: 0.85, perfil: 0.3 });
  }

  const secas = [[0.6, 0.42, 0.18], [0.52, 0.32, 0.15], [0.47, 0.4, 0.18], [0.62, 0.5, 0.24], [0.4, 0.28, 0.16]];
  for (let i = 0; i < 60; i += 1) {
    const [cx, cy] = ponto();
    for (let j = 0; j < 9; j += 1) {
      const comp = (9 + s() * 15) * k;
      peca(cx + (s() - 0.5) * 120 * k, cy + (s() - 0.5) * 120 * k, comp, comp * (0.32 + s() * 0.18), s() * 6.28, {
        cor: variar(sortear(secas), 0.4),
        h: 0.025,
        r: 0.78,
        perfil: 0.2,
        veio: 0.18,
        folha: true,
        curva: (s() - 0.5) * 0.6,
      });
    }
  }

  const verdes = [[0.4, 0.42, 0.17], [0.48, 0.46, 0.19], [0.35, 0.39, 0.15], [0.52, 0.48, 0.22]];
  for (let i = 0; i < 140; i += 1) {
    const [cx, cy] = ponto();
    if (grande(cx / lado, cy / lado) < 0.45 && s() < 0.75) continue;
    const cor = sortear(verdes);
    const vento = s() * 6.28;
    for (let j = 0; j < 22; j += 1) {
      const a = vento + (s() - 0.5) * 3.2;
      const comp = (10 + s() * 20) * k;
      const ox = (s() - 0.5) * 40 * k;
      const oy = (s() - 0.5) * 40 * k;
      peca(cx + ox + Math.cos(a) * comp, cy + oy + Math.sin(a) * comp, comp, (1 + s() * 1.3) * k, a, {
        cor: variar(cor, 0.45),
        h: 0.05 + s() * 0.06,
        r: 0.72,
        perfil: 0.4,
        folha: true,
        c: 1,
        curva: (s() - 0.5) * 3,
      });
    }
  }

  // Oclusão de cavidade: compara cada ponto com a média da vizinhança.
  const raioAo = Math.max(2, Math.round(5 * k));
  const tmp = new Float32Array(n);
  const borrado = new Float32Array(n);
  const janela = raioAo * 2 + 1;
  for (let y = 0; y < lado; y += 1) {
    let soma = 0;
    for (let o = -raioAo; o <= raioAo; o += 1) soma += altura[y * lado + volta(o)];
    for (let x = 0; x < lado; x += 1) {
      tmp[y * lado + x] = soma / janela;
      soma += altura[y * lado + volta(x + raioAo + 1)] - altura[y * lado + volta(x - raioAo)];
    }
  }
  for (let x = 0; x < lado; x += 1) {
    let soma = 0;
    for (let o = -raioAo; o <= raioAo; o += 1) soma += tmp[volta(o) * lado + x];
    for (let y = 0; y < lado; y += 1) {
      borrado[y * lado + x] = soma / janela;
      soma += tmp[volta(y + raioAo + 1) * lado + x] - tmp[volta(y - raioAo) * lado + x];
    }
  }

  let hMin = Infinity;
  let hMax = -Infinity;
  for (let i = 0; i < n; i += 1) {
    if (altura[i] < hMin) hMin = altura[i];
    if (altura[i] > hMax) hMax = altura[i];
  }
  const faixa = hMax - hMin || 1;

  const cor = new Uint8Array(n * 4);
  const dados = new Uint8Array(n * 4);
  const normal = new Uint8Array(n * 4);
  const forca = 7 * (lado / 256);
  for (let y = 0; y < lado; y += 1) {
    const ya = volta(y - 1) * lado;
    const yb = volta(y + 1) * lado;
    for (let x = 0; x < lado; x += 1) {
      const i = y * lado + x;
      const o = i * 4;
      const ao = limitar(0.85 + (altura[i] - borrado[i]) * 10, 0.35, 1);
      const sombra = 0.5 + ao * 0.5;
      cor[o] = byte(rgb[i * 3] * sombra);
      cor[o + 1] = byte(rgb[i * 3 + 1] * sombra);
      cor[o + 2] = byte(rgb[i * 3 + 2] * sombra);
      cor[o + 3] = 255;
      dados[o] = byte(rug[i]);
      dados[o + 1] = byte(ao);
      dados[o + 2] = byte((altura[i] - hMin) / faixa);
      dados[o + 3] = byte(capim[i]);
      const dx = altura[y * lado + volta(x + 1)] - altura[y * lado + volta(x - 1)];
      const dy = altura[yb + x] - altura[ya + x];
      const nx = -dx * forca;
      const ny = -dy * forca;
      const l = Math.hypot(nx, ny, 1);
      normal[o] = byte((nx / l) * 0.5 + 0.5);
      normal[o + 1] = byte((ny / l) * 0.5 + 0.5);
      normal[o + 2] = byte((1 / l) * 0.5 + 0.5);
      normal[o + 3] = 255;
    }
  }
  const texturas = { cor: texturaDados(cor, lado, { cor: true }), dados: texturaDados(dados, lado), normal: texturaDados(normal, lado) };
  for (const t of Object.values(texturas)) t.anisotropy = 16;
  return texturas;
}
