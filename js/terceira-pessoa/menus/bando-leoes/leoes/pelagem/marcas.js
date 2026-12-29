import { O, REGIAO, ROSTO, VARIANTES } from "../escultura/anatomia.js";

const suave = (a, b, v) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Distância aproximada à abertura da boca e ao nariz, no espaço da cabeça. */
function semPelo(hx, hy, hz) {
  const ax = Math.abs(hx);
  const olho = Math.hypot((ax - ROSTO.olho[0]) / 0.032, (hy - ROSTO.olho[1]) / 0.024, Math.min(0, hz + 0.01) / 0.02);
  const nariz = Math.hypot(ax / 0.036, (hy - ROSTO.nariz[1]) / 0.02, Math.min(0, hz - 0.07) / 0.02);
  const boca = Math.hypot(ax / 0.046, (hy - ROSTO.boca + 0.006) / 0.018, Math.min(0, hz + 0.02) / 0.02);
  return Math.min(suave(0.6, 1.3, olho), suave(0.7, 1.2, nariz), suave(0.6, 1.3, boca));
}

/**
 * Atributos por vértice da pelagem.
 * pelo: comprimento (m), oclusão, peso da cabeça, peso da mandíbula
 * fluxo: direção em que o pelo deita, no espaço de repouso
 * zona: orelha, tufo da cauda
 */
export function atributosPelagem(dados) {
  const V = VARIANTES[dados.nome];
  const s = V.escalaCabeca;
  const n = dados.posicao.length / 3;
  const pelo = new Float32Array(n * 4);
  const fluxo = new Float32Array(n * 3);
  const zona = new Float32Array(n * 2);
  for (let i = 0; i < n; i += 1) {
    const x = dados.posicao[i * 3], y = dados.posicao[i * 3 + 1], z = dados.posicao[i * 3 + 2];
    const nx = dados.normal[i * 3], ny = dados.normal[i * 3 + 1], nz = dados.normal[i * 3 + 2];
    let wCab = 0, wMand = 0, wOrelha = 0;
    for (let q = 0; q < 4; q += 1) {
      const b = dados.ossos[i * 4 + q], w = dados.pesos[i * 4 + q];
      if (b === O.mandibula) wMand += w;
      if (b === O.orelhaE || b === O.orelhaD) wOrelha += w;
      if (b >= O.cabeca && b <= O.orelhaD) wCab += w;
    }
    const hx = x / (s * V.largura), hy = (y - V.cabeca[1]) / s, hz = (z - V.cabeca[2]) / s;
    const r = dados.regioes[i];

    let comp = 0.012;
    if (r === REGIAO.perna) comp = 0.006 + 0.006 * suave(0.2, 0.6, y);
    if (r === REGIAO.pata) comp = 0.006;
    if (r === REGIAO.pescoco) comp = 0.018;
    if (r === REGIAO.tronco) comp = 0.011 + 0.008 * suave(0.0, -0.7, ny) + 0.007 * suave(-0.05, 0.15, z);
    if (r === REGIAO.cauda) comp = 0.012;
    // Rosto curto, bochechas e queixo mais cheios.
    const rosto = suave(-0.06, 0.03, hz) * suave(0.11, 0.07, Math.abs(hx));
    let compCab = 0.012 - 0.009 * rosto;
    compCab += 0.008 * wMand * suave(-0.165, -0.19, hy);
    if (wOrelha > 0.5) compCab = 0.004;
    comp = comp + (compCab - comp) * wCab;
    if (wCab > 0.3) comp *= semPelo(hx, hy, hz);

    const tufo = r === REGIAO.cauda ? suave(-1.5, -1.55, z) : 0;
    comp += tufo * 0.02;

    pelo.set([comp, dados.oclusao[i], wCab, wMand], i * 4);
    zona[i * 2] = wOrelha;
    zona[i * 2 + 1] = tufo;

    // Fluxo: do nariz para trás na cabeça, para trás e para baixo no corpo.
    let fx = 0, fy = -0.6, fz = -1;
    if (y < 0.5 && r !== REGIAO.cauda) { fy = -1; fz = -0.25; }
    const lado = Math.sign(hx) || 1;
    const cx = lado * (0.5 + Math.abs(hx) * 8), cy = hy * 6 - 0.1, cz = -1;
    fx += (cx - fx) * wCab;
    fy += (cy - fy) * wCab;
    fz += (cz - fz) * wCab;
    const d = fx * nx + fy * ny + fz * nz;
    fx -= nx * d; fy -= ny * d; fz -= nz * d;
    const l = Math.hypot(fx, fy, fz) || 1;
    fluxo.set([fx / l, fy / l, fz / l], i * 3);
  }
  return { pelo, fluxo, zona };
}

const f = (v) => v.toFixed(4);

/** Marcas da pelagem avaliadas no espaço de repouso. */
export const GLSL_MARCAS = /* glsl */ `
  uniform sampler2D tRuido;
  uniform vec3 uCabeca, uEscalaCabeca, uTom;
  uniform vec3 uPelo, uPeloEscuro, uPeloClaro, uMarca, uNariz, uBoca, uJuba;
  uniform float uMacho, uSemente;

  float elipse(vec2 p, vec2 c, vec2 r, float borda) {
    return 1.0 - smoothstep(1.0 - borda, 1.0 + borda, length((p - c) / r));
  }
  float traco(vec2 p, vec2 a, vec2 b, float r0, float r1) {
    vec2 pa = p - a, ba = b - a;
    float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
    float r = mix(r0, r1, h);
    return 1.0 - smoothstep(r * 0.4, r, length(pa - ba * h));
  }
  vec2 gira(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }

  // Devolve o albedo; em 'pele' sai quanto do ponto é pele nua (nariz, lábios, boca).
  vec3 corPelagem(vec3 p, vec3 n, vec4 pelo, vec2 zona, out float pele, out float umido) {
    pele = 0.0; umido = 0.0;
    vec4 r1 = texture2D(tRuido, p.zy * 1.3 + p.x * 0.7 + uSemente);
    vec4 r2 = texture2D(tRuido, vec2(p.x + p.z, p.y) * 4.1 + uSemente);
    float ruido = r1.g * 0.6 + r2.b * 0.4;

    // Corpo
    vec3 c = mix(uPelo, uPeloEscuro, smoothstep(0.2, 1.0, n.y) * 0.55 + (r1.r - 0.5) * 0.5);
    float ventre = (1.0 - smoothstep(-0.7, -0.1, n.y)) * smoothstep(0.35, 0.5, p.y);
    float peito = smoothstep(-0.02, 0.2, p.z + (ruido - 0.5) * 0.12) * (1.0 - smoothstep(0.0, 0.15, abs(p.x) + (ruido - 0.5) * 0.06)) * smoothstep(0.35, 0.6, p.y);
    float dentroPerna = smoothstep(0.2, 0.8, -n.x * sign(p.x)) * (1.0 - smoothstep(0.4, 0.6, p.y)) * 0.6;
    c = mix(c, uPeloClaro, clamp(max(max(ventre, peito * 0.6), dentroPerna), 0.0, 1.0));
    // Pintas apagadas nas pernas e no ventre
    vec2 gp = vec2(p.z + p.x * 0.5, p.y) * 22.0;
    vec2 cel = floor(gp);
    float hs = fract(sin(dot(cel, vec2(12.9898, 78.233)) + uSemente) * 43758.5453);
    float pinta = (1.0 - smoothstep(0.15, 0.35, length(fract(gp) - 0.5 - (hs - 0.5) * 0.3))) * step(0.45, hs);
    c = mix(c, uPeloEscuro * 0.8, pinta * 0.18 * (1.0 - smoothstep(0.45, 0.7, p.y)) * (1.0 - uMacho));
    c = mix(c, uMarca * 1.5, zona.y);
    // Sob a juba o pelo escurece.
    float sobJuba = uMacho * smoothstep(-0.42, -0.25, p.z) * smoothstep(0.35, 0.5, p.y);
    c = mix(c, uJuba, sobJuba);

    if (pelo.z > 0.01) {
      vec3 h = (p - uCabeca) / uEscalaCabeca;
      vec2 q = vec2(abs(h.x), h.y);
      vec2 qn = q + (vec2(r2.r, r2.g) - 0.5) * 0.012;
      float frente = smoothstep(-0.09, -0.03, h.z);
      vec3 k = mix(uPelo, uPeloEscuro, 0.25 + (r1.g - 0.5) * 0.6);

      // Linha central da testa e marcas acima dos olhos
      float testa = traco(qn, vec2(0.0, 0.11), vec2(0.0, 0.01), 0.022, 0.008) * 0.22;
      testa = max(testa, traco(qn, vec2(0.03, 0.058), vec2(0.035, 0.036), 0.012, 0.008) * 0.22);
      testa = max(testa, traco(qn, vec2(0.06, 0.07), vec2(0.075, 0.045), 0.01, 0.007) * 0.25);
      k = mix(k, uPeloEscuro * 0.55, testa * frente);
      // Cana do nariz mais escura
      k = mix(k, uPeloEscuro * 0.75, elipse(qn, vec2(0.0, -0.06), vec2(0.03, 0.035), 0.5) * 0.6 * frente);

      // Áreas claras: sob os olhos, focinho, queixo
      vec2 oe = gira(q - vec2(${f(ROSTO.olho[0])}, ${f(ROSTO.olho[1])}), -${f(ROSTO.inclinacaoOlho)});
      float claro = elipse(oe, vec2(0.002, -0.012), vec2(0.025, 0.015), 0.4);
      claro = max(claro, elipse(oe, vec2(-0.004, 0.016), vec2(0.016, 0.008), 0.5) * 0.5);
      claro = max(claro, elipse(qn, vec2(0.016, -0.126), vec2(0.04, 0.022), 0.55) * 0.85);
      claro = max(claro, elipse(qn, vec2(0.0, -0.08), vec2(0.028, 0.008), 0.7) * 0.35);
      claro = max(claro, elipse(qn, vec2(0.085, -0.1), vec2(0.03, 0.05), 0.6) * 0.35);
      claro *= frente;
      claro = max(claro, smoothstep(0.3, 0.8, pelo.w) * smoothstep(-0.1, -0.02, h.z));
      k = mix(k, uPeloClaro, claro);

      // Contorno escuro dos olhos e lágrima
      float escuro = elipse(oe, vec2(0.0, 0.001), vec2(0.022, 0.0145), 0.3) * 0.9;
      escuro = max(escuro, traco(oe, vec2(0.014, 0.002), vec2(0.026, 0.003), 0.005, 0.002) * 0.8);
      escuro = max(escuro, traco(q, vec2(0.037, -0.006), vec2(0.032, -0.03), 0.007, 0.004) * 0.6);
      // Pontos dos bigodes
      vec2 bq = vec2(q.x + max(0.0, 0.08 - h.z) * 0.6, h.y + 0.118 + q.x * 0.12);
      vec2 bg = bq / vec2(0.0085, 0.0075);
      bg.x += mod(floor(bg.y), 2.0) * 0.5;
      float ponto = 1.0 - smoothstep(0.12, 0.3, length(fract(bg) - 0.5));
      ponto *= smoothstep(0.016, 0.024, bq.x) * (1.0 - smoothstep(0.05, 0.065, bq.x)) * (1.0 - smoothstep(0.008, 0.012, abs(bq.y)));
      escuro = max(escuro, ponto * 0.45);
      k = mix(k, uMarca, escuro * frente);

      // Orelhas: dorso escuro, interior claro
      vec3 eixoO = normalize(vec3(0.3 * sign(h.x), 0.0, 0.95));
      float dorso = (1.0 - smoothstep(-0.6, -0.1, dot(n, eixoO)));
      float miolo = elipse(q, vec2(0.098, 0.07), vec2(0.026, 0.026), 0.5);
      vec3 orelha = mix(mix(uPelo, mix(uPeloEscuro * 0.6, uPeloClaro, 0.35 + r2.g * 0.4), miolo), uMarca * 2.5, dorso);
      k = mix(k, orelha, smoothstep(0.3, 0.8, zona.x));
      k = mix(k, uJuba, uMacho * (1.0 - smoothstep(-0.1, -0.03, h.z - abs(h.x) * 0.25 + (ruido - 0.5) * 0.03)) * (1.0 - zona.x));

      // Nariz em triângulo
      float ny = h.y - ${f(ROSTO.nariz[1])};
      float largN = mix(0.008, 0.027, smoothstep(-0.016, 0.01, ny));
      float nariz = (1.0 - smoothstep(largN - 0.002, largN + 0.001, q.x)) * (1.0 - smoothstep(0.01, 0.013, ny + q.x * q.x * 8.0)) * smoothstep(-0.024, -0.02, ny);
      nariz *= smoothstep(0.06, 0.075, h.z);
      float narina = elipse(gira(vec2(q.x - 0.016, ny + 0.004), 0.5), vec2(0.0), vec2(0.009, 0.0035), 0.3);
      float bordaN = smoothstep(largN - 0.012, largN - 0.002, q.x) + (1.0 - smoothstep(-0.014, -0.004, ny));
      vec3 corN = mix(uNariz, uMarca, clamp(max(bordaN, narina), 0.0, 1.0));
      float filtro = traco(q, vec2(0.0, ${f(ROSTO.nariz[1] - 0.015)}), vec2(0.0, ${f(ROSTO.boca)}), 0.003, 0.0025) * frente * 0.55;

      // Lábios e interior da boca
      float by = h.y - ${f(ROSTO.boca - 0.005)};
      float naBoca = smoothstep(0.0, 0.03, h.z) * (1.0 - smoothstep(0.036, 0.05, q.x));
      float labio = (1.0 - smoothstep(0.007, by < 0.0 ? 0.016 : 0.013, abs(by) + q.x * q.x * 3.0 + (r2.b - 0.5) * 0.004)) * naBoca;
      labio = max(labio, traco(q, vec2(0.03, ${f(ROSTO.boca - 0.006)}), vec2(0.044, ${f(ROSTO.boca - 0.018)}), 0.008, 0.005) * naBoca * 0.5);
      float interior = (1.0 - smoothstep(0.026, 0.034, q.x)) * (1.0 - smoothstep(0.012, 0.017, abs(by))) * smoothstep(-0.05, -0.03, h.z) * (1.0 - smoothstep(0.05, 0.07, h.z));

      k = mix(k, uMarca, max(filtro, labio));
      k = mix(k, uBoca, interior);
      k = mix(k, corN, nariz);
      pele = max(max(nariz, labio), interior) * pelo.z;
      umido = max(nariz * 0.7, interior);
      c = mix(c, k, smoothstep(0.2, 0.8, pelo.z));
    }
    return c * uTom * (0.85 + r2.r * 0.3);
  }
`;
