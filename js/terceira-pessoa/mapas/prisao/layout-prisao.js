/** Planta da prisão de segurança máxima. A fuga segue para o norte (−Z). */

export const ALTURA = 4.6;
export const ESPESSURA = 0.5;
export const PORTA = { largura: 2.4, altura: 3.0 };

export const PISO = { contencao: 0, estudo: 4.8, servico: -4.5 };
export const ALTURA_ESTUDO = 3.6;
export const ALTURA_SERVICO = 3.8;

const SALAS_BASE = [
  { id: "cela-gelo", nome: "Cela de contenção térmica", x: [-5, 5], z: [0, 8], y: 0, altura: ALTURA },
  { id: "corredor", nome: "Corredor de contenção", x: [-5, 5], z: [-156, 0], y: 0, altura: ALTURA },
];

/** Blocos especiais: cela, vestíbulo, passagem, acesso, estudo e manutenção. */
export const BLOCOS = [
  { id: "fogo", cela: "cela-fogo", lado: -1, zc: -24, detenta: "brasa" },
  { id: "eletricidade", cela: "cela-eletricidade", lado: 1, zc: -56, detenta: "fulmina" },
  { id: "forca", cela: "cela-forca", lado: -1, zc: -88, detenta: "rocha" },
  { id: "teleporte", cela: "cela-teleporte", lado: 1, zc: -120, detenta: "fenda" },
];

function faixaLado(lado, perto, longe) {
  return lado < 0 ? [-longe, -perto] : [perto, longe];
}

function salasDoBloco(b) {
  const { lado, zc, id } = b;
  const vx = faixaLado(lado, 5, 13);
  const cx = faixaLado(lado, 13, 25);
  const ax = faixaLado(lado, 25, 37);
  const nomes = {
    fogo: ["Cela antifogo", "Vestíbulo antifogo", "Passagem antifogo", "Acesso técnico · fogo", "Estudo · contenção térmica", "Manutenção · criogenia e gás"],
    eletricidade: ["Cela isolante", "Vestíbulo isolante", "Passagem isolante", "Acesso técnico · eletricidade", "Estudo · gaiola de Faraday", "Manutenção · isoladores e terra"],
    forca: ["Cela reforçada", "Vestíbulo reforçado", "Passagem reforçada", "Acesso técnico · força", "Estudo · escoras hidráulicas", "Manutenção · central de 400 bar"],
    teleporte: ["Cela de supressão", "Vestíbulo de supressão", "Passagem de supressão", "Acesso técnico · teleporte", "Estudo · campo supressor", "Manutenção · emissores de campo"],
  }[id];
  return [
    { id: b.cela, nome: nomes[0], x: cx, z: [zc - 6, zc + 6], y: 0, altura: ALTURA },
    { id: `vestibulo-${id}`, nome: nomes[1], x: vx, z: [zc - 10, zc + 6], y: 0, altura: ALTURA },
    { id: `passagem-${id}`, nome: nomes[2], x: ax[0] < cx[0] ? [ax[0], cx[1]] : [cx[0], ax[1]], z: [zc - 10, zc - 6], y: 0, altura: ALTURA },
    { id: `acesso-${id}`, nome: nomes[3], x: ax, z: [zc - 6, zc + 6], y: 0, altura: ALTURA },
    { id: `estudo-${id}`, nome: nomes[4], x: ax, z: [zc - 6, zc + 6], y: PISO.estudo, altura: ALTURA_ESTUDO },
    { id: `manutencao-${id}`, nome: nomes[5], x: ax, z: [zc - 6, zc + 6], y: PISO.servico, altura: ALTURA_SERVICO },
  ];
}

export const SALAS = [
  ...SALAS_BASE,
  ...BLOCOS.flatMap(salasDoBloco),
  { id: "pertences", nome: "Sala de pertences", x: [-8, 8], z: [-170, -156], y: 0, altura: ALTURA },
  { id: "controle", nome: "Sala de controle", x: [-9, 9], z: [-186, -170], y: 0, altura: ALTURA },
  { id: "eclusa", nome: "Eclusa de segurança", x: [-3, 3], z: [-194, -186], y: 0, altura: ALTURA },
  { id: "patio", nome: "Pátio externo", x: [-22, 22], z: [-234, -194], y: 0, altura: 7 },
];

export const SALA = Object.fromEntries(SALAS.map((s) => [s.id, s]));

/** Celas especiais. `lado` é o lado do corredor. */
export const CELAS_ESPECIAIS = [
  { id: "cela-fogo", bloco: "fogo", lado: -1, titulo: "CONTENÇÃO · FOGO", detalhe: "BRASA · OXIGÊNIO 12% · GÁS", cor: "#ff8a4a" },
  { id: "cela-eletricidade", bloco: "eletricidade", lado: 1, titulo: "CONTENÇÃO · ELETRICIDADE", detalhe: "FULMINA · GAIOLA DE FARADAY", cor: "#ffe04a" },
  { id: "cela-forca", bloco: "forca", lado: -1, titulo: "CONTENÇÃO · SUPERFORÇA", detalhe: "ROCHA · ESCORAS 400 BAR", cor: "#ff5a5a" },
  { id: "cela-teleporte", bloco: "teleporte", lado: 1, titulo: "CONTENÇÃO · TELETRANSPORTE", detalhe: "FENDA · CAMPO SUPRESSOR", cor: "#c08aff" },
];

function areaCela(b, obstaculos) {
  const s = SALA[b.cela];
  const margem = 0.55;
  return {
    x: [s.x[0] + margem, s.x[1] - margem],
    z: [s.z[0] + margem, s.z[1] - margem],
    obstaculos,
  };
}

/**
 * Super-vilãs presas nas celas especiais. `area` é o chão em que cada uma pode andar:
 * caixa `{ x, z, obstaculos }` ou anel `{ cx, cz, raio, furo }` dentro da câmara.
 * `y` é a altura do piso quando a cela tem uma base elevada.
 */
export const DETENTAS = BLOCOS.map((b) => {
  const s = SALA[b.cela];
  const cx = (s.x[0] + s.x[1]) / 2;
  const cz = (s.z[0] + s.z[1]) / 2;
  const rumo = b.lado < 0 ? Math.PI / 2 : -Math.PI / 2;
  if (b.id === "teleporte") {
    return {
      id: "fenda",
      cela: b.cela,
      bloco: b.id,
      x: cx - 1.15,
      y: 0.36,
      z: cz,
      rumo,
      area: { cx, cz, raio: 1.78, furo: 0.52 },
    };
  }
  const banco = b.lado < 0
    ? { x: [s.x[0] + 0.2, s.x[0] + 1.7], z: [cz - 1.3, cz + 1.3] }
    : { x: [s.x[1] - 1.7, s.x[1] - 0.2], z: [cz - 1.3, cz + 1.3] };
  const recuo = b.lado < 0 ? 1.4 : -1.4;
  return {
    id: b.detenta,
    cela: b.cela,
    bloco: b.id,
    x: cx + recuo,
    z: cz,
    rumo,
    area: areaCela(b, [banco]),
  };
});

const MARGEM_PASSO = 0.28;

function noRetangulo(x, z, caixa, folga = 0) {
  return x >= caixa.x[0] + folga && x <= caixa.x[1] - folga && z >= caixa.z[0] + folga && z <= caixa.z[1] - folga;
}

/** Diz se o ponto cabe no chão andável da cela, longe de bancos, grades e do pedestal. */
export function pontoNaArea(area, x, z, folga = MARGEM_PASSO) {
  if (area.raio != null) {
    const d = Math.hypot(x - area.cx, z - area.cz);
    return d <= area.raio - folga && d >= (area.furo ?? 0) + folga;
  }
  if (!noRetangulo(x, z, area, folga)) return false;
  return !(area.obstaculos ?? []).some((o) => noRetangulo(x, z, o, -folga));
}

/** Portas de segurança no eixo da fuga. `etapa` é a etapa da fuga que destranca a porta. */
export const PORTAS = [
  { id: "porta-cela", a: "cela-gelo", b: "corredor", eixo: "z", plano: 0, z: 0, etapa: "corredor" },
  { id: "porta-pertences", a: "corredor", b: "pertences", eixo: "z", plano: -156, z: -156, etapa: null },
  { id: "porta-controle", a: "pertences", b: "controle", eixo: "z", plano: -170, z: -170, etapa: "console" },
  { id: "porta-eclusa", a: "controle", b: "eclusa", eixo: "z", plano: -186, z: -186, etapa: "saida" },
  { id: "porta-patio", a: "eclusa", b: "patio", eixo: "z", plano: -194, z: -194, etapa: "saida" },
];

/** Portas das celas especiais: trancadas até o aparelho correspondente ser sabotado. */
export const PORTAS_CELA = BLOCOS.map((b) => {
  const s = SALA[b.cela];
  const plano = b.lado < 0 ? s.x[1] : s.x[0];
  return {
    id: `porta-${b.cela}`,
    a: b.cela,
    b: `vestibulo-${b.id}`,
    eixo: "x",
    plano,
    z: b.zc,
    bloco: b.id,
    etapa: null,
  };
});

const COMPRIMENTO_ESCADA = 9.4;
const LARGURA_ESCADA = 2.2;

export const ESCADAS = BLOCOS.flatMap((b) => {
  const s = SALA[`acesso-${b.id}`];
  const xEstudo = b.lado < 0 ? s.x[0] + 1.7 : s.x[1] - 1.7;
  const xServico = b.lado < 0 ? s.x[1] - 1.7 : s.x[0] + 1.7;
  return [
    {
      id: `escada-estudo-${b.id}`,
      bloco: b.id,
      x: xEstudo,
      z: b.zc + 4.7,
      largura: LARGURA_ESCADA,
      altura: PISO.estudo,
      comprimento: COMPRIMENTO_ESCADA,
      direcao: "-z",
      base: 0,
      de: `acesso-${b.id}`,
      para: `estudo-${b.id}`,
    },
    {
      id: `escada-servico-${b.id}`,
      bloco: b.id,
      x: xServico,
      z: b.zc - 4.7,
      largura: LARGURA_ESCADA,
      altura: -PISO.servico,
      comprimento: COMPRIMENTO_ESCADA,
      direcao: "+z",
      base: PISO.servico,
      de: `manutencao-${b.id}`,
      para: `acesso-${b.id}`,
    },
  ];
});

const DIRECAO_ESCADA = { "+z": [0, 1], "-z": [0, -1], "+x": [1, 0], "-x": [-1, 0] };

/** Vão de piso/teto ocupado pela subida da escada. */
export function vaoEscada(e, de = 0.42, ate = 1.08) {
  const [fx, fz] = DIRECAO_ESCADA[e.direcao];
  const lx = -fz;
  const lz = fx;
  const a = e.comprimento * de;
  const b = e.comprimento * ate;
  const xs = [e.x + fx * a + lx * e.largura * 0.62, e.x + fx * b - lx * e.largura * 0.62];
  const zs = [e.z + fz * a + lz * e.largura * 0.62, e.z + fz * b - lz * e.largura * 0.62];
  return {
    x: [Math.min(...xs), Math.max(...xs)],
    z: [Math.min(...zs), Math.max(...zs)],
  };
}

export const PONTO_INICIAL = [0, 0, 4.5];
export const RUMO_INICIAL = Math.PI;
export const PONTO_ASSALTO = [0, 0, -200];
export const RUMO_ASSALTO = 0;

export const ALVOS = {
  grade: { x: 4.6, y: 0.7, z: 4.5 },
  trava: { x: 0, y: 1.2, z: 0.45 },
  pertences: { x: -6.9, y: 1.1, z: -163 },
  console: { x: 6.4, y: 1.1, z: -178 },
  saida: { x: 0, y: 0, z: -228 },
};

export const FIM_CORREDOR = -153.5;
export const RAIO_SAIDA = 3.5;

/** Pontos de sabotagem em cada sala de manutenção. */
export const SABOTAGENS = Object.fromEntries(BLOCOS.map((b) => {
  const s = SALA[`manutencao-${b.id}`];
  return [b.id, {
    x: (s.x[0] + s.x[1]) / 2,
    y: PISO.servico + 1.15,
    z: (s.z[0] + s.z[1]) / 2,
    sala: s.id,
  }];
}));

/** Pontos de extração junto à porta da cela, depois da sabotagem. */
export const EXTRACOES = Object.fromEntries(BLOCOS.map((b) => {
  const s = SALA[b.cela];
  const x = b.lado < 0 ? s.x[1] - 1.4 : s.x[0] + 1.4;
  return [b.id, { x, y: b.id === "teleporte" ? 0.36 : 0, z: b.zc, sala: b.cela }];
}));

/** Pontos de retorno por etapa. */
export const RETORNOS = {
  aquecimento: { x: 0, z: 4.5 },
  trava: { x: 0, z: 4.5 },
  corredor: { x: 0, z: -2.5 },
  pertences: { x: 0, z: -160 },
  console: { x: 0, z: -168 },
  saida: { x: 0, z: -180 },
  livre: { x: 0, z: -226 },
};

export const GUARDAS = [
  { posto: { x: 3.5, z: -163, rumo: 0 } },
  { posto: { x: -1.5, z: -178, rumo: 0 }, rota: [{ x: -2, z: -173, espera: 2 }, { x: 2, z: -182, espera: 2 }] },
  { posto: { x: -8, z: -208, rumo: 0 }, rota: [{ x: -12, z: -204, espera: 2 }, { x: 10, z: -214, espera: 2 }] },
  { posto: { x: 7, z: -222, rumo: 0 } },
];

export const REFORCOS = [
  { x: -16, z: -226, rumo: 0 },
  { x: 16, z: -226, rumo: 0 },
];

export const LIMITES = { x: [-42, 42], z: [-234, 8] };

function noIntervalo(v, faixa) {
  return v >= faixa[0] && v < faixa[1];
}

function salaContem(s, x, y, z) {
  if (!noIntervalo(x, s.x) || !noIntervalo(z, s.z)) return false;
  const y0 = s.y ?? 0;
  const y1 = y0 + (s.altura ?? ALTURA);
  return y >= y0 - 0.45 && y < y1 - 0.05;
}

/** Sala no ponto. Sem `y`, assume o piso de contenção. */
export function salaEm(x, z, y = 0) {
  let melhor = null;
  for (const s of SALAS) {
    if (!salaContem(s, x, y, z)) continue;
    if (!melhor || (s.altura ?? ALTURA) < (melhor.altura ?? ALTURA)) melhor = s;
  }
  return melhor?.id ?? null;
}

/** Altura do piso andável, ou `null` fora das salas e dentro das celas seladas. */
export function pisoEm(x, z, { celasLiberadas = [] } = {}) {
  const sala = salaEm(x, z, 0) ?? salaEm(x, z, PISO.estudo) ?? salaEm(x, z, PISO.servico + 1);
  if (!sala) return null;
  if (sala.startsWith("cela-") && sala !== "cela-gelo" && !celasLiberadas.includes(sala)) return null;
  const s = SALA[sala];
  return s?.y ?? 0;
}

export function blocoPorCela(cela) {
  return BLOCOS.find((b) => b.cela === cela) ?? null;
}
