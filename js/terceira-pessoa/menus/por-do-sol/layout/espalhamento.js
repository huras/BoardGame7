import { escalaTela, paraTela } from "./enquadramento.js";
import { CURSOS, ESCORCO_RIO, alturaTerreno, margemRio } from "./layout-vale.js";
import { criarRuido, criarSorteio, misturar, suave } from "../../comum/ruido.js";

/** Faixas de detalhe da floresta, em metros a partir da câmera. `tela` é a altura aparente. */
export const FAIXAS = Object.freeze([
  { id: "perto", de: 20, ate: 110, espaco: 0.24, tela: [0.42, 0.26] },
  { id: "vale", de: 110, ate: 260, espaco: 0.036, tela: [0.11, 0.08] },
  { id: "meio", de: 260, ate: 600, espaco: 0.026, tela: [0.08, 0.05] },
  { id: "longe", de: 600, ate: 1900, espaco: 0.016, tela: [0.045, 0.03] },
]);

export const FOLGA_RIO = 0.5;
/** Altura nominal das geometrias de árvore. */
export const ALTURA_ARVORE = 10;

/**
 * Espalha árvores num leque à frente da câmera. O passo cresce com a distância, mantendo a
 * densidade aparente constante; o jitter na grade dá um espaçamento parecido com Poisson.
 */
export function espalharFloresta({ densidade = 1, semente = 1234, abertura = 0.9, evitar = [] } = {}) {
  const s = criarSorteio(semente);
  const ruido = criarRuido(semente + 1);
  const resultado = {};
  const fator = 1 / Math.sqrt(densidade);
  for (const faixa of FAIXAS) {
    const lista = [];
    // Os arbustos próximos são poucos e grandes, então mantêm a mesma quantidade em toda qualidade.
    const fatorFaixa = faixa.id === "perto" ? 1 : fator;
    const k = faixa.espaco * fatorFaixa;
    for (let r = faixa.de; r < faixa.ate; r += r * k) {
      const passo = r * k;
      const n = Math.ceil((2 * abertura * r) / passo);
      for (let i = 0; i < n; i += 1) {
        const a = -abertura + ((i + s()) / n) * 2 * abertura;
        const d = r + s() * passo;
        if (d >= faixa.ate) continue;
        const x = Math.sin(a) * d;
        const z = -Math.cos(a) * d;
        const bosque = ruido.fbm(x * 0.02, z * 0.02, 2);
        if (bosque < -0.3 && s() < 0.6) continue;
        const margem = margemRio(x, z);
        if (margem < FOLGA_RIO) continue;
        if (evitar.some((e) => Math.hypot(x - e.x, z - e.z) < e.raio)) continue;
        // Rebaixa as árvores na linha de visão dos pontos de destaque.
        const rebaixo = evitar.some((e) => e.visao && ((d < Math.hypot(e.x, e.z) && Math.abs(a - Math.atan2(e.x, -e.z)) < e.visao) || Math.hypot(x - e.x, z - e.z) < e.raio * 3)) ? 0.45 : 1;
        const t = (d - faixa.de) / (faixa.ate - faixa.de);
        const aparente = misturar(faixa.tela[0], faixa.tela[1], t) * (0.7 + s() * 0.6) * (0.7 + suave(-0.35, 0.4, bosque) * 0.6);
        const beira = misturar(0.75, 1, suave(0, 15, margem));
        const escala = ((aparente * escalaTela(d)) / ALTURA_ARVORE) * fatorFaixa ** 0.5 * beira * rebaixo;
        const y = alturaTerreno(x, z);
        if (paraTela(x, y + escala * ALTURA_ARVORE, z)[1] > 1.3) continue;
        lista.push({ x, y, z, escala, giro: s() * Math.PI * 2, tom: s(), variante: Math.floor(s() * 3) });
      }
    }
    resultado[faixa.id] = lista;
  }

  // Mata ciliar: árvores baixas acompanhando as margens.
  for (const curso of CURSOS) {
    for (let i = 0; i < curso.length; i += 1) {
      const [cx, cz, l] = curso[i];
      for (let k = 0; k < 4; k += 1) {
        const a = s() * Math.PI * 2;
        const r = l + FOLGA_RIO + s() * 10;
        const x = cx + Math.cos(a) * r;
        const z = cz + Math.sin(a) * r * ESCORCO_RIO;
        const d = Math.hypot(x, z);
        const faixa = FAIXAS.find((f) => d >= f.de && d < f.ate);
        if (!faixa || Math.abs(Math.atan2(x, -z)) > abertura || margemRio(x, z) < FOLGA_RIO) continue;
        if (s() > densidade) continue;
        const t = (d - faixa.de) / (faixa.ate - faixa.de);
        const escala = ((misturar(faixa.tela[0], faixa.tela[1], t) * (0.55 + s() * 0.3) * escalaTela(d)) / ALTURA_ARVORE) * fator ** 0.5;
        resultado[faixa.id].push({ x, y: alturaTerreno(x, z), z, escala, giro: s() * Math.PI * 2, tom: s(), variante: Math.floor(s() * 3) });
      }
    }
  }
  return resultado;
}
