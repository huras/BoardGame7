import * as THREE from "three";
import { criarSorteio } from "../../../manequim-lowpoly/geometria.js";
import { alturaBocaVazamento } from "./fabrica-lava.js";
import { APOIOS, CASCATAS, GEISERES, salaPorId } from "./layout-caverna.js";

/**
 * Lava da caverna: superfície com fluxo por ruído (domínio distorcido), crosta escura que racha e
 * deixa ver o miolo incandescente acima do limiar do bloom, cascatas presas às paredes, bolhas que
 * estouram e os jatos dos gêiseres. Tudo HDR: quem acende o bloom é a própria cor.
 */

/** Margem (m) que a lava avança por baixo da casca inchada das paredes. */
const MARGEM = 3.5;

const RUIDO_GLSL = /* glsl */ `
  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }
  float ruido(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash12(i), hash12(i + vec2(1.0, 0.0)), u.x), mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), u.x), u.y);
  }
  float fbm(vec2 p) {
    float s = 0.0;
    float a = 0.5;
    for (int i = 0; i < 5; i++) {
      s += ruido(p) * a;
      p = mat2(1.6, 1.2, -1.2, 1.6) * p;
      a *= 0.5;
    }
    return s;
  }
`;

const VERTEX_LAVA = /* glsl */ `
  #include <common>
  #include <fog_pars_vertex>
  uniform float uTempo;
  uniform float uOnda;
  varying vec3 vPosMundo;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vec4 mundo = modelMatrix * vec4(position, 1.0);
    mundo.y += uOnda * (sin(mundo.x * 0.7 + uTempo * 0.9) * 0.5 + sin(mundo.z * 0.55 - uTempo * 0.7) * 0.5);
    vPosMundo = mundo.xyz;
    vec4 mvPosition = viewMatrix * mundo;
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`;

const FRAGMENT_LAVA = /* glsl */ `
  #include <common>
  #include <fog_pars_fragment>
  uniform float uTempo;
  uniform vec2 uFluxo;
  uniform vec4 uRetangulo;
  uniform float uCascata;
  uniform float uSentido;
  uniform float uBrilho;
  varying vec3 vPosMundo;
  varying vec2 vUv;
  ${RUIDO_GLSL}

  void main() {
    vec2 p;
    if (uCascata > 0.5) {
      // Cascata: coordenadas da folha, esticadas na queda e correndo para baixo.
      p = vec2(vUv.x * 3.0, vUv.y * 1.2 + uTempo * 1.6 * uSentido);
    } else {
      p = vPosMundo.xz * 0.23 + uFluxo * uTempo;
    }
    vec2 distorcao = vec2(fbm(p + vec2(0.0, uTempo * 0.05)), fbm(p + vec2(5.2, 1.3) - uTempo * 0.04));
    float c = fbm(p * 1.4 + distorcao * 1.8);
    float miolo = fbm(p * 3.1 - distorcao * 2.2 + uTempo * 0.12);

    // Rente às paredes a crosta afina (rocha quente) e a lava acende.
    float borda = 0.0;
    if (uCascata < 0.5) {
      vec2 d = min(vPosMundo.xz - uRetangulo.xy, uRetangulo.zw - vPosMundo.xz);
      borda = 1.0 - smoothstep(0.0, 2.6, min(d.x, d.y));
    }
    // Cascata e jato quase sem crosta (lava correndo não esfria).
    float limiar = uCascata > 0.5 ? 0.64 : mix(0.45, 0.6, borda);
    float crosta = smoothstep(limiar - 0.04, limiar + 0.05, c);
    float pulso = 0.85 + 0.15 * sin(uTempo * 1.7 + vPosMundo.x * 0.3 + vPosMundo.z * 0.21);

    vec3 laranja = vec3(1.0, 0.27, 0.03) * 2.0;
    vec3 amarelo = vec3(1.0, 0.72, 0.28) * 4.2;
    vec3 quente = mix(laranja, amarelo, smoothstep(0.45, 0.85, miolo)) * pulso * uBrilho;
    // Crosta vermelho-escura que ainda brilha: a lava nunca se confunde com a rocha cinza.
    vec3 rocha = vec3(0.2, 0.04, 0.012) + vec3(0.9, 0.22, 0.03) * smoothstep(0.7, 0.95, miolo) * 0.5;
    vec3 cor = mix(quente, rocha, crosta * (1.0 - borda * 0.55));
    gl_FragColor = vec4(cor, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }
`;

/**
 * Material de lava. O `uTempo` é ligado depois (`compartilharTempo`): o merge de uniforms clonaria o objeto.
 * @param {{ cascata?: boolean, sentido?: number, fluxo?: [number, number], retangulo?: [number, number, number, number],
 *   onda?: number, brilho?: number }} [opcoes]
 *   cascata: coordenadas da folha (uv) em vez do mundo; sentido: 1 desce, −1 sobe (jato do gêiser)
 */
function criarMaterialLava({ cascata = false, sentido = 1, fluxo = [0.05, 0.02], retangulo = [0, 0, 0, 0], onda = 0.05, brilho = 1 } = {}) {
  return new THREE.ShaderMaterial({
    vertexShader: VERTEX_LAVA,
    fragmentShader: FRAGMENT_LAVA,
    fog: true,
    side: cascata ? THREE.DoubleSide : THREE.FrontSide,
    uniforms: THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      {
        uFluxo: { value: new THREE.Vector2(...fluxo) },
        uRetangulo: { value: new THREE.Vector4(...retangulo) },
        uCascata: { value: cascata ? 1 : 0 },
        uSentido: { value: sentido },
        uOnda: { value: onda },
        uBrilho: { value: brilho },
      },
    ]),
  });
}

function compartilharTempo(material, tempo) {
  material.uniforms.uTempo = tempo;
  return material;
}

/** Folha da cascata: desce da parede e abre em arco perto da lava. uv.y = 1 no topo. */
function geometriaCascata(largura, altura) {
  const geo = new THREE.PlaneGeometry(largura, altura, 6, Math.max(8, Math.round(altura)));
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i += 1) {
    const v = (p.getY(i) + altura / 2) / altura;
    const x = p.getX(i) * (1 + (1 - v) * 0.35);
    p.setXYZ(i, x, p.getY(i) + altura / 2, 0.55 + (1 - v) ** 2 * 1.6);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Lava de todas as salas, cascatas, bolhas e gêiseres.
 * @param {{ grupoDaSala: (id: string) => THREE.Object3D, salas: import("./layout-caverna.js").Sala[] }} p
 */
export function criarLava({ grupoDaSala, salas }) {
  const tempo = { value: 0 };
  const disposaveis = [];
  const guardar = (x) => (disposaveis.push(x), x);
  const sorteio = criarSorteio(808);

  for (const sala of salas) {
    if (sala.lava === undefined) continue;
    const [x0, x1] = sala.x;
    const [z0, z1] = sala.z;
    const sx = x1 - x0 + MARGEM * 2;
    const sz = z1 - z0 + MARGEM * 2;
    const geo = guardar(new THREE.PlaneGeometry(sx, sz, Math.ceil(sx / 1.5), Math.ceil(sz / 1.5)));
    geo.rotateX(-Math.PI / 2);
    const material = guardar(compartilharTempo(criarMaterialLava({ retangulo: [x0, z0, x1, z1], fluxo: [0.045 * (sorteio() > 0.5 ? 1 : -1), 0.025] }), tempo));
    const malha = new THREE.Mesh(geo, material);
    malha.position.set((x0 + x1) / 2, sala.lava, (z0 + z1) / 2);
    malha.name = `${sala.id}:lava`;
    grupoDaSala(sala.id).add(malha);
  }

  const materialCascata = guardar(compartilharTempo(criarMaterialLava({ cascata: true, onda: 0, brilho: 1.15 }), tempo));
  const ancorasCascatas = [];
  for (const c of CASCATAS) {
    const sala = salaPorId(c.sala);
    // A queda sai da boca do cano, não do teto: é o vazamento que enche a sala.
    const topo = alturaBocaVazamento(sala);
    const altura = topo - sala.lava;
    const geo = guardar(geometriaCascata(c.largura, altura));
    const malha = new THREE.Mesh(geo, materialCascata);
    const [x0, x1] = sala.x;
    const [z0, z1] = sala.z;
    const recuo = 0.85;
    if (c.parede === "n") malha.position.set(c.centro, sala.lava, z0 + recuo);
    if (c.parede === "s") malha.position.set(c.centro, sala.lava, z1 - recuo), (malha.rotation.y = Math.PI);
    if (c.parede === "o") malha.position.set(x0 + recuo, sala.lava, c.centro), (malha.rotation.y = Math.PI / 2);
    if (c.parede === "l") malha.position.set(x1 - recuo, sala.lava, c.centro), (malha.rotation.y = -Math.PI / 2);
    malha.name = `${sala.id}:cascata`;
    grupoDaSala(sala.id).add(malha);
    const base = new THREE.Vector3(0, 0.6, 1.9).applyEuler(malha.rotation).add(malha.position);
    ancorasCascatas.push({ sala: sala.id, posicao: base, largura: c.largura });
  }

  // Bolhas: meia esfera que incha e estoura. Uma malha instanciada por sala com lava.
  const geoBolha = guardar(new THREE.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2));
  const matBolha = guardar(
    new THREE.MeshStandardMaterial({ color: 0x1a0805, emissive: 0xff4a0a, emissiveIntensity: 3.2, roughness: 0.35 }),
  );
  const conjuntosBolhas = [];
  const matriz = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const escala = new THREE.Vector3();
  const pos = new THREE.Vector3();
  for (const sala of salas) {
    if (sala.lava === undefined) continue;
    const quantidade = Math.min(26, Math.round(((sala.x[1] - sala.x[0]) * (sala.z[1] - sala.z[0])) / 45));
    const malha = new THREE.InstancedMesh(geoBolha, matBolha, quantidade);
    malha.frustumCulled = false;
    grupoDaSala(sala.id).add(malha);
    const ocupados = APOIOS.filter((a) => a.sala === sala.id && a.forma !== "hex");
    const livre = (x, z) => !ocupados.some((a) => x > a.x[0] - 0.5 && x < a.x[1] + 0.5 && z > a.z[0] - 0.5 && z < a.z[1] + 0.5);
    const bolhas = Array.from({ length: quantidade }, () => ({ x: 0, z: 0, vida: 0, duracao: 0, raio: 0, atraso: sorteio() * 3 }));
    conjuntosBolhas.push({ sala, malha, bolhas, livre });
  }

  function sortearBolha(b, conjunto) {
    const { sala, livre } = conjunto;
    for (let k = 0; k < 6; k += 1) {
      b.x = sala.x[0] + 0.8 + sorteio() * (sala.x[1] - sala.x[0] - 1.6);
      b.z = sala.z[0] + 0.8 + sorteio() * (sala.z[1] - sala.z[0] - 1.6);
      if (livre(b.x, b.z)) break;
    }
    b.vida = 0;
    b.duracao = 1.1 + sorteio() * 1.6;
    b.raio = 0.18 + sorteio() ** 2 * 0.45;
  }

  // Gêiseres: jato (cilindro com a lava subindo) e disco de aviso que borbulha na base.
  const geoJato = guardar(new THREE.CylinderGeometry(1, 1.25, 1, 18, 8, true));
  geoJato.translate(0, 0.5, 0);
  const matJato = guardar(compartilharTempo(criarMaterialLava({ cascata: true, sentido: -1, onda: 0, brilho: 1.4 }), tempo));
  const geoAviso = guardar(new THREE.CircleGeometry(1, 24));
  geoAviso.rotateX(-Math.PI / 2);
  const matAviso = guardar(
    new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.45, 0.08).multiplyScalar(4), transparent: true, opacity: 0, depthWrite: false }),
  );
  const geiseres = GEISERES.map((g) => {
    const sala = salaPorId(g.sala);
    const raiz = new THREE.Group();
    raiz.position.set(g.x, sala.lava, g.z);
    const jato = new THREE.Mesh(geoJato, matJato);
    jato.scale.set(g.raio, 0.001, g.raio);
    jato.visible = false;
    const aviso = new THREE.Mesh(geoAviso, matAviso.clone());
    disposaveis.push(aviso.material);
    aviso.position.y = 0.04;
    aviso.scale.setScalar(g.raio * 1.6);
    raiz.add(jato, aviso);
    grupoDaSala(sala.id).add(raiz);
    return { def: g, jato, aviso };
  });

  /** Estouros do quadro (para o som), reaproveitado. */
  const estouros = [];

  /**
   * @param {number} dt
   * @param {Map<string, { fase: string, progresso: number, altura: number }>} estadoGeiseres
   * @param {Set<string>} salasVisiveis
   */
  function atualizar(dt, estadoGeiseres, salasVisiveis) {
    tempo.value = (tempo.value + dt) % 1000;
    estouros.length = 0;
    for (const conjunto of conjuntosBolhas) {
      if (!salasVisiveis.has(conjunto.sala.id)) continue;
      const { malha, bolhas, sala } = conjunto;
      for (let i = 0; i < bolhas.length; i += 1) {
        const b = bolhas[i];
        if (b.atraso > 0) {
          b.atraso -= dt;
          escala.setScalar(0.0001);
        } else {
          if (b.duracao === 0) sortearBolha(b, conjunto);
          b.vida += dt;
          const t = b.vida / b.duracao;
          if (t >= 1) {
            estouros.push({ x: b.x, y: sala.lava, z: b.z, raio: b.raio });
            sortearBolha(b, conjunto);
            b.atraso = sorteio() * 1.5;
            escala.setScalar(0.0001);
          } else {
            // Incha devagar e, no fim, estica e some num estalo.
            const r = t < 0.85 ? b.raio * Math.sqrt(t / 0.85) : b.raio * (1 + (t - 0.85) * 3);
            const achatar = t < 0.85 ? 0.75 : Math.max(0.01, 0.75 * (1 - (t - 0.85) / 0.15));
            escala.set(r, r * achatar, r);
          }
        }
        matriz.compose(pos.set(b.x, sala.lava - 0.04, b.z), q, escala);
        malha.setMatrixAt(i, matriz);
      }
      malha.instanceMatrix.needsUpdate = true;
    }

    for (const g of geiseres) {
      const e = estadoGeiseres.get(g.def.id);
      if (!e) continue;
      g.jato.visible = e.altura > 0.01;
      if (g.jato.visible) g.jato.scale.set(g.def.raio * (0.85 + 0.15 * Math.sin(tempo.value * 20)), e.altura, g.def.raio);
      const aviso = e.fase === "aviso" ? 0.35 + 0.35 * Math.sin(tempo.value * 18) : e.fase === "erupcao" ? 0.8 : 0;
      g.aviso.material.opacity = aviso;
      g.aviso.visible = aviso > 0.01;
    }
  }

  return {
    atualizar,
    estouros,
    ancorasCascatas,
    tempo,
    liberar() {
      for (const d of disposaveis) d.dispose();
    },
  };
}
