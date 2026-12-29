/**
 * Pontos de cobertura e escolha tática (puro: os testes de visão chegam por callback).
 *
 * Um ponto de cobertura é uma célula livre colada num obstáculo de pelo menos meio corpo, com a
 * normal do obstáculo (aponta para fora dele, para o lado de quem se protege). Ele protege de uma
 * ameaça quando o obstáculo fica entre os dois: a normal aponta para longe da ameaça.
 *
 * @typedef {{ x: number, y?: number, z: number, nx: number, nz: number, alta: boolean, ocupante: number }} PontoCobertura
 *   y: altura do piso da célula (2.5D; ausente = 0)
 *   alta: cobre o corpo inteiro (para atirar precisa espiar pelo lado); baixa: atira por cima
 *   ocupante: id da inimiga que reservou (-1 = livre)
 */

export const TATICA = {
  /** Mínimo de "o obstáculo está entre mim e a ameaça" (−normal · direção da ameaça). */
  protecaoMinima: 0.35,
  /** Ninguém se esconde colado em outra inimiga (m). */
  espacamento: 1.6,
  /** Quantos candidatos bem pontuados passam pelo teste de visão (raios custam). */
  candidatos: 5,
  /** Peso de cada termo na pontuação (menor = melhor). */
  peso: { caminhar: 1, faixa: 0.7, protecao: 4, alta: 1.2, avancar: 0.5, flanco: 8 },
  /** Flanco: o ponto não pode ficar na frente do jogador (cosseno com a frente dele, máximo). */
  flancoMaximo: 0.25,
  /** Passo lateral para espiar de uma cobertura alta (m). */
  espiar: 0.95,
};

/**
 * @param {ReturnType<typeof import("./grade-navegacao.js").criarGradeNavegacao>} grade
 * @param {PontoCobertura[]} pontos
 */
export function criarPontosTaticos(grade, pontos) {
  const melhores = [];
  const notas = [];

  function distancia(ax, az, bx, bz) {
    return Math.hypot(bx - ax, bz - az);
  }

  /** Quanto o obstáculo do ponto fica entre ele e a ameaça (1 = bem na frente, ≤ 0 = não cobre). */
  function protecao(p, ameacaX, ameacaZ) {
    const d = distancia(p.x, p.z, ameacaX, ameacaZ);
    if (d < 1e-3) return -1;
    return -(p.nx * (ameacaX - p.x) + p.nz * (ameacaZ - p.z)) / d;
  }

  function vizinhoOcupado(p, quem) {
    for (const q of pontos) {
      if (q.ocupante < 0 || q.ocupante === quem || q === p) continue;
      if (distancia(p.x, p.z, q.x, q.z) < TATICA.espacamento) return true;
    }
    return false;
  }

  /**
   * Melhor cobertura para `quem` contra a ameaça, ou null.
   * @param {{
   *   quem: number, deX: number, deZ: number, ameacaX: number, ameacaZ: number,
   *   faixa: [number, number], raioBusca: number,
   *   protegido: (p: PontoCobertura) => boolean,
   *   evitar?: PontoCobertura | null,
   * }} pedido faixa: distância boa até a ameaça; protegido: confirma com raio que a ameaça não vê
   */
  function escolherCobertura({ quem, deX, deZ, ameacaX, ameacaZ, faixa, raioBusca, protegido, evitar = null }) {
    melhores.length = 0;
    notas.length = 0;
    const [minimo, maximo] = faixa;
    const ideal = (minimo + maximo) / 2;
    const distAgora = distancia(deX, deZ, ameacaX, ameacaZ);
    for (const p of pontos) {
      if (p === evitar) continue;
      if (p.ocupante >= 0 && p.ocupante !== quem) continue;
      const caminhar = distancia(deX, deZ, p.x, p.z);
      if (caminhar > raioBusca) continue;
      const ate = distancia(p.x, p.z, ameacaX, ameacaZ);
      if (ate < minimo * 0.6 || ate > maximo * 1.4) continue;
      const cobre = protecao(p, ameacaX, ameacaZ);
      if (cobre < TATICA.protecaoMinima) continue;
      if (vizinhoOcupado(p, quem)) continue;
      const fora = ate < minimo ? minimo - ate : ate > maximo ? ate - maximo : 0;
      const nota =
        caminhar * TATICA.peso.caminhar +
        (fora + Math.abs(ate - ideal) * 0.25) * TATICA.peso.faixa -
        cobre * TATICA.peso.protecao -
        (p.alta ? TATICA.peso.alta : 0) +
        // Ir para trás da ameaça (mais perto dela que agora) custa um pouco: quem avança é o flanco.
        Math.max(0, distAgora - ate) * TATICA.peso.avancar;
      // Mantém só os N melhores (inserção ordenada em lista curta).
      let k = notas.length;
      if (k >= TATICA.candidatos && nota >= notas[k - 1]) continue;
      if (k >= TATICA.candidatos) {
        notas.pop();
        melhores.pop();
        k -= 1;
      }
      while (k > 0 && notas[k - 1] > nota) k -= 1;
      notas.splice(k, 0, nota);
      melhores.splice(k, 0, p);
    }
    for (const p of melhores) if (protegido(p)) return p;
    return null;
  }

  /**
   * Cobertura de flanco: protegida da ameaça, mas fora da frente dela (do lado ou atrás de para
   * onde o jogador olha). Mesma interface de `escolherCobertura`, mais a frente da ameaça.
   * @param {Parameters<typeof escolherCobertura>[0] & { frenteX: number, frenteZ: number }} pedido
   */
  function escolherFlanco({ quem, deX, deZ, ameacaX, ameacaZ, frenteX, frenteZ, faixa, raioBusca, protegido }) {
    melhores.length = 0;
    notas.length = 0;
    const [minimo, maximo] = faixa;
    for (const p of pontos) {
      if (p.ocupante >= 0 && p.ocupante !== quem) continue;
      const caminhar = distancia(deX, deZ, p.x, p.z);
      if (caminhar > raioBusca) continue;
      const ate = distancia(p.x, p.z, ameacaX, ameacaZ);
      if (ate < minimo || ate > maximo) continue;
      const cos = ((p.x - ameacaX) * frenteX + (p.z - ameacaZ) * frenteZ) / Math.max(ate, 1e-3);
      if (cos > TATICA.flancoMaximo) continue;
      const cobre = protecao(p, ameacaX, ameacaZ);
      if (cobre < TATICA.protecaoMinima) continue;
      if (vizinhoOcupado(p, quem)) continue;
      const nota = caminhar * 0.5 + cos * TATICA.peso.flanco - cobre * TATICA.peso.protecao;
      let k = notas.length;
      if (k >= TATICA.candidatos && nota >= notas[k - 1]) continue;
      if (k >= TATICA.candidatos) {
        notas.pop();
        melhores.pop();
        k -= 1;
      }
      while (k > 0 && notas[k - 1] > nota) k -= 1;
      notas.splice(k, 0, nota);
      melhores.splice(k, 0, p);
    }
    for (const p of melhores) if (protegido(p)) return p;
    return null;
  }

  /** Reserva o ponto para `quem` (solta o que ela tinha antes). */
  function reservar(p, quem) {
    soltar(quem);
    if (p) p.ocupante = quem;
  }

  function soltar(quem) {
    for (const p of pontos) if (p.ocupante === quem) p.ocupante = -1;
  }

  function soltarTodos() {
    for (const p of pontos) p.ocupante = -1;
  }

  /**
   * Onde ficar para atirar a partir da cobertura: na baixa, o próprio ponto (atira por cima); na
   * alta, um passo para o lado que enxerga a ameaça. Escreve em `saida` {x, z}; false se nenhum lado.
   * @param {(x: number, z: number) => boolean} enxerga confirma com raio (olho → ameaça)
   */
  function pontoDeEspiar(p, ameacaX, ameacaZ, enxerga, saida) {
    if (!p.alta) {
      saida.x = p.x;
      saida.z = p.z;
      return true;
    }
    // Tangente da parede; tenta primeiro o lado que fica mais perto da ameaça.
    const tx = -p.nz;
    const tz = p.nx;
    const lado = tx * (ameacaX - p.x) + tz * (ameacaZ - p.z) >= 0 ? 1 : -1;
    for (const s of [lado, -lado]) {
      const x = p.x + tx * TATICA.espiar * s + p.nx * 0.2;
      const z = p.z + tz * TATICA.espiar * s + p.nz * 0.2;
      if (!grade.livre(grade.celulaDe(x, z)) || !grade.linhaLivre(p.x, p.z, x, z)) continue;
      if (!enxerga(x, z)) continue;
      saida.x = x;
      saida.z = z;
      return true;
    }
    return false;
  }

  return { pontos, protecao, escolherCobertura, escolherFlanco, reservar, soltar, soltarTodos, pontoDeEspiar };
}
