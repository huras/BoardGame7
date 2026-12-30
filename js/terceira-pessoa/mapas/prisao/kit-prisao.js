import * as THREE from "three";
import { colisaoCaixa, criarLote } from "../fabrica/kit-modular.js";
import { texturaTexto } from "../fabrica/materiais-fabrica.js";
import { ALTURA, ESPESSURA } from "./layout-prisao.js";

/** Materiais próprios da prisão, somados aos da fábrica. */
export function criarMateriaisPrisao(m, tex) {
  const lista = [];
  const g = (mat, metros = 1) => {
    mat.userData.metrosUv = metros;
    lista.push(mat);
    return mat;
  };
  const padrao = (o, metros) => g(new THREE.MeshStandardMaterial(o), metros);
  const luz = (cor, i) => g(new THREE.MeshStandardMaterial({ color: 0x111111, emissive: cor, emissiveIntensity: i, roughness: 0.5 }));
  const p = {
    parede: padrao({ map: tex.paineis, color: 0x8d949c, roughness: 0.6, metalness: 0.2 }, 2.4),
    paredeEscura: padrao({ map: tex.concreto, color: 0x6a6e74, roughness: 0.85 }, 4),
    ceramica: padrao({ map: tex.ladrilhos, color: 0xd8d2c4, roughness: 0.35 }, 1.6),
    ceramicaFria: padrao({ map: tex.ladrilhos, color: 0x9fb8c8, roughness: 0.3 }, 1.6),
    isolante: padrao({ color: 0xc8a040, roughness: 0.7 }),
    cobre: padrao({ color: 0xb06a3a, roughness: 0.35, metalness: 0.9 }),
    ferrugem: padrao({ map: tex.desgaste, color: 0x7a4a2e, roughness: 0.8, metalness: 0.4 }),
    colchao: padrao({ color: 0x5a6070, roughness: 0.95 }),
    calor: luz(0xff5a14, 5),
    calorFraco: luz(0xff4a10, 1.6),
    frio: luz(0x4ab8ff, 3),
    roxo: luz(0xa060ff, 4),
    ambar: luz(0xffb020, 3),
    tela: luz(0x2a9ad8, 0.9),
    campo: g(new THREE.MeshBasicMaterial({ color: 0x9a60ff, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })),
    feixe: g(new THREE.MeshBasicMaterial({ color: 0xfff0c8, transparent: true, opacity: 0.025, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })),
    vidroCela: g(new THREE.MeshStandardMaterial({ color: 0xa8d0e0, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide })),
    saida: luz(0x3dff7a, 0.8),
  };
  return { ...m, ...p, liberarPrisao: () => lista.forEach((x) => x.dispose()) };
}

/**
 * Contexto de montagem da prisão: lotes, colisões, placas e peças animadas.
 */
export function criarObra({ grupo, m }) {
  const lote = criarLote("prisao");
  const teto = criarLote("prisao-teto");
  const brilho = criarLote("prisao-brilho");
  const col = [];
  const disposaveis = [];
  const animados = [];
  const geoPlaca = new THREE.PlaneGeometry(1, 1);
  disposaveis.push(geoPlaca);

  /** Caixa sólida com colisão. */
  function bloco(mat, x, y, z, sx, sy, sz, giro = 0) {
    lote.caixa(mat, x, y, z, sx, sy, sz, giro);
    colisaoCaixa(col, x, y, z, sx, sy, sz, giro);
  }

  /**
   * Parede ao longo de um eixo, com vãos.
   * `eixo` "x": parede no plano x = `plano`, correndo em z. Vãos: [de, ate, baixo, alto].
   */
  function parede(eixo, plano, de, ate, { mat = m.parede, vaos = [], altura = ALTURA, esp = ESPESSURA, base = 0 } = {}) {
    const trecho = (a, b, y0, y1) => {
      if (b - a < 0.01 || y1 - y0 < 0.01) return;
      const c = (a + b) / 2;
      const y = base + (y0 + y1) / 2;
      if (eixo === "x") bloco(mat, plano, y, c, esp, y1 - y0, b - a);
      else bloco(mat, c, y, plano, b - a, y1 - y0, esp);
    };
    let cursor = de;
    for (const [a, b, y0 = 0, y1 = altura] of [...vaos].sort((p, q) => p[0] - q[0])) {
      trecho(cursor, a, 0, altura);
      trecho(a, b, 0, y0);
      trecho(a, b, y1, altura);
      cursor = b;
    }
    trecho(cursor, ate, 0, altura);
  }

  /** Vidro num vão, com colisão. */
  function vidro(eixo, plano, a, b, y0, y1, mat = m.vidroLab, esp = 0.04) {
    const c = (a + b) / 2;
    const y = (y0 + y1) / 2;
    if (eixo === "x") {
      brilho.caixa(mat, plano, y, c, esp, y1 - y0, b - a);
      colisaoCaixa(col, plano, y, c, 0.2, y1 - y0, b - a);
    } else {
      brilho.caixa(mat, c, y, plano, b - a, y1 - y0, esp);
      colisaoCaixa(col, c, y, plano, b - a, y1 - y0, 0.2);
    }
  }

  /** Placa de texto virada para `giro` (0 olha para +Z). */
  function placa(texto, x, y, z, giro, largura, altura, { cor = "#e8eef5", fundo = true, fonte = "800 64px Arial, sans-serif", moldura = false } = {}) {
    const t = texturaTexto({ texto, largura: 1024, altura: Math.round((1024 * altura) / largura), fonte, cor, desgaste: 0.05, moldura });
    const mat = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false });
    disposaveis.push(t, mat);
    const malha = new THREE.Mesh(geoPlaca, mat);
    malha.scale.set(largura, altura, 1);
    malha.position.set(x, y, z);
    malha.rotation.y = giro;
    grupo.add(malha);
    if (fundo) lote.caixa(m.grafite, x - Math.sin(giro) * 0.03, y, z - Math.cos(giro) * 0.03, largura + 0.08, altura + 0.08, 0.05, giro);
    return malha;
  }

  /** Peça solta que pode se mexer. */
  function solta(geo, mat, x, y, z, pai = grupo) {
    disposaveis.push(geo);
    const malha = new THREE.Mesh(geo, mat);
    malha.position.set(x, y, z);
    pai.add(malha);
    return malha;
  }

  /** Luminária de teto. `y` é a altura do teto da sala. */
  function luminaria(x, z, comprimento = 2, giro = 0, mat = m.luzLab, y = ALTURA) {
    teto.caixa(m.grafite, x, y - 0.06, z, comprimento + 0.1, 0.1, 0.5, giro);
    brilho.caixa(mat, x, y - 0.12, z, comprimento, 0.03, 0.36, giro);
  }

  /** Câmera de vigilância que varre de um lado para o outro. */
  function camera(x, y, z, giro) {
    lote.caixa(m.aco, x, y + 0.15, z, 0.08, 0.3, 0.08);
    const cabeca = new THREE.Group();
    cabeca.position.set(x, y, z);
    cabeca.rotation.y = giro;
    grupo.add(cabeca);
    solta(new THREE.BoxGeometry(0.18, 0.16, 0.4), m.branco, 0, 0, 0.1, cabeca);
    solta(new THREE.CylinderGeometry(0.06, 0.06, 0.06, 12).rotateX(Math.PI / 2), m.grafite, 0, 0, 0.32, cabeca);
    solta(new THREE.SphereGeometry(0.02, 8, 6), m.vermelho, 0.06, 0.06, 0.31, cabeca);
    cabeca.rotation.order = "YXZ";
    cabeca.rotation.x = 0.35;
    const fase = x * 0.7 + z * 0.3;
    animados.push((t) => (cabeca.rotation.y = giro + Math.sin(t * 0.5 + fase) * 0.6));
  }

  const alarmes = [];
  const matAlarme = new THREE.MeshStandardMaterial({ color: 0x300808, emissive: 0xff2010, emissiveIntensity: 0.2 });
  disposaveis.push(matAlarme);
  /** Giroflex de alarme. */
  function alarme(x, y, z) {
    lote.cilindro(m.grafite, x, y, z, 0.12, 0.06);
    const cupula = solta(new THREE.SphereGeometry(0.1, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), matAlarme, x, y + 0.03, z);
    alarmes.push(cupula);
  }

  /** Posto de guarda: balcão com monitores. */
  function postoGuarda(x, z, giro = 0) {
    const c = Math.cos(giro);
    const s = Math.sin(giro);
    const em = (dx, dz) => [x + dx * c + dz * s, z - dx * s + dz * c];
    bloco(m.grafite, x, 0.5, z, 2.6, 1, 0.8, giro);
    lote.caixa(m.acoClaro, x, 1.03, z, 2.7, 0.06, 0.9, giro);
    for (const dx of [-0.7, 0, 0.7]) {
      const [mx, mz] = em(dx, -0.15);
      lote.caixa(m.grafite, mx, 1.35, mz, 0.6, 0.42, 0.06, giro);
      const [tx, tz] = em(dx, -0.11);
      brilho.caixa(m.tela, tx, 1.35, tz, 0.52, 0.34, 0.02, giro);
      lote.caixa(m.aco, mx, 1.1, mz, 0.06, 0.12, 0.06, giro);
    }
  }

  function finalizar() {
    disposaveis.push(...lote.finalizar(grupo), ...teto.finalizar(grupo, { sombra: false }), ...brilho.finalizar(grupo, { sombra: false, receber: false }));
  }

  return {
    grupo, m, lote, teto, brilho, col, disposaveis, animados, matAlarme,
    bloco, parede, vidro, placa, solta, luminaria, camera, alarme, postoGuarda, finalizar,
    liberar: () => disposaveis.forEach((d) => d.dispose()),
  };
}

/**
 * Referencial local de uma cela: `u` corre ao longo da frente e `v` entra na cela.
 * A frente da cela olha para −v.
 */
export function referencial(ox, oz, giro) {
  const c = Math.cos(giro);
  const s = Math.sin(giro);
  const ponto = (u, v) => [ox + u * c - v * s, oz - u * s - v * c];
  return {
    giro,
    ponto,
    caixa(l, mat, u, y, v, su, sy, sv, extra = 0) {
      const [x, z] = ponto(u, v);
      return l.caixa(mat, x, y, z, su, sy, sv, giro + extra);
    },
    cilindro(l, mat, u, y, v, r, h, o) {
      const [x, z] = ponto(u, v);
      return l.cilindro(mat, x, y, z, r, h, o);
    },
    em(u, y, v) {
      const [x, z] = ponto(u, v);
      return [x, y, z];
    },
  };
}
