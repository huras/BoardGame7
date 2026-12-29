/** Cabelos longos e loiros da aldeia: ondas soltas, volume cheio e cachos suaves. */
import * as THREE from "three";
import { alinharAoTronco } from "./cabelo-dreads.js";
import { criarCalotaBase, criarLateraisEnraizadas, criarMechaEnraizada, fundirRaizes } from "./cabelo-enraizado.js";
import { criarCabeloFisico } from "./cabelo-mechas.js";

const { lerp } = THREE.MathUtils;
const VOLTA = Math.PI * 2;

const ESTILOS = {
  ondas: { volume: 1.06, n: 20, largura: 0.03, onda: 0.012, fim: 0.86, abre: 1.78, espessura: 0.012 },
  cheio: { volume: 1.38, n: 26, largura: 0.04, onda: 0.006, fim: 0.9, abre: 2.2, espessura: 0.017 },
  cachos: { volume: 1.16, n: 22, largura: 0.028, onda: 0.028, fim: 0.92, abre: 1.98, espessura: 0.012 },
};

/**
 * @param {ReturnType<typeof import("./malha-manequim.js").criarManequimLowPoly>} base
 * @param {() => number} sorteio
 * @param {"ondas"|"cheio"|"cachos"} estilo
 */
export function criarCabeloAldeia(base, sorteio, estilo = "ondas") {
  const E = ESTILOS[estilo] ?? ESTILOS.ondas;
  const { modelo, articulacoes } = base;
  const mechas = [];
  const adicionar = (opcoes) =>
    mechas.push(criarMechaEnraizada({
      volume: E.volume, espessura: E.espessura, sorteio, onda: E.onda,
      ondas: estilo === "cachos" ? 4 : 2.6, ...opcoes,
    }));

  const meiaCostas = (0.12 + (estilo === "cheio" ? 0.045 : estilo === "cachos" ? 0.02 : 0)) * Math.sin(E.abre) * 1.06;
  const abre = estilo === "cachos" ? 1.22 : estilo === "cheio" ? 1.18 : 1.08;
  const costas = -0.14 - (E.volume - 1.06) * 0.08;

  /* A primeira camada fica por fora; as outras preenchem por baixo, sem cruzar. */
  for (const [camada, fundo, largura] of [[E.n, 0, E.largura], [Math.round(E.n * 0.75), 0.012, E.largura * 0.88], [Math.round(E.n * 0.55), 0.024, E.largura * 0.72]]) {
    const inicioArco = fundo ? E.abre : 1.6;
    const total = fundo ? camada : camada + 4;
    const passo = (VOLTA - 2 * inicioArco) / (total - 1);
    for (let i = 0; i < total; i += 1) {
      const u = i / (total - 1);
      const az = lerp(inicioArco, VOLTA - inicioArco, u);
      const x = (Math.sin(az) / Math.sin(inicioArco)) * meiaCostas * (1 - fundo * 4);
      const meio = 1 - Math.abs(u - 0.5) * 2;
      const borda = (1 - meio) ** 2;
      const fim = lerp(E.fim + (estilo === "cheio" ? 0.16 : 0.1), E.fim, meio) + (sorteio() - 0.5) * (estilo === "cachos" ? 0.1 : 0.04) + fundo;
      const z = costas + fundo + 0.045 * borda;
      adicionar({
        az,
        passo,
        largura,
        fundo: fundo + (i % 2) * 0.0015,
        inicio: fundo ? 0.9 : 0.22 + ((i * 0.618) % 1) * 0.3,
        amostras: fundo ? 26 : 36,
        controles: [
          [x * abre, 1.24, z],
          [x * (abre + 0.04), 1.1, z + 0.01],
          [x * (estilo === "ondas" ? 0.9 : 1.05), fim, z + 0.03],
        ],
      });
    }
  }

  for (const s of [1, -1]) {
    [[0.82, 0.1, 0.055, 1.28], [0.98, 0.108, 0.042, 1.34]].forEach(([az, x, z, fim], i) => {
      adicionar({
        az: s * az,
        azRaiz: s * (az - 0.15),
        inicio: 0.55,
        saida: 1.5,
        largura: 0.014,
        passo: 0.16,
        fundo: i * 0.0015,
        relevo: 0.005,
        onda: E.onda * 0.45,
        espessura: 0.008,
        amostras: 24,
        fora: new THREE.Vector3(s, 0, 0.5).normalize(),
        controles: [[s * (x + 0.004), fim, z + 0.01]],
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
    colisores.push({ a: marcador(modelo.Spine2, x, 1.3, 0), b: marcador(modelo.Spine, x, 1.02, 0), raio: 0.09 });
  }
  for (const l of ["Left", "Right"]) colisores.push({ a: articulacoes[`${l}Arm`], b: articulacoes[`${l}ForeArm`], raio: 0.05 });

  const fixas = [criarCalotaBase(sorteio, E.volume), ...criarLateraisEnraizadas(sorteio, E.volume)];

  const cabelo = criarCabeloFisico({ cabeca: modelo.Head, material: base.materialCabelo, sorteio, colisores, partesFixas: fixas, mechas });
  fundirRaizes(cabelo, E.volume);
  base.disposaveis.push(...cabelo.disposaveis);
  for (const m of cabelo.malhas) m.name = `cabelo-aldeia-${estilo}`;
  return alinharAoTronco(base, cabelo);
}
