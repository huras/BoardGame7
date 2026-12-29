/**
 * Caça por arremesso de lança: cenário sorteado, força oscilante e balística.
 * Unidades em metros e segundos; y cresce para cima, chão em y = 0.
 */

export const CONFIG_CACA = Object.freeze({
  gravidade: 9.8,
  distanciaMin: 12,
  distanciaMax: 30,
  alturaJogadorMax: 5,
  alturaAlvoMax: 7,
  larguraRocha: 3,
  /** Ombro do caçador acima dos pés. */
  alturaOmbro: 1.45,
  alturaJogador: 1.8,
  larguraAlvo: 2.2,
  alturaAlvo: 1.5,
  velocidadeMin: 6,
  velocidadeMax: 22,
  /** Ida e volta completa da força (s). */
  periodoForca: 1.5,
  comprimentoLanca: 1.8,
  /** Zona de acerto cresce 10% por nível de caça (até +60%). */
  bonusZonaPorNivel: 0.1,
  bonusZonaMax: 0.6,
  /** A lança some depois de sair tanto assim do enquadramento. */
  margemFuga: 15,
  /** Acima desta distância entram 2 obstáculos no caminho. */
  distanciaDoisObstaculos: 20,
  larguraObstaculoMin: 1.2,
  larguraObstaculoMax: 2.4,
  /** Quanto o obstáculo passa da linha reta ombro → presa. */
  folgaObstaculoMin: 2,
  folgaObstaculoMax: 5,
  /** Mínimo acima da linha reta, mesmo depois de rebaixar para ter solução. */
  folgaObstaculoPiso: 0.8,
});

/**
 * @typedef {{
 *   lado: 1 | -1,
 *   jogador: { x: number, y: number },
 *   alvo: { x: number, y: number },
 *   presa: { largura: number, altura: number },
 *   ombro: { x: number, y: number },
 *   zona: { cx: number, cy: number, rx: number, ry: number },
 *   rochas: { x: number, largura: number, altura: number, obstaculo?: boolean }[],
 *   limites: { minX: number, maxX: number, minY: number, maxY: number },
 * }} CenarioCaca
 */

/**
 * @param {number} min
 * @param {number} max
 * @param {() => number} aleatorio
 */
function sortear(min, max, aleatorio) {
  return min + (max - min) * aleatorio();
}

/**
 * Sorteia lado, distância, alturas e obstáculos que bloqueiam o tiro reto:
 * a presa só é alcançável em arco. Rebaixa os obstáculos até existir trajetória.
 * `proporcaoPresa` (largura/altura do recorte) ajusta a largura da presa e da
 * zona de acerto à silhueta; sem ela, vale a caixa padrão.
 * @param {{ nivelCaca?: number, proporcaoPresa?: number | null, aleatorio?: () => number }} [opcoes]
 * @returns {CenarioCaca}
 */
export function gerarCenarioCaca({
  nivelCaca = 0,
  proporcaoPresa = null,
  aleatorio = Math.random,
} = {}) {
  const c = CONFIG_CACA;
  const presa = {
    largura:
      proporcaoPresa && proporcaoPresa > 0 ? c.alturaAlvo * proporcaoPresa : c.larguraAlvo,
    altura: c.alturaAlvo,
  };
  const lado = aleatorio() < 0.5 ? -1 : 1;
  const distancia = sortear(c.distanciaMin, c.distanciaMax, aleatorio);
  const alturaJog = sortear(0, c.alturaJogadorMax, aleatorio);
  const alturaAlvo = sortear(0, c.alturaAlvoMax, aleatorio);

  const jogador = { x: 0, y: alturaJog };
  const alvo = { x: lado * distancia, y: alturaAlvo };
  const ombro = { x: jogador.x, y: jogador.y + c.alturaOmbro };
  const bonus = Math.min(c.bonusZonaMax, Math.max(0, nivelCaca) * c.bonusZonaPorNivel);
  const zona = {
    cx: alvo.x,
    cy: alvo.y + presa.altura / 2,
    rx: (presa.largura / 2) * (1 + bonus),
    ry: (presa.altura / 2) * (1 + bonus),
  };

  const bases = [jogador, alvo]
    .filter((p) => p.y > 0.05)
    .map((p) => ({ x: p.x, largura: c.larguraRocha, altura: p.y }));

  const faixas =
    distancia > c.distanciaDoisObstaculos
      ? [
          [0.28, 0.45],
          [0.55, 0.72],
        ]
      : [[0.35, 0.65]];
  const obstaculos = faixas.map(([de, ate]) => {
    const t = sortear(de, ate, aleatorio);
    const linha = ombro.y + (zona.cy - ombro.y) * t;
    return {
      x: lado * distancia * t,
      largura: sortear(c.larguraObstaculoMin, c.larguraObstaculoMax, aleatorio),
      linha,
      folga: sortear(c.folgaObstaculoMin, c.folgaObstaculoMax, aleatorio),
    };
  });

  const montar = (fator) => {
    const rochas = [
      ...bases,
      ...obstaculos.map((o) => ({
        x: o.x,
        largura: o.largura,
        altura: o.linha + Math.max(c.folgaObstaculoPiso, o.folga * fator),
        obstaculo: true,
      })),
    ];
    const topo = Math.max(...rochas.map((r) => r.altura), ombro.y, zona.cy);
    return Object.freeze({
      lado,
      jogador,
      alvo,
      presa,
      ombro,
      zona,
      rochas,
      limites: {
        minX: Math.min(jogador.x, alvo.x) - 4,
        maxX: Math.max(jogador.x, alvo.x) + 4,
        minY: -1,
        maxY: topo + 7,
      },
    });
  };

  let cenario = montar(1);
  for (let fator = 0.75; fator > 0 && !existeTrajetoria(cenario); fator -= 0.25) {
    cenario = montar(fator);
  }
  return cenario;
}

/**
 * Busca grossa de ângulo × força: há algum arremesso que acerta?
 * @param {CenarioCaca} cenario
 */
export function existeTrajetoria(cenario) {
  const dt = 1 / 120;
  const passosMax = 12 / dt;
  for (let graus = 0; graus <= 85; graus += 2.5) {
    const rad = (graus * Math.PI) / 180;
    const angulo = cenario.lado === 1 ? rad : Math.PI - rad;
    for (let forca = 0; forca <= 1.0001; forca += 0.04) {
      const lanca = criarLanca(cenario, angulo, forca);
      for (let i = 0; i < passosMax; i += 1) {
        const evento = avancarLanca(lanca, cenario, dt);
        if (evento === "acerto") return true;
        if (evento) break;
      }
    }
  }
  return false;
}

/**
 * Força normalizada (0..1) depois de segurar por `segundos`: vai e volta
 * entre mínimo e máximo sem parar.
 * @param {number} segundos
 */
export function forcaOscilante(segundos) {
  const fase = (segundos / CONFIG_CACA.periodoForca) * Math.PI * 2;
  return 0.5 - 0.5 * Math.cos(fase);
}

/**
 * @param {number} forca 0..1
 */
export function velocidadeDaForca(forca) {
  const c = CONFIG_CACA;
  const f = Math.min(1, Math.max(0, forca));
  return c.velocidadeMin + (c.velocidadeMax - c.velocidadeMin) * f;
}

/**
 * @typedef {{ x: number, y: number, vx: number, vy: number, rastro: { x: number, y: number }[] }} Lanca
 */

/**
 * Lança saindo do ombro; (x, y) é a ponta.
 * @param {CenarioCaca} cenario
 * @param {number} angulo rad, 0 = direita, π/2 = cima
 * @param {number} forca 0..1
 * @returns {Lanca}
 */
export function criarLanca(cenario, angulo, forca) {
  const v = velocidadeDaForca(forca);
  const metade = CONFIG_CACA.comprimentoLanca / 2;
  return {
    x: cenario.ombro.x + Math.cos(angulo) * metade,
    y: cenario.ombro.y + Math.sin(angulo) * metade,
    vx: Math.cos(angulo) * v,
    vy: Math.sin(angulo) * v,
    rastro: [],
  };
}

/**
 * @param {{ cx: number, cy: number, rx: number, ry: number }} zona
 * @param {number} x
 * @param {number} y
 */
function dentroDaZona(zona, x, y) {
  const dx = (x - zona.cx) / zona.rx;
  const dy = (y - zona.cy) / zona.ry;
  return dx * dx + dy * dy <= 1;
}

/**
 * @param {CenarioCaca} cenario
 * @param {number} x
 */
function alturaDoTerreno(cenario, x) {
  let h = 0;
  for (const r of cenario.rochas) {
    if (Math.abs(x - r.x) <= r.largura / 2) h = Math.max(h, r.altura);
  }
  return h;
}

/**
 * Avança a ponta da lança um passo de física.
 * @param {Lanca} lanca
 * @param {CenarioCaca} cenario
 * @param {number} dt
 * @returns {"acerto" | "chao" | "fuga" | null}
 */
export function avancarLanca(lanca, cenario, dt) {
  lanca.vy -= CONFIG_CACA.gravidade * dt;
  lanca.x += lanca.vx * dt;
  lanca.y += lanca.vy * dt;

  if (dentroDaZona(cenario.zona, lanca.x, lanca.y)) return "acerto";
  const chao = alturaDoTerreno(cenario, lanca.x);
  if (lanca.y <= chao) {
    lanca.y = chao;
    return "chao";
  }
  const { minX, maxX, minY } = cenario.limites;
  const m = CONFIG_CACA.margemFuga;
  if (lanca.x < minX - m || lanca.x > maxX + m || lanca.y < minY - m) return "fuga";
  return null;
}
