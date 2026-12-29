import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { criarMaquinaPorta } from "../fabrica/laboratorio/maquina-porta.js";
import { ESCOTILHA, LIGACOES } from "./layout-caverna.js";

/**
 * Escotilhas no estilo Metroid: colar octogonal pesado (estático, vai para o lote da sala), íris
 * de quatro pétalas de energia que se recolhem para as bordas e fitas de luz no colar. Azul é
 * livre (abre por proximidade), vermelho é trancada (arena em combate), âmbar destravando.
 *
 * Cada escotilha custa duas draw calls (pétalas instanciadas + fitas) e não tem luz própria: a
 * cor vira âncora do pool de luzes da caverna (`ancoraLuz`).
 */

const COR = {
  livre: new THREE.Color(0x2f9dff),
  trancada: new THREE.Color(0xff2a3c),
  liberando: new THREE.Color(0xffa21a),
};

const CONFIG = {
  /** Raio (m) em que alguém chegando abre a escotilha. */
  raioAbrir: 3.4,
  /** Meia profundidade da soleira (m): ninguém é esmagado pela íris. */
  soleira: 0.9,
  chanfro: 0.6,
  colarLado: 0.45,
  colarTopo: 0.45,
  colarChanfro: 0.85,
  colarProfundidade: 0.8,
  espessuraPetala: 0.12,
  /** Abertura em que o escudo de colisão sai do vão. */
  aberturaLivre: 0.5,
  alcanceSom: 28,
};

const L = ESCOTILHA.largura / 2;
const H = ESCOTILHA.altura;

/** Contorno do vão (x na largura, y do piso para cima), anti-horário. */
function contornoVao(folga = 0) {
  const c = CONFIG.chanfro;
  const l = L + folga;
  const h = H + folga;
  return [
    [-l, 0],
    [l, 0],
    [l, h - c],
    [l - c, h],
    [-l + c, h],
    [-l, h - c],
  ];
}

function formaDe(pontos) {
  const forma = new THREE.Shape();
  forma.moveTo(...pontos[0]);
  for (let i = 1; i < pontos.length; i += 1) forma.lineTo(...pontos[i]);
  forma.closePath();
  return forma;
}

/** Colar: anel extrudado em volta do vão, centrado no plano da ligação. */
function geometriaColar() {
  const l = L + CONFIG.colarLado;
  const h = H + CONFIG.colarTopo;
  const c = CONFIG.colarChanfro;
  // A base desce abaixo do piso. Em y = 0 a face de baixo do colar brigava com o chão da boca.
  const base = -0.08;
  const externo = formaDe([
    [-l, base],
    [l, base],
    [l, h - c],
    [l - c, h],
    [-l + c, h],
    [-l, h - c],
  ]);
  const furo = new THREE.Path();
  const vao = contornoVao(0).map(([x, y]) => [x, y === 0 ? base : y]).reverse();
  furo.moveTo(...vao[0]);
  for (let i = 1; i < vao.length; i += 1) furo.lineTo(...vao[i]);
  furo.closePath();
  externo.holes.push(furo);
  const geo = new THREE.ExtrudeGeometry(externo, {
    depth: CONFIG.colarProfundidade,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.05,
    bevelSegments: 1,
    curveSegments: 1,
  });
  geo.translate(0, 0, -CONFIG.colarProfundidade / 2);
  return geo;
}

/** Pétala unitária: base de −0,5 a 0,5 em y = 0, ponta em (0, 1); escalada por instância. */
function geometriaPetala() {
  const forma = formaDe([
    [-0.5, 0],
    [0.5, 0],
    [0.02, 0.985],
    [-0.02, 0.985],
  ]);
  const geo = new THREE.ExtrudeGeometry(forma, {
    depth: CONFIG.espessuraPetala,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.015,
    bevelSegments: 1,
  });
  geo.translate(0, 0, -CONFIG.espessuraPetala / 2);
  return geo;
}

/** Fitas de luz nas duas faces do colar (mesmo desenho para todas as escotilhas). */
function geometriaFitas() {
  const z = CONFIG.colarProfundidade / 2 + 0.06;
  const pecas = [];
  for (const face of [-1, 1]) {
    for (const lado of [-1, 1]) {
      const g = new THREE.BoxGeometry(0.06, H - CONFIG.chanfro - 0.3, 0.03);
      g.translate(lado * (L + 0.2), (H - CONFIG.chanfro) / 2 + 0.1, face * z);
      pecas.push(g);
    }
    const topo = new THREE.BoxGeometry(L * 2 - CONFIG.chanfro * 2, 0.06, 0.03);
    topo.translate(0, H + 0.2, face * z);
    pecas.push(topo);
  }
  const junta = mergeGeometries(pecas, false);
  for (const g of pecas) g.dispose();
  return junta;
}

/** Textura hexagonal da energia das pétalas (emissiva: branca nas bordas das células). */
function texturaHex() {
  const tamanho = 256;
  const canvas = document.createElement("canvas");
  canvas.width = tamanho;
  canvas.height = tamanho;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#2a2a2a";
  ctx.fillRect(0, 0, tamanho, tamanho);
  const r = tamanho / 8;
  const w = Math.sqrt(3) * r;
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 3;
  for (let linha = -1; linha < 7; linha += 1) {
    for (let coluna = -1; coluna < 6; coluna += 1) {
      const cx = coluna * w + (linha % 2 ? w / 2 : 0);
      const cy = linha * r * 1.5;
      ctx.beginPath();
      for (let k = 0; k < 6; k += 1) {
        const a = Math.PI / 6 + (k * Math.PI) / 3;
        const px = cx + Math.cos(a) * r * 0.92;
        const py = cy + Math.sin(a) * r * 0.92;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(0.9, 0.9);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Pétalas: [x, y da borda, giro em Z, largura da base, altura até o centro]. */
const PETALAS = [
  [0, 0, 0, L * 2 + 0.1, H / 2],
  [0, H, Math.PI, L * 2 + 0.1, H / 2],
  [-L, H / 2, -Math.PI / 2, H + 0.1, L],
  [L, H / 2, Math.PI / 2, H + 0.1, L],
];

/**
 * Todas as escotilhas da caverna, uma por ligação.
 * @param {{
 *   fisica: any,
 *   m: Record<string, THREE.Material>,
 *   grupoDe: (sala: string) => THREE.Object3D,
 *   loteDe: (sala: string) => { estrutura: ReturnType<typeof import("../fabrica/kit-modular.js").criarLote> },
 *   sintetizador?: any,
 * }} p
 */
export function criarEscotilhas({ fisica, m, grupoDe, loteDe, sintetizador = null }) {
  const geoPetala = geometriaPetala();
  const geoFitas = geometriaFitas();
  const hex = texturaHex();
  const disposaveis = [geoPetala, geoFitas, hex];
  const matriz = new THREE.Matrix4();
  const quatPetala = new THREE.Quaternion();
  const escala = new THREE.Vector3();
  const pos = new THREE.Vector3();
  const eixoZ = new THREE.Vector3(0, 0, 1);
  const tmp = new THREE.Vector3();

  const lista = LIGACOES.map((lig) => {
    const tubo = lig.a.startsWith("tubo") ? lig.a : lig.b;
    const origem = new THREE.Vector3(...lig.centro);
    const giro = lig.giro;
    const quat = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), giro);
    const rotacao = { x: quat.x, y: quat.y, z: quat.z, w: quat.w };
    const frente = new THREE.Vector3(0, 0, 1).applyQuaternion(quat);
    const eixoX = new THREE.Vector3(1, 0, 0).applyQuaternion(quat);

    loteDe(tubo).estrutura.adicionar(geometriaColar(), m.acoClaro, lig.centro, quat);

    const raiz = new THREE.Group();
    raiz.name = `escotilha:${lig.id}`;
    raiz.position.copy(origem);
    raiz.quaternion.copy(quat);
    grupoDe(tubo).add(raiz);

    const matPetala = new THREE.MeshStandardMaterial({
      color: 0x161b22,
      metalness: 0.75,
      roughness: 0.32,
      emissive: COR.livre,
      emissiveMap: hex,
      emissiveIntensity: 2.4,
    });
    const matLuz = new THREE.MeshStandardMaterial({ color: 0x0a0a0a, emissive: COR.livre, emissiveIntensity: 4, roughness: 0.5 });
    disposaveis.push(matPetala, matLuz);
    const petalas = new THREE.InstancedMesh(geoPetala, matPetala, PETALAS.length);
    petalas.castShadow = true;
    petalas.receiveShadow = true;
    const fitas = new THREE.Mesh(geoFitas, matLuz);
    raiz.add(petalas, fitas);

    const escudo = fisica.adicionarCaixa({ x: origem.x, y: origem.y + H / 2, z: origem.z }, { x: L, y: H / 2, z: 0.15 }, rotacao);
    let escudoNoVao = true;

    const maquina = criarMaquinaPorta({ liberada: true });
    const cor = COR.livre.clone();
    const ancoraLuz = {
      sala: tubo,
      posicao: origem.clone().setY(origem.y + H * 0.6),
      cor,
      intensidade: 0,
      alcance: 6,
    };

    function posicionarPetalas() {
      const fechar = 1 - maquina.abertura * 0.96;
      for (let i = 0; i < PETALAS.length; i += 1) {
        const [x, y, giroZ, base, altura] = PETALAS[i];
        quatPetala.setFromAxisAngle(eixoZ, giroZ);
        matriz.compose(pos.set(x, y, 0), quatPetala, escala.set(base * (0.4 + 0.6 * fechar), altura * fechar, 1));
        petalas.setMatrixAt(i, matriz);
      }
      petalas.instanceMatrix.needsUpdate = true;
      const noVao = maquina.abertura < CONFIG.aberturaLivre;
      if (noVao === escudoNoVao) return;
      escudoNoVao = noVao;
      fisica.posicionarColisor(escudo, noVao ? { x: origem.x, y: origem.y + H / 2, z: origem.z } : { x: origem.x, y: -60, z: origem.z }, rotacao);
    }
    posicionarPetalas();

    return {
      id: lig.id,
      ligacao: lig,
      tubo,
      origem,
      frente,
      eixoX,
      maquina,
      ancoraLuz,
      raiz,
      matPetala,
      matLuz,
      posicionarPetalas,
      escudo,
      pulso: Math.random() * 10,
    };
  });

  const porLigacao = new Map(lista.map((e) => [e.id, e]));

  function volumeAte(e, ouvinte) {
    if (!ouvinte) return 0;
    return Math.max(0, 1 - ouvinte.distanceTo(e.origem) / CONFIG.alcanceSom);
  }

  const som = {
    mover(v, abrindo) {
      if (v <= 0) return;
      sintetizador?.chiado({ duracao: 0.4, volume: 0.14 * v, filtro: { tipo: "bandpass", de: abrindo ? 600 : 2400, para: abrindo ? 2600 : 500, q: 2 } });
      sintetizador?.tom({ tipo: "sine", de: abrindo ? 180 : 420, para: abrindo ? 520 : 150, duracao: 0.38, volume: 0.09 * v });
      sintetizador?.tom({ tipo: "sawtooth", de: 55, para: 70, duracao: 0.5, volume: 0.05 * v, filtro: { tipo: "lowpass", de: 260 } });
    },
    batida(v) {
      if (v <= 0) return;
      sintetizador?.tom({ tipo: "sine", de: 120, para: 48, duracao: 0.22, volume: 0.2 * v });
    },
    trancou(v) {
      if (v <= 0) return;
      sintetizador?.tom({ tipo: "square", de: 330, para: 165, duracao: 0.16, volume: 0.09 * v });
      sintetizador?.tom({ tipo: "square", de: 247, para: 123, duracao: 0.2, volume: 0.09 * v, atraso: 0.18 });
      sintetizador?.tom({ tipo: "sine", de: 90, para: 40, duracao: 0.35, volume: 0.22 * v, atraso: 0.1 });
    },
    liberou(v) {
      if (v <= 0) return;
      sintetizador?.tom({ tipo: "square", de: 262, para: 523, duracao: 0.12, volume: 0.08 * v });
      sintetizador?.tom({ tipo: "square", de: 392, para: 784, duracao: 0.14, volume: 0.08 * v, atraso: 0.16 });
    },
  };

  function pintar(e, dt) {
    const estado = e.maquina.estado;
    const alvo = estado === "trancada" ? COR.trancada : estado === "liberando" ? COR.liberando : COR.livre;
    e.ancoraLuz.cor.lerp(alvo, Math.min(1, dt * 10));
    e.pulso += dt;
    const brilho =
      estado === "trancada"
        ? 2.6 + Math.sin(e.pulso * 5) * 0.9
        : estado === "liberando"
          ? 2 + Math.sin(e.pulso * 30) * 1.2
          : 2.2 + Math.sin(e.pulso * 1.7) * 0.35;
    const aberta = e.maquina.abertura;
    e.matPetala.emissive.copy(e.ancoraLuz.cor);
    e.matPetala.emissiveIntensity = brilho * (1 - aberta * 0.6);
    e.matLuz.emissive.copy(e.ancoraLuz.cor);
    e.matLuz.emissiveIntensity = 3 + brilho * 0.5;
    e.ancoraLuz.intensidade = (0.9 + brilho * 0.25) * (1 - aberta * 0.5);
  }

  return {
    lista,
    porLigacao,
    /** Tranca (arena em combate). A íris fecha assim que a soleira esvaziar. */
    trancar(id) {
      porLigacao.get(id)?.maquina.trancar();
    },
    liberar(id, ouvinte = null) {
      const e = porLigacao.get(id);
      if (!e) return;
      const estavaTrancada = e.maquina.trancada;
      if (e.maquina.liberar() && estavaTrancada) som.liberou(volumeAte(e, ouvinte));
    },
    /**
     * @param {number} dt
     * @param {THREE.Vector3[]} corpos quem abre escotilhas (a jogadora primeiro: é o ouvinte)
     * @param {Set<string>} [salasVisiveis] escotilhas de salas ocultas só rodam a lógica
     */
    atualizar(dt, corpos, salasVisiveis) {
      const ouvinte = corpos[0] ?? null;
      for (const e of lista) {
        let perto = false;
        let naSoleira = false;
        for (const p of corpos) {
          tmp.subVectors(p, e.origem);
          if (tmp.y < -1.2 || tmp.y > H + 0.6) continue;
          const profundidade = Math.abs(tmp.dot(e.frente));
          const lateral = Math.abs(tmp.dot(e.eixoX));
          if (Math.hypot(profundidade, lateral) < CONFIG.raioAbrir) perto = true;
          if (profundidade < CONFIG.soleira && lateral < L) naSoleira = true;
        }
        const evento = e.maquina.atualizar(dt, { perto, naSoleira });
        if (evento) {
          const v = volumeAte(e, ouvinte);
          if (evento === "abrindo" || evento === "fechando") som.mover(v, evento === "abrindo");
          else if (evento === "fechou") som.batida(v);
          else if (evento === "trancou") som.trancou(v);
        }
        const mexendo = e.maquina.estado === "abrindo" || e.maquina.estado === "fechando";
        if (mexendo || evento) e.posicionarPetalas();
        if (!salasVisiveis || salasVisiveis.has(e.tubo)) pintar(e, dt);
      }
    },
    liberarRecursos() {
      for (const e of lista) {
        fisica.removerColisor(e.escudo);
        e.raiz.removeFromParent();
      }
      for (const d of disposaveis) d.dispose();
    },
  };
}
