import * as THREE from "three";
import { geometriaAcacia, geometriaArbusto, geometriaCruzada, geometriaTufo } from "../../../menus/comum/geometria-savana.js";
import { criarRuido, criarSorteio, suave } from "../../../menus/comum/ruido.js";
import { criarMaterialFolhagem } from "../../../menus/savana-amanhecer/materiais/materiais.js";
import { instanciar } from "../../../menus/savana-amanhecer/vegetacao/vegetacao.js";
import { AREA, PALACIO, alturaTerreno, dentroDaArea } from "../layout/layout-palacio.js";

const BLOCO = 24;
const ALCANCE_CAPIM = 70;
const ALCANCE = 1800;

function eixo(a, b, passo, fora) {
  const lista = [];
  const n = Math.ceil((b - a) / passo);
  const d = (b - a) / n;
  const externo = (inicio, sinal) => {
    const r = [];
    let p = 0;
    let s = d;
    while (p < fora) {
      s *= 1.14;
      p = Math.min(fora, p + s);
      r.push(inicio + sinal * p);
    }
    return r;
  };
  lista.push(...externo(a, -1).reverse());
  for (let i = 0; i <= n; i += 1) lista.push(a + i * d);
  lista.push(...externo(b, 1));
  return lista;
}

export function geometriaSavanaPalacio() {
  const xs = eixo(AREA.x0 - 20, AREA.x1 + 20, 4, ALCANCE);
  const zs = eixo(AREA.z0 - 20, AREA.z1 + 20, 4, ALCANCE);
  const w = xs.length;
  const n = w * zs.length;
  const pos = new Float32Array(n * 3);
  const margem = new Float32Array(n);
  for (let j = 0; j < zs.length; j += 1) {
    for (let i = 0; i < w; i += 1) {
      const k = j * w + i;
      pos[k * 3] = xs[i];
      pos[k * 3 + 1] = alturaTerreno(xs[i], zs[j]);
      pos[k * 3 + 2] = zs[j];
      margem[k] = 8;
    }
  }
  const idx = new Uint32Array((w - 1) * (zs.length - 1) * 6);
  let m = 0;
  for (let j = 0; j < zs.length - 1; j += 1) {
    for (let i = 0; i < w - 1; i += 1) {
      const a = j * w + i;
      idx[m++] = a;
      idx[m++] = a + w;
      idx[m++] = a + 1;
      idx[m++] = a + 1;
      idx[m++] = a + w;
      idx[m++] = a + w + 1;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("aMargem", new THREE.BufferAttribute(margem, 1));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  geo.computeVertexNormals();
  return geo;
}

function longeDoPalacio(x, z, folga = 6) {
  return x < PALACIO.x0 - folga || x > PALACIO.x1 + folga || z < PALACIO.z0 - folga || z > PALACIO.z1 + 10;
}

export function criarVegetacaoPalacio({ grupo: pai, atmosfera, materiais }) {
  const grupo = new THREE.Group();
  grupo.name = "palacio-egipcio:vegetacao";
  pai.add(grupo);
  const disposaveis = [];
  const guardar = (o) => (disposaveis.push(o), o);
  const add = (o) => (grupo.add(o), guardar(o));
  const { folhas, tronco, casca, profFolhas, texturas } = materiais;
  const s = criarSorteio(4401);
  const ruido = criarRuido(4407);

  const herois = [
    { x: -28, z: 40, altura: 9.6, giro: 0.4 },
    { x: 30, z: 38, altura: 9.1, giro: 1.7 },
    { x: -36, z: 22, altura: 7.8, giro: 2.4 },
    { x: 38, z: 20, altura: 8.0, giro: 0.9 },
  ];
  herois.forEach((a, i) => {
    const g = geometriaAcacia({ semente: 500 + i * 19, largura: i < 2 ? 7.4 : 6.4, cartoes: i < 2 ? 820 : 320, galhos: 7, detalhe: i < 2 ? 2 : 1 });
    const t = new THREE.Mesh(guardar(g.tronco), i < 2 ? casca : tronco);
    const f = new THREE.Mesh(guardar(g.folhas), folhas);
    f.customDepthMaterial = profFolhas;
    for (const m of [t, f]) {
      m.position.set(a.x, alturaTerreno(a.x, a.z), a.z);
      m.scale.setScalar(a.altura / 10);
      m.rotation.y = a.giro;
      m.castShadow = m.receiveShadow = true;
      grupo.add(m);
    }
  });

  const meio = [];
  for (let i = 0; i < 48; i += 1) {
    const x = (s() - 0.5) * 220;
    const z = (s() - 0.5) * 220;
    if (!longeDoPalacio(x, z, 10)) continue;
    meio.push({ x, y: alturaTerreno(x, z), z, altura: 5 + s() * 4, giro: s() * Math.PI * 2, tom: s() });
  }
  const gMeio = geometriaAcacia({ semente: 77, largura: 6.2, cartoes: 160, galhos: 6, detalhe: 1 });
  add(instanciar(guardar(gMeio.tronco), tronco, meio, (a) => ({ escala: a.altura / 10 }), { sombra: true, nome: "acacias-tronco" }));
  add(instanciar(guardar(gMeio.folhas), folhas, meio, (a) => ({ escala: a.altura / 10 }), { sombra: true, profundidade: profFolhas, nome: "acacias" }));

  const longe = [];
  for (let i = 0; i < 140; i += 1) {
    const a = s() * Math.PI * 2;
    const d = 180 + s() * 900;
    const x = Math.sin(a) * d;
    const z = Math.cos(a) * d;
    longe.push({ x, y: alturaTerreno(x, z), z, altura: 5 + s() * 6, giro: s() * Math.PI * 2, tom: s() });
  }
  const matImp = guardar(criarMaterialFolhagem(atmosfera, { chave: "impostor-palacio", mapa: texturas.impostor, recorte: 0.35, translucidez: 0.6 }));
  add(instanciar(guardar(geometriaCruzada({ largura: 1.5, altura: 1.15, peso: 0.3 })), matImp, longe, (a) => ({ escala: a.altura }), { nome: "acacias-longe" }));

  const arbustos = [];
  for (let i = 0; i < 80; i += 1) {
    const x = AREA.x0 + s() * (AREA.x1 - AREA.x0);
    const z = AREA.z0 + s() * (AREA.z1 - AREA.z0);
    if (!longeDoPalacio(x, z, 4)) continue;
    arbustos.push({ x, y: alturaTerreno(x, z), z, raio: 0.7 + s() * 1.0, giro: s() * Math.PI * 2, tom: s() });
  }
  add(instanciar(guardar(geometriaArbusto({ semente: 9, cartoes: 36 })), folhas, arbustos, (a) => ({ escala: Math.min(a.raio, 2.4), afundar: a.raio * 0.1 }), { nome: "arbustos" }));

  const matCartao = guardar(criarMaterialFolhagem(atmosfera, { chave: "capim-palacio", mapa: texturas.capim, cor: 0xb89a58, recorte: 0.3, translucidez: 0.9 }));
  const matTufo = guardar(criarMaterialFolhagem(atmosfera, { chave: "tufo-palacio", cor: 0x8a7040, translucidez: 0.7 }));
  const gCartao = guardar(geometriaCruzada({ largura: 1.6, altura: 1 }));
  const gTufo = guardar(geometriaTufo({ semente: 5, laminas: 5 }));
  const blocos = [];
  for (let bx = AREA.x0; bx < AREA.x1; bx += BLOCO) {
    for (let bz = AREA.z0; bz < AREA.z1; bz += BLOCO) {
      const capim = [];
      for (let i = 0; i < 620; i += 1) {
        const x = bx + s() * BLOCO;
        const z = bz + s() * BLOCO;
        if (!longeDoPalacio(x, z, 2) || !dentroDaArea(x, z, 1)) continue;
        const moita = suave(-0.2, 0.2, ruido.fbm(x * 0.08, z * 0.08, 2));
        if (s() > 0.32 + moita * 0.65) continue;
        capim.push({ x, y: alturaTerreno(x, z) - 0.03, z, altura: 0.2 + moita * 0.22 + s() * 0.12, giro: s() * Math.PI * 2, tom: s() });
      }
      if (!capim.length) continue;
      const b = new THREE.Group();
      const cartoes = guardar(instanciar(gCartao, matCartao, capim.filter((_, i) => i % 2 === 0), (a) => ({ escala: a.altura * 1.4, altura: a.altura * 1.2 })));
      const tufos = guardar(instanciar(gTufo, matTufo, capim, (a) => ({ escala: a.altura * 1.6, altura: a.altura })));
      b.add(cartoes, tufos);
      b.visible = false;
      grupo.add(b);
      blocos.push({ b, tufos, x: bx + BLOCO / 2, z: bz + BLOCO / 2 });
    }
  }

  return {
    grupo,
    semCapim() {
      const antes = blocos.map((b) => b.b.visible);
      for (const b of blocos) b.b.visible = false;
      return () => blocos.forEach((b, i) => (b.b.visible = antes[i]));
    },
    seguir(p) {
      for (const b of blocos) {
        const d2 = (b.x - p.x) ** 2 + (b.z - p.z) ** 2;
        b.b.visible = d2 < ALCANCE_CAPIM ** 2;
        b.tufos.visible = d2 < 30 ** 2;
      }
    },
    troncos: [...herois.map((a) => ({ x: a.x, z: a.z, raio: 0.35 })), ...meio.map((a) => ({ x: a.x, z: a.z, raio: 0.28 }))],
    liberar() {
      grupo.removeFromParent();
      for (const d of disposaveis) d.dispose();
    },
  };
}

function criarCamadaNevoa(grupo, { n, semente, alturaMin, alturaMax, tamanhoMin, tamanhoMax, forca, tetoPx }) {
  const pos = new Float32Array(n * 3);
  const sem = new Float32Array(n);
  const s = criarSorteio(semente);
  for (let i = 0; i < n; i += 1) {
    pos[i * 3] = (s() - 0.5) * 78;
    pos[i * 3 + 1] = alturaMin + s() * (alturaMax - alturaMin);
    pos[i * 3 + 2] = 4 + s() * 52;
    sem[i] = s();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("aSemente", new THREE.BufferAttribute(sem, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTempo: { value: 0 },
      uEscala: { value: 720 },
      uCor: { value: new THREE.Color(0xe8c48a) },
      uTamanhoMin: { value: tamanhoMin },
      uTamanhoMax: { value: tamanhoMax },
      uForca: { value: forca },
      uTetoPx: { value: tetoPx },
    },
    vertexShader: /* glsl */ `
      uniform float uTempo, uEscala, uTamanhoMin, uTamanhoMax, uForca, uTetoPx;
      attribute float aSemente;
      varying float vAlpha;
      varying float vSemente;
      void main() {
        float f = aSemente * 80.0;
        vec3 p = position;
        p.x += sin(uTempo * 0.18 + f) * 1.4 + uTempo * 0.22;
        p.y += sin(uTempo * 0.31 + f * 1.7) * 0.35;
        p.z += cos(uTempo * 0.14 + f * 0.8) * 0.9;
        p.x = mod(p.x + 40.0, 80.0) - 40.0;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        float tamanho = mix(uTamanhoMin, uTamanhoMax, aSemente);
        gl_PointSize = clamp(uEscala * tamanho / max(1.0, -mv.z), 2.0, uTetoPx);
        vAlpha = uForca * (0.45 + aSemente * 0.55) * smoothstep(86.0, 12.0, -mv.z) * smoothstep(1.2, 4.0, -mv.z);
        vSemente = aSemente;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uCor;
      varying float vAlpha;
      varying float vSemente;
      void main() {
        vec2 q = gl_PointCoord - 0.5;
        float d = length(q);
        if (d > 0.5) discard;
        float nucleo = 1.0 - smoothstep(0.0, 0.5, d);
        nucleo *= nucleo;
        float veio = 0.62 + 0.38 * sin((q.x * 9.0 + vSemente * 6.0) * 2.8) * cos((q.y * 7.0 - vSemente * 4.0) * 2.3);
        float a = nucleo * veio * vAlpha;
        if (a < 0.004) discard;
        gl_FragColor = vec4(uCor * a, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const pontos = new THREE.Points(geo, mat);
  pontos.frustumCulled = false;
  pontos.renderOrder = 3;
  grupo.add(pontos);
  return { pontos, geo, mat };
}

export function criarPoeiraPalacio(grupo) {
  const poeira = criarCamadaNevoa(grupo, {
    n: 280,
    semente: 91,
    alturaMin: 0.35,
    alturaMax: 3.8,
    tamanhoMin: 0.07,
    tamanhoMax: 0.16,
    forca: 0.9,
    tetoPx: 20,
  });
  const nevoa = criarCamadaNevoa(grupo, {
    n: 48,
    semente: 117,
    alturaMin: 0.5,
    alturaMax: 2.8,
    tamanhoMin: 0.85,
    tamanhoMax: 1.75,
    forca: 0.34,
    tetoPx: 84,
  });
  return {
    atualizar(dt, altura = 720) {
      for (const camada of [poeira, nevoa]) {
        camada.mat.uniforms.uTempo.value += dt;
        camada.mat.uniforms.uEscala.value = altura;
      }
    },
    liberar() {
      for (const camada of [poeira, nevoa]) {
        camada.pontos.removeFromParent();
        camada.geo.dispose();
        camada.mat.dispose();
      }
    },
  };
}
