import * as THREE from "three";
import { anelY, malhaDeAneis } from "./geometria.js";

const COR_MAMILO = new THREE.Color(0xd8a28f);
const COR_UMBIGO = new THREE.Color(0xc4917c);
const CIMA = new THREE.Vector3(0, 1, 0);

/** Eixos do plano perpendicular à direção: x horizontal, y para cima. */
function basePerpendicular(direcao) {
  const x = new THREE.Vector3().crossVectors(CIMA, direcao).normalize();
  const y = new THREE.Vector3().crossVectors(direcao, x).normalize();
  return { x, y };
}

function anelOrientado(centro, direcao, rx, ry, lados) {
  const { x, y } = basePerpendicular(direcao);
  const anel = [];
  for (let k = 0; k < lados; k += 1) {
    const ang = ((k + 0.5) / lados) * Math.PI * 2;
    anel.push(
      centro
        .clone()
        .addScaledVector(x, Math.cos(ang) * rx)
        .addScaledVector(y, Math.sin(ang) * ry),
    );
  }
  return anel;
}

/**
 * Perfil do seio ao longo do eixo: raio de cima, de baixo, largura e queda do centro.
 * Cima longo e raso, baixo cheio, ponta romba para assentar a aréola.
 */
const PERFIL_SEIO = [
  { t: 0, cima: 0.07, baixo: 0.05, largura: 0.056, queda: 0, afundar: 0.03 },
  { t: 0.25, cima: 0.06, baixo: 0.06, largura: 0.058, queda: -0.008, afundar: 0.014 },
  { t: 0.5, cima: 0.046, baixo: 0.06, largura: 0.055, queda: -0.016 },
  { t: 0.7, cima: 0.034, baixo: 0.052, largura: 0.047, queda: -0.02 },
  { t: 0.85, cima: 0.024, baixo: 0.038, largura: 0.035, queda: -0.021 },
  { t: 0.95, cima: 0.016, baixo: 0.023, largura: 0.021, queda: -0.019 },
  { t: 1, cima: 0.011, baixo: 0.013, largura: 0.012, queda: -0.018 },
];

/**
 * @param {1 | -1} lado
 * @returns {{
 *   geo: THREE.BufferGeometry, apice: THREE.Vector3, direcao: THREE.Vector3,
 *   base: THREE.Vector3, comprimento: number, centro da base e comprimento ao longo de `direcao`
 * }}
 */
export function criarGeometriaSeio(lado, cor, sorteio, escala = 1) {
  const base = new THREE.Vector3(lado * 0.05, 1.246, 0.032);
  const eixo = new THREE.Vector3(
    lado * Math.sin(THREE.MathUtils.degToRad(12)),
    -Math.sin(THREE.MathUtils.degToRad(8)),
    1,
  ).normalize();
  const comprimento = 0.08 * escala;
  const { x, y } = basePerpendicular(eixo);
  const lados = 12;

  const aneis = PERFIL_SEIO.map(({ t, cima, baixo, largura, queda, afundar = 0 }) => {
    const centro = base.clone().addScaledVector(eixo, t * comprimento).addScaledVector(y, queda);
    const anel = [];
    for (let k = 0; k < lados; k += 1) {
      const ang = ((k + 0.5) / lados) * Math.PI * 2;
      const sen = Math.sin(ang);
      anel.push(
        centro
          .clone()
          .addScaledVector(x, Math.cos(ang) * largura * escala)
          .addScaledVector(y, sen * (sen > 0 ? cima : baixo) * escala)
          .addScaledVector(eixo, -afundar * escala * Math.max(0, sen)),
      );
    }
    return anel;
  });

  const ultimo = PERFIL_SEIO[PERFIL_SEIO.length - 1];
  const apice = base.clone().addScaledVector(eixo, comprimento).addScaledVector(y, ultimo.queda);
  const direcao = eixo.clone();
  return {
    geo: malhaDeAneis(aneis, { cor, sorteio, variacao: 0.025 }),
    apice,
    direcao,
    base,
    comprimento,
  };
}

/** Aréola levemente saltada com o mamilo em cúpula no centro. */
export function criarGeometriaMamilo(apice, direcao, sorteio) {
  const aneis = [
    { d: -0.004, r: 0.0165, lados: 8 },
    { d: 0.0004, r: 0.0146, lados: 8 },
    { d: 0.0014, r: 0.0052, lados: 8 },
    { d: 0.0045, r: 0.0046, lados: 8 },
    { d: 0.0064, r: 0.0022, lados: 8 },
  ].map(({ d, r, lados }) =>
    anelOrientado(apice.clone().addScaledVector(direcao, d), direcao, r, r, lados),
  );
  return malhaDeAneis(aneis, { cor: COR_MAMILO, sorteio, variacao: 0.03 });
}

/**
 * Pesos de pele do seio: o osso 1 (mola) manda mais quanto mais longe da base, ao longo do eixo;
 * o osso 0 (âncora no tórax) segura a base, que assim não descola do peito quando o seio balança.
 * @param {THREE.BufferGeometry} geo
 * @param {{ base: THREE.Vector3, direcao: THREE.Vector3, comprimento: number }} seio
 */
export function pesarSeio(geo, { base, direcao, comprimento }) {
  const pos = geo.attributes.position;
  const indices = new Uint16Array(pos.count * 4);
  const pesos = new Float32Array(pos.count * 4);
  const p = new THREE.Vector3();
  for (let i = 0; i < pos.count; i += 1) {
    const t = p.fromBufferAttribute(pos, i).sub(base).dot(direcao) / comprimento;
    const w = THREE.MathUtils.smoothstep(t, 0.08, 0.8);
    indices[i * 4] = 1;
    pesos[i * 4] = w;
    pesos[i * 4 + 1] = 1 - w;
  }
  geo.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(indices, 4));
  geo.setAttribute("skinWeight", new THREE.Float32BufferAttribute(pesos, 4));
  return geo;
}

/** Mamilo masculino: disco baixo, quase rente ao peito, com a ponta curta. */
export function criarGeometriaMamiloHomem(ponto, normal, sorteio) {
  const direcao = normal.clone().normalize();
  const aneis = [
    { d: -0.0012, r: 0.0086, lados: 8 },
    { d: 0.0002, r: 0.0078, lados: 8 },
    { d: 0.0007, r: 0.003, lados: 8 },
    { d: 0.0018, r: 0.0024, lados: 8 },
    { d: 0.0026, r: 0.0011, lados: 8 },
  ].map(({ d, r, lados }) =>
    anelOrientado(ponto.clone().addScaledVector(direcao, d), direcao, r, r * 0.92, lados),
  );
  return malhaDeAneis(aneis, { cor: COR_MAMILO, sorteio, variacao: 0.025 });
}

/** Anéis do glúteo em coordenadas do modelo, achatados no lado do vinco. */
const PERFIL_GLUTEO = [
  { y: 0.962, rx: 0.04, zf: 0.024, zb: 0.014, incl: 0 },
  { y: 0.946, rx: 0.064, zf: 0.038, zb: 0.03, incl: 0 },
  { y: 0.925, rx: 0.08, zf: 0.049, zb: 0.058, incl: 0 },
  { y: 0.896, rx: 0.086, zf: 0.054, zb: 0.068, incl: 0.05 },
  { y: 0.866, rx: 0.087, zf: 0.056, zb: 0.073, incl: 0.12 },
  { y: 0.838, rx: 0.082, zf: 0.054, zb: 0.068, incl: 0.2 },
  { y: 0.818, rx: 0.068, zf: 0.048, zb: 0.054, incl: 0.26 },
  { y: 0.806, rx: 0.042, zf: 0.032, zb: 0.03, incl: 0.3 },
];

/**
 * @param {1 | -1} lado
 * @param {number} [escala] 1 = o volume padrão
 */
export function criarGeometriaGluteo(lado, cor, sorteio, escala = 1, perfil = PERFIL_GLUTEO) {
  const cx = lado * (0.064 + (escala - 1) * 0.01);
  const cz = -0.046 - (escala - 1) * 0.01;
  const aneis = perfil.map(({ incl, rx, zf, zb, ...s }) =>
    anelY({ ...s, rx: rx * escala, zf: zf * escala, zb: zb * escala, cx, cz, inclX: incl * lado }, 14, 2).map((p) => {
      if ((p.x - cx) * lado < 0) p.x = cx + (p.x - cx) * 0.74;
      return p;
    }),
  );
  return malhaDeAneis(aneis, { cor, sorteio, variacao: 0.03 });
}

/** Borda saltada com o fundo escuro levemente afundado. */
export function criarGeometriasUmbigo(ponto, normal, cor, sorteio) {
  const anel = (d, rx, ry) =>
    anelOrientado(ponto.clone().addScaledVector(normal, d), normal, rx, ry, 8);
  const borda = malhaDeAneis(
    [anel(-0.002, 0.0085, 0.011), anel(0.0012, 0.0068, 0.0092), anel(0.0006, 0.0042, 0.0062)],
    { cor, sorteio, variacao: 0.03 },
  );
  const fundo = malhaDeAneis(
    [anel(0.001, 0.0043, 0.0063), anel(0.0001, 0.0024, 0.0036)],
    { cor: COR_UMBIGO, sorteio, variacao: 0.02 },
  );
  return [borda, fundo];
}
