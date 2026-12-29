/**
 * Voo arcade VTOL da Estrela de Fogo (sem Three.js): paira, anda para os lados, sobe e desce
 * relativo à câmera, com turbo. A posição é a do chão sob as sapatas do trem (a origem da nave).
 *
 * Velocidade horizontal e vertical seguem o comando com resposta exponencial (acelera e freia
 * sem passar do alvo); o nariz gira para a câmera com limite de giro; inclinação lateral sai da
 * aceleração lateral e do giro, arfagem da aceleração para a frente (nariz baixa acelerando e
 * levanta freando, como um VTOL). O volume de voo é uma caixa com teto por z: perto da borda a
 * nave é empurrada de volta (parede macia) e nunca passa do limite.
 *
 * Convenções iguais às do voo de chegada: rumo 0 = nariz para +z, inclinacao > 0 = asa direita
 * baixa, arfagem > 0 = nariz para cima. Guinada da câmera: a frente dela é (−sen, 0, −cos).
 */

export const CONFIG_VOO = Object.freeze({
  /** Velocidades máximas (m/s): cruzeiro, turbo e subida/descida. */
  cruzeiro: 18,
  turbo: 45,
  vertical: 9,
  /** Resposta (1/s) acelerando e freando (freia mais seco que acelera). */
  aceleracao: 1.6,
  freio: 2.4,
  respostaVertical: 2.6,
  /** Giro do nariz: resposta (1/s) e limite (rad/s). */
  respostaGiro: 3.2,
  giroMaximo: 1.5,
  /** Inclinação e arfagem visuais (rad) e o quanto cada aceleração (m/s²) vale. */
  inclinacaoMaxima: 0.55,
  porAceleracaoLateral: 0.045,
  porGiro: 0.28,
  arfagemMaxima: 0.24,
  porAceleracaoFrente: 0.03,
  respostaPose: 5,
  /** Parede macia: faixa (m) antes do limite em que a mola empurra de volta, e rigidez (1/s²). */
  faixaParede: 10,
  rigidezParede: 6,
  /** Abaixo desta altura (m) sobre o chão o pouso é permitido. */
  alturaPouso: 14,
  /** Pouso automático: descida (m/s) máxima e no toque, ganho por metro de altura e resposta (1/s). */
  descidaPouso: 5,
  descidaToque: 0.8,
  ganhoPouso: 0.7,
  respostaPouso: 6,
  /** Folga (m) acima do chão que já conta como encostado. */
  folgaChao: 0.04,
  /**
   * Pouso numa vaga: ganho (1/s) e velocidade máxima (m/s) até o centro, resposta da velocidade,
   * giro máximo (rad/s) até o rumo da vaga e o erro (m, rad) a partir do qual a descida começa a
   * ceder (só desce de verdade centrada e alinhada).
   */
  vaga: Object.freeze({ ganho: 1.1, velocidade: 11, resposta: 3, giroMaximo: 0.9, erroPosicao: 0.6, faixaPosicao: 3, erroRumo: 0.08, faixaRumo: 0.45 }),
});

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const anguloMaisCurto = (de, para) => Math.atan2(Math.sin(para - de), Math.cos(para - de));
const aproximar = (atual, alvo, resposta, dt) => atual + (alvo - atual) * (1 - Math.exp(-resposta * dt));

/**
 * Volume de voo: caixa em x/z, teto por z (o perfil da galeria) e raio da nave no plano e altura
 * do topo (deriva) acima da origem.
 * @typedef {{ xMin: number, xMax: number, zMin: number, zMax: number, tetoEm: (z: number) => number, raio: number, altura: number }} VolumeVoo
 *
 * @typedef {{ mover: { x: number, y: number }, subir: number, turbo: boolean, guinadaCamera: number, pousar?: boolean,
 *   vaga?: { x: number, z: number, rumo: number } | null }} ComandosVoo
 *   mover: −1..1 (y para a frente da câmera) · subir: −1..1 · pousar: piloto automático de pouso
 *   vaga: com pousar, centraliza e alinha nela antes de descer (deque com garras)
 */

/**
 * @param {typeof CONFIG_VOO} [config]
 */
export function criarFisicaVoo(config = CONFIG_VOO) {
  const estado = {
    posicao: { x: 0, y: 0, z: 0 },
    velocidade: { x: 0, y: 0, z: 0 },
    rumo: 0,
    inclinacao: 0,
    arfagem: 0,
    /** Giro atual do nariz (rad/s), para a inclinação. */
    giro: 0,
  };
  /** `aceleracao`: do comando neste quadro (m/s²), para a vetorização das nacelas. */
  const saida = { noChao: true, altura: 0, podePousar: true, velocidadeHorizontal: 0, turbo: 0, aceleracao: { x: 0, y: 0, z: 0 } };
  let turbo = 0;

  /** Mola da parede macia num eixo: empurra para dentro e corta a velocidade para fora. */
  function parede(eixo, valor, minimo, maximo, dt) {
    const v = estado.velocidade;
    const p = estado.posicao;
    const faixa = config.faixaParede;
    const dentroMin = valor - minimo;
    const dentroMax = maximo - valor;
    if (dentroMin < faixa) {
      const k = 1 - Math.max(0, dentroMin) / faixa;
      v[eixo] += config.rigidezParede * faixa * k * k * dt;
      if (v[eixo] < 0) v[eixo] *= 1 - k;
    }
    if (dentroMax < faixa) {
      const k = 1 - Math.max(0, dentroMax) / faixa;
      v[eixo] -= config.rigidezParede * faixa * k * k * dt;
      if (v[eixo] > 0) v[eixo] *= 1 - k;
    }
    p[eixo] = clamp(p[eixo], minimo, maximo);
  }

  return {
    estado,
    /** Põe a nave parada numa pose (pousada ou pairando). */
    colocar({ x, y, z }, rumo) {
      Object.assign(estado.posicao, { x, y, z });
      Object.assign(estado.velocidade, { x: 0, y: 0, z: 0 });
      estado.rumo = rumo;
      estado.inclinacao = 0;
      estado.arfagem = 0;
      estado.giro = 0;
      turbo = 0;
    },
    /**
     * Tira a componente da velocidade que entra numa superfície (colisão: a nave desliza).
     * @param {{ x: number, y: number, z: number }} n normal unitária apontando para fora da superfície
     */
    deslizar(n) {
      const v = estado.velocidade;
      const entrando = v.x * n.x + v.y * n.y + v.z * n.z;
      if (entrando >= 0) return;
      v.x -= n.x * entrando;
      v.y -= n.y * entrando;
      v.z -= n.z * entrando;
    },
    /**
     * @param {number} dt
     * @param {ComandosVoo} c
     * @param {{ chao: number, volume: VolumeVoo }} ambiente chao: y do chão sob a nave
     */
    atualizar(dt, c, { chao, volume }) {
      const p = estado.posicao;
      const v = estado.velocidade;
      const alturaAntes = p.y - chao;

      turbo = aproximar(turbo, c.turbo && !c.pousar ? 1 : 0, 2.5, dt);
      const maxima = config.cruzeiro + (config.turbo - config.cruzeiro) * turbo;
      let mx = c.pousar ? 0 : clamp(c.mover.x, -1, 1);
      let my = c.pousar ? 0 : clamp(c.mover.y, -1, 1);
      const intensidade = Math.hypot(mx, my);
      if (intensidade > 1) {
        mx /= intensidade;
        my /= intensidade;
      }
      const sg = Math.sin(c.guinadaCamera);
      const cg = Math.cos(c.guinadaCamera);
      let alvoX = (cg * mx - sg * my) * maxima;
      let alvoZ = (-sg * mx - cg * my) * maxima;
      const vaga = c.pousar ? c.vaga : null;
      /** Pouso na vaga: o quanto já dá para descer (1 centrada e alinhada). */
      let liberaDescida = 1;
      let faltaVaga = 0;
      if (vaga) {
        const cv = config.vaga;
        const dx = vaga.x - p.x;
        const dz = vaga.z - p.z;
        const distancia = Math.hypot(dx, dz);
        const rapidez = Math.min(cv.velocidade, distancia * cv.ganho);
        alvoX = distancia > 1e-4 ? (dx / distancia) * rapidez : 0;
        alvoZ = distancia > 1e-4 ? (dz / distancia) * rapidez : 0;
        faltaVaga = anguloMaisCurto(estado.rumo, vaga.rumo);
        liberaDescida =
          clamp(1 - (distancia - cv.erroPosicao) / cv.faixaPosicao, 0, 1) *
          clamp(1 - (Math.abs(faltaVaga) - cv.erroRumo) / cv.faixaRumo, 0, 1);
      }
      const acelerando = alvoX * v.x + alvoZ * v.z > 0 && Math.hypot(alvoX, alvoZ) > Math.hypot(v.x, v.z);
      const resposta = vaga ? config.vaga.resposta : acelerando ? config.aceleracao : config.freio;
      const vxAntes = v.x;
      const vzAntes = v.z;
      v.x = aproximar(v.x, alvoX, resposta, dt);
      v.z = aproximar(v.z, alvoZ, resposta, dt);

      // Pouso: descida proporcional à altura (aproximação exponencial do chão), com piso no toque.
      // Na vaga, segura a altura até centrar e alinhar.
      const alvoY = c.pousar
        ? -clamp(alturaAntes * config.ganhoPouso, config.descidaToque, config.descidaPouso) * liberaDescida
        : clamp(c.subir, -1, 1) * config.vertical * (1 + turbo * 0.5);
      const vyAntes = v.y;
      v.y = aproximar(v.y, alvoY, c.pousar ? config.respostaPouso : config.respostaVertical, dt);

      // O nariz segue a câmera enquanto há comando (pairando parada, a câmera orbita livre); na
      // vaga, vai para o rumo dela (pirueta sobre o deque).
      const rumoCamera = c.guinadaCamera + Math.PI;
      const comando = intensidade > 0.1 && !c.pousar;
      const falta = vaga ? faltaVaga : comando ? anguloMaisCurto(estado.rumo, rumoCamera) : 0;
      const giroLimite = vaga ? config.vaga.giroMaximo : config.giroMaximo;
      const giroAlvo = clamp(falta * config.respostaGiro, -giroLimite, giroLimite);
      estado.giro = aproximar(estado.giro, giroAlvo, 6, dt);
      estado.rumo += estado.giro * dt;

      p.x += v.x * dt;
      p.y += v.y * dt;
      p.z += v.z * dt;

      parede("x", p.x, volume.xMin + volume.raio, volume.xMax - volume.raio, dt);
      parede("z", p.z, volume.zMin + volume.raio, volume.zMax - volume.raio, dt);
      const teto = Math.min(volume.tetoEm(p.z - volume.raio), volume.tetoEm(p.z + volume.raio)) - volume.altura;
      if (p.y > teto - config.faixaParede * 0.5) {
        const k = clamp((p.y - (teto - config.faixaParede * 0.5)) / (config.faixaParede * 0.5), 0, 1);
        v.y -= config.rigidezParede * config.faixaParede * 0.5 * k * k * dt;
        if (v.y > 0) v.y *= 1 - k;
      }
      p.y = Math.min(p.y, teto);

      let noChao = false;
      if (p.y <= chao + config.folgaChao) {
        p.y = chao;
        if (v.y < 0) v.y = 0;
        noChao = true;
      }

      // Pose visual pela aceleração no referencial do nariz.
      const ax = (v.x - vxAntes) / Math.max(dt, 1e-4);
      const az = (v.z - vzAntes) / Math.max(dt, 1e-4);
      saida.aceleracao.x = ax;
      saida.aceleracao.y = noChao ? 0 : (v.y - vyAntes) / Math.max(dt, 1e-4);
      saida.aceleracao.z = az;
      const sr = Math.sin(estado.rumo);
      const cr = Math.cos(estado.rumo);
      const frente = ax * sr + az * cr;
      // Direita da nave (rumo 0 → −x): asa direita baixa acelerando para a direita. Giro positivo
      // leva o nariz para +x, que é curva à esquerda: inclina para a esquerda.
      const direita = -(ax * cr - az * sr);
      const inclinacaoAlvo = noChao
        ? 0
        : clamp(direita * config.porAceleracaoLateral - estado.giro * config.porGiro, -config.inclinacaoMaxima, config.inclinacaoMaxima);
      const arfagemAlvo = noChao ? 0 : clamp(-frente * config.porAceleracaoFrente, -config.arfagemMaxima, config.arfagemMaxima);
      estado.inclinacao = aproximar(estado.inclinacao, inclinacaoAlvo, config.respostaPose, dt);
      estado.arfagem = aproximar(estado.arfagem, arfagemAlvo, config.respostaPose, dt);

      saida.noChao = noChao;
      saida.altura = p.y - chao;
      saida.podePousar = saida.altura <= config.alturaPouso;
      saida.velocidadeHorizontal = Math.hypot(v.x, v.z);
      saida.turbo = turbo;
      return saida;
    },
  };
}

/**
 * Teto de um perfil (z, y) em forma de pontos ordenados por z: interpolação linear, as pontas
 * seguram o primeiro/último valor.
 * @param {[number, number][]} perfil
 * @returns {(z: number) => number}
 */
export function tetoDoPerfil(perfil) {
  return (z) => {
    if (z <= perfil[0][0]) return perfil[0][1];
    for (let i = 1; i < perfil.length; i += 1) {
      const [z1, y1] = perfil[i];
      if (z <= z1) {
        const [z0, y0] = perfil[i - 1];
        return z1 === z0 ? Math.min(y0, y1) : y0 + ((y1 - y0) * (z - z0)) / (z1 - z0);
      }
    }
    return perfil.at(-1)[1];
  };
}
