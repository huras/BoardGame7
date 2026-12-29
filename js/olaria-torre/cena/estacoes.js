import * as THREE from "three";
import {
  COR,
  LAYOUT,
  TRILHA_CARROCA,
  caixa,
  cilindro,
  esfera,
  grupo,
  hash,
  material,
} from "./comum.js";
import { RAIO_TORRE } from "./torre.js";
import { animarBoneco, criarBoneco } from "./trabalhadores.js";

const MAX_VEICULOS = 4;

function emPosicao(obj, x, y, z, rotY = 0) {
  obj.position.set(x, y, z);
  obj.rotation.y = rotY;
  return obj;
}

/** Corda que pende da origem para baixo; o comprimento vem de `scale.y`. */
function criarCorda() {
  const geo = new THREE.CylinderGeometry(0.03, 0.03, 1, 5);
  geo.translate(0, -0.5, 0);
  return new THREE.Mesh(geo, material(COR.CORDA));
}

function criarFumaca(quantidade = 7, cor = 0xd8d0c4) {
  const geo = new THREE.IcosahedronGeometry(0.4, 0);
  const mat = new THREE.MeshStandardMaterial({
    color: cor,
    transparent: true,
    opacity: 0.5,
    roughness: 1,
    flatShading: true,
    depthWrite: false,
  });
  const g = new THREE.Group();
  for (let i = 0; i < quantidade; i++) g.add(new THREE.Mesh(geo, mat));
  return {
    grupo: g,
    animar(t, ativo, altura = 4) {
      g.visible = ativo;
      if (!ativo) return;
      g.children.forEach((m, i) => {
        const u = (t * 0.3 + i / quantidade) % 1;
        m.position.set(Math.sin(u * 3 + i) * 0.5 * u, u * altura, Math.cos(u * 2 + i) * 0.3 * u);
        m.scale.setScalar(0.4 + u * 1.8);
      });
    },
  };
}

function criarFogo(escala = 1) {
  const g = new THREE.Group();
  const laranja = material(COR.FOGO, { emissive: COR.FOGO, emissiveIntensity: 1.4 });
  const amarelo = material(0xffd060, { emissive: 0xffc040, emissiveIntensity: 1.6 });
  const chamas = [];
  for (let i = 0; i < 4; i++) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.7, 5), i % 2 ? amarelo : laranja);
    const a = (i / 4) * Math.PI * 2;
    cone.position.set(Math.cos(a) * 0.15, 0.35, Math.sin(a) * 0.15);
    chamas.push(cone);
    g.add(cone);
  }
  g.scale.setScalar(escala);
  return {
    grupo: g,
    animar(t, ativo) {
      const forca = ativo ? 1 : 0.45;
      chamas.forEach((c, i) => {
        c.scale.set(1, forca * (0.8 + Math.sin(t * 13 + i * 2.1) * 0.25), 1);
      });
    },
  };
}

function mesa(l, p, altura = 0.75) {
  const g = grupo(caixa(l, 0.1, p, COR.MADEIRA, 0, altura, 0));
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      g.add(caixa(0.1, altura, 0.1, COR.MADEIRA_ESCURA, sx * (l / 2 - 0.1), 0, sz * (p / 2 - 0.1)));
    }
  }
  return g;
}

/** Pilha de tijolinhos em grade, com a base em y = 0. */
function pilhaTijolos(nx, ny, nz, cor) {
  const g = new THREE.Group();
  for (let y = 0; y < ny; y++) {
    for (let x = 0; x < nx; x++) {
      for (let z = 0; z < nz; z++) {
        g.add(caixa(0.3, 0.14, 0.17, cor, (x - (nx - 1) / 2) * 0.32, y * 0.15, (z - (nz - 1) / 2) * 0.19));
      }
    }
  }
  return g;
}

function roda(raio, x, y, z) {
  const r = cilindro(raio, raio, 0.1, COR.MADEIRA_ESCURA, 0, -0.05, 0, 10);
  r.geometry.rotateZ(Math.PI / 2);
  return grupo(emPosicao(r, x, y, z));
}

/* ---------- Barreiro ---------- */

function construirBarreiro() {
  const poco = cilindro(2.3, 2, 0.1, COR.LAMA, 0, -0.04, 0, 14);
  const monte = esfera(1, COR.BARRO, -2.7, 0, -1.2);
  monte.scale.set(1.3, 0.55, 1);
  const base = grupo(poco, monte);

  const pa = grupo(
    cilindro(0.04, 0.04, 1.3, COR.MADEIRA, 0, 0.3, 0, 5),
    caixa(0.3, 0.36, 0.04, COR.FERRO, 0, 0, 0)
  );
  pa.position.set(1, 0, -0.7);
  pa.rotation.z = 0.3;
  const balde = cilindro(0.26, 0.2, 0.4, COR.MADEIRA, -0.9, 0, -1, 8);

  const carrinho = grupo(
    caixa(0.8, 0.32, 1.1, COR.MADEIRA, 0, 0.32, 0),
    roda(0.22, 0, 0.22, 0.6),
    caixa(0.06, 0.06, 0.9, COR.MADEIRA_ESCURA, 0.3, 0.42, -0.8),
    caixa(0.06, 0.06, 0.9, COR.MADEIRA_ESCURA, -0.3, 0.42, -0.8),
    emPosicao(esfera(0.38, COR.BARRO, 0, 0, 0), 0, 0.68, 0)
  );
  carrinho.children.at(-1).scale.y = 0.5;
  emPosicao(carrinho, 2, 0, -1.5, 0.6);

  const balancoGuincho = new THREE.Group();
  const cordaGuincho = criarCorda();
  const baldeGuincho = cilindro(0.3, 0.24, 0.45, COR.MADEIRA, 0, 0, 0, 8);
  balancoGuincho.add(cordaGuincho, baldeGuincho);
  balancoGuincho.position.set(0, 2.9, 0);
  const guincho = grupo(
    caixa(0.2, 3, 0.2, COR.MADEIRA_ESCURA, -1.5, 0, 0),
    caixa(0.2, 3, 0.2, COR.MADEIRA_ESCURA, 1.5, 0, 0),
    caixa(3.2, 0.18, 0.18, COR.MADEIRA, 0, 2.9, 0),
    balancoGuincho
  );

  const braco = new THREE.Group();
  braco.add(caixa(2.6, 0.26, 0.26, 0x8a3a22, 1.3, 0, 0), caixa(0.6, 0.5, 0.7, COR.FERRO, 2.6, -0.5, 0));
  braco.position.set(0.9, 1.2, 0);
  const chamineEscavadeira = cilindro(0.12, 0.15, 1, COR.FERRO, -0.2, 1.4, 0.5, 8);
  const fumacaEscavadeira = criarFumaca(6, 0x9a948c);
  fumacaEscavadeira.grupo.position.set(-0.2, 2.4, 0.5);
  const escavadeira = grupo(
    caixa(2.4, 0.5, 0.5, COR.FERRO, 0, 0, 0.75),
    caixa(2.4, 0.5, 0.5, COR.FERRO, 0, 0, -0.75),
    caixa(2, 0.9, 1.8, 0x8a3a22, 0, 0.5, 0),
    caixa(0.9, 0.9, 1, 0x6a2a18, -0.5, 1.4, -0.3),
    chamineEscavadeira,
    fumacaEscavadeira.grupo,
    braco
  );
  emPosicao(escavadeira, -2.2, 0, 2.4, 0.7);

  const n0 = grupo(pa, balde);
  const n1 = grupo(pa.clone(), balde.clone(), carrinho);
  const n2 = grupo(guincho, carrinho.clone());
  const n3 = grupo(escavadeira, guincho.clone());

  return {
    base,
    niveis: [n0, n1, n2, n3],
    aoMudarNivel(n) {
      poco.scale.set(1 + n * 0.18, 1, 1 + n * 0.18);
      monte.scale.set(1.3 + n * 0.3, 0.55 + n * 0.15, 1 + n * 0.25);
    },
    animar(t, { ativo, nivel }) {
      if (nivel === 2) {
        const u = ativo ? (Math.sin(t * 1.6) + 1) / 2 : 0.3;
        const comprimento = 0.6 + u * 2.4;
        cordaGuincho.scale.y = comprimento;
        baldeGuincho.position.y = -comprimento - 0.45;
      }
      if (nivel === 3) {
        braco.rotation.z = ativo ? 0.1 + Math.sin(t * 1.4) * 0.4 : 0.3;
        fumacaEscavadeira.animar(t, true);
      }
    },
  };
}

/* ---------- Moldagem ---------- */

function construirMoldagem() {
  const n0 = grupo(
    mesa(1.6, 0.8),
    emPosicao(pilhaTijolos(3, 1, 1, COR.TIJOLO_CRU), 0.2, 0.85, 0),
    esfera(0.2, COR.BARRO, -0.55, 0.98, 0)
  );

  const formas = new THREE.Group();
  for (let i = 0; i < 3; i++) formas.add(caixa(0.6, 0.08, 0.36, COR.MADEIRA_ESCURA, (i - 1) * 0.7, 0.85, 0));
  const n1 = grupo(mesa(2.4, 1), formas, emPosicao(pilhaTijolos(3, 4, 2, COR.TIJOLO_CRU), 0, 0, -1.4));

  const pistao = caixa(0.45, 0.5, 0.35, COR.FERRO, 0, 0, 0);
  const prensa = grupo(
    caixa(0.14, 1.7, 0.14, COR.MADEIRA_ESCURA, -0.45, 0.85, 0),
    caixa(0.14, 1.7, 0.14, COR.MADEIRA_ESCURA, 0.45, 0.85, 0),
    caixa(1.1, 0.16, 0.3, COR.MADEIRA, 0, 2.5, 0),
    pistao
  );
  const n2 = grupo(mesa(2.4, 1), prensa, emPosicao(pilhaTijolos(4, 5, 2, COR.TIJOLO_CRU), 0, 0, -1.5));

  const funil = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.3, 1, 8), material(COR.FERRO));
  funil.position.set(-1, 1.9, 0);
  const engrenagem = cilindro(0.5, 0.5, 0.12, 0x6a5a48, 0, -0.06, 0, 12);
  engrenagem.geometry.rotateX(Math.PI / 2);
  const eixoEngrenagem = grupo(engrenagem);
  eixoEngrenagem.position.set(-1, 0.8, 0.62);
  const esteiraTijolos = [];
  const n3 = grupo(
    caixa(2.6, 1.1, 1.1, 0x5a4a3a, -0.8, 0, 0),
    funil,
    eixoEngrenagem,
    caixa(2.8, 0.12, 0.6, COR.FERRO, 1.9, 0.6, 0),
    caixa(0.1, 0.6, 0.6, COR.FERRO, 0.6, 0, 0),
    caixa(0.1, 0.6, 0.6, COR.FERRO, 3.2, 0, 0),
    emPosicao(pilhaTijolos(4, 6, 3, COR.TIJOLO_CRU), 2, 0, -1.6)
  );
  for (let i = 0; i < 5; i++) {
    const tij = caixa(0.32, 0.14, 0.2, COR.TIJOLO_CRU, 0, 0, 0);
    esteiraTijolos.push(tij);
    n3.add(tij);
  }

  return {
    base: null,
    niveis: [n0, n1, n2, n3],
    animar(t, { ativo, nivel }) {
      if (nivel === 2) {
        const u = ativo ? Math.abs(Math.sin(t * 3)) : 1;
        pistao.position.y = 1.05 + u * 1.1;
      }
      if (nivel === 3) {
        if (ativo) eixoEngrenagem.rotation.z = -t * 3;
        esteiraTijolos.forEach((tij, i) => {
          const u = ativo ? (t * 0.35 + i / esteiraTijolos.length) % 1 : i / esteiraTijolos.length;
          tij.position.set(0.7 + u * 2.4, 0.72, 0);
        });
      }
    },
  };
}

/* ---------- Secagem ---------- */

function construirSecagem() {
  const COLUNAS = 14;
  const MAX_FILEIRAS = 8;
  const geo = new THREE.BoxGeometry(0.17, 0.32, 0.3);
  geo.translate(0, 0.16, 0);
  const tijolos = new THREE.InstancedMesh(geo, material(0xffffff), COLUNAS * MAX_FILEIRAS);
  tijolos.castShadow = true;
  tijolos.receiveShadow = true;
  const cru = new THREE.Color(COR.TIJOLO_CRU);
  const seco = new THREE.Color(COR.TIJOLO_SECO);
  const c = new THREE.Color();
  for (let k = 0; k < COLUNAS * MAX_FILEIRAS; k++) {
    c.copy(cru).lerp(seco, hash(k * 2.3));
    tijolos.setColorAt(k, c);
  }
  const estrados = new THREE.Group();
  for (let r = 0; r < MAX_FILEIRAS; r++) {
    estrados.add(caixa(COLUNAS * 0.45 + 0.2, 0.12, 0.5, COR.MADEIRA, 0, 0, -2.4 + r * 0.7));
  }
  const base = grupo(tijolos, estrados);

  const galpao = new THREE.Group();
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) galpao.add(caixa(0.16, 2.6, 0.16, COR.MADEIRA_ESCURA, sx * 3.5, 0, sz * 3));
  }
  for (const s of [-1, 1]) {
    const telhado = caixa(7.6, 0.12, 3.6, COR.PALHA, 0, 0, 0);
    telhado.position.set(0, 2.95, s * 1.6);
    telhado.rotation.x = s * 0.32;
    galpao.add(telhado);
  }

  const fumacaEstufa = criarFumaca(6, 0xf4f0ea);
  fumacaEstufa.grupo.position.set(2.6, 4.6, 0);
  const estufa = grupo(
    caixa(7.4, 2.4, 0.15, 0x9a6a48, 0, 0, -3.1),
    caixa(0.15, 2.4, 6.2, 0x9a6a48, -3.65, 0, 0),
    caixa(0.15, 2.4, 6.2, 0x9a6a48, 3.65, 0, 0),
    caixa(2.6, 2.4, 0.15, 0x9a6a48, -2.4, 0, 3.1),
    caixa(2.6, 2.4, 0.15, 0x9a6a48, 2.4, 0, 3.1),
    caixa(7.6, 0.2, 6.4, 0x6a3a24, 0, 2.4, 0),
    cilindro(0.3, 0.35, 2, COR.TIJOLO, 2.6, 2.6, 0, 8),
    fumacaEstufa.grupo
  );

  const m = new THREE.Matrix4();
  function arrumar(fileiras, elevado) {
    let k = 0;
    for (let r = 0; r < fileiras; r++) {
      for (let col = 0; col < COLUNAS; col++) {
        m.makeTranslation((col - (COLUNAS - 1) / 2) * 0.45, elevado ? 0.12 : 0, -2.4 + r * 0.7);
        tijolos.setMatrixAt(k++, m);
      }
    }
    tijolos.count = k;
    tijolos.instanceMatrix.needsUpdate = true;
  }

  return {
    base,
    niveis: [new THREE.Group(), new THREE.Group(), galpao, estufa],
    aoMudarNivel(n) {
      arrumar([3, 5, 7, 8][n], n >= 1);
      estrados.visible = n >= 1;
      estrados.children.forEach((e, i) => (e.visible = i < [3, 5, 7, 8][n]));
    },
    animar(t, { ativo, nivel }) {
      if (nivel === 3) fumacaEstufa.animar(t, ativo, 3);
    },
  };
}

/* ---------- Forno ---------- */

function construirForno() {
  const luz = new THREE.PointLight(0xff7a2a, 0, 9, 1.6);
  const base = grupo(luz);

  const fogueira = criarFogo(1.2);
  const pedras = new THREE.Group();
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    pedras.add(esfera(0.28, COR.PEDRA, Math.cos(a) * 1.1, 0.12, Math.sin(a) * 1.1, undefined, 0));
  }
  const n0 = grupo(pedras, fogueira.grupo, emPosicao(pilhaTijolos(3, 3, 2, COR.TIJOLO_SECO), -2, 0, 0.4));

  const domo = new THREE.Mesh(
    new THREE.SphereGeometry(1.7, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2),
    material(0x8a5a38)
  );
  domo.castShadow = true;
  const fogoDomo = criarFogo(0.7);
  fogoDomo.grupo.position.set(0, 0, 1.45);
  const fumacaDomo = criarFumaca(6);
  fumacaDomo.grupo.position.set(0, 2.6, -0.6);
  const n1 = grupo(
    domo,
    caixa(0.8, 0.8, 0.3, COR.BOCA, 0, 0, 1.55),
    fogoDomo.grupo,
    cilindro(0.22, 0.28, 1.2, COR.TIJOLO, 0, 1.4, -0.6, 8),
    fumacaDomo.grupo,
    emPosicao(pilhaTijolos(3, 4, 2, COR.TIJOLO), -2.6, 0, 0.6)
  );

  const fumacaHoffmann = criarFumaca(8);
  fumacaHoffmann.grupo.position.set(2, 9.2, -0.6);
  const brasas = material(0xff6a20, { emissive: 0xff5010, emissiveIntensity: 1.2 });
  const n2 = grupo(
    caixa(5, 2, 2.6, COR.TIJOLO, 0, 0, 0),
    caixa(5.3, 0.22, 2.9, 0x6a3a24, 0, 2, 0),
    cilindro(0.35, 0.6, 9, COR.TIJOLO, 2, 0, -0.6, 10),
    fumacaHoffmann.grupo,
    emPosicao(pilhaTijolos(4, 5, 2, COR.TIJOLO), -3.6, 0, 0.8)
  );
  for (let i = 0; i < 4; i++) {
    const boca = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.9, 0.1), i % 2 ? brasas : material(COR.BOCA));
    boca.position.set(-1.8 + i * 1.2, 0.45, 1.32);
    n2.add(boca);
  }

  const casco = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 8, 14, 1, false, 0, Math.PI), material(0x8a4a30));
  casco.geometry.rotateZ(Math.PI / 2);
  casco.castShadow = true;
  const fumacaTunelA = criarFumaca(7);
  const fumacaTunelB = criarFumaca(7);
  fumacaTunelA.grupo.position.set(-2, 8.4, -0.8);
  fumacaTunelB.grupo.position.set(2, 8.4, -0.8);
  const vagonetes = [];
  const n3 = grupo(
    casco,
    caixa(10.5, 0.08, 0.12, COR.FERRO, 0, 0, 0.45),
    caixa(10.5, 0.08, 0.12, COR.FERRO, 0, 0, -0.45),
    cilindro(0.3, 0.5, 8, COR.TIJOLO, -2, 0, -0.8, 10),
    cilindro(0.3, 0.5, 8, COR.TIJOLO, 2, 0, -0.8, 10),
    fumacaTunelA.grupo,
    fumacaTunelB.grupo,
    caixa(0.9, 1.2, 0.12, brasas.color.getHex(), -4.05, 0, 0, { emissive: 0xff5010, emissiveIntensity: 1 })
  );
  for (let i = 0; i < 3; i++) {
    const v = grupo(caixa(0.9, 0.2, 0.9, COR.FERRO, 0, 0.1, 0), emPosicao(pilhaTijolos(2, 3, 4, COR.TIJOLO_SECO), 0, 0.3, 0));
    vagonetes.push(v);
    n3.add(v);
  }

  const posLuz = [
    [0, 0.6, 0],
    [0, 0.5, 1.8],
    [0, 0.6, 1.8],
    [-4.3, 0.6, 0],
  ];

  return {
    base,
    niveis: [n0, n1, n2, n3],
    aoMudarNivel(n) {
      luz.position.set(...posLuz[n]);
    },
    animar(t, { ativo, nivel }) {
      luz.intensity = (ativo ? 6 : 2.5) * (0.85 + Math.sin(t * 17) * 0.08 + Math.sin(t * 7.3) * 0.07);
      if (nivel === 0) fogueira.animar(t, ativo);
      if (nivel === 1) {
        fogoDomo.animar(t, ativo);
        fumacaDomo.animar(t, ativo, 3);
      }
      if (nivel === 2) fumacaHoffmann.animar(t, true, 6);
      if (nivel === 3) {
        fumacaTunelA.animar(t, true, 6);
        fumacaTunelB.animar(t + 1.3, ativo, 6);
        vagonetes.forEach((v, i) => {
          const u = ativo ? (t * 0.06 + i / vagonetes.length) % 1 : i / vagonetes.length;
          v.position.set(-5 + u * 10, 0, 0);
        });
      }
    },
  };
}

/* ---------- Transporte ---------- */

function criarBurro(cor, x, z, escala = 1) {
  const g = grupo(
    caixa(0.45, 0.5, 1.05, cor, 0, 0.6, 0),
    caixa(0.28, 0.3, 0.5, cor, 0, 1.05, 0.62),
    caixa(0.06, 0.22, 0.06, cor, 0.09, 1.35, 0.5),
    caixa(0.06, 0.22, 0.06, cor, -0.09, 1.35, 0.5)
  );
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) g.add(caixa(0.11, 0.6, 0.11, cor, sx * 0.15, 0, sz * 0.38));
  }
  g.position.set(x, 0, z);
  g.scale.setScalar(escala);
  return g;
}

function criarVeiculo(nivel, semente) {
  const carga = new THREE.Group();
  let veiculo;
  let condutor = null;
  if (nivel === 0) {
    carga.add(emPosicao(pilhaTijolos(2, 2, 3, COR.TIJOLO), 0, 0.5, 0.1));
    condutor = criarBoneco(semente);
    condutor.position.set(0, 0, -1.2);
    veiculo = grupo(
      caixa(0.8, 0.32, 1.1, COR.MADEIRA, 0, 0.32, 0.1),
      roda(0.22, 0, 0.22, 0.7),
      caixa(0.06, 0.06, 0.9, COR.MADEIRA_ESCURA, 0.3, 0.42, -0.7),
      caixa(0.06, 0.06, 0.9, COR.MADEIRA_ESCURA, -0.3, 0.42, -0.7),
      carga,
      condutor
    );
  } else if (nivel === 1) {
    carga.add(emPosicao(pilhaTijolos(3, 3, 6, COR.TIJOLO), 0, 0.7, -0.1));
    condutor = criarBoneco(semente);
    condutor.position.set(0, 0.4, 0.75);
    veiculo = grupo(
      caixa(1.2, 0.3, 1.8, COR.MADEIRA, 0, 0.45, 0),
      roda(0.45, 0.68, 0.45, 0),
      roda(0.45, -0.68, 0.45, 0),
      caixa(0.08, 0.08, 1.4, COR.MADEIRA_ESCURA, 0.3, 0.55, 1.5),
      caixa(0.08, 0.08, 1.4, COR.MADEIRA_ESCURA, -0.3, 0.55, 1.5),
      criarBurro(0x7a6a5a, 0, 2.1),
      carga,
      condutor
    );
  } else {
    carga.add(emPosicao(pilhaTijolos(4, 4, 8, COR.TIJOLO), 0, 0.85, -0.1));
    condutor = criarBoneco(semente);
    condutor.position.set(0, 0.5, 1.15);
    veiculo = grupo(
      caixa(1.6, 0.35, 2.6, COR.MADEIRA, 0, 0.55, 0),
      roda(0.5, 0.88, 0.5, 0.8),
      roda(0.5, -0.88, 0.5, 0.8),
      roda(0.5, 0.88, 0.5, -0.8),
      roda(0.5, -0.88, 0.5, -0.8),
      criarBurro(0xd8cfc0, 0.42, 2.6, 1.35),
      criarBurro(0xb8a890, -0.42, 2.6, 1.35),
      carga,
      condutor
    );
  }
  veiculo.userData.carga = carga;
  veiculo.userData.condutor = condutor;
  veiculo.userData.etapa = "carroca";
  return veiculo;
}

function construirTransporte(raizMundo) {
  const doca = grupo(
    caixa(2.4, 0.4, 1.8, COR.MADEIRA, 0, 0, 0),
    caixa(0.6, 0.6, 0.6, COR.MADEIRA_ESCURA, 0.7, 0.4, 0.4),
    caixa(0.5, 0.5, 0.5, COR.MADEIRA_ESCURA, 0.6, 1, 0.4)
  );
  const curva = new THREE.CatmullRomCurve3(TRILHA_CARROCA);
  const mundo = new THREE.Group();
  mundo.userData.etapa = "carroca";
  raizMundo.add(mundo);

  const frotas = [0, 1, 2].map((nivel) => {
    const lista = [];
    for (let i = 0; i < MAX_VEICULOS; i++) {
      const v = criarVeiculo(nivel, 200 + nivel * 10 + i);
      v.visible = false;
      mundo.add(v);
      lista.push(v);
    }
    return lista;
  });

  const esteira = new THREE.Group();
  const amostras = curva.getSpacedPoints(14);
  for (let i = 0; i < amostras.length - 1; i++) {
    const a = amostras[i];
    const b = amostras[i + 1];
    const meio = a.clone().add(b).multiplyScalar(0.5);
    const comp = a.distanceTo(b) + 0.05;
    const seg = caixa(0.9, 0.14, comp, COR.FERRO, 0, 0.75, 0);
    const suporte = caixa(0.12, 0.75, 0.12, COR.MADEIRA_ESCURA, 0, 0, 0);
    const g = grupo(seg, suporte);
    g.position.copy(meio);
    g.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
    esteira.add(g);
  }
  const tijolosEsteira = [];
  for (let i = 0; i < 14; i++) {
    const tij = caixa(0.5, 0.2, 0.3, COR.TIJOLO, 0, 0, 0);
    tijolosEsteira.push(tij);
    esteira.add(tij);
  }
  esteira.visible = false;
  mundo.add(esteira);

  const p = new THREE.Vector3();
  const tan = new THREE.Vector3();

  return {
    base: doca,
    niveis: [new THREE.Group(), new THREE.Group(), new THREE.Group(), new THREE.Group()],
    aoMudarNivel(n) {
      esteira.visible = n === 3;
    },
    animar(t, { ativo, nivel, funcionarios }) {
      frotas.forEach((lista, nivelFrota) => {
        const usar = nivelFrota === nivel;
        const quantos = usar ? Math.max(1, Math.min(MAX_VEICULOS, funcionarios)) : 0;
        lista.forEach((v, i) => {
          v.visible = i < quantos;
          if (!v.visible) return;
          const velocidade = [0.05, 0.07, 0.06][nivel];
          const u = ativo ? (t * velocidade + i / quantos) % 1 : (i / quantos) * 0.3;
          const indo = u < 0.5;
          const s = indo ? u * 2 : 2 - u * 2;
          curva.getPointAt(s, p);
          curva.getTangentAt(s, tan);
          v.position.copy(p);
          v.rotation.y = Math.atan2(tan.x, tan.z) + (indo ? 0 : Math.PI);
          v.userData.carga.visible = indo || !ativo;
          if (v.userData.condutor) animarBoneco(v.userData.condutor, nivel === 0 ? "empurrar" : "parado", t, ativo);
        });
      });
      if (nivel === 3) {
        tijolosEsteira.forEach((tij, i) => {
          const u = ativo ? (t * 0.08 + i / tijolosEsteira.length) % 1 : i / tijolosEsteira.length;
          curva.getPointAt(u, p);
          curva.getTangentAt(u, tan);
          tij.position.set(p.x, 0.82, p.z);
          tij.rotation.y = Math.atan2(tan.x, tan.z);
        });
      }
    },
  };
}

/* ---------- Topo da torre ---------- */

function construirObraTorre() {
  const R = RAIO_TORRE;
  const escada = new THREE.Group();
  escada.add(caixa(0.08, 3.6, 0.08, COR.MADEIRA, 0, 0, -0.3), caixa(0.08, 3.6, 0.08, COR.MADEIRA, 0, 0, 0.3));
  for (let i = 0; i < 9; i++) escada.add(caixa(0.06, 0.06, 0.6, COR.MADEIRA_ESCURA, 0, 0.3 + i * 0.38, 0));
  escada.position.set(R + 0.9, -3.2, 0);
  escada.rotation.z = 0.22;
  const n0 = grupo(escada);

  const cordaRoldana = criarCorda();
  const baldeRoldana = cilindro(0.3, 0.24, 0.45, COR.MADEIRA, 0, 0, 0, 8);
  const roldana = cilindro(0.22, 0.22, 0.08, COR.MADEIRA_ESCURA, 0, -0.04, 0, 10);
  roldana.geometry.rotateX(Math.PI / 2);
  const pontaRoldana = grupo(roldana, cordaRoldana, baldeRoldana);
  pontaRoldana.position.set(R + 1.6, 1.8, 0);
  const n1 = grupo(
    caixa(0.18, 1.9, 0.18, COR.MADEIRA_ESCURA, R - 0.5, 0, 0),
    caixa(2.6, 0.18, 0.18, COR.MADEIRA, R + 0.6, 1.8, 0),
    pontaRoldana
  );

  function guindaste({ alturaMastro, comprimento, corMastro, corLanca, largura, cabine }) {
    const lanca = new THREE.Group();
    lanca.position.y = alturaMastro;
    const cordaG = criarCorda();
    const carga = caixa(0.9, 0.6, 0.9, COR.TIJOLO, 0, -0.6, 0);
    const ponta = grupo(cordaG, carga);
    ponta.position.set(comprimento - 0.6, 0, 0);
    lanca.add(
      caixa(comprimento + 1.6, largura, largura, corLanca, comprimento / 2 - 0.8, 0, 0),
      caixa(1.1, 0.8, 0.8, COR.PEDRA, -1.4, -0.4, 0),
      ponta
    );
    let fumaca = null;
    if (cabine) {
      lanca.add(caixa(1.2, 1, 1.2, 0x8a3a22, 0, -1.1, 0), cilindro(0.1, 0.12, 0.8, COR.FERRO, -0.3, -0.2, 0.3, 6));
      fumaca = criarFumaca(5, 0x9a948c);
      fumaca.grupo.position.set(-0.3, 0.6, 0.3);
      lanca.add(fumaca.grupo);
    }
    const g = grupo(caixa(largura * 1.2, alturaMastro, largura * 1.2, corMastro, 0, 0, 0), lanca);
    return { grupo: g, lanca, corda: cordaG, carga, fumaca, comprimento };
  }
  const madeira = guindaste({
    alturaMastro: 4,
    comprimento: 5.5,
    corMastro: COR.MADEIRA_ESCURA,
    corLanca: COR.MADEIRA,
    largura: 0.24,
    cabine: false,
  });
  const vapor = guindaste({
    alturaMastro: 6.5,
    comprimento: 9,
    corMastro: COR.FERRO,
    corLanca: 0x5a4a40,
    largura: 0.36,
    cabine: true,
  });

  return {
    base: null,
    niveis: [n0, n1, madeira.grupo, vapor.grupo],
    animar(t, { ativo, nivel, alturaPiso }) {
      if (nivel === 1) {
        const u = ativo ? (Math.sin(t * 0.9) + 1) / 2 : 0;
        const comprimento = 0.5 + u * Math.max(0.5, alturaPiso + 1.4);
        cordaRoldana.scale.y = comprimento;
        baldeRoldana.position.y = -comprimento - 0.45;
        pontaRoldana.children[0].rotation.z = -t * 2;
      }
      for (const [n, g] of [[2, madeira], [3, vapor]]) {
        if (nivel !== n) continue;
        g.lanca.rotation.y = ativo ? t * 0.25 : 0.6;
        const u = ativo ? (Math.sin(t * 0.7) + 1) / 2 : 0.1;
        const comprimento = 0.6 + u * (alturaPiso + (n === 2 ? 3 : 5.5));
        g.corda.scale.y = comprimento;
        g.carga.position.y = -comprimento - 0.6;
        g.fumaca?.animar(t, true, 2.5);
      }
    },
  };
}

const CONSTRUTORES = {
  barreiro: construirBarreiro,
  moldagem: construirMoldagem,
  secagem: construirSecagem,
  forno: construirForno,
  carroca: construirTransporte,
  torre: construirObraTorre,
};

/**
 * Monta as seis estações no terreno. Cada uma tem um modelo por nível de
 * máquina; só o do nível atual fica visível.
 */
export function criarEstacoes() {
  const raiz = new THREE.Group();
  const estacoes = {};
  for (const [id, construir] of Object.entries(CONSTRUTORES)) {
    const g = new THREE.Group();
    g.position.copy(LAYOUT[id].pos);
    g.rotation.y = LAYOUT[id].rot;
    g.userData.etapa = id;
    const topo = new THREE.Group();
    g.add(topo);
    const def = construir(raiz);
    if (def.base) topo.add(def.base);
    def.niveis.forEach((n, i) => {
      n.visible = i === 0;
      topo.add(n);
    });
    raiz.add(g);
    estacoes[id] = { grupo: g, topo, def, nivel: -1 };
  }

  return {
    grupo: raiz,
    definirNivel(id, nivel) {
      const e = estacoes[id];
      if (e.nivel === nivel) return;
      e.nivel = nivel;
      e.def.niveis.forEach((n, i) => (n.visible = i === nivel));
      e.def.aoMudarNivel?.(nivel);
    },
    animar(t, { estado, ativos, alturaPiso }) {
      estacoes.torre.topo.position.y = alturaPiso;
      for (const [id, e] of Object.entries(estacoes)) {
        e.def.animar?.(t, {
          ativo: ativos[id],
          nivel: e.nivel,
          funcionarios: estado.etapas[id].funcionarios,
          alturaPiso,
        });
      }
    },
    /** Ponto para onde a câmera olha ao selecionar a etapa. */
    foco(id, alturaPiso, alvo) {
      const pos = LAYOUT[id].pos;
      if (id === "torre") return alvo.set(pos.x, alturaPiso + 1.5, pos.z);
      return alvo.set(pos.x, 1.4, pos.z);
    },
  };
}
