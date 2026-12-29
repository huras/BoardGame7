import * as THREE from "three";
import { inflar, pontoDaSecao, secaoEm } from "./armadura-comum.js";
import { fimDaBarriga, pesosDaPerna, pontoDaBarriga, secoesDaPernaCalca } from "./calca-princesa.js";

const { lerp, smoothstep } = THREE.MathUtils;
const VOLTA = Math.PI * 2;
const EXP = 2.2;

/** Folga entre a pele escondida e a calça. */
const RECUO = 0.016;
const BASE_QUADRIL = 0.83;

/** Altura em que o corpo à mostra começa a se afastar da barriga. */
export const TOPO_QUADRIL_NU = 0.99;
/** Quadril à mostra, sem a calça. */
const QUADRIL_NU = [
  { y: 0.96, rx: 0.14, zf: 0.082, zb: 0.092 },
  { y: 0.92, rx: 0.156, zf: 0.087, zb: 0.104 },
  { y: 0.885, rx: 0.164, zf: 0.088, zb: 0.106 },
  { y: 0.85, rx: 0.165, zf: 0.085, zb: 0.1 },
  { y: 0.82, rx: 0.164, zf: 0.079, zb: 0.094 },
  { y: 0.8, rx: 0.162, zf: 0.072, zb: 0.088 },
];
/** Perna esquerda à mostra, da coxa ao tornozelo. */
const PERNA_NUA = [
  { y: 0.86, cx: 0.088, rx: 0.078, zf: 0.08, zb: 0.098, cz: 0 },
  { y: 0.8, cx: 0.089, rx: 0.077, zf: 0.074, zb: 0.09, cz: -0.001 },
  { y: 0.735, cx: 0.087, rx: 0.078, zf: 0.074, zb: 0.084, cz: -0.002 },
  { y: 0.7, cx: 0.083, rx: 0.077, zf: 0.074, zb: 0.082, cz: -0.004 },
  { y: 0.65, cx: 0.079, rx: 0.071, zf: 0.073, zb: 0.073, cz: -0.007 },
  { y: 0.6, cx: 0.075, rx: 0.064, zf: 0.066, zb: 0.064, cz: -0.01 },
  { y: 0.55, cx: 0.071, rx: 0.057, zf: 0.059, zb: 0.057, cz: -0.014 },
  { y: 0.5, cx: 0.067, rx: 0.051, zf: 0.054, zb: 0.051, cz: -0.018 },
  { y: 0.46, cx: 0.065, rx: 0.047, zf: 0.048, zb: 0.048, cz: -0.021 },
  { y: 0.42, cx: 0.065, rx: 0.047, zf: 0.045, zb: 0.052, cz: -0.024 },
  { y: 0.37, cx: 0.065, rx: 0.048, zf: 0.043, zb: 0.059, cz: -0.028 },
  { y: 0.32, cx: 0.064, rx: 0.045, zf: 0.04, zb: 0.055, cz: -0.031 },
  { y: 0.26, cx: 0.063, rx: 0.038, zf: 0.036, zb: 0.045, cz: -0.035 },
  { y: 0.2, cx: 0.061, rx: 0.031, zf: 0.031, zb: 0.035, cz: -0.039 },
  { y: 0.16, cx: 0.061, rx: 0.028, zf: 0.03, zb: 0.031, cz: -0.042 },
];

/** Seção com passagem arredondada entre os anéis da tabela. */
function secaoLisa(tabela, y, d = 0.012) {
  const a = secaoEm(tabela, y + d);
  const b = secaoEm(tabela, y);
  const c = secaoEm(tabela, y - d);
  const s = { y };
  for (const k of ["rx", "zf", "zb", "cx", "cz"]) s[k] = (a[k] + 2 * b[k] + c[k]) / 4;
  return s;
}

/** Seção do quadril à mostra na altura `y`. */
export const secaoDoQuadrilNu = (y) => secaoLisa(QUADRIL_NU, y);
/** Seção da perna esquerda à mostra na altura `y`. */
export const secaoDaPernaNua = (y) => secaoLisa(PERNA_NUA, y, 0.015);

/** Altura da borda de baixo do quadril à mostra. */
const baseDoQuadrilNu = (ang) => BASE_QUADRIL - 0.03 * Math.max(0, Math.cos(ang)) ** 2 - 0.01 * Math.max(0, -Math.cos(ang));

/**
 * Altura do ponto do tronco no corpo à mostra. A frente da barriga desce muito por baixo da calça;
 * sem ela, as linhas são redistribuídas para o quadril ter espaçamento regular.
 */
export function alturaNua(ang, y) {
  const fim = fimDaBarriga(ang);
  const alvo = Math.max(fim, baseDoQuadrilNu(ang) + 0.05);
  if (y >= TOPO_QUADRIL_NU || alvo === fim) return y;
  return lerp(TOPO_QUADRIL_NU, alvo, (TOPO_QUADRIL_NU - y) / (TOPO_QUADRIL_NU - fim));
}

/** Ponto do quadril à mostra, saindo da barriga. */
export function pontoDoQuadrilNu(ang, y) {
  const p = pontoDaSecao(secaoDoQuadrilNu(y), ang, EXP);
  return pontoDaBarriga(ang, y).lerp(p, 1 - smoothstep(y, 0.9, TOPO_QUADRIL_NU));
}

/**
 * Seções do pé no espaço do tornozelo: ponto da frente/peito do pé (cy, cz),
 * ponto de trás/sola (by, bz) e meia largura.
 */
const PE = [
  { cy: 0.06, cz: 0.029, by: 0.06, bz: -0.029, w: 0.027 },
  { cy: 0.03, cz: 0.027, by: 0.03, bz: -0.027, w: 0.024 },
  { cy: 0.008, cz: 0.026, by: 0.004, bz: -0.027, w: 0.022 },
  { cy: -0.01, cz: 0.029, by: -0.022, bz: -0.032, w: 0.022 },
  { cy: -0.024, cz: 0.036, by: -0.046, bz: -0.042, w: 0.023 },
  { cy: -0.035, cz: 0.045, by: -0.068, bz: -0.046, w: 0.024 },
  { cy: -0.044, cz: 0.055, by: -0.084, bz: -0.036, w: 0.025 },
  { cy: -0.051, cz: 0.065, by: -0.089, bz: -0.01, w: 0.026 },
  { cy: -0.057, cz: 0.075, by: -0.089, bz: 0.02, w: 0.028 },
  { cy: -0.062, cz: 0.085, by: -0.089, bz: 0.05, w: 0.03 },
  { cy: -0.066, cz: 0.094, by: -0.089, bz: 0.076, w: 0.032 },
  { cy: -0.069, cz: 0.102, by: -0.088, bz: 0.102, w: 0.032 },
];
const CHAO = -0.088;

/** Dedos do pé, do dedão para fora: fatias da largura, comprimento e raio. */
const DEDOS_PE = [
  { fatias: 9, comprimento: 0.04, raio: 0.0092 },
  { fatias: 6, comprimento: 0.037, raio: 0.0064 },
  { fatias: 6, comprimento: 0.032, raio: 0.0062 },
  { fatias: 6, comprimento: 0.026, raio: 0.006 },
  { fatias: 5, comprimento: 0.02, raio: 0.0054 },
];

function secaoPe(t) {
  const f = t * (PE.length - 1);
  const i = Math.min(PE.length - 2, Math.floor(f));
  const u = f - i;
  const a = PE[Math.max(0, i - 1)];
  const b = PE[i];
  const c = PE[i + 1];
  const d = PE[Math.min(PE.length - 1, i + 2)];
  const s = {};
  for (const k of Object.keys(b)) {
    s[k] = 0.5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u * u * u);
  }
  return s;
}

function pontoPe(s, ang, achatar, ladoCorpo) {
  let x = Math.sin(ang) * s.w;
  let h = Math.cos(ang);
  if (achatar > 0) {
    /* A ponta do pé vira uma faixa achatada, pronta para se dividir nos dedos. */
    const q = (((ang / VOLTA) % 1) + 1) % 1;
    const lado = q < 0.5 ? q * 2 : (1 - q) * 2;
    const sinal = q < 0.5 ? 1 : -1;
    const u = lado <= 0.5 ? lado * 2 : (1 - lado) * 2;
    const face = lado <= 0.5 ? 1 : -1;
    x = lerp(x, sinal * u * s.w, achatar);
    /* Mais alto do lado do dedão. */
    const altura = lerp(1, 0.7, (sinal * ladoCorpo * u + 1) / 2);
    const borda = Math.sqrt(Math.max(0, 1 - u ** 6));
    const ha = -1 + altura * (1 + face * borda);
    h = lerp(h, ha, achatar);
  }
  const t = (h + 1) / 2;
  const y = lerp(s.by, s.cy, t);
  const z = lerp(s.bz, s.cz, t);
  /* Sola reta no chão. */
  const sola = y < CHAO + 0.004 ? CHAO + 0.004 * Math.exp((y - CHAO - 0.004) / 0.004) : y;
  return new THREE.Vector3(x, sola, z);
}

function misturar(a, b, t) {
  return [...a.map(([o, w]) => [o, w * (1 - t)]), ...b.map(([o, w]) => [o, w * t])];
}

/**
 * Continua o corpo pelo quadril e pelas duas pernas até os dedos dos pés.
 * A parte coberta fica por dentro da calça e usa os mesmos pesos dela.
 */
export function montarPernas(malha, cintura, canela, articulacoes, paraModelo) {
  const lados = cintura.length;
  const metade = lados / 2;

  /* Posições do corpo à mostra, para quando a calça é tirada. */
  const nu = malha.nu;
  const nuDe = (v) => nu.get(v) ?? malha.pontos[v];
  let anterior = cintura;
  const faixas = 8;
  for (let i = 1; i <= faixas; i += 1) {
    const t = i / faixas;
    const anel = cintura.map((v, k) => {
      const ang = (k / lados) * VOLTA;
      const inicio = malha.pontos[v];
      const base = BASE_QUADRIL - 0.02 * Math.abs(Math.cos(ang));
      const y = lerp(inicio.y, base, t);
      const p = pontoDaBarriga(ang, y);
      const recuo = 1 - 0.12 * smoothstep(t, 0, 1);
      p.x *= recuo;
      p.z *= recuo;
      const id = malha.vertice(p, pesosDaPerna(p, Math.abs(p.x) < 1e-6 ? 0 : Math.sign(p.x)));
      const yNu = lerp(nuDe(v).y, baseDoQuadrilNu(ang), t);
      nu.set(id, pontoDoQuadrilNu(ang, yNu));
      return id;
    });
    malha.ligar(anterior, anel);
    anterior = anel;
  }

  const frente = malha.pontos[anterior[0]];
  const tras = malha.pontos[anterior[metade]];
  const frenteNu = nuDe(anterior[0]);
  const trasNu = nuDe(anterior[metade]);
  const costura = [];
  for (let i = 1; i < metade; i += 1) {
    const u = i / metade;
    const p = tras.clone().lerp(frente, u);
    p.x = 0;
    p.y -= 0.025 * Math.sin(u * Math.PI) ** 0.8;
    const id = malha.vertice(p, pesosDaPerna(p, 0));
    const q = trasNu.clone().lerp(frenteNu, u);
    q.x = 0;
    q.y -= 0.03 * Math.sin(u * Math.PI) ** 0.8;
    nu.set(id, q);
    costura.push(id);
  }
  const aberturas = {
    1: [...anterior.slice(0, metade + 1), ...costura],
    [-1]: [...anterior.slice(metade), anterior[0], ...[...costura].reverse()],
  };

  const secoes = secoesDaPernaCalca(canela);
  const moveis = new Map();
  for (const lado of [1, -1]) montarPerna(malha, aberturas[lado], lado, secoes, articulacoes, paraModelo, moveis);
  return moveis;
}

function montarPerna(malha, abertura, lado, secoes, articulacoes, paraModelo, moveis) {
  const l = lado > 0 ? "Left" : "Right";
  const lados = abertura.length;
  const inicio = lado > 0 ? 0 : Math.PI;
  const angulo = (k) => inicio + (k / lados) * VOLTA;
  const pe = articulacoes[`${l}Foot`];
  const dedos = `${l}ToeBase`;
  const matrizPe = paraModelo(pe);
  const noPe = (p) => p.applyMatrix4(matrizPe);

  const anelPerna = (s) => {
    const secao = { ...inflar(s, -RECUO), cx: s.cx * lado };
    return Array.from({ length: lados }, (_, k) => pontoDaSecao(secao, angulo(k), EXP));
  };

  /* No alto da coxa, os pontos da frente ficam mais para dentro, alinhados com a virilha. */
  const anguloNu = (k, y) => {
    const a = angulo(k);
    const frente = Math.max(0, Math.cos(a)) ** 2;
    return a - lado * 0.55 * frente * smoothstep(y, 0.62, 0.76);
  };
  const pontoNu = (k, y) => {
    const s = secaoLisa(PERNA_NUA, y, 0.015);
    return pontoDaSecao({ ...s, cx: s.cx * lado }, anguloNu(k, y), EXP);
  };
  const anelNu = (y) => Array.from({ length: lados }, (_, k) => pontoNu(k, y));

  let anterior = abertura;
  const seguir = (pontos, pesar, nus) => {
    const anel = pontos.map((p, k) => {
      const v = malha.vertice(p, pesar(p));
      malha.nu.set(v, nus[k]);
      return v;
    });
    malha.ligar(anterior, anel);
    anterior = anel;
  };
  const pesoPerna = (p) => pesosDaPerna(p, lado);

  const primeiro = anelPerna(secoes[0]);
  const primeiroNu = anelNu(secoes[0].y);
  const desvioNu = abertura.map((v, k) => {
    const de = malha.nu.get(v);
    return de.clone().sub(pontoNu(k, de.y));
  });
  /* O contorno do quadril some aos poucos pela coxa, para não marcar uma dobra. */
  const comDesvio = (coxa, k) => {
    const de = malha.nu.get(abertura[k]);
    const queda = de.y - coxa.y;
    const y = coxa.y;
    const u = THREE.MathUtils.clamp(queda / (de.y - primeiroNu[k].y), 0, 1);
    const direto = de.clone().lerp(primeiroNu[k], u);
    if (y < primeiroNu[k].y) direto.copy(coxa);
    coxa.addScaledVector(desvioNu[k], 1 - smoothstep(queda, 0, 0.14));
    const fora = smoothstep(Math.sin(angulo(k)) * lado, 0.2, 0.9);
    return direto.lerp(coxa, fora);
  };
  for (const t of [0.2, 0.4, 0.6, 0.8]) {
    seguir(
      abertura.map((v, k) => malha.pontos[v].clone().lerp(primeiro[k], t)),
      pesoPerna,
      abertura.map((v, k) => {
        return comDesvio(pontoNu(k, lerp(malha.nu.get(v).y, primeiroNu[k].y, t)), k);
      }),
    );
  }
  secoes.forEach((s, i) => {
    const joelho = s.y > 0.4 && s.y < 0.56;
    if (s.y >= 0.15 && (joelho || s.y >= 0.56 || i % 2 === 0 || s.y === 0.16)) seguir(anelPerna(s), pesoPerna, anelNu(s.y).map(comDesvio));
  });

  /* Do fim da canela o tubo curva para a frente e vira o pé. */
  const fimCanela = anterior.map((v) => malha.pontos[v]);
  const fimNu = anterior.map((v) => malha.nu.get(v));
  const pesoPe = (local) => {
    const tornozelo = smoothstep(-local.y, -0.04, 0.03);
    const ponta = smoothstep(local.z, 0.07, 0.11);
    return misturar([[`${l}Leg`, 1 - tornozelo], [pe.name, tornozelo]], [[dedos, 1]], ponta * tornozelo);
  };
  const passos = 32;
  for (let i = 0; i <= passos; i += 1) {
    const t = i / passos;
    const s = secaoPe(t);
    const achatar = smoothstep(t, 0.7, 1);
    const anel = Array.from({ length: lados }, (_, k) => {
      const local = pontoPe(s, angulo(k), achatar, lado);
      const w = pesoPe(local);
      const p = noPe(local);
      const junta = smoothstep(t, 0, 0.12);
      const q = junta < 1 ? p.clone().lerp(fimNu[k].clone().setY(p.y), 1 - junta) : null;
      if (junta < 1) p.lerp(fimCanela[k].clone().setY(p.y), 1 - junta);
      const v = malha.vertice(p, w);
      if (q) malha.nu.set(v, q);
      return v;
    });
    malha.ligar(anterior, anel);
    anterior = anel;
    if (t > 0.8) for (const v of anel) moveis.set(v, smoothstep(t, 0.8, 1));
  }

  montarDedosPe(malha, anterior, lado, dedos, pe.name, matrizPe, moveis);
}

function montarDedosPe(malha, ponta, lado, dedos, pe, matrizPe, moveis) {
  const noPe = (p) => p.applyMatrix4(matrizPe);
  const inversa = matrizPe.clone().invert();
  const lados = ponta.length;
  const quarto = lados / 4;
  const metade = lados / 2;
  /* Percorre a ponta do pé de -X a +X pela face de cima e pela de baixo. */
  const desloc = lado > 0 ? 0 : metade;
  const em = (k) => ponta[(k - desloc + lados) % lados];
  const cima = (i) => em((3 * quarto + i) % lados);
  const baixo = (i) => em((3 * quarto - i + lados) % lados);

  const ordem = lado > 0 ? DEDOS_PE : [...DEDOS_PE].reverse();
  const cortes = [0];
  for (const d of ordem) cortes.push(cortes[cortes.length - 1] + d.fatias);
  const fim = PE[PE.length - 1];
  const peso = [[dedos, 0.85], [pe, 0.15]];
  const divisorias = cortes.slice(1, -1).map((i) => {
    const a = malha.pontos[cima(i)].clone().applyMatrix4(inversa);
    const b = malha.pontos[baixo(i)].clone().applyMatrix4(inversa);
    return [1 / 3, 2 / 3].map((t) => {
      const p = a.clone().lerp(b, t);
      p.z += 0.003;
      const v = malha.vertice(noPe(p), peso);
      moveis.set(v, 1);
      return v;
    });
  });

  ordem.forEach((d, n) => {
    const i0 = cortes[n];
    const i1 = cortes[n + 1];
    const ultimo = n === ordem.length - 1;
    const abertura = [];
    for (let i = i0; i <= i1; i += 1) abertura.push(cima(i));
    if (!ultimo) abertura.push(...divisorias[n]);
    for (let i = ultimo ? i1 - 1 : i1; i >= (n > 0 ? i0 : i0 + 1); i -= 1) abertura.push(baixo(i));
    if (n > 0) abertura.push(...[...divisorias[n - 1]].reverse());

    const m = abertura.length;
    const locais = abertura.map((v) => malha.pontos[v].clone().applyMatrix4(inversa));
    const caixa = new THREE.Box3().setFromPoints(locais);
    const centro = caixa.getCenter(new THREE.Vector3());
    const meia = caixa.getSize(new THREE.Vector3()).multiplyScalar(0.5);
    /* Cada ponto da abertura segue o mesmo sentido em volta do dedo. */
    const angulos = locais.map((p) => Math.atan2((p.x - centro.x) / meia.x, (p.y - centro.y) / meia.y));
    const rx = Math.min(d.raio, meia.x * 0.98);
    const ry = Math.min(d.raio * 0.95, meia.y);
    const cy = CHAO + ry;
    let anterior = abertura;
    const passos = 10;
    for (let j = 1; j <= passos; j += 1) {
      const u = j / passos;
      const r = lerp(1, 0.88, u) * (u > 0.65 ? Math.sqrt(Math.max(0.04, 1 - ((u - 0.65) / 0.37) ** 2)) : 1);
      const z = fim.cz + d.comprimento * u;
      const anel = angulos.map((a0, k) => {
        const alvo = angulos[0] + (k / m) * VOLTA;
        const dif = Math.atan2(Math.sin(a0 - alvo), Math.cos(a0 - alvo));
        const a = alvo + dif * (1 - smoothstep(u, 0, 0.5));
        const p = new THREE.Vector3(centro.x + Math.sin(a) * rx * r, cy + Math.cos(a) * ry * r, z);
        p.lerp(locais[k], 1 - smoothstep(u, 0, 0.5));
        p.y = Math.max(CHAO + 0.0005, p.y);
        return malha.vertice(noPe(p), [[dedos, 1]]);
      });
      malha.ligar(anterior, anel);
      anterior = anel;
      if (u < 0.6) for (const v of anel) moveis.set(v, 1 - smoothstep(u, 0, 0.6));
    }
    malha.tampar(anterior, false);
  });
}
