/** Onde cresce cada planta da vila, sem Three.js. */
import { criarRuido, criarSorteio, misturar, suave } from "../../../menus/comum/ruido.js";
import {
  AFLORAMENTO, AREA, ARVORE_MESTRA, BACIA, CACHOEIRA, PEDRAS, PONTO_INICIAL, RIACHO, distanciaBacia, TRONCO_DIREITO, alturaTerreno, distanciaDasCabanas,
  distanciaDasTrilhas, distanciaRiacho, foraDaArea, soloEm,
} from "../layout/layout-vila.js";

const ruido = criarRuido(6113);

/** Folgas de cada tipo de planta. */
export const FOLGAS = {
  arvore: { cabana: 5, trilha: 3, riacho: 2 },
  planta: { cabana: 1.6, trilha: 2.2, riacho: 1 },
  moita: { cabana: 2.2, trilha: 2.8, riacho: 2.5 },
  capim: { cabana: 0.3, trilha: 1.1, riacho: 0.2 },
};

/** O ponto aceita uma planta do tipo dado. */
export function podePlantar(x, z, tipo) {
  const f = FOLGAS[tipo];
  if (distanciaDasCabanas(x, z) < f.cabana) return false;
  if (distanciaDasTrilhas(x, z) < f.trilha) return false;
  if (distanciaRiacho(x, z) < RIACHO.largura + f.riacho) return false;
  if (z < BACIA.z + 14 && distanciaBacia(x, z) < 3) return false;
  for (const r of PEDRAS) if (Math.hypot(x - r.x, z - r.z) < r.raio * 0.9) return false;
  if (Math.hypot(x - AFLORAMENTO.x, z - AFLORAMENTO.z) < AFLORAMENTO.raio * 1.15) return false;
  if (Math.hypot(x + 36, z + 40) < 7) return false;
  if (Math.hypot(x - ARVORE_MESTRA.x, z - ARVORE_MESTRA.z) < (tipo === "arvore" ? 10 : 1.8)) return false;
  if (Math.hypot(x - TRONCO_DIREITO.x, z - TRONCO_DIREITO.z) < (tipo === "arvore" ? 5 : 0.6)) return false;
  return true;
}

/** Corredor da visão entre a entrada e a cachoeira. */
export function naVista(x, z, folga = 0) {
  if (z > 20 || z < CACHOEIRA.z - 5) return false;
  const t = (PONTO_INICIAL[2] - z) / (PONTO_INICIAL[2] - CACHOEIRA.z);
  const eixo = CACHOEIRA.x * t;
  const meia = misturar(6, 13, t) + folga;
  return Math.abs(x - eixo) < meia && z < -30;
}

const item = (s, x, z, escala, afunda = 0.05) => ({
  x, y: alturaTerreno(x, z) - afunda, z, giro: s() * Math.PI * 2, escala, tom: s(),
});

export function espalharVegetacaoVila(semente = 2718) {
  const s = criarSorteio(semente);
  const d = { arvores: [], medias: [], palmeiras: [], largas: [], samambaias: [], moitas: [], capim: [], distantes: [] };

  /* Árvores soltas entre as cabanas, como na referência. */
  const marcos = [[-14, -18, 1.05], [15, -18, 0.8], [26, -22, 1], [-26, 2, 0.9], [-12, -40, 1.1], [27, 2, 0.95], [-22, -42, 1]];
  for (const [x, z, e] of marcos) if (podePlantar(x, z, "arvore")) d.arvores.push(item(s, x, z, e, 0.2));

  const sortear = (lista, tentativas, tipo, regiao, escala, aceita = () => true) => {
    for (let i = 0; i < tentativas; i += 1) {
      const x = misturar(regiao.x[0], regiao.x[1], s());
      const z = misturar(regiao.z[0], regiao.z[1], s());
      if (!aceita(x, z) || !podePlantar(x, z, tipo)) continue;
      lista.push(item(s, x, z, misturar(escala[0], escala[1], s())));
    }
  };

  const vale = { x: [AREA.x[0] - 8, AREA.x[1] + 8], z: [AREA.z[0] - 10, AREA.z[1] + 12] };
  const borda = (x, z) => suave(22, 36, Math.abs(x)) + suave(-50, -62, z) + suave(26, 38, z) + foraDaArea(x, z) * 0.2;
  const livre = (x, z) => !naVista(x, z, 4) && Math.hypot(x, z - PONTO_INICIAL[2]) > 16;

  sortear(d.arvores, 900, "arvore", vale, [0.8, 1.3], (x, z) => livre(x, z) && s() < borda(x, z) * 0.12 + 0.004);
  const mata = { x: [-40, 95], z: [CACHOEIRA.z + 6, 52] };
  sortear(d.medias, 520, "arvore", mata, [0.7, 1.25], (x, z) => {
    if (foraDaArea(x, z) < 4 || naVista(x, z, 3)) return false;
    if (x < -20 - Math.max(0, -z - 60) * 0.35 - 18) return false;
    return x < 58 + Math.max(0, -z - 60) * 0.5;
  });
  sortear(d.palmeiras, 300, "arvore", vale, [0.8, 1.2], (x, z) => livre(x, z) && borda(x, z) > 0.3 && s() < 0.2);

  const touceira = (x, z) => 0.25 + 0.75 * suave(-0.2, 0.4, ruido(x * 0.08, z * 0.08)) + borda(x, z) * 0.6;
  const aberto = (x, z) => {
    const centro = Math.hypot(x * 1.2, z + 10);
    return suave(6, 22, centro);
  };
  const entrada = (x, z) => Math.hypot(x, (z - PONTO_INICIAL[2]) * 0.8) > 7;

  sortear(d.largas, 900, "planta", vale, [0.7, 1.25], (x, z) => entrada(x, z) && s() < touceira(x, z) * (0.1 + aberto(x, z)) * 0.5);
  sortear(d.samambaias, 1300, "planta", vale, [0.8, 1.5], (x, z) => entrada(x, z) && s() < touceira(x, z) * (0.25 + aberto(x, z)) * 0.5);
  sortear(d.moitas, 1000, "moita", vale, [0.7, 1.4], (x, z) => s() < (borda(x, z) * 0.4 + aberto(x, z) * 0.12) && entrada(x, z) && !naVista(x, z, -3));
  /* Sub-bosque no caminho da cachoeira. */
  sortear(d.moitas, 260, "moita", { x: [-30, 70], z: [CACHOEIRA.z + 8, -62] }, [1.2, 2.4], () => s() < 0.7);

  /* Moldura de plantas na entrada. */
  for (const [cx, cz] of [[-5.5, 18.5], [6.5, 19.5], [-10, 19.5], [9.5, 17.5], [-4.5, 31], [4.5, 31.5]]) {
    for (let i = 0; i < 26; i += 1) {
      const a = s() * 6.28;
      const r = Math.sqrt(s()) * 2.6;
      const x = cx + Math.cos(a) * r;
      const z = cz + Math.sin(a) * r;
      if (!podePlantar(x, z, "planta") || Math.hypot(x, z - PONTO_INICIAL[2]) < 4.5) continue;
      (i % 3 ? d.samambaias : d.largas).push(item(s, x, z, 0.9 + s() * 0.5));
    }
  }

  /* Capim nas partes verdes do chão. */
  const solo = [0, 0, 0];
  for (let i = 0; i < 26000; i += 1) {
    const x = misturar(AREA.x[0] - 4, AREA.x[1] + 4, s());
    const z = misturar(AREA.z[0] - 4, AREA.z[1] + 4, s());
    soloEm(x, z, solo);
    if (s() > solo[1] * suave(-0.5, 0.3, ruido(x * 0.2, z * 0.2)) + solo[2] * 0.3) continue;
    if (!podePlantar(x, z, "capim")) continue;
    d.capim.push(item(s, x, z, 0.8 + s() * 0.8));
  }

  /* Mata distante. */
  for (let i = 0; i < 420; i += 1) {
    const a = s() * Math.PI * 2;
    const r = 110 + s() * 140;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r - 40;
    if (naVista(x, z, 12) || distanciaRiacho(x, z) < 5 || distanciaBacia(x, z) < 8) continue;
    d.distantes.push(item(s, x, z, 1.1 + s() * 1.1, 1));
  }
  return d;
}

/** Cipós presos aos galhos das árvores. */
export function pendurarCiposVila(arvores, galhos, semente = 99) {
  const s = criarSorteio(semente);
  const lista = [];
  for (const a of arvores) {
    if (s() < 0.45) continue;
    const g = galhos[1 + Math.floor(s() * (galhos.length - 1))];
    const c = Math.cos(a.giro);
    const sn = Math.sin(a.giro);
    const gx = g[0] * 0.6 * a.escala;
    const gz = g[2] * 0.6 * a.escala;
    const x = a.x + gx * c + gz * sn;
    const z = a.z - gx * sn + gz * c;
    if (distanciaDasCabanas(x, z) < 0.5) continue;
    lista.push({ x, y: a.y + g[1] * a.escala * 0.95, z, giro: s() * 6.28, escala: 0.8 + s() * 0.5, tom: s() });
  }
  return lista;
}
