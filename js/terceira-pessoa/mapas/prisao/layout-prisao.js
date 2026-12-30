/** Planta da prisão de segurança máxima. A fuga segue para o norte (−Z). */

export const ALTURA = 4.6;
export const ESPESSURA = 0.5;
export const PORTA = { largura: 2.4, altura: 3.0 };

export const SALAS = [
  { id: "cela-gelo", nome: "Cela de contenção térmica", x: [-5, 5], z: [0, 8] },
  { id: "corredor", nome: "Corredor de contenção", x: [-4, 4], z: [-30, 0] },
  { id: "cela-fogo", nome: "Cela antifogo", x: [-12, -4], z: [-14, -3] },
  { id: "cela-eletricidade", nome: "Cela isolante", x: [4, 12], z: [-14, -3] },
  { id: "cela-forca", nome: "Cela reforçada", x: [-12, -4], z: [-27, -16] },
  { id: "cela-teleporte", nome: "Cela de supressão", x: [4, 12], z: [-27, -16] },
  { id: "pertences", nome: "Sala de pertences", x: [-7, 7], z: [-42, -30] },
  { id: "controle", nome: "Sala de controle", x: [-8, 8], z: [-56, -42] },
  { id: "eclusa", nome: "Eclusa de segurança", x: [-3, 3], z: [-64, -56] },
  { id: "patio", nome: "Pátio externo", x: [-18, 18], z: [-104, -64] },
];

export const SALA = Object.fromEntries(SALAS.map((s) => [s.id, s]));

/** Celas especiais vistas do corredor. `lado` é o lado do corredor em que ficam. */
export const CELAS_ESPECIAIS = [
  { id: "cela-fogo", lado: -1, titulo: "CONTENÇÃO · FOGO", detalhe: "BRASA · OXIGÊNIO 12% · GÁS", cor: "#ff8a4a" },
  { id: "cela-eletricidade", lado: 1, titulo: "CONTENÇÃO · ELETRICIDADE", detalhe: "FULMINA · GAIOLA DE FARADAY", cor: "#ffe04a" },
  { id: "cela-forca", lado: -1, titulo: "CONTENÇÃO · SUPERFORÇA", detalhe: "ROCHA · ESCORAS 400 BAR", cor: "#ff5a5a" },
  { id: "cela-teleporte", lado: 1, titulo: "CONTENÇÃO · TELETRANSPORTE", detalhe: "FENDA · CAMPO SUPRESSOR", cor: "#c08aff" },
];

/**
 * Super-vilãs presas nas celas especiais. `area` é o chão em que cada uma pode andar:
 * caixa `{ x, z, obstaculos }` ou anel `{ cx, cz, raio, furo }` dentro da câmara.
 * `y` é a altura do piso quando a cela tem uma base elevada.
 */
export const DETENTAS = [
  {
    id: "brasa",
    cela: "cela-fogo",
    x: -6.7,
    z: -8.5,
    rumo: Math.PI / 2,
    area: { x: [-11.55, -4.55], z: [-13.5, -3.5], obstaculos: [{ x: [-11.35, -10.15], z: [-9.75, -7.25] }] },
  },
  {
    id: "fulmina",
    cela: "cela-eletricidade",
    x: 6.55,
    z: -8.5,
    rumo: -Math.PI / 2,
    area: { x: [5.3, 10.7], z: [-12.7, -4.3], obstaculos: [{ x: [7.35, 8.65], z: [-9.65, -7.35] }] },
  },
  {
    id: "rocha",
    cela: "cela-forca",
    x: -6.9,
    z: -21.5,
    rumo: Math.PI / 2,
    area: { x: [-10.45, -5.15], z: [-24.35, -18.65], obstaculos: [{ x: [-11.15, -9.55], z: [-22.85, -20.15] }] },
  },
  {
    id: "fenda",
    cela: "cela-teleporte",
    x: 6.85,
    y: 0.36,
    z: -21.5,
    rumo: -Math.PI / 2,
    area: { cx: 8.0, cz: -21.5, raio: 1.78, furo: 0.52 },
  },
];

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
  { id: "porta-cela", a: "cela-gelo", b: "corredor", z: 0, etapa: "corredor" },
  { id: "porta-pertences", a: "corredor", b: "pertences", z: -30, etapa: null },
  { id: "porta-controle", a: "pertences", b: "controle", z: -42, etapa: "console" },
  { id: "porta-eclusa", a: "controle", b: "eclusa", z: -56, etapa: "saida" },
  { id: "porta-patio", a: "eclusa", b: "patio", z: -64, etapa: "saida" },
];

export const PONTO_INICIAL = [0, 0, 4.5];
export const RUMO_INICIAL = Math.PI;

export const ALVOS = {
  grade: { x: 4.6, y: 0.7, z: 4.5 },
  trava: { x: 0, y: 1.2, z: 0.45 },
  pertences: { x: -5.9, y: 1.1, z: -36 },
  console: { x: 5.6, y: 1.1, z: -49 },
  saida: { x: 0, y: 0, z: -101 },
};

export const FIM_CORREDOR = -27.5;
export const RAIO_SAIDA = 3.5;

/** Pontos de retorno por etapa. */
export const RETORNOS = {
  aquecimento: { x: 0, z: 4.5 },
  trava: { x: 0, z: 4.5 },
  corredor: { x: 0, z: -2.5 },
  pertences: { x: 0, z: -32.5 },
  console: { x: 0, z: -39.5 },
  saida: { x: 0, z: -53.5 },
  livre: { x: 0, z: -99 },
};

export const GUARDAS = [
  { posto: { x: 3.5, z: -38, rumo: 0 } },
  { posto: { x: -1.5, z: -50, rumo: 0 }, rota: [{ x: -2, z: -45, espera: 2 }, { x: 2, z: -52, espera: 2 }] },
  { posto: { x: -7, z: -80, rumo: 0 }, rota: [{ x: -10, z: -76, espera: 2 }, { x: 8, z: -84, espera: 2 }] },
  { posto: { x: 6, z: -94, rumo: 0 } },
];

export const REFORCOS = [
  { x: -14, z: -100, rumo: 0 },
  { x: 14, z: -100, rumo: 0 },
];

export const LIMITES = { x: [-18, 18], z: [-104, 8] };

export function salaEm(x, z) {
  for (const s of SALAS) if (x >= s.x[0] && x < s.x[1] && z >= s.z[0] && z < s.z[1]) return s.id;
  return null;
}
