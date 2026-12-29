import { alturaTerreno } from "../torre-infinita/savana.js";
import { RAIO_BASE_BABEL, ANGULO_PORTAO_BABEL, hash } from "./geometria-babel.js";
import { novoCorpo } from "./pessoas/corpo-pessoa.js";
import { criarBonecosDistantes, coresDistantes } from "./pessoas/bonecos-distantes.js";

/** Começa dentro do arco do portão (some no escuro) e termina na borda do terreno, já na névoa. */
const INICIO_TRILHA = RAIO_BASE_BABEL + 0.6;
const FIM_TRILHA = 2500;
const COMPRIMENTO = FIM_TRILHA - INICIO_TRILHA;
const ALINHAR_PORTAO = 30;
/** Além disso a névoa (exp² 0.0016) já apagou tudo. */
const ALCANCE = 1300;
const DISTANCIA_LOD = 150;
export const CARAVANA_PERTO_MAX = 160;
const VOLTA = Math.PI * 2;
const SEM_OCULTOS = new Set();

/**
 * Duas mãos de uma fila única e contínua: quem chega vem carregado e mais
 * devagar; quem parte volta quase sempre de mãos vazias. Como cada mão anda
 * no mesmo passo, os grupos nunca se atravessam.
 */
const MAOS = [
  { sentido: -1, lateral: 1.5, velocidade: 0.9, chanceCarga: 0.8, folga: [4, 22], semente: 11 },
  { sentido: 1, lateral: -1.5, velocidade: 1.1, chanceCarga: 0.12, folga: [6, 34], semente: 29 },
];
const TAMANHOS_GRUPO = [
  [1, 0.2], [2, 0.24], [3, 0.2], [4, 0.14], [5, 0.1], [6, 0.07], [8, 0.05],
];
const CHANCE_TOCHA = 0.08;

function sortearTamanho(u) {
  let acumulado = 0;
  for (const [tamanho, peso] of TAMANHOS_GRUPO) {
    acumulado += peso;
    if (u < acumulado) return tamanho;
  }
  return TAMANHOS_GRUPO[TAMANHOS_GRUPO.length - 1][0];
}

/** Grupos de 1 a 8 (famílias andam de dois em dois), separados por folgas irregulares. */
function gerarMao(mao, indiceMao, coresTunica, corpo) {
  const lista = [];
  let s = 0;
  let c = 0;
  const sorteio = () => hash(mao.semente, c++);
  for (;;) {
    const tamanho = sortearTamanho(sorteio());
    const emPares = tamanho >= 4 && sorteio() < 0.6;
    const espaco = 1.5 + sorteio() * 0.6;
    const fileiras = emPares ? Math.ceil(tamanho / 2) : tamanho;
    const comprimentoGrupo = (fileiras - 1) * espaco;
    if (s + comprimentoGrupo > COMPRIMENTO - mao.folga[0]) break;
    for (let i = 0; i < tamanho; i++) {
      const fileira = emPares ? Math.floor(i / 2) : i;
      const lado = emPares ? (i % 2 ? 0.55 : -0.55) : (sorteio() - 0.5) * 0.5;
      const semente = sorteio();
      const carga = sorteio() < mao.chanceCarga;
      const tocha = !carga && sorteio() < CHANCE_TOCHA;
      const corTunica = coresTunica[Math.floor(semente * coresTunica.length) % coresTunica.length];
      lista.push({
        mao: indiceMao,
        s0: s + fileira * espaco,
        lateral: mao.lateral + lado,
        escala: 0.92 + sorteio() * 0.16,
        semente,
        carga,
        tocha,
        fase: sorteio() * VOLTA,
        ...coresDistantes(semente, corTunica, corpo),
      });
    }
    const u = sorteio();
    s += comprimentoGrupo + mao.folga[0] + u * u * (mao.folga[1] - mao.folga[0]);
  }
  return lista;
}

/**
 * Caravana da trilha: gente que chega de muito longe trazendo tijolo e betume
 * e gente que volta, numa fila que some na névoa do horizonte. Perto da
 * câmera cada viajante é a pessoa completa (desenhada por quem chama); longe,
 * vira um boneco de poucas faces com as mesmas cores, pernas balançando no
 * ritmo da passada.
 */
export function criarCaravana(grupo, disposaveis, { coresTunica, escalaPessoa, passada }) {
  const corpo = novoCorpo();
  const viajantes = MAOS.flatMap((mao, i) => gerarMao(mao, i, coresTunica, corpo));
  const total = viajantes.length;
  const bonecos = criarBonecosDistantes(grupo, disposaveis, total, { escalaPessoa, passada });

  const dx = Math.sin(ANGULO_PORTAO_BABEL);
  const dz = Math.cos(ANGULO_PORTAO_BABEL);
  const alcance2 = ALCANCE * ALCANCE;
  const lod2 = DISTANCIA_LOD * DISTANCIA_LOD;
  const estado = { x: 0, y: 0, z: 0, guinada: 0, andado: 0 };

  /** Posição do viajante `k` no tempo `t`: a trilha serpenteia e se alinha ao centro do portão. */
  function posicionar(k, t) {
    const v = viajantes[k];
    const mao = MAOS[v.mao];
    const andado = v.s0 + mao.velocidade * t + Math.sin(t * 0.7 + v.fase) * 0.3;
    const s = andado - Math.floor(andado / COMPRIMENTO) * COMPRIMENTO;
    const ao = mao.sentido > 0 ? INICIO_TRILHA + s : FIM_TRILHA - s;
    const alinhamento = Math.min(1, (ao - INICIO_TRILHA) / ALINHAR_PORTAO);
    const curva = Math.sin(ao * 0.04) * 6 * alinhamento * alinhamento;
    const desvio = curva + v.lateral + Math.sin(t * 0.37 + v.fase * 2) * 0.15;
    estado.x = ao * dx - desvio * dz;
    estado.z = ao * dz + desvio * dx;
    estado.y = alturaTerreno(estado.x, estado.z);
    const derivada = 0.24 * Math.cos(ao * 0.04) * alinhamento * alinhamento;
    estado.guinada = Math.atan2(dx - derivada * dz, dz + derivada * dx) + (mao.sentido > 0 ? 0 : Math.PI);
    estado.andado = andado + v.semente * passada;
    return estado;
  }

  /**
   * Distribui os viajantes no quadro: até `CARAVANA_PERTO_MAX` perto da câmera
   * vão para `desenharPerto(k, viajante, estado)`; o resto, até a névoa, vira
   * boneco distante. `ocultos` são os índices que o jogador assumiu ou que voltam ao lugar.
   */
  function animar(t, camera, desenharPerto, ocultos = SEM_OCULTOS) {
    bonecos.iniciar();
    if (camera && camera.y < ALCANCE) {
      let perto = 0;
      for (let k = 0; k < total; k++) {
        if (ocultos.has(k)) continue;
        const e = posicionar(k, t);
        const d2 = (e.x - camera.x) ** 2 + (e.y - camera.y) ** 2 + (e.z - camera.z) ** 2;
        if (d2 > alcance2) continue;
        if (d2 < lod2 && perto < CARAVANA_PERTO_MAX) {
          perto++;
          desenharPerto(k, viajantes[k], e);
        } else {
          bonecos.desenhar(k, viajantes[k], e, viajantes[k].carga);
        }
      }
    }
    bonecos.publicar();
  }

  return { animar, distantes: bonecos.distantes, viajantes, posicionar };
}
