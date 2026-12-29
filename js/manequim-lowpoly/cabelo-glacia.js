/** Cabelo de Glacia: chanel curto e bagunçado, com franja e pontas viradas para fora. */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { criarCalota, criarFranja, criarMecha, larguraPontuda, pontoNoCranio } from "./cabelo.js";
import { suavizarGeometria } from "./geometria.js";

const { lerp, smoothstep } = THREE.MathUtils;
const VOLTA = Math.PI * 2;

function mecha(sorteio, { az0, az1 = az0, y0, y1, f0 = 0.006, f1 = 0.02, largura = 0.022, espessura = 0.009, virada = 0.012, giro = 0 }) {
  const pontos = [];
  for (let k = 0; k <= 12; k += 1) {
    const t = k / 12;
    const ponta = smoothstep(t, 0.65, 1);
    const f = lerp(f0, f1, smoothstep(t, 0, 0.5)) + virada * ponta ** 1.6;
    const az = lerp(az0, az1, t) + giro * ponta;
    pontos.push(pontoNoCranio(az, lerp(y0, y1, t ** 1.1) + virada * 0.4 * ponta ** 2, f));
  }
  return criarMecha(pontos, larguraPontuda(largura, 0.4, 0.6), espessura, sorteio);
}

export function criarCabeloGlacia(base, sorteio) {
  const geos = [criarCalota(sorteio, 1.05), ...criarFranja(sorteio, { laterais: false, encurtar: 0.002 })];
  const camadas = [
    { n: 26, y0: 1.6, y1: 1.405, f1: 0.012, virada: 0.01, largura: 0.024 },
    { n: 24, y0: 1.655, y1: 1.44, f1: 0.02, virada: 0.022, largura: 0.022 },
    { n: 18, y0: 1.665, y1: 1.49, f1: 0.026, virada: 0.03, largura: 0.02 },
  ];
  camadas.forEach((c, camada) => {
    for (let i = 0; i < c.n; i += 1) {
      const az = lerp(0.95, VOLTA - 0.95, (i + 0.5 * (camada % 2) + sorteio() * 0.4) / c.n);
      const s = az < Math.PI ? 1 : -1;
      const atras = smoothstep(Math.abs(az - Math.PI), 0, 1.3);
      /* Sobre as orelhas o corte sobe um pouco. */
      const orelha = 0.025 * (1 - smoothstep(Math.abs(Math.abs(az - Math.PI) - 1.45), 0, 0.35));
      geos.push(mecha(sorteio, {
        az0: az, az1: az + s * (0.05 + sorteio() * 0.15), y0: c.y0 + (sorteio() - 0.5) * 0.01,
        y1: c.y1 + orelha + (1 - atras) * 0.012 + (sorteio() - 0.5) * 0.04,
        f0: 0.004 + camada * 0.004, f1: c.f1 + sorteio() * 0.006,
        virada: c.virada * (0.4 + sorteio() * 0.7), giro: (sorteio() - 0.5) * 0.2,
        largura: c.largura * (0.85 + sorteio() * 0.3),
      }));
    }
  });
  /* Mechas que emolduram o rosto na frente das orelhas. */
  for (const s of [1, -1]) {
    geos.push(mecha(sorteio, { az0: s * 0.75, az1: s * 0.95, y0: 1.64, y1: 1.42, f1: 0.012, largura: 0.018, virada: 0.004 }));
    geos.push(mecha(sorteio, { az0: s * 0.9, az1: s * 1.1, y0: 1.63, y1: 1.435, f1: 0.018, largura: 0.018, virada: 0.012, giro: s * 0.1 }));
  }
  /* Fios soltos sobre a franja. */
  for (const [a0, a1, y1] of [[-0.2, -0.35, 1.505], [0.25, 0.4, 1.515], [-0.55, -0.8, 1.49], [0.6, 0.85, 1.485], [0.05, -0.05, 1.52]]) {
    geos.push(mecha(sorteio, { az0: a0, az1: a1, y0: 1.665, y1, f0: 0.008, f1: 0.014, largura: 0.014, espessura: 0.006, virada: 0.004 }));
  }

  const junta = mergeGeometries(geos);
  for (const g of geos) g.dispose();
  const geo = suavizarGeometria(junta, THREE.MathUtils.degToRad(55));
  junta.dispose();
  const malha = new THREE.Mesh(geo, base.materialCabelo);
  malha.name = "cabelo-glacia";
  malha.castShadow = true;
  malha.receiveShadow = true;
  base.modelo.Head.add(malha);
  base.disposaveis.push(geo);
  return malha;
}
