/**
 * Curvatura dos módulos do LOD0: a geometria é modelada reta (x ao longo da
 * fachada em metros, y para cima, z radial, positivo para fora) e enrolada
 * no cilindro do nível. A mesma conta roda no vertex shader (`GLSL_CURVAR`)
 * e na CPU (`curvarPosicao`), para a colisão coincidir com o que se vê.
 */

/** Ângulo e raio curvados do vértice; requer `aBaia` = (theta, radPorMetro, r, y0). */
export const GLSL_CURVAR = /* glsl */ `
  float thetaCurva = aBaia.x + position.x * aBaia.y;
  float rhoCurva = aBaia.z + position.z;
`;

/** Vértice (x, y, z) do módulo da baia em `theta` para o mundo, gravado em `saida[i..i+2]`. */
export function curvarPosicao(theta, radPorMetro, r, y0, x, y, z, saida, i) {
  const t = theta + x * radPorMetro;
  const rho = r + z;
  saida[i] = rho * Math.sin(t);
  saida[i + 1] = y0 + y;
  saida[i + 2] = rho * Math.cos(t);
}

/** Pose de um objeto reto apoiado na curva: em (raio·sen θ, y, raio·cos θ), virado θ + giro. */
export function posicionarNaCurva(objeto, theta, raio, y, giro, sx, sy, sz) {
  objeto.position.set(raio * Math.sin(theta), y, raio * Math.cos(theta));
  objeto.rotation.set(0, theta + giro, 0);
  objeto.scale.set(sx, sy, sz);
  objeto.updateMatrix();
  return objeto.matrix;
}
