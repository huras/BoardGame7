/**
 * Coisas do mapa com que o jogador interage (painéis, terminais...). Sem Three.js: posições são
 * `{ x, y, z }` e a escolha é pura, então dá para testar sem cena.
 *
 * @typedef {{
 *   id: string,
 *   posicao: { x: number, y: number, z: number },
 *   raio: number,
 *   rotulo: string,
 *   tipo?: string,
 *   normal?: { x: number, z: number },
 *   exige?: string,
 *   motivoSem?: string,
 *   disponivel?: () => boolean,
 *   estado?: () => string,
 *   cor?: () => number,
 *   interagir: (contexto: object) => void,
 * }} Interagivel
 *   normal: para onde a face útil aponta (painel de parede): só vale de frente
 *   exige: capacidade do corpo (ex.: "drone"); sem ela aparece bloqueado com `motivoSem`
 *   disponivel: falso = some da escolha (porta já aberta, painel travado por falha)
 *   estado: rótulo curto para a varredura ("trancado", "liberado"...) · cor: do marcador da varredura
 *
 * @typedef {{ item: Interagivel, bloqueado: boolean, motivo: string | null, distancia: number }} Escolha
 */

const CONFIG = {
  /** Peso do ângulo (0 de frente, 2 de costas para a câmera) somado à distância, em metros. */
  pesoAngulo: 1.6,
  /** Atrás da face útil, até esta folga (m), ainda conta (encostado na parede). */
  folgaFrente: -0.05,
  /** Acima disto (m) de diferença de altura não alcança (painel no andar de cima). */
  alturaMax: 1.8,
};

export const MOTIVO_PADRAO = "Requer drone de invasão";

/**
 * @param {Iterable<Interagivel>} [iniciais]
 */
export function criarCampoInteracao(iniciais = []) {
  /** @type {Map<string, Interagivel>} */
  const itens = new Map();
  for (const item of iniciais) itens.set(item.id, item);

  /**
   * Melhor interagível para quem está em `posicao` olhando na direção `frente` (plano XZ da
   * câmera). `linhaDeVisao` confirma que não há parede entre os dois.
   * @param {{
   *   posicao: { x: number, y: number, z: number },
   *   frente: { x: number, z: number },
   *   capacidades: ReadonlySet<string>,
   *   linhaDeVisao?: (item: Interagivel) => boolean,
   * }} p
   * @returns {Escolha | null}
   */
  function escolher({ posicao, frente, capacidades, linhaDeVisao = () => true }) {
    let melhor = null;
    let melhorNota = Infinity;
    for (const item of itens.values()) {
      if (item.disponivel && !item.disponivel()) continue;
      const dx = item.posicao.x - posicao.x;
      const dz = item.posicao.z - posicao.z;
      const distancia = Math.hypot(dx, dz);
      if (distancia > item.raio) continue;
      if (Math.abs(item.posicao.y - posicao.y) > CONFIG.alturaMax) continue;
      if (item.normal && -(dx * item.normal.x + dz * item.normal.z) < CONFIG.folgaFrente) continue;
      const alinhamento = distancia > 1e-4 ? (dx * frente.x + dz * frente.z) / distancia : 1;
      const nota = distancia + (1 - alinhamento) * CONFIG.pesoAngulo;
      if (nota >= melhorNota) continue;
      if (!linhaDeVisao(item)) continue;
      melhor = item;
      melhorNota = nota;
    }
    if (!melhor) return null;
    const bloqueado = !!melhor.exige && !capacidades.has(melhor.exige);
    return {
      item: melhor,
      bloqueado,
      motivo: bloqueado ? (melhor.motivoSem ?? MOTIVO_PADRAO) : null,
      distancia: Math.hypot(melhor.posicao.x - posicao.x, melhor.posicao.z - posicao.z),
    };
  }

  /** Interagíveis a até `raio` metros (varredura do drone). */
  function proximos(posicao, raio) {
    const saida = [];
    for (const item of itens.values()) {
      const d = Math.hypot(item.posicao.x - posicao.x, item.posicao.y - posicao.y, item.posicao.z - posicao.z);
      if (d <= raio) saida.push(item);
    }
    return saida;
  }

  return {
    /** @param {Interagivel} item */
    adicionar(item) {
      itens.set(item.id, item);
      return item;
    },
    remover(id) {
      itens.delete(id);
    },
    escolher,
    proximos,
    get tamanho() {
      return itens.size;
    },
  };
}
