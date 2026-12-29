/**
 * Medidas oficiais da quadra (FIBA) e quadras de treino. Coordenadas de quadra: `a` ao longo do
 * comprimento e `l` ao longo da largura, com origem no centro.
 */

export const FIBA = Object.freeze({
  comprimento: 28,
  largura: 15,
  linha: 0.05,
  circulo: 1.8,
  garrafaoLargura: 4.9,
  garrafaoFundo: 5.8,
  tabela: 1.2,
  aro: 1.575,
  alturaAro: 3.05,
  raioAro: 0.225,
  tresPontos: 6.75,
  tresLateral: 0.9,
  semicirculo: 1.25,
  tabelaLargura: 1.8,
  tabelaAltura: 1.05,
  escape: 2,
});

/** Quadra principal: comprimento ao longo de Z. */
export const QUADRA = Object.freeze({ id: "principal", centro: [0, 0], eixo: "z", ...FIBA });

/** Duas quadras transversais de treino, com o comprimento ao longo de X e o fundo junto à parede oeste. */
const TREINO = { comprimento: 20, largura: 11, linha: 0.05, circulo: 1.5, garrafaoLargura: 3.6, garrafaoFundo: 4.8, tabela: 1.2, aro: 1.575, alturaAro: 3.05, raioAro: 0.225, tresPontos: 5.2, tresLateral: 0.8, semicirculo: 1.0, tabelaLargura: 1.8, tabelaAltura: 1.05 };
export const QUADRAS_TREINO = Object.freeze([
  Object.freeze({ id: "treino-norte", centro: [-1.4, -7], eixo: "x", ...TREINO }),
  Object.freeze({ id: "treino-sul", centro: [-1.4, 7], eixo: "x", ...TREINO }),
]);

/** Ponto da quadra -> [x, z] do prédio. */
export function pontoDaQuadra(q, a, l) {
  return q.eixo === "z" ? [q.centro[0] + l, q.centro[1] + a] : [q.centro[0] + a, q.centro[1] + l];
}

/** Retângulo ocupado pela quadra, com folga opcional. */
export function areaDaQuadra(q, folga = 0) {
  const [x0, z0] = pontoDaQuadra(q, -q.comprimento / 2 - folga, -q.largura / 2 - folga);
  const [x1, z1] = pontoDaQuadra(q, q.comprimento / 2 + folga, q.largura / 2 + folga);
  return { x: [x0, x1], z: [z0, z1] };
}

/** Cesta no lado `lado` (-1 ou +1) da quadra. `rumo` é para onde a tabela olha. */
export function cestaDaQuadra(q, lado, tipo) {
  const fundo = q.comprimento / 2;
  const [x, z] = pontoDaQuadra(q, lado * (fundo - q.aro), 0);
  const [tx, tz] = pontoDaQuadra(q, lado * (fundo - q.tabela), 0);
  const [fx, fz] = pontoDaQuadra(q, lado * fundo, 0);
  return { id: `${q.id}:${lado < 0 ? "a" : "b"}`, quadra: q.id, tipo, lado, aro: [x, q.alturaAro, z], tabela: [tx, q.alturaAro, tz], fundo: [fx, fz], rumo: Math.atan2(q.centro[0] - x, q.centro[1] - z) };
}

export const CESTAS = Object.freeze([
  cestaDaQuadra(QUADRA, -1, "teto"),
  cestaDaQuadra(QUADRA, 1, "teto"),
  ...QUADRAS_TREINO.map((q) => cestaDaQuadra(q, -1, "parede")),
]);

/** Distância lateral das retas de três pontos ao eixo da quadra. */
export const lateralTres = (q) => q.largura / 2 - q.tresLateral;
