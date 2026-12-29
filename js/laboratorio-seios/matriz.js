/**
 * Matrix 2×2 Flash/Canvas: x' = a*x + c*y + tx, y' = b*x + d*y + ty.
 * Canvas ctx.transform(a,b,c,d,e,f) usa a mesma convenção.
 */

/**
 * @typedef {{ a: number, b: number, c: number, d: number }} Mat2
 */

/** @returns {Mat2} */
export function matIdentidade() {
  return { a: 1, b: 0, c: 0, d: 1 };
}

/**
 * @param {number} a
 * @param {number} b
 * @param {number} c
 * @param {number} d
 * @returns {Mat2}
 */
export function matDe(a, b, c, d) {
  return { a, b, c, d };
}

/** @param {Mat2} m */
export function matDet(m) {
  return m.a * m.d - m.b * m.c;
}

/**
 * @param {Mat2} m
 * @param {number} x
 * @param {number} y
 */
export function matAplicar(m, x, y) {
  return { x: m.a * x + m.c * y, y: m.b * x + m.d * y };
}

/**
 * L = Lpai * Lfilha (aplica filha primeiro).
 * @param {Mat2} pai
 * @param {Mat2} filha
 * @returns {Mat2}
 */
export function matMultiplicar(pai, filha) {
  return {
    a: pai.a * filha.a + pai.c * filha.b,
    b: pai.b * filha.a + pai.d * filha.b,
    c: pai.a * filha.c + pai.c * filha.d,
    d: pai.b * filha.c + pai.d * filha.d,
  };
}

/**
 * @param {Mat2} m
 * @returns {Mat2 | null}
 */
export function matInversa(m) {
  const det = matDet(m);
  if (Math.abs(det) < 1e-12) return null;
  const inv = 1 / det;
  return {
    a: m.d * inv,
    b: -m.b * inv,
    c: -m.c * inv,
    d: m.a * inv,
  };
}

/**
 * Ordem canvas atual: R · Shear · S (scale local → shear → rotate).
 * @param {number} rotRad
 * @param {number} shear
 * @param {number} sx
 * @param {number} sy
 * @returns {Mat2}
 */
export function matDeRotShearEscala(rotRad, shear, sx, sy) {
  const cos = Math.cos(rotRad);
  const sin = Math.sin(rotRad);
  // Shear H = [1 shear; 0 1], S = [sx 0; 0 sy], R = [cos -sin; sin cos]
  // H·S = [sx, shear*sy; 0, sy]
  // R·(H·S)
  const hsA = sx;
  const hsC = shear * sy;
  const hsD = sy;
  return {
    a: cos * hsA,
    b: sin * hsA,
    c: cos * hsC - sin * hsD,
    d: sin * hsC + cos * hsD,
  };
}

/**
 * Escala nos eixos locais (direita): L · S.
 * @param {Mat2} m
 * @param {number} sx
 * @param {number} sy
 * @returns {Mat2}
 */
export function matEscalaLocal(m, sx, sy) {
  return {
    a: m.a * sx,
    b: m.b * sx,
    c: m.c * sy,
    d: m.d * sy,
  };
}

/**
 * Decompõe pra debug / compat (aproximado se houver shear).
 * @param {Mat2} m
 */
export function matExtrairRotEscala(m) {
  const sx = Math.hypot(m.a, m.b) * (Math.sign(m.a) || Math.sign(m.b) || 1);
  const sy = Math.hypot(m.c, m.d) * (Math.sign(m.d) || Math.sign(m.c) || 1);
  return {
    rotRad: Math.atan2(m.b, m.a),
    escalaX: sx || 1e-6,
    escalaY: sy || 1e-6,
  };
}
