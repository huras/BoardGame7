import * as THREE from "three";

/**
 * Tipos de alvo do parque de tiro. Cada construtor recebe a definição do mapa e o contexto do
 * campo e devolve:
 * - `raiz`: Object3D já posicionado;
 * - `partes`: `{ objeto, forma, atingivel, travavel? }`, o colisor segue a pose de `objeto` (sem escala);
 *   `travavel`: os mísseis podem travar nela;
 * - `estruturas`: caixas estáticas no espaço da raiz (postes etc.), que barram o personagem;
 * - `atualizar(dt, t)`: movimento e reações;
 * - `atingir(parte, acerto)`: reage ao tiro e devolve o resultado (pontos, tipo, som, estilhaços)
 *   ou `null` se o tiro não conta.
 *
 * @typedef {{ ponto: THREE.Vector3, normal: THREE.Vector3, nivel: number, direcao: THREE.Vector3, poder?: number }} Acerto
 *   nivel: 0 rápido/laser · 1 médio · 2 carregado/explosão · poder: reforços do tiro carregado
 * @typedef {{
 *   pontos: number,
 *   tipo: "acerto" | "critico" | "ricochete",
 *   rotulo?: string,
 *   som: { nome: string, altura?: number },
 *   estilhacos?: { quantidade: number, cor: number | number[], forca?: number, tamanho?: number },
 * }} Resultado
 */

const BRANCO = new THREE.Color(1, 1, 1);
/** Quanto cada nível de tiro empurra o alvo; cada ponto de `poder` (tiro reforçado) soma 35%. */
const FORCA_NIVEL = [1, 1.7, 2.4];
const forcaDe = (a) => FORCA_NIVEL[a.nivel] * (1 + 0.35 * (a.poder ?? 0));
const SUBPASSO = 1 / 120;
const FAISCAS = { quantidade: 5, cor: [0xffe2a0, 0xffb347], forca: 2.6, tamanho: 0.022 };

/** Gerador determinístico (mulberry32): cada alvo tem o seu ritmo, igual a cada visita. */
export function criarAleatorio(semente) {
  let a = semente >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Mola amortecida 1D (ângulo) com subpassos fixos; `alvo` é o repouso. */
function criarMola(rigidez, amortecimento, inicial = 0) {
  const mola = {
    valor: inicial,
    vel: 0,
    alvo: inicial,
    chutar(v) {
      mola.vel += v;
    },
    atualizar(dt) {
      const passos = Math.max(1, Math.ceil(dt / SUBPASSO));
      const h = dt / passos;
      for (let i = 0; i < passos; i += 1) {
        mola.vel += (-(mola.valor - mola.alvo) * rigidez - mola.vel * amortecimento) * h;
        mola.valor += mola.vel * h;
      }
      return mola.valor;
    },
  };
  return mola;
}

/** Clarão branco no emissivo dos materiais (próprios do alvo) ao ser atingido. */
function criarPiscar(materiais) {
  const bases = materiais.map((m) => ({ cor: m.emissive.clone(), intensidade: m.emissiveIntensity }));
  let forca = 0;
  return {
    piscar(f = 1) {
      forca = Math.max(forca, f);
    },
    atualizar(dt) {
      if (forca <= 0) return;
      forca = Math.max(0, forca - dt * 7);
      materiais.forEach((m, i) => {
        m.emissive.copy(bases[i].cor).lerp(BRANCO, forca);
        m.emissiveIntensity = bases[i].intensidade + forca * 0.6;
      });
    },
  };
}

/** Sobe passando um pouco do tamanho final e assenta. */
function surgirElastico(t) {
  const c1 = 1.70158;
  const u = Math.min(1, Math.max(0, t)) - 1;
  return 1 + (c1 + 1) * u ** 3 + c1 * u ** 2;
}

function malha(geo, mat, sx, sy, sz, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.scale.set(sx, sy, sz);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function raizDe(def) {
  const raiz = new THREE.Group();
  raiz.position.fromArray(def.posicao);
  raiz.rotation.y = def.giro ?? 0;
  return raiz;
}

/** Âncora sem escala para o colisor; `rotX = π/2` deita o cilindro do Rapier (eixo Y) para +Z. */
function ancora(pai, rotX = 0, x = 0, y = 0, z = 0) {
  const o = new THREE.Object3D();
  o.rotation.x = rotX;
  o.position.set(x, y, z);
  pai.add(o);
  return o;
}

const tmpLocal = new THREE.Vector3();
const tmpDir = new THREE.Vector3();
const tmpQ = new THREE.Quaternion();
/** Ponto do mundo no espaço do objeto (com a escala dele: medidas normalizadas). */
const pontoLocal = (objeto, ponto) => objeto.worldToLocal(tmpLocal.copy(ponto));
/** Direção do mundo no espaço de rotação do objeto. */
function direcaoLocal(objeto, direcao) {
  objeto.getWorldQuaternion(tmpQ).invert();
  return tmpDir.copy(direcao).applyQuaternion(tmpQ);
}

/** Face de disco com a textura de anéis na frente e madeira atrás e na borda. */
function faceDeAneis(rec, raio, espessura) {
  const matFace = rec.clonar(rec.mat.aneis);
  const face = new THREE.Mesh(rec.geo.disco, [rec.mat.madeira, matFace, rec.mat.madeira]);
  face.scale.set(raio, raio, espessura);
  face.castShadow = true;
  face.receiveShadow = true;
  return { face, matFace };
}

/** Pontos por anel, de dentro para fora (a mosca é o centro do primeiro). */
const PONTOS_ANEIS = [10, 8, 6, 4, 2];
const FUROS_POR_ALVO = 14;

/** Alvo de anéis num poste: pontua pela distância ao centro, marca o furo e balança. */
function alvoCircular(def, { rec }) {
  const raio = def.raio ?? 0.5;
  const altura = def.altura ?? 1.4;
  const espessura = 0.05;
  const raiz = raizDe(def);
  const alturaPoste = altura - raio * 0.3;
  raiz.add(malha(rec.geo.caixa, rec.mat.metalEscuro, 0.5, 0.05, 0.36, 0, 0.025, -0.06));
  raiz.add(malha(rec.geo.caixa, rec.mat.madeira, 0.07, alturaPoste, 0.07, 0, alturaPoste / 2, -0.07));

  const pivo = new THREE.Group();
  pivo.position.y = altura;
  raiz.add(pivo);
  const { face, matFace } = faceDeAneis(rec, raio, espessura);
  pivo.add(face);
  const furos = Array.from({ length: FUROS_POR_ALVO }, () => {
    const furo = new THREE.Mesh(rec.geo.furo, rec.mat.furo);
    furo.scale.set(0.03 / raio, 0.03 / raio, 1);
    furo.visible = false;
    face.add(furo);
    return furo;
  });
  let proximoFuro = 0;

  const mola = criarMola(90, 7);
  const piscar = criarPiscar([matFace]);
  const parte = { objeto: ancora(pivo, Math.PI / 2), forma: { tipo: "cilindro", meiaAltura: espessura / 2, raio }, atingivel: true };

  return {
    raiz,
    partes: [parte],
    estruturas: [{ centro: [0, alturaPoste / 2, -0.07], meias: [0.035, alturaPoste / 2, 0.035] }],
    atualizar(dt) {
      pivo.rotation.x = mola.atualizar(dt);
      piscar.atualizar(dt);
    },
    /** @returns {Resultado} */
    atingir(_parte, a) {
      const l = pontoLocal(face, a.ponto);
      const d = Math.hypot(l.x, l.y);
      const furo = furos[proximoFuro % FUROS_POR_ALVO];
      proximoFuro += 1;
      furo.position.set(l.x, l.y, 0.52);
      furo.visible = true;
      mola.chutar(-(0.4 + l.y) * 3 * forcaDe(a));
      piscar.piscar(0.55);
      const anel = Math.min(PONTOS_ANEIS.length - 1, Math.floor(d * PONTOS_ANEIS.length));
      const mosca = d < 0.08;
      return {
        pontos: PONTOS_ANEIS[anel],
        tipo: mosca ? "critico" : "acerto",
        rotulo: mosca ? "MOSCA" : undefined,
        som: { nome: "baque", altura: 1.15 - anel * 0.05 },
        estilhacos: { quantidade: 6, cor: [0xf4f1ea, 0x8a6a4a], forca: 2.2, tamanho: 0.03 },
      };
    },
  };
}

/** Placa de aço com dobradiça (popper): tomba com o tiro e levanta sozinha depois. */
function alvoPlaca(def, { rec }) {
  const raiz = raizDe(def);
  raiz.add(malha(rec.geo.caixa, rec.mat.metalEscuro, 0.36, 0.04, 0.16, 0, 0.02, 0));
  const pivo = new THREE.Group();
  pivo.position.y = 0.04;
  raiz.add(pivo);
  const mat = rec.clonar(rec.mat.pintura);
  pivo.add(malha(rec.geo.caixa, mat, 0.28, 0.4, 0.025, 0, 0.2, 0));
  pivo.add(malha(rec.geo.disco, mat, 0.15, 0.15, 0.025, 0, 0.53, 0));

  const DEITADA = -1.52;
  const mola = criarMola(140, 10);
  const piscar = criarPiscar([mat]);
  let caidaPor = 0;
  const atingivel = () => mola.alvo === 0 && mola.valor > -0.35;
  const corpo = {
    objeto: ancora(pivo, 0, 0, 0.2, 0),
    forma: { tipo: "caixa", meias: { x: 0.14, y: 0.2, z: 0.02 } },
    get atingivel() {
      return atingivel();
    },
  };
  const cabeca = {
    objeto: ancora(pivo, Math.PI / 2, 0, 0.53, 0),
    forma: { tipo: "cilindro", meiaAltura: 0.02, raio: 0.15 },
    get atingivel() {
      return atingivel();
    },
  };

  return {
    raiz,
    partes: [corpo, cabeca],
    atualizar(dt) {
      if (mola.alvo !== 0) {
        caidaPor += dt;
        if (caidaPor > (def.tempoCaida ?? 2.6)) mola.alvo = 0;
      }
      let v = mola.atualizar(dt);
      if (v < DEITADA) {
        v = DEITADA;
        mola.valor = v;
        if (mola.vel < 0) mola.vel *= -0.25;
      }
      pivo.rotation.x = v;
      piscar.atualizar(dt);
    },
    /** @returns {Resultado | null} */
    atingir(parte, a) {
      if (!atingivel()) return null;
      mola.alvo = DEITADA;
      mola.chutar(-6 * forcaDe(a));
      caidaPor = 0;
      piscar.piscar(0.8);
      const naCabeca = parte === cabeca;
      return {
        pontos: naCabeca ? 10 : 5,
        tipo: naCabeca ? "critico" : "acerto",
        rotulo: naCabeca ? "CABEÇA" : undefined,
        som: { nome: "metal", altura: def.tom ?? 1 },
        estilhacos: FAISCAS,
      };
    },
  };
}

/** Placa num carrinho que corre de um lado ao outro do trilho (vai e volta em seno). */
function alvoTrilho(def, { rec }) {
  const comprimento = def.comprimento ?? 8;
  const periodo = def.periodo ?? 5;
  const altura = def.altura ?? 1.4;
  const lado = def.lado ?? 0.6;
  const raiz = raizDe(def);
  raiz.add(malha(rec.geo.caixa, rec.mat.metalEscuro, comprimento + 0.8, 0.1, 0.22, 0, 0.05, 0));
  for (const s of [-1, 1]) raiz.add(malha(rec.geo.caixa, rec.mat.pintura, 0.12, 0.3, 0.3, s * (comprimento / 2 + 0.4), 0.15, 0));

  const carro = new THREE.Group();
  raiz.add(carro);
  carro.add(malha(rec.geo.caixa, rec.mat.metalClaro, 0.42, 0.14, 0.3, 0, 0.17, 0));
  const topoMastro = altura - lado / 2;
  carro.add(malha(rec.geo.caixa, rec.mat.metalEscuro, 0.05, topoMastro - 0.24, 0.05, 0, (topoMastro + 0.24) / 2, -0.04));
  const giro = new THREE.Group();
  giro.position.y = altura;
  carro.add(giro);
  const mat = rec.clonar(rec.mat.perigo);
  const placa = malha(rec.geo.caixa, mat, lado, lado, 0.03);
  giro.add(placa);

  const mola = criarMola(30, 2.5);
  const piscar = criarPiscar([mat]);
  const parte = { objeto: ancora(giro), forma: { tipo: "caixa", meias: { x: lado / 2, y: lado / 2, z: 0.02 } }, atingivel: true };
  const omega = (Math.PI * 2) / periodo;

  return {
    raiz,
    partes: [parte],
    atualizar(dt, t) {
      carro.position.x = (comprimento / 2) * Math.sin(omega * t + (def.fase ?? 0));
      giro.rotation.y = mola.atualizar(dt);
      piscar.atualizar(dt);
    },
    /** @returns {Resultado} */
    atingir(_parte, a) {
      const l = pontoLocal(placa, a.ponto);
      // Lado da placa atingido gira para trás (o giro positivo em Y leva +X para −Z).
      mola.chutar((l.x * 20 + Math.sign(l.x || 1) * 3) * forcaDe(a));
      piscar.piscar(0.7);
      const mosca = Math.hypot(l.x, l.y) < 0.11;
      return {
        pontos: mosca ? 25 : 15,
        tipo: mosca ? "critico" : "acerto",
        rotulo: mosca ? "MOSCA" : undefined,
        som: { nome: "metal", altura: 1.3 },
        estilhacos: FAISCAS,
      };
    },
  };
}

/**
 * Disco num pêndulo de verdade (θ'' = −g/L·sen θ) com uma "bomba" de energia que mantém a
 * amplitude: o tiro empurra de fato e o balanço volta ao normal aos poucos.
 */
function alvoPendulo(def, { rec }) {
  const alturaPortico = def.altura ?? 4.2;
  const comprimento = def.comprimento ?? 2.6;
  const amplitude = def.amplitude ?? 0.7;
  const vao = 2.8;
  const raiz = raizDe(def);
  const estruturas = [];
  for (const s of [-1, 1]) {
    raiz.add(malha(rec.geo.caixa, rec.mat.metalEscuro, 0.18, alturaPortico, 0.18, (s * vao) / 2, alturaPortico / 2, 0));
    estruturas.push({ centro: [(s * vao) / 2, alturaPortico / 2, 0], meias: [0.09, alturaPortico / 2, 0.09] });
  }
  raiz.add(malha(rec.geo.caixa, rec.mat.pintura, vao + 0.18, 0.18, 0.18, 0, alturaPortico - 0.09, 0));

  const eixo = new THREE.Group();
  eixo.position.y = alturaPortico - 0.18;
  raiz.add(eixo);
  eixo.add(malha(rec.geo.caixa, rec.mat.metalClaro, 0.04, comprimento, 0.04, 0, -comprimento / 2, 0));
  const peso = new THREE.Group();
  peso.position.y = -comprimento;
  eixo.add(peso);
  const raioDisco = def.raio ?? 0.38;
  const { face, matFace } = faceDeAneis(rec, raioDisco, 0.06);
  peso.add(face);

  const k = 9.8 / comprimento;
  const energiaAlvo = k * (1 - Math.cos(amplitude));
  let theta = amplitude * Math.sin(def.fase ?? 0);
  let omega = 0;
  const fora = criarMola(30, 3);
  const piscar = criarPiscar([matFace]);
  const parte = {
    objeto: ancora(peso, Math.PI / 2),
    forma: { tipo: "cilindro", meiaAltura: 0.03, raio: raioDisco },
    atingivel: true,
  };

  return {
    raiz,
    partes: [parte],
    estruturas,
    atualizar(dt) {
      const passos = Math.max(1, Math.ceil(dt / SUBPASSO));
      const h = dt / passos;
      for (let i = 0; i < passos; i += 1) {
        const energia = 0.5 * omega * omega + k * (1 - Math.cos(theta));
        omega += (-k * Math.sin(theta) + 0.9 * (energiaAlvo - energia) * omega) * h;
        omega = THREE.MathUtils.clamp(omega, -4, 4);
        theta += omega * h;
      }
      eixo.rotation.z = theta;
      eixo.rotation.x = fora.atualizar(dt);
      piscar.atualizar(dt);
    },
    /** @returns {Resultado} */
    atingir(_parte, a) {
      const forca = forcaDe(a);
      // θ positivo leva o peso para +X; empurrão para −Z gira o eixo em +X.
      const d = direcaoLocal(raiz, a.direcao);
      omega += d.x * 1.4 * forca;
      fora.chutar(-d.z * 1.6 * forca);
      piscar.piscar(0.6);
      const l = pontoLocal(face, a.ponto);
      const mosca = Math.hypot(l.x, l.y) < 0.14;
      return {
        pontos: mosca ? 30 : 20,
        tipo: mosca ? "critico" : "acerto",
        rotulo: mosca ? "MOSCA" : undefined,
        som: { nome: "baque", altura: 0.9 },
        estilhacos: { quantidade: 6, cor: [0xf4f1ea, 0x8a6a4a], forca: 2.2, tamanho: 0.03 },
      };
    },
  };
}

const CORES_ORBES = [0xff4f6d, 0x3ee6ff, 0xffd23f, 0x7dff6a, 0xb38bff, 0xff9d3e];
const RAIO_ORBE = 0.26;

/** Carrossel: orbes pendurados num rotor que gira; cada orbe estoura e volta depois. */
function alvoCarrossel(def, { rec }) {
  const raio = def.raio ?? 1.8;
  const altura = def.altura ?? 2.6;
  const quantidade = def.quantidade ?? 4;
  const velocidade = def.velocidade ?? 0.9;
  const raiz = raizDe(def);
  raiz.add(malha(rec.geo.cilindro, rec.mat.metalEscuro, 0.16, altura, 0.16, 0, altura / 2, 0));
  const rotor = new THREE.Group();
  rotor.position.y = altura;
  raiz.add(rotor);
  rotor.add(malha(rec.geo.cilindro, rec.mat.pintura, 0.32, 0.14, 0.32));

  // Os cabos abrem para fora pela força centrífuga.
  const inclinacao = Math.atan((velocidade * velocidade * raio) / 9.8);
  const orbes = Array.from({ length: quantidade }, (_, i) => {
    const angulo = (i / quantidade) * Math.PI * 2;
    const braco = malha(rec.geo.caixa, rec.mat.metalClaro, raio, 0.05, 0.05, (Math.cos(angulo) * raio) / 2, 0, (Math.sin(angulo) * raio) / 2);
    braco.rotation.y = -angulo;
    rotor.add(braco);
    const pendente = new THREE.Group();
    pendente.position.set(Math.cos(angulo) * raio, 0, Math.sin(angulo) * raio);
    pendente.rotation.set(0, -angulo, inclinacao);
    rotor.add(pendente);
    pendente.add(malha(rec.geo.caixa, rec.mat.metalEscuro, 0.02, 0.6, 0.02, 0, -0.3, 0));
    const cor = CORES_ORBES[i % CORES_ORBES.length];
    const mat = rec.clonar(rec.mat.orbe);
    mat.color.set(cor);
    mat.emissive.set(cor);
    mat.emissiveIntensity = 0.45;
    const esfera = malha(rec.geo.esfera, mat, RAIO_ORBE, RAIO_ORBE, RAIO_ORBE, 0, -0.6 - RAIO_ORBE, 0);
    pendente.add(esfera);
    const orbe = { esfera, mat, cor, ativo: true, tempo: 0, fase: i * 1.7 };
    const parte = {
      objeto: ancora(pendente, 0, 0, -0.6 - RAIO_ORBE, 0),
      forma: { tipo: "bola", raio: RAIO_ORBE },
      orbe,
      get atingivel() {
        return orbe.ativo;
      },
    };
    return parte;
  });

  return {
    raiz,
    partes: orbes,
    estruturas: [{ centro: [0, altura / 2, 0], meias: [0.16, altura / 2, 0.16] }],
    atualizar(dt, t) {
      rotor.rotation.y = -t * velocidade;
      for (const { orbe } of orbes) {
        orbe.mat.emissiveIntensity = 0.4 + 0.25 * Math.sin(t * 4 + orbe.fase);
        if (orbe.ativo) continue;
        orbe.tempo += dt;
        const surgir = (orbe.tempo - (def.reaparecer ?? 3)) / 0.45;
        orbe.esfera.visible = surgir > 0;
        if (surgir > 0) orbe.esfera.scale.setScalar(RAIO_ORBE * Math.max(0.001, surgirElastico(surgir)));
        if (surgir >= 1) {
          orbe.ativo = true;
          orbe.esfera.scale.setScalar(RAIO_ORBE);
        }
      }
    },
    /** @returns {Resultado | null} */
    atingir(parte) {
      const { orbe } = parte;
      if (!orbe.ativo) return null;
      orbe.ativo = false;
      orbe.tempo = 0;
      orbe.esfera.visible = false;
      return {
        pontos: 15,
        tipo: "acerto",
        som: { nome: "quebrar" },
        estilhacos: { quantidade: 18, cor: [orbe.cor, 0xffffff], forca: 3.5, tamanho: 0.05 },
      };
    },
  };
}

/**
 * Drone numa trajetória de Lissajous, inclinando para onde acelera. Atingido, o motor morre:
 * cai girando, se espatifa no chão e volta voando depois.
 */
function alvoDrone(def, { rec, efeitos, audio }) {
  const centro = new THREE.Vector3().fromArray(def.centro);
  const amp = def.amplitude ?? [5, 0.8, 2.5];
  const freq = def.frequencia ?? [0.5, 1.3, 0.7];
  const fase = def.fase ?? 0;
  const fases = [fase, fase + 1.3, fase + 2.1];

  const raiz = new THREE.Group();
  const corpo = new THREE.Group();
  raiz.add(corpo);
  const matCorpo = rec.clonar(rec.mat.droneCorpo);
  corpo.add(malha(rec.geo.esfera, matCorpo, 0.3, 0.11, 0.3));
  for (const s of [-1, 1]) {
    const braco = malha(rec.geo.caixa, rec.mat.metalClaro, 0.95, 0.03, 0.05);
    braco.rotation.y = (s * Math.PI) / 4;
    corpo.add(braco);
  }
  const helices = [];
  for (const [x, z] of [
    [1, 1],
    [1, -1],
    [-1, 1],
    [-1, -1],
  ]) {
    const cubo = new THREE.Group();
    cubo.position.set(x * 0.335, 0.05, z * 0.335);
    corpo.add(cubo);
    cubo.add(malha(rec.geo.cilindro, rec.mat.rotor, 0.17, 0.006, 0.17));
    const pa = malha(rec.geo.caixa, rec.mat.metalEscuro, 0.32, 0.006, 0.035);
    cubo.add(pa);
    helices.push(pa);
  }
  const luz = malha(rec.geo.esfera, rec.mat.luzVermelha, 0.035, 0.035, 0.035, 0, -0.08, 0.24);
  corpo.add(luz);

  const parte = { objeto: corpo, forma: { tipo: "bola", raio: 0.33 }, atingivel: true, travavel: true };
  let estado = "voando";
  let tempo = 0;
  let relogio = 0;
  const velQueda = new THREE.Vector3();
  const giroQueda = new THREE.Vector3();
  const acel = new THREE.Vector3();
  const normalChao = new THREE.Vector3(0, 1, 0);

  function naTrajetoria(t) {
    raiz.position.set(
      centro.x + amp[0] * Math.sin(freq[0] * t + fases[0]),
      centro.y + amp[1] * Math.sin(freq[1] * t + fases[1]),
      centro.z + amp[2] * Math.sin(freq[2] * t + fases[2]),
    );
    acel.set(
      -amp[0] * freq[0] ** 2 * Math.sin(freq[0] * t + fases[0]),
      0,
      -amp[2] * freq[2] ** 2 * Math.sin(freq[2] * t + fases[2]),
    );
    corpo.rotation.set(acel.z * 0.06, 0, -acel.x * 0.06);
  }

  return {
    raiz,
    partes: [parte],
    atualizar(dt, t) {
      relogio = t;
      for (const pa of helices) pa.rotation.y += dt * (estado === "caindo" ? 8 : 40);
      luz.visible = Math.sin(t * 9) > 0.2;
      if (estado === "voando") {
        naTrajetoria(t);
      } else if (estado === "caindo") {
        velQueda.y -= 9.8 * dt;
        raiz.position.addScaledVector(velQueda, dt);
        corpo.rotation.x += giroQueda.x * dt;
        corpo.rotation.y += giroQueda.y * dt;
        corpo.rotation.z += giroQueda.z * dt;
        if (raiz.position.y <= 0.15) {
          raiz.position.y = 0.15;
          estado = "destruido";
          tempo = 0;
          raiz.visible = false;
          efeitos.estilhacar(raiz.position, normalChao, {
            quantidade: 26,
            cor: [0x2a2f38, 0x9aa3ad, 0xff3b30],
            forca: 4,
            tamanho: 0.07,
          });
          audio.quebrar();
        }
      } else if (estado === "destruido") {
        tempo += dt;
        if (tempo > (def.reaparecer ?? 3)) {
          estado = "surgindo";
          tempo = 0;
          raiz.visible = true;
        }
      } else {
        tempo += dt;
        naTrajetoria(t);
        const s = Math.max(0.001, surgirElastico(tempo / 0.5));
        raiz.scale.setScalar(s);
        if (tempo >= 0.5) {
          raiz.scale.setScalar(1);
          estado = "voando";
        }
      }
      parte.atingivel = estado === "voando" || estado === "surgindo";
    },
    /** @returns {Resultado | null} */
    atingir(_parte, a) {
      if (estado !== "voando" && estado !== "surgindo") return null;
      const forca = forcaDe(a);
      const t = relogio;
      velQueda.set(
        amp[0] * freq[0] * Math.cos(freq[0] * t + fases[0]) * 0.3,
        1.6,
        amp[2] * freq[2] * Math.cos(freq[2] * t + fases[2]) * 0.3,
      );
      velQueda.addScaledVector(a.direcao, 3 * forca);
      giroQueda.set((Math.random() - 0.5) * 10, (Math.random() - 0.5) * 14, (Math.random() - 0.5) * 10);
      raiz.scale.setScalar(1);
      estado = "caindo";
      parte.atingivel = false;
      return {
        pontos: 30,
        tipo: "critico",
        rotulo: "DRONE",
        som: { nome: "abatido" },
        estilhacos: FAISCAS,
      };
    },
  };
}

const ESCONDIDO = -Math.PI / 2 + 0.04;

/**
 * Silhueta que surge do chão por pouco tempo, em ritmo próprio (aleatório com semente).
 * Quanto mais rápido o tiro depois de ela aparecer, mais pontos.
 */
function alvoSurpresa(def, { rec, audio, aleatorio }) {
  const exposto = def.exposto ?? 1.6;
  const raiz = raizDe(def);
  raiz.add(malha(rec.geo.caixa, rec.mat.metalEscuro, 0.8, 0.07, 0.22, 0, 0.035, 0));
  const dobradica = new THREE.Group();
  dobradica.position.y = 0.07;
  raiz.add(dobradica);
  const mat = rec.clonar(rec.mat.silhueta);
  const placa = malha(rec.geo.caixa, mat, 0.6, 0.75, 0.025, 0, 0.395, 0);
  dobradica.add(placa);

  const mola = criarMola(160, 13, ESCONDIDO);
  const piscar = criarPiscar([mat]);
  let estado = "escondido";
  let timer = 0.6 + aleatorio() * 2.5;
  let tempoExposto = 0;
  const parte = {
    objeto: ancora(dobradica, 0, 0, 0.395, 0),
    forma: { tipo: "caixa", meias: { x: 0.3, y: 0.375, z: 0.02 } },
    get atingivel() {
      return estado === "exposto" && mola.valor > -0.6;
    },
  };

  return {
    raiz,
    partes: [parte],
    atualizar(dt) {
      timer -= dt;
      if (estado === "exposto") tempoExposto += dt;
      if (timer <= 0) {
        if (estado === "escondido") {
          estado = "exposto";
          mola.alvo = 0;
          timer = exposto;
          tempoExposto = 0;
          audio.surgir();
        } else {
          estado = "escondido";
          mola.alvo = ESCONDIDO;
          timer = 1 + aleatorio() * 2.5;
        }
      }
      let v = mola.atualizar(dt);
      if (v < ESCONDIDO) {
        v = ESCONDIDO;
        mola.valor = v;
        if (mola.vel < 0) mola.vel *= -0.2;
      }
      dobradica.rotation.x = v;
      piscar.atualizar(dt);
    },
    /** @returns {Resultado | null} */
    atingir(_parte, a) {
      if (!parte.atingivel) return null;
      const l = pontoLocal(placa, a.ponto);
      // Anel da cabeça da textura: 92 px de 320 a partir do topo.
      const naCabeca = Math.hypot(l.x * 0.6, (l.y - 0.2125) * 0.75) < 0.08;
      const bonus = Math.round(15 * Math.max(0, 1 - tempoExposto / 1.2));
      estado = "derrubado";
      timer = 1.2;
      mola.alvo = ESCONDIDO;
      mola.chutar(-8 * forcaDe(a));
      piscar.piscar(0.8);
      return {
        pontos: 20 + bonus + (naCabeca ? 10 : 0),
        tipo: naCabeca ? "critico" : "acerto",
        rotulo: naCabeca ? "CABEÇA" : bonus >= 10 ? "RÁPIDO" : undefined,
        som: { nome: "metal", altura: 0.75 },
        estilhacos: FAISCAS,
      };
    },
  };
}

/** Placa hexagonal blindada: o tiro rápido ricocheteia, só o carregado quebra. */
function alvoBlindado(def, { rec }) {
  const raio = def.raio ?? 0.75;
  const altura = def.altura ?? 1.7;
  const raiz = raizDe(def);
  const estruturas = [];
  for (const s of [-1, 1]) {
    const perna = malha(rec.geo.caixa, rec.mat.metalEscuro, 0.1, altura, 0.1, s * 0.35, altura / 2, -0.12);
    perna.rotation.z = s * 0.12;
    raiz.add(perna);
    raiz.add(malha(rec.geo.caixa, rec.mat.metalEscuro, 0.3, 0.05, 0.4, s * 0.45, 0.025, -0.12));
    estruturas.push({ centro: [s * 0.4, altura / 2, -0.12], meias: [0.06, altura / 2, 0.06] });
  }
  const pivo = new THREE.Group();
  pivo.position.y = altura;
  raiz.add(pivo);
  const mat = rec.clonar(rec.mat.blindagem);
  pivo.add(malha(rec.geo.hexagono, mat, raio, raio, 0.12));
  const matAro = rec.clonar(rec.mat.escudo);
  const aro = malha(rec.geo.aroHex, matAro, raio * 1.03, raio * 1.03, 1, 0, 0, 0.065);
  aro.rotation.z = Math.PI / 6;
  aro.castShadow = false;
  pivo.add(aro);
  const nucleo = malha(rec.geo.disco, matAro, 0.16, 0.16, 0.02, 0, 0, 0.065);
  nucleo.castShadow = false;
  pivo.add(nucleo);

  const mola = criarMola(120, 9);
  const piscar = criarPiscar([mat]);
  let quebrado = false;
  let tempo = 0;
  const parte = {
    objeto: ancora(pivo, Math.PI / 2),
    forma: { tipo: "cilindro", meiaAltura: 0.06, raio: raio * 0.93 },
    atingivel: true,
  };

  return {
    raiz,
    partes: [parte],
    estruturas,
    atualizar(dt, t) {
      pivo.rotation.x = mola.atualizar(dt);
      matAro.opacity = 0.55 + 0.3 * Math.sin(t * 3);
      piscar.atualizar(dt);
      if (!quebrado) return;
      tempo += dt;
      const surgir = (tempo - (def.reaparecer ?? 4)) / 0.6;
      pivo.visible = surgir > 0;
      if (surgir > 0) pivo.scale.setScalar(Math.max(0.001, surgirElastico(surgir)));
      if (surgir >= 1) {
        quebrado = false;
        pivo.scale.setScalar(1);
        parte.atingivel = true;
      }
    },
    /** @returns {Resultado | null} */
    atingir(_parte, a) {
      if (quebrado) return null;
      if (a.nivel === 0) {
        mola.chutar(-1.2);
        piscar.piscar(0.35);
        return {
          pontos: 0,
          tipo: "ricochete",
          rotulo: "BLINDADO",
          som: { nome: "ricochete" },
          estilhacos: { quantidade: 6, cor: 0xbfe9ff, forca: 3, tamanho: 0.02 },
        };
      }
      quebrado = true;
      tempo = 0;
      pivo.visible = false;
      parte.atingivel = false;
      const cheio = a.nivel >= 2;
      return {
        pontos: cheio ? 80 : 50,
        tipo: cheio ? "critico" : "acerto",
        rotulo: "QUEBROU",
        som: { nome: "quebrar" },
        estilhacos: { quantidade: 46, cor: [0x4b5d73, 0x9aa3ad, 0x5ee7ff], forca: 5, tamanho: 0.1 },
      };
    },
  };
}

export const TIPOS_ALVO = {
  circular: alvoCircular,
  placa: alvoPlaca,
  trilho: alvoTrilho,
  pendulo: alvoPendulo,
  carrossel: alvoCarrossel,
  drone: alvoDrone,
  surpresa: alvoSurpresa,
  blindado: alvoBlindado,
};
