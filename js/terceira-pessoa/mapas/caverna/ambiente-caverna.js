import * as THREE from "three";

/**
 * Ambiente da caverna: três zonas misturadas com suavidade no tempo.
 * - quente (câmaras de rocha): neblina alaranjada, hemisfério com chão de lava (luz que sobe),
 *   luz-chave baixa e quente;
 * - fria (tubos): neblina azulada mais densa, hemisfério frio e reflexo maior no metal;
 * - externa (galeria aberta para o cânion): neblina rala e cinza de fim de tarde, céu claro.
 * A luz-chave tem sombra presa à grade de texels e segue a jogadora.
 *
 * `fatorCeu` (0..1, de quem cria a caverna) diz quanto céu a jogadora enxerga: escala o hemisfério
 * e a chave, para o corpo e a nave escurecerem no fundo da galeria.
 */

const ZONAS = {
  quente: {
    neblina: 0x1c0a05,
    densidade: 0.02,
    ceu: 0xb08978,
    chao: 0xd4683a,
    hemisferio: 1.95,
    chave: 0xffcaa4,
    intensidadeChave: 3.4,
    exposicao: 1.05,
    reflexo: 0.28,
    direcao: [0.45, 1, 0.25],
    sombras: 0x2c1a24,
    luzes: 0xffb486,
    vinheta: 0.5,
  },
  fria: {
    neblina: 0x080b10,
    densidade: 0.03,
    ceu: 0x8ea6c4,
    chao: 0x1c1d22,
    hemisferio: 0.6,
    chave: 0xbcd2f0,
    intensidadeChave: 0.35,
    exposicao: 1.1,
    reflexo: 0.55,
    direcao: [0.45, 1, 0.25],
    sombras: 0x2c1a24,
    luzes: 0xffb486,
    vinheta: 0.5,
  },
  externa: {
    neblina: 0x77737a,
    // Exponencial ao quadrado: ~35% de véu na parede sul (~260 m), a serra (~800 m) some.
    densidade: 0.0025,
    ceu: 0xa9b6c8,
    chao: 0x3b3633,
    hemisferio: 2.4,
    chave: 0xc8d4e6,
    intensidadeChave: 0.9,
    exposicao: 1.2,
    reflexo: 0.6,
    // A "chave" é o céu entrando pela frente aberta (sul), alta.
    direcao: [0.15, 1, 0.75],
    // Sombras só levemente frias: o tom da caverna esmagaria a rocha na sombra do cânion.
    sombras: 0x5c5e6c,
    luzes: 0xf2c2a0,
    vinheta: 0.42,
  },
};
const NOMES = /** @type {const} */ (["quente", "fria", "externa"]);

const SOMBRA = {
  distancia: 24,
  meia: 13,
  mapa: 2048,
};

/** Quanto mais rápido a zona converge (1/s): atravessar uma escotilha leva ~0,7 s. */
const TAXA_ZONA = 3.2;

/**
 * @param {{ grupo: THREE.Group, reflexo: THREE.Texture | null, fatorCeu?: { value: number } }} p
 */
export function criarAmbienteCaverna({ grupo, reflexo, fatorCeu = { value: 1 } }) {
  const zonas = NOMES.map((n) => ZONAS[n]);
  const cores = Object.fromEntries(
    ["neblina", "ceu", "chao", "chave", "sombras", "luzes"].map((c) => [c, zonas.map((z) => new THREE.Color(z[c]))]),
  );
  const direcoes = zonas.map((z) => new THREE.Vector3(...z.direcao).normalize());
  const q = ZONAS.quente;

  const chave = new THREE.DirectionalLight(q.chave, q.intensidadeChave);
  chave.castShadow = true;
  chave.shadow.mapSize.set(SOMBRA.mapa, SOMBRA.mapa);
  chave.shadow.camera.near = 1;
  chave.shadow.camera.far = SOMBRA.distancia * 2.2;
  for (const lado of ["left", "bottom"]) chave.shadow.camera[lado] = -SOMBRA.meia;
  for (const lado of ["right", "top"]) chave.shadow.camera[lado] = SOMBRA.meia;
  chave.shadow.bias = -0.0005;
  chave.shadow.normalBias = 0.03;
  const desvio = direcoes[0].clone().multiplyScalar(SOMBRA.distancia);
  const hemisferio = new THREE.HemisphereLight(q.ceu, q.chao, q.hemisferio);
  grupo.add(chave, chave.target, hemisferio);

  const texel = (SOMBRA.meia * 2) / SOMBRA.mapa;
  function seguirSombra(alvo) {
    const x = Math.round(alvo.x / texel) * texel;
    const y = Math.round(alvo.y / texel) * texel;
    const z = Math.round(alvo.z / texel) * texel;
    chave.target.position.set(x, y, z);
    chave.position.set(x, y, z).add(desvio);
  }

  const configuracao = {
    fundo: new THREE.Color(q.neblina),
    neblina: { tipo: "exponencial", cor: q.neblina, densidade: q.densidade },
    exposicao: q.exposicao,
    reflexo,
    intensidadeReflexo: q.reflexo,
    // A galeria enxerga quilômetros de cânion.
    // Perto em 0,2: com 2 km de alcance, o depth de 24 bits precisa da folga no plano próximo.
    visao: { perto: 0.2, longe: 2000 },
    posProcesso: {
      bloom: { forca: 0.8, raio: 0.55, limiar: 1.35 },
      // Sombras, luzes e vinheta misturadas por zona (o pós-processo relê o grading a cada quadro).
      grading: { vinheta: q.vinheta, saturacao: 1.12, contraste: 1.08, sombras: new THREE.Color(q.sombras), luzes: new THREE.Color(q.luzes), grao: 0.035 },
    },
  };

  /** Pesos atuais e alvo de cada zona (somam 1). */
  const pesos = [1, 0, 0];
  const alvos = [1, 0, 0];
  let mudou = true;
  const base = { hemisferio: q.hemisferio, chave: q.intensidadeChave };

  /** Mistura ponderada de um número das zonas. */
  const misturar = (campo) => zonas.reduce((s, z, i) => s + z[campo] * pesos[i], 0);
  function misturarCor(destino, lista) {
    destino.setRGB(0, 0, 0);
    for (let i = 0; i < lista.length; i += 1) {
      destino.r += lista[i].r * pesos[i];
      destino.g += lista[i].g * pesos[i];
      destino.b += lista[i].b * pesos[i];
    }
    return destino;
  }

  function aplicar(renderer) {
    if (mudou) {
      mudou = false;
      misturarCor(hemisferio.color, cores.ceu);
      misturarCor(hemisferio.groundColor, cores.chao);
      misturarCor(chave.color, cores.chave);
      base.hemisferio = misturar("hemisferio");
      base.chave = misturar("intensidadeChave");
      misturarCor(configuracao.fundo, cores.neblina);
      const { grading } = configuracao.posProcesso;
      misturarCor(grading.sombras, cores.sombras);
      misturarCor(grading.luzes, cores.luzes);
      grading.vinheta = misturar("vinheta");
      desvio.set(0, 0, 0);
      for (let i = 0; i < direcoes.length; i += 1) desvio.addScaledVector(direcoes[i], pesos[i]);
      desvio.normalize().multiplyScalar(SOMBRA.distancia);
      const cena = grupo.parent;
      if (cena?.fog?.isFogExp2) {
        cena.fog.color.copy(configuracao.fundo);
        // Densidade em escala logarítmica: a transição caverna→galeria não fica "lavada".
        cena.fog.density = Math.exp(zonas.reduce((s, z, i) => s + Math.log(z.densidade) * pesos[i], 0));
      }
      if (cena?.background?.isColor) cena.background.copy(configuracao.fundo);
      if (cena) cena.environmentIntensity = misturar("reflexo");
      renderer.toneMappingExposure = misturar("exposicao");
    }
    hemisferio.intensity = base.hemisferio * fatorCeu.value;
    chave.intensity = base.chave * fatorCeu.value;
  }

  return {
    configuracao,
    seguirSombra,
    /** Peso atual da zona externa (0..1): quem cria a caverna mistura o `fatorCeu` com ele. */
    get pesoExterna() {
      return pesos[2];
    },
    /** Densidade atual da neblina (para os efeitos aditivos que fazem a própria neblina). */
    get densidade() {
      return grupo.parent?.fog?.density ?? q.densidade;
    },
    /** @param {"quente" | "fria" | "externa"} nome */
    definirZona(nome) {
      const i = Math.max(0, NOMES.indexOf(nome));
      for (let k = 0; k < alvos.length; k += 1) alvos[k] = k === i ? 1 : 0;
    },
    /** @param {number} dt @param {THREE.WebGLRenderer} renderer */
    atualizar(dt, renderer) {
      const a = 1 - Math.exp(-TAXA_ZONA * dt);
      for (let k = 0; k < pesos.length; k += 1) {
        const antes = pesos[k];
        pesos[k] += (alvos[k] - pesos[k]) * a;
        if (Math.abs(alvos[k] - pesos[k]) < 0.001) pesos[k] = alvos[k];
        if (Math.abs(antes - pesos[k]) > 1e-5) mudou = true;
      }
      aplicar(renderer);
    },
    liberar() {
      chave.dispose();
      hemisferio.dispose();
    },
  };
}
