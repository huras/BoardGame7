import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { hash } from "../geometria-babel.js";
import {
  layoutCidade,
  localParaMundoOlaria,
  distanciaDaTrilha,
  fardosNaDoca,
  fardosNoPatio,
  RAIO_AVENIDA,
  FORNO,
  SECAGEM,
  TIJOLO_SECAGEM,
  HACK,
  BARREIRO,
} from "./layout-cidade.js";
import {
  criarAcumuladorCaixas,
  geometriaPilhaTijolos,
  geometriaTijolo,
  criarMaterialSecagem,
  COR_TIJOLO_CRU,
  FARDO,
} from "./tijolos.js";

const COR = {
  CHAO: [0.5, 0.37, 0.25],
  AVENIDA: [0.44, 0.33, 0.23],
  PATIO: [0.47, 0.36, 0.25],
  FORNO: [0.56, 0.34, 0.21],
  FORNO_ESCURO: [0.26, 0.14, 0.09],
  BOCA: [0.04, 0.025, 0.02],
  MADEIRA: [0.36, 0.25, 0.15],
  PALHA: [0.66, 0.55, 0.33],
  BARRO: [0.43, 0.31, 0.2],
  BORDA: [0.47, 0.34, 0.22],
  LAMA: [0.27, 0.19, 0.12],
  LENHA: [0.31, 0.21, 0.13],
};

/** Perfil do forno de colmeia [fração do raio, fração da altura], com a chaminé no topo. */
const PERFIL_FORNO = [
  [1.0, 0], [1.04, 0.18], [1.0, 0.42], [0.86, 0.62], [0.62, 0.8], [0.32, 0.93], [0.16, 0.97],
  [0.15, 1.08], [0.11, 1.08], [0.11, 0.98],
];
const TOPO_CHAMINE = 1.08;
const FUMACAS_POR_FORNO = 9;
const SUBFILEIRAS_SECAGEM = 2;
const VENTO = new THREE.Vector3(0.85, 0, 0.35).normalize();
const MATRIZ_OCULTA = new THREE.Matrix4().makeScale(0, 0, 0);

/** Tora de lenha deitada ao longo de x. */
function geometriaTora() {
  const geo = new THREE.CylinderGeometry(0.14, 0.14, 2.4, 6);
  geo.rotateZ(Math.PI / 2);
  return geo;
}

/**
 * Monta uma olaria no referencial dela (x tangente, z radial para fora):
 * chão batido, rua até a avenida, fornos de colmeia com a boca escura,
 * galpão de moldagem, barreiro com borda, montes de barro, lenha, hacks e
 * pilhas de tijolo queimado. A lama molhada vai para `molhado`.
 */
function montarOlaria(o, seco, molhado, pecas) {
  const X = (x) => x * o.espelho;
  const xa = Math.min(X(-38), X(48));
  const xb = Math.max(X(-38), X(48));
  seco.caixa(xa, xb, 0, 0.02, -60, 54, COR.CHAO, true);
  seco.caixa(-3.5, 3.5, 0, 0.016, RAIO_AVENIDA - o.raio, -58, COR.AVENIDA, true);

  const m = new THREE.Matrix4();
  for (const f of o.fornos) {
    seco.geometria(pecas.forno, m.makeTranslation(f.x, 0, f.z), COR.FORNO);
    const zFrente = f.z - f.raio;
    seco.caixa(f.x - 1.05, f.x + 1.05, 0, 2.3, zFrente - 0.3, zFrente + 1.1, COR.BOCA, true);
    seco.caixa(f.x - 1.4, f.x + 1.4, 2.3, 2.75, zFrente - 0.38, zFrente + 1.1, COR.FORNO_ESCURO, true);
    for (const lado of [-1, 1]) {
      seco.caixa(f.x + lado * 1.05 - 0.3, f.x + lado * 1.05 + 0.3, 0, 2.3, zFrente - 0.38, zFrente + 0.6, COR.FORNO_ESCURO, true);
      seco.geometria(pecas.pilhaQueimada, m.makeTranslation(f.x + lado * 3.6, 0, zFrente - 1.6));
    }
  }

  for (const l of o.lenha) {
    for (let camada = 0; camada < 3; camada++) {
      const aoLongoDeZ = camada % 2 === 1;
      for (let k = 0; k < 4 - camada; k++) {
        const d = (k - (3 - camada) / 2) * 0.3;
        m.makeRotationY(aoLongoDeZ ? Math.PI / 2 : 0);
        m.setPosition(l.x + (aoLongoDeZ ? d : 0), 0.14 + camada * 0.26, l.z + (aoLongoDeZ ? 0 : d));
        seco.geometria(pecas.tora, m, COR.LENHA);
      }
    }
  }

  const g = o.galpao;
  const gx = g.largura / 2;
  const gz = g.profundidade / 2;
  for (const px of [-gx + 0.3, 0, gx - 0.3]) {
    for (const pz of [-gz + 0.3, gz - 0.3]) {
      seco.caixa(g.x + px - 0.13, g.x + px + 0.13, 0, g.altura, g.z + pz - 0.13, g.z + pz + 0.13, COR.MADEIRA, true);
    }
  }
  seco.caixa(g.x - gx - 0.2, g.x + gx + 0.2, g.altura - 0.22, g.altura, g.z - gz + 0.15, g.z - gz + 0.45, COR.MADEIRA);
  seco.caixa(g.x - gx - 0.2, g.x + gx + 0.2, g.altura - 0.22, g.altura, g.z + gz - 0.45, g.z + gz - 0.15, COR.MADEIRA);
  seco.caixa(g.x - gx - 0.6, g.x + gx + 0.6, g.altura, g.altura + 0.3, g.z - gz - 0.6, g.z + gz + 0.6, COR.PALHA);
  for (const md of o.moldadores) {
    seco.caixa(md.x - 0.5, md.x + 0.5, 0, 0.1, md.z - 1.35, md.z - 0.65, COR.MADEIRA, true);
    seco.caixa(md.x - 0.24, md.x + 0.24, 0.1, 0.2, md.z - 1.15, md.z - 0.85, COR.BARRO, true);
    seco.caixa(md.x + 0.6, md.x + 1.2, 0, 0.32, md.z - 1.2, md.z - 0.6, COR.BARRO, true);
  }

  const b = o.barreiro;
  const bx = BARREIRO.largura / 2;
  const bz = BARREIRO.profundidade / 2;
  molhado.caixa(b.x - bx + 0.5, b.x + bx - 0.5, 0, 0.07, b.z - bz + 0.5, b.z + bz - 0.5, COR.LAMA, true);
  seco.caixa(b.x - bx, b.x + bx, 0, 0.35, b.z - bz, b.z - bz + 0.6, COR.BORDA, true);
  seco.caixa(b.x - bx, b.x + bx, 0, 0.35, b.z + bz - 0.6, b.z + bz, COR.BORDA, true);
  seco.caixa(b.x - bx, b.x - bx + 0.6, 0, 0.35, b.z - bz + 0.6, b.z + bz - 0.6, COR.BORDA, true);
  seco.caixa(b.x + bx - 0.6, b.x + bx, 0, 0.35, b.z - bz + 0.6, b.z + bz - 0.6, COR.BORDA, true);

  for (const monte of o.montesBarro) {
    m.makeScale(monte.raio, monte.altura, monte.raio);
    m.setPosition(monte.x, 0, monte.z);
    seco.geometria(pecas.monte, m, COR.BARRO);
  }

  for (const hk of o.hacks) {
    m.makeRotationY(Math.PI / 2);
    m.setPosition(hk.x, 0, hk.z);
    seco.geometria(pecas.hack, m);
    seco.caixa(hk.x - HACK.largura / 2 - 0.25, hk.x + HACK.largura / 2 + 0.25, HACK.altura, HACK.altura + 0.12,
      hk.z - HACK.comprimento / 2 - 0.2, hk.z + HACK.comprimento / 2 + 0.2, COR.PALHA);
  }

  seco.caixa(-5.5, 5.5, 0, 0.03, -52, -47.6, COR.AVENIDA, true);
}

/** Chão do pátio de carga, debaixo do guindaste da base. */
function montarPatio(p, seco) {
  const m = new THREE.Matrix4().makeRotationY(p.angulo);
  const raio = 162;
  m.setPosition(Math.sin(p.angulo) * raio, 0, Math.cos(p.angulo) * raio);
  const caixa = new THREE.BoxGeometry(22, 0.03, 14);
  caixa.translate(0, 0.015, 0);
  seco.geometria(caixa, m, COR.PATIO);
  caixa.dispose();
}

/** Campo de secagem de todas as olarias numa malha instanciada, com a fase de cada tijolo. */
function criarSecagem(olarias, uTempo, disposaveis) {
  const porOlaria = SECAGEM.fileiras * SECAGEM.porFileira * SUBFILEIRAS_SECAGEM;
  const total = porOlaria * olarias.length;
  const geo = geometriaTijolo();
  const fases = new Float32Array(total);
  geo.setAttribute("aFaseSecagem", new THREE.InstancedBufferAttribute(fases, 1));
  const material = criarMaterialSecagem(uTempo, SECAGEM.periodo);
  const malha = new THREE.InstancedMesh(geo, material, total);
  malha.name = "cidade-secagem";
  malha.frustumCulled = false;
  malha.castShadow = false;
  malha.receiveShadow = true;
  disposaveis.push(geo, material);

  const aux = new THREE.Object3D();
  const ponto = { x: 0, z: 0 };
  const passoX = (o) => (o.secagem.x1 - o.secagem.x0) / SECAGEM.porFileira;
  let n = 0;
  for (const o of olarias) {
    const dx = passoX(o);
    for (let fil = 0; fil < SECAGEM.fileiras; fil++) {
      const fase = o.secagem.fases[fil];
      for (let sub = 0; sub < SUBFILEIRAS_SECAGEM; sub++) {
        const z = o.secagem.z0 + fil * SECAGEM.passoFileira + sub * 0.55;
        for (let k = 0; k < SECAGEM.porFileira; k++) {
          const x = o.secagem.x0 + (k + 0.5 + sub * 0.5) * dx;
          localParaMundoOlaria(o, x, z, ponto);
          if (distanciaDaTrilha(ponto.x, ponto.z) < 8) {
            malha.setMatrixAt(n, MATRIZ_OCULTA);
          } else {
            const giro = (hash(o.indice * 7919 + fil * 131 + sub, k) - 0.5) * 0.16;
            aux.position.set(ponto.x, 0.01, ponto.z);
            aux.rotation.set(0, o.angulo + giro, 0);
            aux.scale.set(TIJOLO_SECAGEM.largura, TIJOLO_SECAGEM.altura, TIJOLO_SECAGEM.comprimento);
            aux.updateMatrix();
            malha.setMatrixAt(n, aux.matrix);
          }
          fases[n] = fase + (k / SECAGEM.porFileira) * 0.04;
          n++;
        }
      }
    }
  }
  malha.instanceMatrix.needsUpdate = true;
  return malha;
}

/**
 * Olarias da cidade: tudo o que não se mexe num buffer só, a secagem
 * instanciada, os fardos nas docas e nos pátios (que sobem e descem com
 * o vaivém das carroças), a fumaça dos fornos e a boca acesa à noite.
 */
export function criarOlarias(grupo, { matTijolo, geoFardo }, disposaveis, uTempo) {
  const { olarias, patios } = layoutCidade();
  const pecas = {
    forno: new THREE.LatheGeometry(
      PERFIL_FORNO.map(([r, y]) => new THREE.Vector2(r * FORNO.raio, y * FORNO.altura)),
      16,
    ),
    tora: geometriaTora(),
    monte: new THREE.IcosahedronGeometry(1, 1),
    hack: geometriaPilhaTijolos({
      largura: HACK.comprimento, altura: HACK.altura, profundidade: HACK.largura, tijolosX: 16, cor: COR_TIJOLO_CRU, semente: 21,
    }),
    pilhaQueimada: geometriaPilhaTijolos({ largura: 1.6, altura: 1.3, profundidade: 1.6, tijolosX: 4, semente: 31 }),
  };

  const partesSecas = [];
  const partesMolhadas = [];
  const matriz = new THREE.Matrix4();
  for (const o of olarias) {
    const seco = criarAcumuladorCaixas();
    const molhado = criarAcumuladorCaixas();
    montarOlaria(o, seco, molhado, pecas);
    matriz.makeRotationY(o.angulo).setPosition(o.cx, 0, o.cz);
    const geoSeco = seco.criar().applyMatrix4(matriz);
    const geoMolhado = molhado.criar().applyMatrix4(matriz);
    partesSecas.push(geoSeco);
    partesMolhadas.push(geoMolhado);
  }

  const mundo = criarAcumuladorCaixas();
  const anel = new THREE.RingGeometry(RAIO_AVENIDA - 3.5, RAIO_AVENIDA + 3.5, 192, 1);
  mundo.geometria(anel, new THREE.Matrix4().makeRotationX(-Math.PI / 2).setPosition(0, 0.012, 0), COR.AVENIDA);
  anel.dispose();
  for (const p of patios) montarPatio(p, mundo);
  partesSecas.push(mundo.criar());

  const geoSeco = mergeGeometries(partesSecas);
  const geoMolhado = mergeGeometries(partesMolhadas);
  [...partesSecas, ...partesMolhadas].forEach((g) => g.dispose());
  Object.values(pecas).forEach((g) => g.dispose());

  const matSeco = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true });
  const matMolhado = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.05 });
  disposaveis.push(geoSeco, geoMolhado, matSeco, matMolhado);

  const malhaSeca = new THREE.Mesh(geoSeco, matSeco);
  malhaSeca.name = "cidade-olarias";
  malhaSeca.castShadow = true;
  malhaSeca.receiveShadow = true;
  const malhaMolhada = new THREE.Mesh(geoMolhado, matMolhado);
  malhaMolhada.name = "cidade-barreiros";
  malhaMolhada.receiveShadow = true;
  grupo.add(malhaSeca, malhaMolhada, criarSecagem(olarias, uTempo, disposaveis));

  const fardos = criarFardos(grupo, olarias, patios, matTijolo, geoFardo);
  const fornos = criarFornosVivos(grupo, olarias, disposaveis);

  return {
    animar(t, noite) {
      fardos.animar(t);
      fornos.animar(t, noite);
    },
  };
}

/** Fardos nas vagas das docas e dos pátios: só reescreve quando a contagem muda. */
function criarFardos(grupo, olarias, patios, matTijolo, geoFardo) {
  const vagas = [];
  const grupos = [];
  const ponto = { x: 0, z: 0 };
  for (const o of olarias) {
    const inicio = vagas.length;
    for (const v of o.vagasDoca) {
      localParaMundoOlaria(o, v.x, v.z, ponto);
      vagas.push({ x: ponto.x, z: ponto.z, giro: o.angulo + v.giro });
    }
    grupos.push({ inicio, total: o.vagasDoca.length, contar: (t) => fardosNaDoca(o, t), atual: -1 });
  }
  for (const p of patios) {
    const inicio = vagas.length;
    for (const v of p.vagas) {
      vagas.push({ x: Math.sin(v.angulo) * v.raio, z: Math.cos(v.angulo) * v.raio, giro: v.angulo + v.giro });
    }
    grupos.push({ inicio, total: p.vagas.length, contar: (t) => fardosNoPatio(p, t), atual: -1 });
  }

  const malha = new THREE.InstancedMesh(geoFardo, matTijolo, Math.max(1, vagas.length));
  malha.name = "cidade-fardos";
  malha.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  malha.frustumCulled = false;
  malha.castShadow = true;
  malha.receiveShadow = true;
  grupo.add(malha);

  const aux = new THREE.Object3D();
  return {
    animar(t) {
      let mudou = false;
      for (const g of grupos) {
        const n = g.contar(t);
        if (n === g.atual) continue;
        g.atual = n;
        mudou = true;
        for (let k = 0; k < g.total; k++) {
          const i = g.inicio + k;
          if (k >= n) {
            malha.setMatrixAt(i, MATRIZ_OCULTA);
            continue;
          }
          const v = vagas[i];
          aux.position.set(v.x, FARDO.altura / 2, v.z);
          aux.rotation.set(0, v.giro, 0);
          aux.scale.set(FARDO.largura, FARDO.altura, FARDO.profundidade);
          aux.updateMatrix();
          malha.setMatrixAt(i, aux.matrix);
        }
      }
      if (mudou) malha.instanceMatrix.needsUpdate = true;
    },
  };
}

/** Fumaça saindo das chaminés e a boca dos fornos em brasa (mais forte de noite). */
function criarFornosVivos(grupo, olarias, disposaveis) {
  const fornos = [];
  const ponto = { x: 0, z: 0 };
  for (const o of olarias) {
    o.fornos.forEach((f, k) => {
      localParaMundoOlaria(o, f.x, f.z, ponto);
      const topo = { x: ponto.x, y: FORNO.altura * TOPO_CHAMINE, z: ponto.z };
      localParaMundoOlaria(o, f.x, f.z - f.raio - 0.33, ponto);
      fornos.push({ topo, boca: { x: ponto.x, z: ponto.z }, giro: o.angulo, semente: hash(o.indice + 1500, k) });
    });
  }

  const geoFumaca = new THREE.IcosahedronGeometry(1, 0);
  const matFumaca = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, depthWrite: false, flatShading: true });
  const fumaca = new THREE.InstancedMesh(geoFumaca, matFumaca, fornos.length * FUMACAS_POR_FORNO);
  fumaca.name = "cidade-fumaca";
  fumaca.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  fumaca.frustumCulled = false;
  fumaca.renderOrder = 2;
  const branco = new THREE.Color(1, 1, 1);
  for (let i = 0; i < fumaca.count; i++) fumaca.setColorAt(i, branco);

  const geoBrasa = new THREE.BoxGeometry(1, 1, 1);
  geoBrasa.translate(0, 0.5, 0);
  const matBrasa = new THREE.MeshBasicMaterial({ color: 0xff7a2a });
  const brasas = new THREE.InstancedMesh(geoBrasa, matBrasa, fornos.length);
  brasas.name = "cidade-brasas";
  const aux = new THREE.Object3D();
  fornos.forEach((f, i) => {
    aux.position.set(f.boca.x, 0.15, f.boca.z);
    aux.rotation.set(0, f.giro, 0);
    aux.scale.set(1.5, 1.6, 0.04);
    aux.updateMatrix();
    brasas.setMatrixAt(i, aux.matrix);
  });
  brasas.instanceMatrix.needsUpdate = true;
  grupo.add(fumaca, brasas);
  disposaveis.push(geoFumaca, matFumaca, geoBrasa, matBrasa);

  const cor = new THREE.Color();
  return {
    animar(t, noite) {
      let n = 0;
      for (const f of fornos) {
        for (let i = 0; i < FUMACAS_POR_FORNO; i++) {
          const u = (t / 18 + i / FUMACAS_POR_FORNO + f.semente) % 1;
          const deriva = u * u * 14;
          const balanco = Math.sin(t * 0.35 + i * 1.7 + f.semente * 9) * 0.8 * u;
          aux.position.set(
            f.topo.x + VENTO.x * deriva + balanco,
            f.topo.y + 0.4 + u * 18,
            f.topo.z + VENTO.z * deriva - balanco * 0.5,
          );
          const escala = (0.6 + u * 3.4) * (1 - Math.max(0, (u - 0.78) / 0.22) ** 2);
          aux.rotation.set(u * 2 + i, f.semente * 6 + u, 0);
          aux.scale.set(escala, escala * 0.8, escala);
          aux.updateMatrix();
          fumaca.setMatrixAt(n, aux.matrix);
          const cinza = 0.22 + u * 0.5 + f.semente * 0.06;
          fumaca.setColorAt(n, cor.setRGB(cinza, cinza * 0.97, cinza * 0.93));
          n++;
        }
      }
      fumaca.instanceMatrix.needsUpdate = true;
      if (fumaca.instanceColor) fumaca.instanceColor.needsUpdate = true;
      const tremor = 0.85 + Math.sin(t * 7.3) * 0.08 + Math.sin(t * 12.9 + 1.3) * 0.07;
      matBrasa.color.setRGB(1.0, 0.36, 0.08).multiplyScalar((0.45 + noite * 0.9) * tremor);
    },
  };
}

/** Casas dos oleiros, no formato que `criarCasas` usa (terraço fictício 500 + olaria, no chão). */
export function casasDaCidade() {
  const lista = [];
  for (const o of layoutCidade().olarias) {
    for (const casa of o.casas) lista.push({ idx: 500 + o.indice, casa, y0: 0 });
  }
  return lista;
}
