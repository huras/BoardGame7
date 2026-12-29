/**
 * Câmera de referência de uma composição. Os elementos são posicionados em coordenadas de tela
 * (u da esquerda, v do topo, 0..1 num quadro 16:9) e projetados no mundo.
 * @param {{ aspecto?: number, fov: number, altura: number, horizonte: number }} config
 */
export function criarEnquadramento({ aspecto = 16 / 9, fov, altura, horizonte }) {
  const ENQUADRAMENTO = Object.freeze({ aspecto, fov, altura, horizonte });
  const TAN = Math.tan((fov * Math.PI) / 360);
  /** Inclinação para baixo que põe o horizonte na altura desejada. */
  const INCLINACAO = Math.atan((1 - 2 * horizonte) * TAN);
  const POSICAO_CAMERA = Object.freeze([0, altura, 0]);
  const c = Math.cos(INCLINACAO);
  const s = Math.sin(INCLINACAO);

  /** Direção unitária do raio que passa por (u, v). */
  function direcaoTela(u, v) {
    const x = (u * 2 - 1) * TAN * aspecto;
    const y = (1 - v * 2) * TAN;
    // Gira em torno de X para baixo.
    const dy = y * c - s;
    const dz = -c - y * s;
    const l = Math.hypot(x, dy, dz);
    return [x / l, dy / l, dz / l];
  }

  /** Ponto do raio (u, v) a `distancia` da câmera. */
  function pontoTela(u, v, distancia) {
    const d = direcaoTela(u, v);
    return [d[0] * distancia, altura + d[1] * distancia, d[2] * distancia];
  }

  /** Onde o raio (u, v) cruza o plano horizontal `y`. */
  function noPlano(u, v, y = 0) {
    const d = direcaoTela(u, v);
    const t = (y - altura) / d[1];
    return [d[0] * t, y, d[2] * t];
  }

  /** Projeta um ponto do mundo de volta para (u, v). */
  function paraTela(x, y, z) {
    const ry = y - altura;
    const frente = -z * c - ry * s;
    const cima = ry * c - z * s;
    return [(x / frente / (TAN * aspecto)) * 0.5 + 0.5, 0.5 - (cima / frente / TAN) * 0.5];
  }

  /** Altura no mundo que aparece em `v` à distância horizontal `d` no centro da tela. */
  function alturaNaTela(v, d) {
    const r = direcaoTela(0.5, v);
    return altura + (r[1] / -r[2]) * d;
  }

  /** Metros por unidade de altura de tela a uma dada distância. */
  const escalaTela = (distancia) => 2 * TAN * distancia;

  /** Campo de visão vertical para a tela atual: preserva a largura em telas estreitas. */
  function fovPara(asp) {
    if (asp >= aspecto) return fov;
    const minimo = Math.max(asp, 1.2);
    const tan = (TAN * aspecto) / minimo;
    return (Math.atan(tan) * 360) / Math.PI;
  }

  return { ENQUADRAMENTO, INCLINACAO, POSICAO_CAMERA, direcaoTela, pontoTela, noPlano, paraTela, alturaNaTela, escalaTela, fovPara };
}
