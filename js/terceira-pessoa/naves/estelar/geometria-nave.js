import * as THREE from "three";

/**
 * Construtores de geometria da nave (puros: só BufferGeometry, sem material nem cena).
 *
 * Espaço da nave: +Z é o nariz, +Y é cima, +X é a esquerda de quem pilota; y = 0 é o chão sob o trem.
 * UVs em metros (u ao longo, v em volta): a textura de painéis repete com a mesma densidade em
 * qualquer peça, sem esticar.
 */

/**
 * @typedef {{ z: number, y: number, largura: number, cima: number, baixo: number, expoente?: number }} Secao
 *   largura/cima/baixo: meias-medidas a partir do centro (x, y) da seção; expoente: 2 elipse, >2 mais quadrada
 */

/** Catmull-Rom 1D entre p1 e p2 (pontas repetidas: sem ultrapassar nas extremidades). */
function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
}

/** Seções intermediárias suaves: `porTrecho` anéis entre cada par de seções dadas. */
export function densificarSecoes(secoes, porTrecho) {
  const chaves = ["z", "y", "largura", "cima", "baixo", "expoente"];
  const saida = [];
  for (let i = 0; i < secoes.length - 1; i += 1) {
    const s0 = secoes[Math.max(0, i - 1)];
    const s1 = secoes[i];
    const s2 = secoes[i + 1];
    const s3 = secoes[Math.min(secoes.length - 1, i + 2)];
    for (let k = 0; k < porTrecho; k += 1) {
      const t = k / porTrecho;
      const s = {};
      for (const c of chaves) {
        const v = (x) => x[c] ?? 2.6;
        s[c] = catmull(v(s0), v(s1), v(s2), v(s3), t);
      }
      // Meias-medidas nunca negativas (o Catmull-Rom pode passar de leve perto do nariz).
      for (const c of ["largura", "cima", "baixo"]) s[c] = Math.max(0.005, s[c]);
      saida.push(s);
    }
  }
  saida.push({ expoente: 2.6, ...secoes[secoes.length - 1] });
  return saida;
}

/** Ponto do anel de uma seção no ângulo `a` (0 = lado +X, π/2 = topo), superelipse. */
function pontoSecao(s, a, saida) {
  const n = s.expoente ?? 2.6;
  const c = Math.cos(a);
  const sn = Math.sin(a);
  const e = 2 / n;
  saida.x = Math.sign(c) * Math.abs(c) ** e * s.largura;
  saida.y = s.y + Math.sign(sn) * Math.abs(sn) ** e * (sn >= 0 ? s.cima : s.baixo);
  saida.z = s.z;
  return saida;
}

/**
 * Casco por loft: anéis de superelipse ao longo de Z (seções em ordem crescente de z), fechado nas
 * duas pontas por leque. Normais suavizadas inclusive na costura do anel.
 * @param {Secao[]} secoes
 * @param {{ lados?: number, porTrecho?: number }} [opcoes]
 */
export function loftSecoes(secoes, { lados = 48, porTrecho = 6 } = {}) {
  const aneis = densificarSecoes(secoes, porTrecho);
  const porAnel = lados + 1;
  const posicoes = [];
  const uvs = [];
  const indices = [];
  const p = { x: 0, y: 0, z: 0 };
  let comprimento = 0;
  for (let r = 0; r < aneis.length; r += 1) {
    const s = aneis[r];
    if (r > 0) comprimento += Math.abs(s.z - aneis[r - 1].z);
    let perimetro = 0;
    let ax = 0;
    let ay = 0;
    for (let k = 0; k <= lados; k += 1) {
      pontoSecao(s, (k / lados) * Math.PI * 2, p);
      if (k > 0) perimetro += Math.hypot(p.x - ax, p.y - ay);
      ax = p.x;
      ay = p.y;
      posicoes.push(p.x, p.y, p.z);
      uvs.push(comprimento, perimetro);
    }
  }
  for (let r = 0; r < aneis.length - 1; r += 1) {
    for (let k = 0; k < lados; k += 1) {
      const a = r * porAnel + k;
      const b = a + porAnel;
      // Seções crescem em z: esta ordem deixa as faces viradas para fora.
      indices.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  // Tampas: centro de cada ponta ligado ao anel.
  for (const [r, virar] of [[0, true], [aneis.length - 1, false]]) {
    const s = aneis[r];
    const centro = posicoes.length / 3;
    posicoes.push(0, s.y + (s.cima - s.baixo) / 2, s.z);
    uvs.push(r === 0 ? 0 : comprimento, 0);
    for (let k = 0; k < lados; k += 1) {
      const a = r * porAnel + k;
      if (virar) indices.push(centro, a + 1, a);
      else indices.push(centro, a, a + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(posicoes, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  costurarNormais(geo, aneis.length, porAnel);
  return geo;
}

/** A primeira e a última coluna do anel são o mesmo ponto: média das normais (sem vinco na costura). */
function costurarNormais(geo, nAneis, porAnel) {
  const n = geo.attributes.normal;
  const v = new THREE.Vector3();
  for (let r = 0; r < nAneis; r += 1) {
    const a = r * porAnel;
    const b = a + porAnel - 1;
    v.set(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize();
    n.setXYZ(a, v.x, v.y, v.z);
    n.setXYZ(b, v.x, v.y, v.z);
  }
  n.needsUpdate = true;
}

/** Torno em volta de Z: perfil [raio, z] em ordem crescente de z, UVs em metros. */
function tornoZ(perfil, lados) {
  const pontos = perfil.map(([r, z]) => new THREE.Vector2(Math.max(0, r), z));
  const geo = new THREE.LatheGeometry(pontos, lados);
  // O torno gira em Y; deitar em X leva +Y para +Z (nariz).
  geo.rotateX(Math.PI / 2);
  const uv = geo.attributes.uv;
  let acumulado = 0;
  const comprimentos = [0];
  for (let i = 1; i < pontos.length; i += 1) {
    acumulado += pontos[i].distanceTo(pontos[i - 1]);
    comprimentos.push(acumulado);
  }
  const rMedio = perfil.reduce((s, [r]) => s + r, 0) / perfil.length;
  for (let i = 0; i < uv.count; i += 1) {
    const j = i % pontos.length;
    const k = Math.floor(i / pontos.length);
    uv.setXY(i, comprimentos[j], (k / lados) * Math.PI * 2 * rMedio);
  }
  uv.needsUpdate = true;
  return geo;
}

/**
 * Nacela de motor: casca externa (lábio da entrada, corpo, afunilamento e anel do bocal), o interior
 * escuro da entrada, o disco de brilho com o cubo e as pás da turbina, e o bocal interno.
 * Frente em +Z, centrada no eixo (0, 0), de z = 0 (traseira) a z = comprimento.
 * @param {{ raio: number, comprimento: number, lados?: number, pas?: number }} p
 */
export function nacela({ raio, comprimento, lados = 40, pas = 14 }) {
  const L = comprimento;
  const R = raio;
  const casca = tornoZ(
    [
      [R * 0.78, 0],
      [R * 0.84, 0.05],
      [R * 0.9, L * 0.06],
      [R * 0.97, L * 0.18],
      [R * 1.0, L * 0.4],
      [R * 1.0, L * 0.8],
      [R * 0.98, L * 0.93],
      [R * 0.94, L * 0.985],
      [R * 0.86, L],
      [R * 0.8, L - 0.03],
    ],
    lados,
  );
  const interno = tornoZ(
    [
      [R * 0.62, L - 0.75],
      [R * 0.74, L - 0.25],
      [R * 0.8, L - 0.03],
    ],
    lados,
  );
  // Disco da turbina (fundo da entrada) e cubo cônico.
  const disco = new THREE.CircleGeometry(R * 0.66, lados);
  disco.translate(0, 0, L - 0.72);
  const cubo = new THREE.ConeGeometry(R * 0.22, R * 0.42, 20);
  cubo.rotateX(Math.PI / 2);
  cubo.translate(0, 0, L - 0.5);
  // Pás: lâminas finas torcidas em volta do cubo.
  const geosPas = [];
  for (let i = 0; i < pas; i += 1) {
    const pa = new THREE.BoxGeometry(0.05, R * 0.44, 0.16);
    pa.rotateY(0.6);
    pa.translate(0, R * 0.42, 0);
    pa.rotateZ((i / pas) * Math.PI * 2);
    pa.translate(0, 0, L - 0.6);
    geosPas.push(pa);
  }
  const anelBrilho = new THREE.RingGeometry(R * 0.66, R * 0.79, lados);
  anelBrilho.translate(0, 0, L - 0.04);
  const bocal = tornoZ(
    [
      [R * 0.22, 0.32],
      [R * 0.5, 0.18],
      [R * 0.7, 0.02],
    ],
    lados,
  );
  return { casca, interno, disco, cubo, pas: geosPas, anelBrilho, bocal };
}

/**
 * Asa enflechada extrudada com chanfro: raiz em x = 0, ponta em x = envergadura (sinal = lado).
 * `enflechamento` > 0 leva a ponta para trás (−Z), < 0 para a frente. A borda de ataque laranja
 * é uma faixa separada, um pouco mais grossa, sobre a frente da asa.
 * @param {{ raiz: number, ponta: number, envergadura: number, enflechamento: number, espessura: number, borda?: number }} p
 *   raiz/ponta: cordas (m); a raiz vai de z = 0 a z = −raiz
 */
export function asa({ raiz, ponta, envergadura, enflechamento, espessura, borda = 0.22 }) {
  const lado = Math.sign(envergadura) || 1;
  const e = Math.abs(envergadura);
  const contorno = [
    [0, 0],
    [e, -enflechamento],
    [e, -enflechamento - ponta],
    [0, -raiz],
  ];
  const corpo = extrudarPlanta(contorno, espessura, lado);
  // Faixa da borda de ataque: do bordo até `borda` m para trás, raiz à ponta.
  const faixa = [
    [0, 0.02],
    [e + 0.02, -enflechamento + 0.02],
    [e + 0.02, -enflechamento - borda],
    [0, -borda],
  ];
  const bordaAtaque = extrudarPlanta(faixa, espessura * 1.18, lado);
  return { corpo, bordaAtaque };
}

/**
 * Planta (x, z) extrudada em Y com chanfro, centrada em y = 0.
 * Shape fica no plano XY; girar −90° em X manda o y da forma para −Z, então a planta usa −z.
 */
function extrudarPlanta(contorno, espessura, lado) {
  const forma = new THREE.Shape(contorno.map(([x, z]) => new THREE.Vector2(x * lado, -z)));
  const chanfro = Math.min(0.04, espessura * 0.3);
  const geo = new THREE.ExtrudeGeometry(forma, {
    depth: Math.max(0.005, espessura - chanfro * 2),
    bevelEnabled: true,
    bevelThickness: chanfro,
    bevelSize: chanfro,
    bevelSegments: 2,
    curveSegments: 1,
  });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, -(espessura - chanfro * 2) / 2, 0);
  geo.computeVertexNormals();
  uvPlanta(geo);
  return geo;
}

/** UV em metros pela planta (x, z): os painéis da asa seguem a mesma escala do casco. */
function uvPlanta(geo) {
  const pos = geo.attributes.position;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i += 1) {
    uv[i * 2] = pos.getZ(i);
    uv[i * 2 + 1] = pos.getX(i);
  }
  geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
}

/**
 * Capota da cabine: meia elipsoide (vidro), com a base em y = 0, e a moldura (aro na base e uma
 * nervura no meio). Frente em +Z.
 * @param {{ largura: number, altura: number, comprimento: number }} p meias-medidas
 */
export function capota({ largura, altura, comprimento }) {
  const vidro = new THREE.SphereGeometry(1, 36, 14, 0, Math.PI * 2, 0, Math.PI / 2);
  vidro.scale(largura, altura, comprimento);
  const aro = new THREE.TorusGeometry(1, 0.06, 8, 48);
  aro.rotateX(Math.PI / 2);
  aro.scale(largura + 0.02, 1, comprimento + 0.02);
  aro.translate(0, 0.02, 0);
  // Nervura central: arco no plano YZ seguindo o vidro.
  const curva = new THREE.EllipseCurve(0, 0, comprimento + 0.015, altura + 0.015, 0, Math.PI, false);
  const pontos = curva.getPoints(24).map((p) => new THREE.Vector3(0, p.y, p.x));
  const nervura = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pontos), 32, 0.035, 6, false);
  return { vidro, aro, nervura };
}

/**
 * Aleta (deriva, quilha): perfil [z, y] no plano YZ extrudado em X, centrado em x = 0.
 * @param {[number, number][]} perfil contorno em ordem anti-horária vista de +X
 * @param {number} espessura
 */
export function aleta(perfil, espessura) {
  const forma = new THREE.Shape(perfil.map(([z, y]) => new THREE.Vector2(z, y)));
  const chanfro = Math.min(0.025, espessura * 0.3);
  const geo = new THREE.ExtrudeGeometry(forma, {
    depth: Math.max(0.005, espessura - chanfro * 2),
    bevelEnabled: true,
    bevelThickness: chanfro,
    bevelSize: chanfro,
    bevelSegments: 2,
    curveSegments: 1,
  });
  // Giro de −90° em Y: x da forma vira +Z e a extrusão (z) vira −X.
  geo.rotateY(-Math.PI / 2);
  geo.translate((espessura - chanfro * 2) / 2, 0, 0);
  geo.computeVertexNormals();
  const pos = geo.attributes.position;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i += 1) {
    uv[i * 2] = pos.getZ(i);
    uv[i * 2 + 1] = pos.getY(i);
  }
  geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  return geo;
}

/** UV em metros pela projeção (a, b) de cada vértice. */
function uvProjetado(geo, eixoU, eixoV) {
  const pos = geo.attributes.position;
  const uv = new Float32Array(pos.count * 2);
  const ler = ["getX", "getY", "getZ"];
  for (let i = 0; i < pos.count; i += 1) {
    uv[i * 2] = pos[ler[eixoU]](i);
    uv[i * 2 + 1] = pos[ler[eixoV]](i);
  }
  geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
}

/**
 * Pilone carenado: perfil simétrico de asa no plano ZY (corda em Z, espessura em Y) extrudado ao
 * longo de +X, de x = 0 a x = comprimento, com chanfro nas pontas.
 * @param {{ comprimento: number, corda: number, espessura: number }} p
 */
export function pilono({ comprimento, corda, espessura }) {
  const forma = new THREE.Shape();
  const n = 16;
  // Perfil NACA 00xx simplificado: bordo de ataque redondo em +Z, fuga fina em −Z.
  const meia = (t) => (espessura / 2) * (2.969 * Math.sqrt(t) - 1.26 * t - 3.516 * t * t + 2.843 * t ** 3 - 1.036 * t ** 4);
  for (let i = 0; i <= n; i += 1) {
    const t = i / n;
    forma[i === 0 ? "moveTo" : "lineTo"](corda / 2 - t * corda, meia(t));
  }
  for (let i = n - 1; i >= 1; i -= 1) {
    const t = i / n;
    forma.lineTo(corda / 2 - t * corda, -meia(t));
  }
  forma.closePath();
  const chanfro = Math.min(0.03, comprimento * 0.2);
  const geo = new THREE.ExtrudeGeometry(forma, {
    depth: Math.max(0.005, comprimento - chanfro * 2),
    bevelEnabled: true,
    bevelThickness: chanfro,
    bevelSize: Math.min(chanfro, espessura * 0.2),
    bevelSegments: 2,
    curveSegments: 1,
  });
  // A forma está em (z, y) no plano XY: girar −90° em Y leva x da forma para +Z e a extrusão para −X.
  geo.rotateY(-Math.PI / 2);
  geo.translate(comprimento - chanfro, 0, 0);
  geo.computeVertexNormals();
  uvProjetado(geo, 0, 2);
  return geo;
}

/**
 * Mancal do giro da nacela, eixo em X centrado em x = 0: pista externa (fixa, com parafusos) e
 * cubo (gira com a nacela, com a tampa do coletor rotativo dos cabos).
 * @param {{ raio: number, raioCubo: number, largura: number }} p
 */
export function mancal({ raio, raioCubo, largura }) {
  const lados = 32;
  const pista = new THREE.CylinderGeometry(raio, raio, largura, lados, 1, false);
  pista.rotateZ(Math.PI / 2);
  const parafusos = [];
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * Math.PI * 2;
    const p = new THREE.CylinderGeometry(0.022, 0.022, largura + 0.03, 6);
    p.rotateZ(Math.PI / 2);
    p.translate(0, Math.cos(a) * raio * 0.84, Math.sin(a) * raio * 0.84);
    parafusos.push(p);
  }
  const cubo = new THREE.CylinderGeometry(raioCubo, raioCubo, largura * 1.6, lados, 1, false);
  cubo.rotateZ(Math.PI / 2);
  const tampa = new THREE.SphereGeometry(raioCubo * 0.45, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2);
  tampa.rotateZ(-Math.PI / 2);
  tampa.translate(largura * 0.8, 0, 0);
  return { pista, parafusos, cubo, tampa };
}

/**
 * Engrenagem de dentes retos com eixo em X, centrada em x = 0 (coroa do cubo e pinhão do motor).
 * @param {{ raio: number, dentes: number, largura: number, furo?: number }} p raio primitivo
 */
export function engrenagem({ raio, dentes, largura, furo = 0 }) {
  const modulo = (2 * raio) / dentes;
  const externo = raio + modulo;
  const raiz = raio - modulo * 1.2;
  const forma = new THREE.Shape();
  const passo = (Math.PI * 2) / dentes;
  for (let i = 0; i < dentes; i += 1) {
    const a = i * passo;
    const pontos = [
      [raiz, a],
      [externo, a + passo * 0.18],
      [externo, a + passo * 0.42],
      [raiz, a + passo * 0.6],
    ];
    for (const [k, [r, ang]] of pontos.entries()) {
      const x = Math.cos(ang) * r;
      const y = Math.sin(ang) * r;
      if (i === 0 && k === 0) forma.moveTo(x, y);
      else forma.lineTo(x, y);
    }
  }
  forma.closePath();
  if (furo > 0) {
    const buraco = new THREE.Path();
    buraco.absarc(0, 0, furo, 0, Math.PI * 2, true);
    forma.holes.push(buraco);
  }
  const geo = new THREE.ExtrudeGeometry(forma, { depth: largura, bevelEnabled: false, curveSegments: 12 });
  geo.translate(0, 0, -largura / 2);
  // Eixo da extrusão (Z) vira X.
  geo.rotateY(Math.PI / 2);
  geo.computeVertexNormals();
  uvProjetado(geo, 1, 2);
  return geo;
}

/**
 * Perna do tripé no espaço da perna: articulação em (0, 0, 0), sapata em y = comprimento. O tubo
 * de cima (estrutura) afina, a haste cromada é o estágio telescópico de baixo, a forquilha abraça
 * o pino da articulação. A sapata vem à parte, centrada na origem com a face de apoio em −Y.
 * @param {{ comprimento: number, sapata: number }} p
 */
export function pernaTripe({ comprimento, sapata }) {
  const L = comprimento;
  const tubo = new THREE.CylinderGeometry(0.075, 0.1, L * 0.62, 12);
  tubo.translate(0, L * 0.31, 0);
  const forquilha = [];
  for (const lado of [1, -1]) {
    const orelha = new THREE.BoxGeometry(0.035, 0.2, 0.16);
    orelha.translate(0.085 * lado, 0.02, 0);
    forquilha.push(orelha);
  }
  const pino = new THREE.CylinderGeometry(0.035, 0.035, 0.24, 8);
  pino.rotateZ(Math.PI / 2);
  const colar = new THREE.CylinderGeometry(0.095, 0.095, 0.08, 12);
  colar.translate(0, L * 0.6, 0);
  const haste = new THREE.CylinderGeometry(0.05, 0.05, L * 0.42, 10);
  haste.translate(0, L * 0.79, 0);
  const junta = new THREE.SphereGeometry(0.075, 12, 8);
  junta.translate(0, L, 0);
  const sapataGeo = new THREE.CylinderGeometry(sapata * 0.82, sapata, 0.08, 20);
  sapataGeo.translate(0, 0.04, 0);
  const anel = new THREE.TorusGeometry(sapata * 0.9, 0.018, 6, 20);
  anel.rotateX(Math.PI / 2);
  anel.translate(0, 0.085, 0);
  return { estrutura: [tubo, ...forquilha, colar], cromo: [pino, haste, junta], sapata: [sapataGeo, anel] };
}

/**
 * Segmento da escada telescópica ao longo de +Y (de 0 a comprimento): dois trilhos retangulares e
 * degraus redondos a cada `degrau`. `recuo` estreita o segmento (os de baixo correm por dentro).
 * @param {{ comprimento: number, largura: number, degrau: number, recuo?: number }} p
 */
export function segmentoEscada({ comprimento, largura, degrau, recuo = 0 }) {
  const meia = largura / 2 - recuo;
  const trilhos = [];
  for (const lado of [1, -1]) {
    const t = new THREE.BoxGeometry(0.05, comprimento, 0.07);
    t.translate(meia * lado, comprimento / 2, 0);
    trilhos.push(t);
  }
  const degraus = [];
  const n = Math.floor((comprimento - 0.12) / degrau);
  for (let i = 0; i <= n; i += 1) {
    const d = new THREE.CylinderGeometry(0.02, 0.02, meia * 2 - 0.04, 8);
    d.rotateZ(Math.PI / 2);
    d.translate(0, 0.08 + i * degrau, 0.01);
    degraus.push(d);
  }
  return { trilhos, degraus };
}

/** Caixa de medidas fixas com cantos chanfrados (peças de trem, pilones, carenagens). */
export function caixaChanfrada(sx, sy, sz, chanfro = 0.04) {
  const c = Math.min(chanfro, sx / 3, sy / 3);
  const forma = new THREE.Shape();
  const hx = sx / 2;
  const hy = sy / 2;
  forma.moveTo(-hx + c, -hy);
  forma.lineTo(hx - c, -hy);
  forma.lineTo(hx, -hy + c);
  forma.lineTo(hx, hy - c);
  forma.lineTo(hx - c, hy);
  forma.lineTo(-hx + c, hy);
  forma.lineTo(-hx, hy - c);
  forma.lineTo(-hx, -hy + c);
  forma.closePath();
  const geo = new THREE.ExtrudeGeometry(forma, { depth: sz, bevelEnabled: false });
  geo.translate(0, 0, -sz / 2);
  geo.computeVertexNormals();
  return geo;
}
