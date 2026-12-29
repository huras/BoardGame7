/** Cabelo longo e liso da princesa lilás, com franja e mechas emoldurando o rosto. */
import * as THREE from "three";
import { bordaDaCalota, pontoNoCranio } from "./cabelo.js";
import { alinharAoTronco } from "./cabelo-dreads.js";
import { criarCalotaBase, criarLateraisEnraizadas, criarMechaEnraizada, criarMechaPenteada, fundirRaizes } from "./cabelo-enraizado.js";
import { criarCabeloFisico } from "./cabelo-mechas.js";

const { lerp } = THREE.MathUtils;
const VOLTA = Math.PI * 2;

const VOLUME_CABELO_LILAS = 1.06;

/** Franja: [azimute da raiz, azimute da ponta, y da ponta, meia largura] */
const FRANJA = [
  [-0.12, -0.1, 1.51, 0.026],
  [0.14, 0.17, 1.52, 0.027],
  [-0.3, -0.42, 1.524, 0.031],
  [0.36, 0.46, 1.526, 0.031],
  [-0.5, -0.72, 1.514, 0.031],
  [0.56, 0.76, 1.512, 0.031],
  [0.02, 0.03, 1.534, 0.025],
  [-0.72, -0.98, 1.49, 0.025],
  [0.76, 1.0, 1.488, 0.025],
];

export function criarCabeloPrincesaLilas(base, sorteio) {
  const { modelo, articulacoes } = base;
  const mechas = [];
  const adicionar = (opcoes) =>
    mechas.push(criarMechaEnraizada({
      volume: VOLUME_CABELO_LILAS, espessura: 0.013, sorteio, onda: 0.006, ondas: 2.4,
      ponta: [0.75, 0.1], ...opcoes,
    }));

  /* Cortina das costas, em três camadas: a primeira por fora, as outras por baixo. */
  for (const [n, fundo, largura, abre] of [[22, 0, 0.032, 1.62], [13, 0.012, 0.03, 2.05], [10, 0.022, 0.024, 2.15]]) {
    const passo = (VOLTA - 2 * abre) / (n - 1);
    for (let i = 0; i < n; i += 1) {
      const u = i / (n - 1);
      const az = lerp(abre, VOLTA - abre, u);
      const x = (Math.sin(az) / Math.sin(abre)) * 0.112 * (1 - fundo * 4);
      const meio = 1 - Math.abs(u - 0.5) * 2;
      const borda = (1 - meio) ** 2;
      const fim = lerp(1.12, 1.02, meio) + (sorteio() - 0.5) * 0.05 + fundo;
      const z = -0.135 + fundo + 0.04 * borda;
      adicionar({
        az,
        passo,
        largura,
        fundo: fundo + (i % 2) * 0.0015,
        inicio: fundo ? 0.9 : 0.22 + ((i * 0.618) % 1) * 0.3,
        amostras: fundo ? 24 : 32,
        controles: [
          [x * 1.1, 1.27, z],
          [x * 1.05, 1.17, z + 0.012],
          [x * 0.95, fim, z + 0.022],
        ],
      });
    }
  }

  for (const s of [1, -1]) {
    /* Mechas na frente das orelhas, até a clavícula. */
    [[0.9, 0.098, 0.05, 1.37], [1.0, 0.104, 0.04, 1.39]].forEach(([az, x, z, fim], i) => {
      adicionar({
        az: s * az,
        azRaiz: s * (az - 0.12),
        inicio: 0.6,
        saida: 1.5,
        largura: 0.013,
        passo: 0.16,
        fundo: i * 0.0015,
        relevo: 0.005,
        onda: 0.003,
        espessura: 0.008,
        amostras: 22,
        solta: 1.44,
        fora: new THREE.Vector3(s, 0, 0.5).normalize(),
        controles: [[s * (x - 0.002), fim, z + 0.012]],
      });
    });
  }

  const marcador = (pai, x, y, z) => {
    const no = new THREE.Object3D();
    no.position.set(x, y, z);
    pai.add(no);
    return no;
  };
  const colisores = [];
  for (const x of [-0.045, 0.045]) {
    colisores.push({ a: marcador(modelo.Spine2, x, 1.3, 0), b: marcador(modelo.Spine, x, 1.02, 0), raio: 0.088 });
  }
  for (const l of ["Left", "Right"]) colisores.push({ a: articulacoes[`${l}Arm`], b: articulacoes[`${l}ForeArm`], raio: 0.05 });

  const fixas = [
    criarCalotaBase(sorteio, VOLUME_CABELO_LILAS, 0),
    ...FRANJA.map(([azRaiz, azPonta, yPonta, largura], i) => criarMechaPenteada({
      de: [azRaiz * 0.75, 0.25 + (i % 3) * 0.06],
      ate: [azPonta, bordaDaCalota(azPonta)],
      alem: pontoNoCranio(azPonta, yPonta, 0.004),
      volume: VOLUME_CABELO_LILAS,
      largura,
      sorteio,
      relevo: 0.007 + (i % 2) * 0.0015,
      afina: 0.68,
      levanta: 0.006,
    })),
    ...criarLateraisEnraizadas(sorteio, VOLUME_CABELO_LILAS, 1.1, 1.65, 5),
  ];

  const cabelo = criarCabeloFisico({ cabeca: modelo.Head, material: base.materialCabelo, sorteio, colisores, partesFixas: fixas, mechas });
  fundirRaizes(cabelo, VOLUME_CABELO_LILAS);
  base.disposaveis.push(...cabelo.disposaveis);
  for (const m of cabelo.malhas) m.name = "cabelo-princesa-lilas";
  return alinharAoTronco(base, cabelo);
}
