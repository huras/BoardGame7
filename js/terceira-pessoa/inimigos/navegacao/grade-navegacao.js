/**
 * Grade de navegação do térreo (dados puros, sem Three.js nem física).
 *
 * Cada célula quadrada de `celula` metros é livre (0) ou bloqueada (1). A grade já chega erodida
 * pela folga da cápsula (quem monta testa o cilindro inteiro da inimiga no centro da célula),
 * então um caminho por células livres é andável.
 *
 * Caminho: A* em 8 vizinhos sem cortar quina (heurística octile, heap binário em arrays tipados,
 * "geração" em vez de limpar os arrays a cada busca) e depois "puxar corda": de cada ponto, pula
 * para o mais distante ainda em linha reta livre. Só ficam as quinas.
 */

const RAIZ2 = Math.SQRT2;
const DI = [1, -1, 0, 0, 1, 1, -1, -1];
const DJ = [0, 0, 1, -1, 1, -1, 1, -1];
const CUSTO = [1, 1, 1, 1, RAIZ2, RAIZ2, RAIZ2, RAIZ2];

/**
 * @param {{
 *   x0: number, z0: number, colunas: number, linhas: number, celula: number,
 *   bloqueada: Uint8Array, piso?: Float32Array | null, manterSoMaiorRegiao?: boolean,
 * }} opcoes
 *   x0/z0: canto mínimo da grade no mundo; bloqueada: 1 por célula fechada (é alterada se
 *   `manterSoMaiorRegiao`: bolsões isolados viram bloqueados, ninguém nasce preso atrás de móvel)
 *   piso: altura do chão de cada célula (2.5D: rampas e subsolo; sem ele, tudo no 0)
 */
export function criarGradeNavegacao({ x0, z0, colunas, linhas, celula, bloqueada, piso = null, manterSoMaiorRegiao = true }) {
  const total = colunas * linhas;
  if (bloqueada.length !== total) throw new Error("Grade de navegação: tamanho de `bloqueada` não bate.");
  if (piso && piso.length !== total) throw new Error("Grade de navegação: tamanho de `piso` não bate.");

  const g = new Float32Array(total);
  const pai = new Int32Array(total);
  const geracao = new Uint32Array(total);
  const fechada = new Uint32Array(total);
  let geracaoAtual = 0;
  // Heap com repetição (sem decrease-key): cada célula entra no máximo uma vez por vizinho.
  const heapNo = new Int32Array(total * 8 + 8);
  const heapF = new Float32Array(total * 8 + 8);
  let heapTamanho = 0;
  const fila = new Int32Array(total);
  const bruto = [];
  const ponto = { x: 0, z: 0 };

  if (manterSoMaiorRegiao) podarRegioes();

  /** Marca como bloqueadas todas as células livres fora da maior região conexa (4 vizinhos). */
  function podarRegioes() {
    const rotulo = new Int32Array(total).fill(-1);
    let melhor = -1;
    let melhorTamanho = 0;
    let proximo = 0;
    for (let inicio = 0; inicio < total; inicio += 1) {
      if (bloqueada[inicio] || rotulo[inicio] >= 0) continue;
      let cabeca = 0;
      let cauda = 0;
      fila[cauda++] = inicio;
      rotulo[inicio] = proximo;
      while (cabeca < cauda) {
        const c = fila[cabeca++];
        const ci = c % colunas;
        const cj = (c - ci) / colunas;
        for (let k = 0; k < 4; k += 1) {
          const ni = ci + DI[k];
          const nj = cj + DJ[k];
          if (ni < 0 || nj < 0 || ni >= colunas || nj >= linhas) continue;
          const n = nj * colunas + ni;
          if (bloqueada[n] || rotulo[n] >= 0) continue;
          rotulo[n] = proximo;
          fila[cauda++] = n;
        }
      }
      if (cauda > melhorTamanho) {
        melhorTamanho = cauda;
        melhor = proximo;
      }
      proximo += 1;
    }
    for (let c = 0; c < total; c += 1) if (!bloqueada[c] && rotulo[c] !== melhor) bloqueada[c] = 1;
  }

  function celulaDe(x, z) {
    const i = Math.floor((x - x0) / celula);
    const j = Math.floor((z - z0) / celula);
    if (i < 0 || j < 0 || i >= colunas || j >= linhas) return -1;
    return j * colunas + i;
  }

  function livre(indice) {
    return indice >= 0 && bloqueada[indice] === 0;
  }

  function livreIJ(i, j) {
    return i >= 0 && j >= 0 && i < colunas && j < linhas && bloqueada[j * colunas + i] === 0;
  }

  /** Centro da célula no mundo (escreve em `saida`, que também é devolvida). */
  function centro(indice, saida) {
    const i = indice % colunas;
    const j = (indice - i) / colunas;
    saida.x = x0 + (i + 0.5) * celula;
    saida.z = z0 + (j + 0.5) * celula;
    return saida;
  }

  /** Célula livre mais próxima (busca em anel crescente), ou -1 se não houver até `raioMax` metros. */
  function celulaLivreMaisProxima(x, z, raioMax = 4) {
    const i0 = Math.floor((x - x0) / celula);
    const j0 = Math.floor((z - z0) / celula);
    if (livreIJ(i0, j0)) return j0 * colunas + i0;
    const aneis = Math.ceil(raioMax / celula);
    let melhor = -1;
    let melhorD = Infinity;
    for (let r = 1; r <= aneis; r += 1) {
      for (let dj = -r; dj <= r; dj += 1) {
        for (let di = -r; di <= r; di += 1) {
          if (Math.abs(di) !== r && Math.abs(dj) !== r) continue;
          const i = i0 + di;
          const j = j0 + dj;
          if (!livreIJ(i, j)) continue;
          const cx = x0 + (i + 0.5) * celula - x;
          const cz = z0 + (j + 0.5) * celula - z;
          const d = cx * cx + cz * cz;
          if (d < melhorD) {
            melhorD = d;
            melhor = j * colunas + i;
          }
        }
      }
      // O anel seguinte só tem células mais longe que este anel inteiro: dá para parar.
      if (melhor >= 0 && Math.sqrt(melhorD) <= r * celula) break;
    }
    return melhor;
  }

  /**
   * Segmento reto livre entre dois pontos do mundo: percorre todas as células que ele toca
   * (supercobertura), inclusive as duas da quina quando passa exatamente pela diagonal.
   */
  function linhaLivre(ax, az, bx, bz) {
    let i = Math.floor((ax - x0) / celula);
    let j = Math.floor((az - z0) / celula);
    const iFim = Math.floor((bx - x0) / celula);
    const jFim = Math.floor((bz - z0) / celula);
    if (!livreIJ(i, j) || !livreIJ(iFim, jFim)) return false;
    const dx = bx - ax;
    const dz = bz - az;
    const passoI = dx > 0 ? 1 : -1;
    const passoJ = dz > 0 ? 1 : -1;
    const tDeltaI = dx !== 0 ? Math.abs(celula / dx) : Infinity;
    const tDeltaJ = dz !== 0 ? Math.abs(celula / dz) : Infinity;
    const bordaI = x0 + (i + (passoI > 0 ? 1 : 0)) * celula;
    const bordaJ = z0 + (j + (passoJ > 0 ? 1 : 0)) * celula;
    let tMaxI = dx !== 0 ? (bordaI - ax) / dx : Infinity;
    let tMaxJ = dz !== 0 ? (bordaJ - az) / dz : Infinity;
    let passos = Math.abs(iFim - i) + Math.abs(jFim - j) + 2;
    while ((i !== iFim || j !== jFim) && passos-- > 0) {
      if (Math.abs(tMaxI - tMaxJ) < 1e-9) {
        if (!livreIJ(i + passoI, j) || !livreIJ(i, j + passoJ)) return false;
        i += passoI;
        j += passoJ;
        tMaxI += tDeltaI;
        tMaxJ += tDeltaJ;
      } else if (tMaxI < tMaxJ) {
        i += passoI;
        tMaxI += tDeltaI;
      } else {
        j += passoJ;
        tMaxJ += tDeltaJ;
      }
      if (!livreIJ(i, j)) return false;
    }
    return true;
  }

  function empilhar(no, f) {
    let k = heapTamanho++;
    while (k > 0) {
      const p = (k - 1) >> 1;
      if (heapF[p] <= f) break;
      heapNo[k] = heapNo[p];
      heapF[k] = heapF[p];
      k = p;
    }
    heapNo[k] = no;
    heapF[k] = f;
  }

  function desempilhar() {
    const topo = heapNo[0];
    heapTamanho -= 1;
    if (heapTamanho > 0) {
      const no = heapNo[heapTamanho];
      const f = heapF[heapTamanho];
      let k = 0;
      for (;;) {
        const esq = 2 * k + 1;
        if (esq >= heapTamanho) break;
        const dir = esq + 1;
        const filho = dir < heapTamanho && heapF[dir] < heapF[esq] ? dir : esq;
        if (heapF[filho] >= f) break;
        heapNo[k] = heapNo[filho];
        heapF[k] = heapF[filho];
        k = filho;
      }
      heapNo[k] = no;
      heapF[k] = f;
    }
    return topo;
  }

  /**
   * Caminho de (ax, az) até (bx, bz). Escreve os pontos [x0, z0, x1, z1, …] em `saida` (já sem o
   * ponto de partida; o último é o destino exato, ou o centro da célula livre mais próxima dele).
   * `custoExtra(indice)` soma ao custo de entrar numa célula (flanco: evitar o que o jogador vê).
   * @param {number[]} saida
   * @param {{ custoExtra?: ((indice: number) => number) | null, limiteNos?: number }} [opcoes]
   * @returns {boolean} achou caminho
   */
  function buscarCaminho(ax, az, bx, bz, saida, { custoExtra = null, limiteNos = total } = {}) {
    saida.length = 0;
    const inicio = celulaLivreMaisProxima(ax, az, 2);
    const fimExato = livre(celulaDe(bx, bz));
    const fim = fimExato ? celulaDe(bx, bz) : celulaLivreMaisProxima(bx, bz, 3);
    if (inicio < 0 || fim < 0) return false;
    const destinoX = fimExato ? bx : x0 + ((fim % colunas) + 0.5) * celula;
    const destinoZ = fimExato ? bz : z0 + (Math.floor(fim / colunas) + 0.5) * celula;
    if (inicio === fim || linhaLivre(ax, az, destinoX, destinoZ)) {
      saida.push(destinoX, destinoZ);
      return true;
    }

    geracaoAtual += 1;
    heapTamanho = 0;
    const fi = fim % colunas;
    const fj = (fim - fi) / colunas;
    const heuristica = (c) => {
      const ci = c % colunas;
      const dxh = Math.abs(ci - fi);
      const dzh = Math.abs((c - ci) / colunas - fj);
      return dxh + dzh + (RAIZ2 - 2) * Math.min(dxh, dzh);
    };
    g[inicio] = 0;
    pai[inicio] = -1;
    geracao[inicio] = geracaoAtual;
    empilhar(inicio, heuristica(inicio));
    let achou = false;
    let expandidos = 0;
    while (heapTamanho > 0) {
      const c = desempilhar();
      if (fechada[c] === geracaoAtual) continue;
      fechada[c] = geracaoAtual;
      if (c === fim) {
        achou = true;
        break;
      }
      if (++expandidos > limiteNos) break;
      const ci = c % colunas;
      const cj = (c - ci) / colunas;
      for (let k = 0; k < 8; k += 1) {
        const ni = ci + DI[k];
        const nj = cj + DJ[k];
        if (!livreIJ(ni, nj)) continue;
        // Diagonal só com os dois vizinhos ortogonais livres (não raspa a quina).
        if (k >= 4 && (!livreIJ(ci + DI[k], cj) || !livreIJ(ci, cj + DJ[k]))) continue;
        const n = nj * colunas + ni;
        if (fechada[n] === geracaoAtual) continue;
        const custo = g[c] + CUSTO[k] + (custoExtra ? custoExtra(n) : 0);
        if (geracao[n] === geracaoAtual && custo >= g[n]) continue;
        geracao[n] = geracaoAtual;
        g[n] = custo;
        pai[n] = c;
        empilhar(n, custo + heuristica(n));
      }
    }
    if (!achou) return false;

    // Reconstrói (do fim para o começo) e puxa a corda.
    bruto.length = 0;
    for (let c = fim; c !== -1; c = pai[c]) bruto.push(c);
    let atualX = ax;
    let atualZ = az;
    let k = bruto.length - 1;
    while (k > 0) {
      let alcance = k - 1;
      for (let m = 0; m < k; m += 1) {
        centro(bruto[m], ponto);
        const px = m === 0 ? destinoX : ponto.x;
        const pz = m === 0 ? destinoZ : ponto.z;
        if (linhaLivre(atualX, atualZ, px, pz)) {
          alcance = m;
          break;
        }
      }
      if (alcance === 0) {
        saida.push(destinoX, destinoZ);
        break;
      }
      centro(bruto[alcance], ponto);
      saida.push(ponto.x, ponto.z);
      atualX = ponto.x;
      atualZ = ponto.z;
      k = alcance;
    }
    if (saida.length === 0) saida.push(destinoX, destinoZ);
    return true;
  }

  /** Altura do chão da célula (0 fora da grade ou sem piso assado). */
  function pisoDe(indice) {
    return piso && indice >= 0 && indice < total ? piso[indice] : 0;
  }

  /** Fecha ou abre as células da lista (porta trancada, passagem liberada). */
  function definirBloqueio(celulas, sim) {
    const valor = sim ? 1 : 0;
    for (let k = 0; k < celulas.length; k += 1) bloqueada[celulas[k]] = valor;
  }

  /** Índices das células cujo centro cai na caixa [xa, xb] × [za, zb] (recortada à grade). */
  function celulasDaCaixa(xa, xb, za, zb) {
    const i0 = Math.max(0, Math.ceil((Math.min(xa, xb) - x0) / celula - 0.5));
    const i1 = Math.min(colunas - 1, Math.floor((Math.max(xa, xb) - x0) / celula - 0.5));
    const j0 = Math.max(0, Math.ceil((Math.min(za, zb) - z0) / celula - 0.5));
    const j1 = Math.min(linhas - 1, Math.floor((Math.max(za, zb) - z0) / celula - 0.5));
    const lista = [];
    for (let j = j0; j <= j1; j += 1) for (let i = i0; i <= i1; i += 1) lista.push(j * colunas + i);
    return lista;
  }

  return {
    x0,
    z0,
    colunas,
    linhas,
    celula,
    total,
    bloqueada,
    celulaDe,
    livre,
    centro,
    pisoDe,
    definirBloqueio,
    celulasDaCaixa,
    celulaLivreMaisProxima,
    linhaLivre,
    buscarCaminho,
  };
}
