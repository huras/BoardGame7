import * as THREE from "three";
import { criarBaseMorfo, criarMola, trecho } from "./morfo-braco.js";

/** Carcaça do emissor, saindo da luva. */
const CARCACA = {
  aneis: [[-0.19, 0.042], [-0.205, 0.046], [-0.25, 0.046], [-0.262, 0.04]],
  recolhido: 0.05,
  janela: [0.16, 0.6],
};

/** Bico do emissor: tubo fino com lente funda; as garras ficam presas na borda dele. */
const EMISSOR = {
  aneis: [[-0.252, 0.032], [-0.268, 0.034], [-0.296, 0.03], [-0.303, 0.019], [-0.296, 0.014]],
  recolhido: 0.1,
  janela: [0.3, 0.82],
  yLente: -0.293,
  yNucleo: -0.33,
  ySaida: -0.318,
};

/**
 * Patas de aranha em volta do bico, em quatro segmentos: coxa, canela, tarso e unha.
 * Perfis [y, raio] partem da junta para −Y. Poses são ângulos (rad) de cada junta no
 * plano radial, relativos ao segmento anterior (positivo = curva para o eixo do cano).
 */
const GARRAS = {
  quantidade: 3,
  raio: 0.044,
  y: -0.255,
  segmentos: [
    { comprimento: 0.075, perfil: [[0.004, 0.006], [0, 0.0105], [-0.012, 0.0122], [-0.04, 0.0095], [-0.062, 0.0086], [-0.072, 0.0074], [-0.076, 0.004]] },
    { comprimento: 0.085, perfil: [[0.002, 0.005], [-0.002, 0.0086], [-0.012, 0.0095], [-0.032, 0.0076], [-0.062, 0.006], [-0.08, 0.0052], [-0.086, 0.003]] },
    { comprimento: 0.065, perfil: [[0.002, 0.004], [-0.002, 0.0064], [-0.009, 0.0068], [-0.04, 0.0047], [-0.06, 0.0039], [-0.066, 0.0021]] },
    { comprimento: 0.036, perfil: [[0.002, 0.0032], [-0.002, 0.0046], [-0.012, 0.0036], [-0.028, 0.0013], [-0.037, 0.0002]] },
  ],
  /** Espinhos no lado de fora: [segmento, y, comprimento, inclinação para trás]. */
  espinhos: [[0, -0.03, 0.016, 0.9], [1, -0.022, 0.015, 0.75], [1, -0.048, 0.012, 0.75], [2, -0.025, 0.009, 0.6]],
  janela: [0.55, 1],
  guardada: [-0.15, -2.7, 2.6, 1.0],
  repouso: [-0.9, 1.1, 0.35, 0.85],
  cavando: [-0.62, 1.45, 0.55, 1.0],
  /** Aperto seco no instante do tiro e escancaro logo depois, em onda da base para a unha. */
  aperto: [-0.45, 1.9, 0.95, 1.25],
  aberta: [-1.3, 1.3, -1.05, 1.45],
  tiro: { aperto: 0.035, soltar: 0.05, atrasos: [0, 0.022, 0.048, 0.075], subida: 0.06, volta: 0.6 },
  /** Golpes de cavar por segundo (cresce com a carga), amplitude por junta e defasagem da onda. */
  ritmo: [9, 19],
  golpe: [0.16, 0.45, 0.6, 0.7],
  defasagem: [0, 0.08, 0.17, 0.26],
  tremor: 0.05,
};

const COICE = { distancia: 0.026, rigidez: 1100, amortecimento: 38 };
const COR_LASER = new THREE.Color(0xb46cff);

/**
 * Braço-laser: carcaça e bico saem da luva, três garras de aranha abrem em volta da boca.
 * Na carga elas cavam o ar na frente do bico, cada vez mais rápido e nervoso, enquanto o
 * núcleo cresce entre as pontas; no disparo escancaram e voltam devagar.
 * @param {{ antebraco: THREE.Object3D, materiais: Record<string, THREE.Material> }} opcoes
 */
export function criarLaserBraco({ antebraco, materiais }) {
  const base = criarBaseMorfo(antebraco, "laser-braco", 113);
  const { raiz, deAneis, malha, guardar } = base;

  const carcaca = base.segmento(raiz, CARCACA.recolhido, CARCACA.janela);
  malha(deAneis(CARCACA.aneis), materiais.azul, carcaca.grupo);

  const materialFaixa = base.materialBrilho(0x1a0d26);
  materialFaixa.toneMapped = true;
  const faixa = new THREE.Mesh(guardar(new THREE.TorusGeometry(0.0465, 0.0026, 6, 28)), materialFaixa);
  faixa.rotation.x = Math.PI / 2;
  faixa.position.y = -0.228;
  carcaca.grupo.add(faixa);

  const emissor = base.segmento(raiz, EMISSOR.recolhido, EMISSOR.janela);
  const corpo = new THREE.Group();
  emissor.grupo.add(corpo);
  malha(deAneis(EMISSOR.aneis, { tampas: false }), materiais.branco, corpo);

  const materialLente = base.materialBrilho(0x14081f, 0.25);
  materialLente.emissive.copy(COR_LASER);
  const lente = new THREE.Mesh(guardar(new THREE.CylinderGeometry(0.016, 0.016, 0.003, 18)), materialLente);
  lente.position.y = EMISSOR.yLente;
  corpo.add(lente);

  const materialNucleo = base.materialBrilho(0xffffff, 0.2);
  materialNucleo.emissive.copy(COR_LASER);
  const nucleo = new THREE.Mesh(guardar(new THREE.IcosahedronGeometry(0.011, 1)), materialNucleo);
  nucleo.position.y = EMISSOR.yNucleo;
  corpo.add(nucleo);

  const boca = new THREE.Object3D();
  boca.name = "boca-laser";
  boca.position.y = EMISSOR.ySaida;
  corpo.add(boca);

  // Quitina preta e lustrosa; juntas foscas com uma costura violeta que acende com a carga.
  const materialQuitina = guardar(new THREE.MeshStandardMaterial({ color: 0x0b0b0f, roughness: 0.26, metalness: 0.55 }));
  const materialJunta = guardar(new THREE.MeshStandardMaterial({ color: 0x17161c, roughness: 0.55, metalness: 0.3 }));
  const materialPonta = base.materialBrilho(0x1a0d26, 0.3);
  materialPonta.emissive.copy(COR_LASER);

  const geoSegmentos = GARRAS.segmentos.map((s) => deAneis(s.perfil, { lados: 7, expoente: 1.6 }));
  const geoJunta = guardar(new THREE.IcosahedronGeometry(0.0088, 0));
  const geoCostura = guardar(new THREE.TorusGeometry(0.0078, 0.0013, 5, 14));
  geoCostura.rotateY(Math.PI / 2);
  const geoEspinho = guardar(new THREE.ConeGeometry(0.0024, 1, 4));
  geoEspinho.translate(0, 0.5, 0);
  const geoPonta = guardar(new THREE.IcosahedronGeometry(0.0022, 0));

  const garras = [];
  for (let k = 0; k < GARRAS.quantidade; k += 1) {
    const ang = (k / GARRAS.quantidade) * Math.PI * 2;
    const pivo = new THREE.Group();
    pivo.rotation.y = ang;
    pivo.position.set(Math.sin(ang) * GARRAS.raio, GARRAS.y, Math.cos(ang) * GARRAS.raio);
    corpo.add(pivo);

    // Cadeia de juntas: cada uma gira em X e carrega o próprio segmento para −Y.
    const juntas = [];
    let pai = pivo;
    GARRAS.segmentos.forEach((s, i) => {
      const junta = new THREE.Group();
      if (i > 0) junta.position.y = -GARRAS.segmentos[i - 1].comprimento;
      pai.add(junta);
      malha(geoJunta, materialJunta, junta).scale.setScalar(1 - i * 0.18);
      malha(geoCostura, materialPonta, junta, false).scale.setScalar(1 - i * 0.18);
      malha(geoSegmentos[i], materialQuitina, junta);
      juntas.push(junta);
      pai = junta;
    });
    for (const [i, y, comprimento, inclinacao] of GARRAS.espinhos) {
      const espinho = malha(geoEspinho, materialQuitina, juntas[i]);
      espinho.position.set(0, y, GARRAS.segmentos[i].perfil[2][1] * 0.8);
      espinho.rotation.x = inclinacao;
      espinho.scale.set(1, comprimento, 1);
    }
    const ponta = new THREE.Object3D();
    ponta.position.y = -GARRAS.segmentos[GARRAS.segmentos.length - 1].comprimento;
    pai.add(ponta);
    malha(geoPonta, materialPonta, ponta, false);
    garras.push({ pivo, juntas, ponta, fase: k * 0.37, semente: k * 2.3 + 0.7 });
  }

  const coice = criarMola(COICE);
  const estado = { carga: 0, desdeTiro: Infinity, flash: 0, tempo: 0 };
  let progresso = 0;
  let montagem = 0;

  /** @param {number} t 0 = guardado, 1 = laser pronto */
  function definirProgresso(t) {
    progresso = THREE.MathUtils.clamp(t, 0, 1);
    raiz.visible = progresso > 0.12;
    carcaca.aplicar(progresso);
    emissor.aplicar(progresso);
    montagem = THREE.MathUtils.smoothstep(trecho(progresso, GARRAS.janela), 0, 1);
  }

  /** @param {number} fracao 0..1 da carga */
  function definirCarga(fracao) {
    estado.carga = THREE.MathUtils.clamp(fracao, 0, 1);
  }

  /** Disparo: garras apertam e escancaram, núcleo estoura e o bico dá coice. */
  function disparar() {
    estado.desdeTiro = 0;
    estado.flash = 1;
    coice.chutar(COICE.distancia * COICE.rigidez * 0.12);
  }

  /** Envelope do escancaro de uma junta: sobe rápido depois do atraso e volta devagar. */
  function escancaro(t) {
    const { subida, volta } = GARRAS.tiro;
    if (t <= 0) return 0;
    if (t < subida) return THREE.MathUtils.smoothstep(t / subida, 0, 1);
    return 1 - THREE.MathUtils.smoothstep((t - subida) / volta, 0, 1);
  }

  function atualizar(dt) {
    estado.tempo += dt;
    estado.desdeTiro += dt;
    estado.flash = Math.max(0, estado.flash - dt * 7);
    corpo.position.y = coice.atualizar(dt);

    const a = estado.carga;
    const nervoso = Math.pow(a, 0.6);
    const ritmo = THREE.MathUtils.lerp(GARRAS.ritmo[0], GARRAS.ritmo[1], a);
    const { guardada, repouso, cavando, aperto, aberta, golpe, defasagem, tiro } = GARRAS;
    const t = estado.desdeTiro;
    const apertando = t < tiro.aperto ? t / tiro.aperto : Math.max(0, 1 - (t - tiro.aperto) / tiro.soltar);
    for (const g of garras) {
      // Golpe de cavar: cada junta puxa para o centro e volta, atrasada em relação à anterior.
      g.fase = (g.fase + dt * ritmo * (0.85 + 0.15 * Math.sin(g.semente))) % 1;
      const tremor = Math.sin(estado.tempo * 61 + g.semente * 7) * Math.sin(estado.tempo * 37 + g.semente);
      for (let i = 0; i < g.juntas.length; i += 1) {
        const fase = g.fase - defasagem[i];
        const puxada = Math.pow(0.5 - 0.5 * Math.cos(fase * Math.PI * 2), 0.55) - 0.5;
        let ang = THREE.MathUtils.lerp(repouso[i], cavando[i], a) + nervoso * (golpe[i] * puxada + GARRAS.tremor * (1 + i * 0.5) * tremor);
        ang = THREE.MathUtils.lerp(ang, aperto[i], apertando);
        ang = THREE.MathUtils.lerp(ang, aberta[i], escancaro(t - tiro.aperto - tiro.atrasos[i]));
        g.juntas[i].rotation.x = THREE.MathUtils.lerp(guardada[i], ang, montagem);
      }
      g.pivo.scale.setScalar(0.35 + 0.65 * montagem);
    }

    const pronto = THREE.MathUtils.smoothstep(trecho(progresso, [0.8, 1]), 0, 1);
    const tremulo = 0.75 + 0.25 * Math.sin(estado.tempo * 47) * Math.sin(estado.tempo * 29);
    nucleo.visible = a > 0.02 || estado.flash > 0.02;
    nucleo.scale.setScalar((0.15 + a * 1.05) * (a > 0.6 ? tremulo + 0.25 : 1) + estado.flash * 1.6);
    materialNucleo.emissiveIntensity = (1.5 + a * 6 + estado.flash * 10) * pronto;
    materialLente.emissiveIntensity = (0.6 + a * 3.5 + estado.flash * 6) * pronto;
    materialPonta.emissiveIntensity = (0.3 + a * 3 * tremulo + estado.flash * 4) * pronto;
    materialFaixa.emissive.copy(COR_LASER);
    materialFaixa.emissiveIntensity = (0.35 + a * 1.6) * pronto;
  }

  definirProgresso(0);
  atualizar(0);

  return {
    id: "laser",
    boca,
    /** Pontas das garras (faíscas de cavar). */
    pontas: garras.map((g) => g.ponta),
    definirProgresso,
    definirCarga,
    disparar,
    atualizar,
    get progresso() {
      return progresso;
    },
    reiniciar() {
      coice.zerar();
      estado.carga = 0;
      estado.desdeTiro = Infinity;
      estado.flash = 0;
      definirProgresso(0);
      atualizar(0);
    },
    disposaveis: base.disposaveis,
  };
}
