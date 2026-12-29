import * as THREE from "three";
import { colisaoCaixa, criarLote, tubulacao } from "../../fabrica/kit-modular.js";
import { SAPATAS, TRIPE } from "../../../naves/estelar/medidas-nave.js";
import { aplicarLuzCeu } from "./iluminacao-galeria.js";
import { BARREIRA, GALERIA, PLATAFORMA, RUMO_NAVE } from "./medidas-galeria.js";

/**
 * Plataforma de pouso da Estrela de Fogo na baía 7: deque octogonal com garras que fecham sobre
 * as sapatas dos tripés, pilones com a barreira de energia (segura a jogadora longe enquanto a nave se move),
 * giroflex âmbar nos quatro cantos, marcações no piso e o equipamento de solo ainda ligado na
 * nave (a única coisa "viva" da galeria).
 */

const COR_GIROFLEX = new THREE.Color(0xffa020);
const COR_BARREIRA = new THREE.Color(0x58c8ff);
const GIROS_POR_SEGUNDO = 0.9;
const RECUO_GARRA = 0.4;

/** Vértices do octógono com faces voltadas para os eixos (mesmo giro de π/8 das geometrias). */
function verticeOctogono(k, raio) {
  const a = (k * Math.PI) / 4 + Math.PI / 8;
  return [Math.sin(a) * raio, Math.cos(a) * raio];
}

const VERTICE_ENERGIA = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const FRAGMENTO_ENERGIA = /* glsl */ `
  uniform float uTempo;
  uniform float uOpacidade;
  uniform vec3 uCor;
  uniform vec2 uCelulas;
  varying vec2 vUv;

  float distanciaHex(vec2 p) {
    p = abs(p);
    return max(dot(p, normalize(vec2(1.0, 1.7320508))), p.x);
  }

  void main() {
    vec2 q = vUv * uCelulas;
    vec2 r = vec2(1.0, 1.7320508);
    vec2 h = r * 0.5;
    vec2 a = mod(q, r) - h;
    vec2 b = mod(q - h, r) - h;
    vec2 g = dot(a, a) < dot(b, b) ? a : b;
    float borda = smoothstep(0.4, 0.5, distanciaHex(g));
    float faixa = smoothstep(0.06, 0.0, abs(fract(vUv.y * 0.6 - uTempo * 0.35) - 0.5) - 0.44);
    float pe = pow(clamp(1.0 - vUv.y, 0.0, 1.0), 4.0);
    float topo = smoothstep(0.94, 1.0, vUv.y);
    float tremor = 0.9 + 0.1 * sin(uTempo * 31.0 + vUv.x * 40.0);
    float alfa = uOpacidade * tremor * (0.015 + borda * 0.12 + pe * 0.4 + topo * 0.45 + faixa * 0.16);
    gl_FragColor = vec4(uCor * alfa * 1.5, alfa * 0.6);
  }
`;

/**
 * @param {{
 *   fisica: any,
 *   grupo: THREE.Object3D,
 *   m: Record<string, THREE.Material>,
 *   col: any[],
 *   luzCeu: { fatorCeu: { value: number }, reflexo: THREE.Texture | null },
 *   sala: string,
 * }} p
 */
export function criarPlataformaGaleria({ fisica, grupo, m, col, luzCeu, sala }) {
  const [cx, cz] = PLATAFORMA.centro;
  const { raio, topo } = PLATAFORMA;
  const disposaveis = [];

  const emissivo = (cor, intensidade) => new THREE.MeshStandardMaterial({ color: 0x0a0c10, emissive: cor, emissiveIntensity: intensidade, roughness: 0.5 });
  // Deque fosco: o aço do kit espelharia o céu inteiro no rasante.
  const deque = m.aco.clone();
  deque.metalness = 0.3;
  deque.roughness = 0.62;
  deque.color.set(0x4a4f57);
  aplicarLuzCeu(deque, luzCeu);
  const mp = {
    deque,
    fita: emissivo(0xbcd6ff, 1.6),
    emissor: emissivo(COR_BARREIRA, 3),
    ambar: new THREE.MeshBasicMaterial({ color: COR_GIROFLEX.clone() }),
    cupula: new THREE.MeshStandardMaterial({ color: 0xffb040, emissive: 0xff8a10, emissiveIntensity: 0.4, roughness: 0.2, transparent: true, opacity: 0.7 }),
  };
  disposaveis.push(...Object.values(mp));

  /* ---------- fixo: poço, marcações, pilones, giroflex, equipamento ---------- */
  const l = criarLote("galeria:plataforma-fixa");
  const R = BARREIRA.raio + 0.85;
  for (let k = 0; k < 8; k += 1) {
    const ang = (k * Math.PI) / 4;
    const r = R * Math.cos(Math.PI / 8);
    const lado = 2 * R * Math.sin(Math.PI / 8);
    l.caixa(m.listras, cx + Math.sin(ang) * r, 0.006, cz + Math.cos(ang) * r, lado, 0.012, 0.5, ang);
  }
  l.adicionar(new THREE.CylinderGeometry(raio + 0.15, raio + 0.15, 0.01, 8), m.grafite, [cx, 0.005, cz], [0, Math.PI / 8, 0]);
  for (let k = 0; k < 16; k += 1) {
    const a = (k / 16) * Math.PI * 2;
    l.cilindro(mp.fita, cx + Math.sin(a) * (raio + 0.4), 0.02, cz + Math.cos(a) * (raio + 0.4), 0.08, 0.03, { lados: 8 });
  }
  // Pilones da barreira nos vértices do octógono.
  for (let k = 0; k < 8; k += 1) {
    const [vx, vz] = verticeOctogono(k, BARREIRA.raio);
    const x = cx + vx;
    const z = cz + vz;
    l.caixa(m.grafite, x, 0.6, z, 0.34, 1.2, 0.34);
    l.caixa(m.listras, x, 0.18, z, 0.36, 0.2, 0.36);
    l.cilindro(mp.emissor, x, 1.27, z, 0.1, 0.14, { lados: 10 });
    l.cilindro(m.aco, x, 1.36, z, 0.14, 0.05, { lados: 10 });
    colisaoCaixa(col, x, 0.7, z, 0.36, 1.4, 0.36);
  }
  // Caminho pintado da escotilha do tubo 1 até a plataforma.
  const faixa = (x0, z0, x1, z1) => l.barra(m.amarelo, [x0, 0.012, z0], [x1, 0.012, z1], 0.25, 0.02);
  for (const dx of [-2.2, 2.2]) faixa(GALERIA.centroEstrela + dx, GALERIA.fundo + 16, GALERIA.centroEstrela + dx, cz - R - 3);
  faixa(GALERIA.centroEstrela - 2.2, cz - R - 3, cx - 2.2, cz - R - 3);

  // Giroflex âmbar em postes baixos nos quatro cantos da área de pouso.
  const cantos = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) => [cx + sx * (R + 2.2), cz + sz * (R + 2.2)]);
  const yGiro = 2.6;
  const geoRefletor = new THREE.BoxGeometry(0.2, 0.12, 0.04);
  const geoFeixe = new THREE.ConeGeometry(0.9, 4.5, 16, 1, true).rotateZ(Math.PI / 2).translate(2.25, 0, 0);
  const matFeixe = new THREE.MeshBasicMaterial({ color: COR_GIROFLEX.clone().multiplyScalar(0.18), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  disposaveis.push(geoRefletor, geoFeixe, matFeixe);
  const giratorios = [];
  for (const [x, z] of cantos) {
    l.caixa(m.grafite, x, yGiro / 2 - 0.15, z, 0.22, yGiro - 0.3, 0.22);
    l.caixa(m.concreto, x, 0.2, z, 0.8, 0.4, 0.8);
    l.cilindro(m.grafite, x, yGiro - 0.1, z, 0.22, 0.14, { lados: 14 });
    l.adicionar(new THREE.SphereGeometry(0.17, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), mp.cupula, [x, yGiro, z]);
    colisaoCaixa(col, x, yGiro / 2, z, 0.8, yGiro, 0.8);
    const g = new THREE.Group();
    g.position.set(x, yGiro + 0.06, z);
    const refletor = new THREE.Mesh(geoRefletor, mp.ambar);
    refletor.position.set(0.05, 0, 0);
    const feixe = new THREE.Mesh(geoFeixe, matFeixe);
    feixe.renderOrder = 6;
    g.add(refletor, feixe);
    grupo.add(g);
    giratorios.push({ grupo: g, feixe });
  }

  // Equipamento de solo ligado na nave: unidade de força com cabo, carretel de combustível, cavalete.
  {
    const [x, z, g] = [cx - 15, cz - 4, 0.3];
    l.caixa(m.amarelo, x, 0.78, z, 1.9, 1.0, 1.15, g);
    l.caixa(m.grafite, x, 1.31, z, 1.95, 0.06, 1.2, g);
    l.caixa(m.listras, x, 0.32, z, 1.92, 0.1, 1.17, g);
    l.caixa(mp.fita, x + 0.6, 1.0, z + 0.6, 0.3, 0.12, 0.02, g);
    colisaoCaixa(col, x, 0.7, z, 2, 1.4, 1.3, g);
    tubulacao(l, m, [[x + 0.8, 0.9, z + 0.2], [x + 1.4, 0.06, z + 0.6], [cx - R - 0.4, 0.06, cz - 1], [cx - R + 1, 0.06, cz - 1.4]], 0.05, m.borracha);
  }
  {
    const [x, z] = [cx + 14, cz - 6];
    l.caixa(m.aco, x, 0.12, z, 1.6, 0.24, 1.1);
    l.cilindro(m.laranja, x, 0.75, z, 0.55, 0.9, { eixo: "x", lados: 20 });
    l.cilindro(m.borracha, x, 0.75, z, 0.5, 0.92, { eixo: "x", lados: 20 });
    for (const dx of [-0.5, 0.5]) l.caixa(m.aco, x + dx, 0.6, z, 0.08, 1.0, 0.9);
    colisaoCaixa(col, x, 0.65, z, 1.7, 1.3, 1.2);
    tubulacao(l, m, [[x, 0.3, z + 0.5], [x - 0.4, 0.06, z + 1.4], [cx + R + 0.4, 0.06, cz + 0.5], [cx + R - 1, 0.06, cz + 0.9]], 0.06, m.borracha);
  }
  {
    const [x, z] = [cx - 12, cz + 9];
    const altura = 2.2;
    for (const dx of [-0.6, 0.6]) {
      l.barra(m.amarelo, [x + dx, 0.1, z - 0.9], [x + dx, altura, z + 0.4], 0.07);
      l.barra(m.amarelo, [x + dx, 0.1, z + 0.6], [x + dx, altura, z + 0.6], 0.07);
    }
    for (let i = 1; i <= 7; i += 1) {
      const t = i / 8;
      l.caixa(m.grade, x, 0.1 + (altura - 0.1) * t, z - 0.9 + 1.3 * t, 1.2, 0.04, 0.3);
    }
    l.caixa(m.grade, x, altura, z + 0.5, 1.3, 0.05, 0.6);
    colisaoCaixa(col, x, altura / 2, z, 1.3, altura, 1.6);
  }
  disposaveis.push(...l.finalizar(grupo, { sombra: true }));

  /* ---------- deque com garras ---------- */
  const deck = new THREE.Group();
  deck.name = "galeria:plataforma";
  deck.position.set(cx, 0, cz);
  grupo.add(deck);
  const ld = criarLote("galeria:deque");
  ld.adicionar(new THREE.CylinderGeometry(raio, raio, 0.26, 8), m.grafite, [0, 0.13, 0], [0, Math.PI / 8, 0]);
  ld.adicionar(new THREE.CylinderGeometry(raio - 0.25, raio - 0.25, 0.04, 8), mp.deque, [0, 0.28, 0], [0, Math.PI / 8, 0]);
  for (let k = 0; k < 8; k += 1) {
    const ang = (k * Math.PI) / 4;
    const r = (raio - 0.12) * Math.cos(Math.PI / 8);
    const lado = 2 * (raio - 0.12) * Math.sin(Math.PI / 8);
    ld.caixa(m.listras, Math.sin(ang) * r, 0.285, Math.cos(ang) * r, lado, 0.05, 0.26, ang);
    const [vx, vz] = verticeOctogono(k, raio - 0.5);
    ld.cilindro(mp.fita, vx, 0.31, vz, 0.09, 0.03, { lados: 8 });
  }
  ld.adicionar(new THREE.RingGeometry(3.3, 3.5, 48).rotateX(-Math.PI / 2), m.amarelo, [0, 0.302, 0]);
  ld.caixa(m.amarelo, 0, 0.302, 0, 9, 0.004, 0.14);
  ld.caixa(m.amarelo, 0, 0.302, 0, 0.14, 0.004, 4.2);
  const ladoA = criarLote("galeria:garrasA");
  const ladoB = criarLote("galeria:garrasB");
  // Uma garra por sapata dos tripés (pernas abertas, nacelas em pé).
  const raioGarra = TRIPE.sapata + 0.06;
  for (const [sx, , sz] of SAPATAS) {
    const px = sx * Math.cos(RUMO_NAVE) + sz * Math.sin(RUMO_NAVE);
    const pz = -sx * Math.sin(RUMO_NAVE) + sz * Math.cos(RUMO_NAVE);
    ld.caixa(m.grafite, px, 0.31, pz, 0.9, 0.04, 1.5);
    ld.adicionar(new THREE.RingGeometry(raioGarra - 0.04, raioGarra, 24).rotateX(-Math.PI / 2), m.amarelo, [px, 0.334, pz]);
    for (const [lote, lado] of [[ladoA, 1], [ladoB, -1]]) {
      const z = pz + lado * (raioGarra + 0.14);
      lote.caixa(m.amarelo, px, 0.42, z, 0.62, 0.22, 0.26);
      lote.caixa(m.listras, px, 0.54, z, 0.64, 0.03, 0.27);
    }
  }
  disposaveis.push(...ld.finalizar(deck, { sombra: true }));
  const garraA = new THREE.Group();
  const garraB = new THREE.Group();
  deck.add(garraA, garraB);
  disposaveis.push(...ladoA.finalizar(garraA, { sombra: true }), ...ladoB.finalizar(garraB, { sombra: true }));

  const pontos = new Float32Array(48);
  for (let k = 0; k < 8; k += 1) {
    const [vx, vz] = verticeOctogono(k, raio);
    pontos.set([vx, 0, vz, vx, topo, vz], k * 6);
  }
  const colisorDeque = fisica.adicionarConvexo(pontos, { x: cx, y: 0, z: cz });

  /* ---------- barreira de energia ---------- */
  const { raio: raioBarreira, altura } = BARREIRA;
  const perimetro = 16 * raioBarreira * Math.sin(Math.PI / 8);
  const matBarreira = new THREE.ShaderMaterial({
    uniforms: {
      uTempo: { value: 0 },
      uOpacidade: { value: 1 },
      uCor: { value: COR_BARREIRA.clone() },
      uCelulas: { value: new THREE.Vector2(Math.round(perimetro / 0.62), altura / 0.62) },
    },
    vertexShader: VERTICE_ENERGIA,
    fragmentShader: FRAGMENTO_ENERGIA,
    transparent: true,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    side: THREE.DoubleSide,
  });
  const geoBarreira = new THREE.CylinderGeometry(raioBarreira, raioBarreira, altura, 8, 1, true).rotateY(Math.PI / 8);
  disposaveis.push(matBarreira, geoBarreira);
  const barreira = new THREE.Mesh(geoBarreira, matBarreira);
  barreira.position.set(cx, altura / 2, cz);
  barreira.renderOrder = 5;
  grupo.add(barreira);
  const apotema = raioBarreira * Math.cos(Math.PI / 8);
  const ladoBarreira = 2 * raioBarreira * Math.sin(Math.PI / 8);
  const q = new THREE.Quaternion();
  const colisoresBarreira = [];
  for (let k = 0; k < 8; k += 1) {
    const ang = (k * Math.PI) / 4;
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), ang);
    colisoresBarreira.push(
      fisica.adicionarCaixa(
        { x: cx + Math.sin(ang) * apotema, y: altura / 2, z: cz + Math.cos(ang) * apotema },
        { x: ladoBarreira / 2 + 0.05, y: altura / 2, z: 0.1 },
        { x: q.x, y: q.y, z: q.z, w: q.w },
      ),
    );
  }

  const ancorasGiroflex = [cantos[0], cantos[3]].map(([x, z]) => ({ sala, posicao: new THREE.Vector3(x, yGiro + 0.4, z), cor: COR_GIROFLEX, intensidade: 0, alcance: 14 }));
  let bloqueando = true;
  let tempo = 0;

  return {
    deck,
    ancoras: ancorasGiroflex,
    /**
     * @param {number} dt
     * @param {{ barreira: number, bloqueando: boolean, travas: number, giroflex: boolean }} estado
     */
    atualizar(dt, estado) {
      tempo += dt;
      if (estado.bloqueando !== bloqueando) {
        bloqueando = estado.bloqueando;
        for (const c of colisoresBarreira) fisica.ativarColisor(c, bloqueando);
      }
      barreira.visible = estado.barreira > 0.001;
      matBarreira.uniforms.uOpacidade.value = estado.barreira;
      matBarreira.uniforms.uTempo.value = tempo % 1000;
      mp.emissor.emissiveIntensity = 0.4 + estado.barreira * 2.6;
      const recuo = (1 - estado.travas) * RECUO_GARRA;
      garraA.position.z = recuo;
      garraB.position.z = -recuo;

      const ativo = estado.giroflex;
      const pulso = ativo ? 0.75 + 0.25 * Math.sin(tempo * GIROS_POR_SEGUNDO * Math.PI * 2) : 0;
      for (const g of giratorios) {
        g.feixe.visible = ativo;
        if (ativo) g.grupo.rotation.y += GIROS_POR_SEGUNDO * Math.PI * 2 * dt;
      }
      mp.ambar.color.copy(COR_GIROFLEX).multiplyScalar(ativo ? 4 : 0.25);
      mp.cupula.emissiveIntensity = ativo ? 1.6 : 0.3;
      for (const a of ancorasGiroflex) a.intensidade = 1.6 * pulso;
    },
    liberar() {
      for (const c of colisoresBarreira) fisica.removerColisor(c);
      if (colisorDeque) fisica.removerColisor(colisorDeque);
      for (const g of giratorios) g.grupo.removeFromParent();
      barreira.removeFromParent();
      deck.removeFromParent();
      for (const d of disposaveis) d.dispose();
    },
  };
}
