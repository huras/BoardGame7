/**
 * Quebra-cabeça do hack: roteamento de sinal numa grade de peças que giram. A entrada fica à
 * esquerda de uma linha e as saídas à direita; a energia corre pelas ligações que casam dos
 * dois lados. Sem DOM nem Three.js.
 *
 * Ligações em bits: N = 1, L = 2, S = 4, O = 8. Girar 90° no sentido horário passa N→L→S→O.
 */

export const N = 1;
export const L = 2;
export const S = 4;
export const O = 8;

const DIRECOES = [
  { bit: N, di: 0, dj: -1, oposto: S },
  { bit: L, di: 1, dj: 0, oposto: O },
  { bit: S, di: 0, dj: 1, oposto: N },
  { bit: O, di: -1, dj: 0, oposto: L },
];

/**
 * Dificuldade por nível de segurança da porta.
 * firewalls: peças travadas (não giram; tentar girar custa `multa` segundos)
 */
export const NIVEIS_HACK = Object.freeze({
  1: Object.freeze({ lado: 4, tempo: 25, firewalls: 0, saidas: 1, multa: 0 }),
  2: Object.freeze({ lado: 5, tempo: 30, firewalls: 3, saidas: 1, multa: 2 }),
  3: Object.freeze({ lado: 6, tempo: 40, firewalls: 4, saidas: 2, multa: 3 }),
});

/** Gira a máscara `vezes` × 90° no sentido horário. */
export function girarMascara(mascara, vezes = 1) {
  let m = mascara & 15;
  for (let k = 0; k < ((vezes % 4) + 4) % 4; k += 1) m = ((m << 1) | (m >> 3)) & 15;
  return m;
}

/** Nome da peça pela forma (independe do giro): ponta, reta, curva, te ou cruz. */
export function formaDaPeca(mascara) {
  const bits = [N, L, S, O].filter((b) => mascara & b).length;
  if (bits === 1) return "ponta";
  if (bits === 3) return "te";
  if (bits === 4) return "cruz";
  if (bits === 2) return mascara === (N | S) || mascara === (L | O) ? "reta" : "curva";
  return "vazia";
}

/** Giro (0..3) que leva a forma canônica à máscara pedida. */
function decompor(mascara) {
  const canonicas = { ponta: N, reta: N | S, curva: N | L, te: N | L | S, cruz: 15, vazia: 0 };
  const forma = formaDaPeca(mascara);
  const base = canonicas[forma];
  for (let giro = 0; giro < 4; giro += 1) if (girarMascara(base, giro) === mascara) return { forma, base, giro };
  return { forma, base, giro: 0 };
}

function embaralhar(lista, sorteio) {
  for (let i = lista.length - 1; i > 0; i -= 1) {
    const j = Math.floor(sorteio() * (i + 1));
    [lista[i], lista[j]] = [lista[j], lista[i]];
  }
  return lista;
}

/**
 * Caminho sem repetir célula de `inicio` até qualquer célula com `ehFim(i, j)` (busca em
 * profundidade com vizinhos sorteados, preferindo seguir reto para o traçado não virar novelo).
 */
function caminhar(lado, inicio, ehFim, livre, sorteio) {
  const visto = new Uint8Array(lado * lado);
  const pilha = [{ i: inicio.i, j: inicio.j, opcoes: null, dirAnterior: -1 }];
  visto[inicio.j * lado + inicio.i] = 1;
  while (pilha.length) {
    const topo = pilha[pilha.length - 1];
    if (pilha.length > 1 && ehFim(topo.i, topo.j)) return pilha.map(({ i, j }) => ({ i, j }));
    if (!topo.opcoes) {
      topo.opcoes = embaralhar([0, 1, 2, 3], sorteio);
      const reto = topo.opcoes.indexOf(topo.dirAnterior);
      if (reto > 0 && sorteio() < 0.45) topo.opcoes.unshift(...topo.opcoes.splice(reto, 1));
    }
    const d = topo.opcoes.shift();
    if (d === undefined) {
      pilha.pop();
      continue;
    }
    const i = topo.i + DIRECOES[d].di;
    const j = topo.j + DIRECOES[d].dj;
    if (i < 0 || j < 0 || i >= lado || j >= lado) continue;
    const k = j * lado + i;
    if (visto[k]) continue;
    if (!ehFim(i, j) && !livre(i, j)) continue;
    visto[k] = 1;
    pilha.push({ i, j, opcoes: null, dirAnterior: d });
  }
  return null;
}

function ligar(mascaras, lado, a, b) {
  const d = DIRECOES.find((x) => a.i + x.di === b.i && a.j + x.dj === b.j);
  mascaras[a.j * lado + a.i] |= d.bit;
  mascaras[b.j * lado + b.i] |= d.oposto;
}

/**
 * @typedef {{ forma: string, base: number, giro: number, solucao: number, fixa: boolean, caminho: boolean }} Celula
 *   base: máscara da forma sem giro · giro: giro atual (0..3) · solucao: giro que liga o caminho
 *   fixa: firewall (não gira) · caminho: faz parte da solução gerada
 */

/**
 * Gera um circuito com solução garantida: traça o caminho da entrada à primeira saída, ramifica
 * até a segunda (nível 3), enche o resto com peças soltas e embaralha os giros.
 * @param {1 | 2 | 3} nivel
 * @param {() => number} [sorteio] 0..1 (Math.random ou semente para testes)
 */
export function criarCircuito(nivel, sorteio = Math.random) {
  const config = NIVEIS_HACK[nivel] ?? NIVEIS_HACK[1];
  const { lado } = config;
  const total = lado * lado;
  const mascaras = new Uint8Array(total);
  const noCaminho = new Uint8Array(total);

  const linhaEntrada = Math.floor(sorteio() * lado);
  const linhasSaida = embaralhar([...Array(lado).keys()], sorteio).slice(0, config.saidas).sort((a, b) => a - b);
  // Garante distância: a primeira saída nunca na mesma linha da entrada com grade pequena.
  if (config.saidas === 1 && linhasSaida[0] === linhaEntrada) linhasSaida[0] = (linhaEntrada + 1 + Math.floor(sorteio() * (lado - 1))) % lado;

  const primeiro = caminhar(
    lado,
    { i: 0, j: linhaEntrada },
    (i, j) => i === lado - 1 && j === linhasSaida[0],
    () => true,
    sorteio,
  );
  for (let k = 0; k < primeiro.length; k += 1) {
    const { i, j } = primeiro[k];
    noCaminho[j * lado + i] = 1;
    if (k > 0) ligar(mascaras, lado, primeiro[k - 1], primeiro[k]);
  }
  mascaras[linhaEntrada * lado] |= O;
  mascaras[linhasSaida[0] * lado + lado - 1] |= L;

  for (const linha of linhasSaida.slice(1)) {
    const k0 = linha * lado + lado - 1;
    mascaras[k0] |= L;
    if (noCaminho[k0]) continue;
    const ramo = caminhar(
      lado,
      { i: lado - 1, j: linha },
      (i, j) => noCaminho[j * lado + i] === 1,
      (i, j) => noCaminho[j * lado + i] === 0,
      sorteio,
    );
    for (let k = 1; k < ramo.length; k += 1) ligar(mascaras, lado, ramo[k - 1], ramo[k]);
    for (const { i, j } of ramo) noCaminho[j * lado + i] = 1;
  }

  // Resto da grade: pontas, retas, curvas e tês soltos (iscas com cara de caminho).
  const soltas = [N, N | S, N | L, N | L, N | L | S, N | S];
  for (let k = 0; k < total; k += 1) {
    if (noCaminho[k]) continue;
    mascaras[k] = girarMascara(soltas[Math.floor(sorteio() * soltas.length)], Math.floor(sorteio() * 4));
  }

  /** @type {Celula[]} */
  const celulas = Array.from(mascaras, (m, k) => {
    const { forma, base, giro } = decompor(m);
    return { forma, base, giro, solucao: giro, fixa: false, caminho: noCaminho[k] === 1 };
  });

  // Firewalls: peças travadas já no giro certo (âncoras) e iscas fora do caminho.
  const candidatas = embaralhar([...Array(total).keys()], sorteio).filter((k) => celulas[k].forma !== "cruz");
  let postas = 0;
  for (const k of candidatas) {
    if (postas >= config.firewalls) break;
    const c = celulas[k];
    if (c.caminho && postas % 2 === 1) continue;
    c.fixa = true;
    postas += 1;
  }

  const circuito = montar(lado, celulas, linhaEntrada, linhasSaida, config);
  // Embaralha os giros (peças simétricas podem cair certas; insiste até começar quebrado).
  for (let tentativa = 0; tentativa < 50; tentativa += 1) {
    for (const c of celulas) if (!c.fixa) c.giro = Math.floor(sorteio() * 4);
    if (!circuito.resolvido) break;
  }
  return circuito;
}

/**
 * Giros que resolvem o circuito a partir do estado atual, na ordem em que o sinal corre (da
 * entrada até as saídas). Só mexe nas peças do caminho e pelo lado mais curto; peças
 * simétricas que já casam com a solução (reta invertida, cruz) ficam paradas.
 * @param {ReturnType<typeof montar>} circuito
 * @returns {{ i: number, j: number, sentido: 1 | -1 }[]}
 */
export function passosSolucao(circuito) {
  const { lado, celulas, linhaEntrada } = circuito;
  const mascaraSolucao = (k) => girarMascara(celulas[k].base, celulas[k].solucao);
  const ordem = [];
  const visto = new Uint8Array(lado * lado);
  const inicio = linhaEntrada * lado;
  const fila = [inicio];
  visto[inicio] = 1;
  while (fila.length) {
    const k = fila.shift();
    ordem.push(k);
    const i = k % lado;
    const j = Math.floor(k / lado);
    const m = mascaraSolucao(k);
    for (const d of DIRECOES) {
      if (!(m & d.bit)) continue;
      const vi = i + d.di;
      const vj = j + d.dj;
      if (vi < 0 || vj < 0 || vi >= lado || vj >= lado) continue;
      const v = vj * lado + vi;
      if (visto[v] || !celulas[v].caminho || !(mascaraSolucao(v) & d.oposto)) continue;
      visto[v] = 1;
      fila.push(v);
    }
  }

  const passos = [];
  for (const k of ordem) {
    const c = celulas[k];
    if (c.fixa) continue;
    const alvo = mascaraSolucao(k);
    const delta = [0, 1, -1, 2].find((d) => girarMascara(c.base, c.giro + d) === alvo) ?? 0;
    const sentido = delta < 0 ? -1 : 1;
    for (let n = 0; n < Math.abs(delta); n += 1) passos.push({ i: k % lado, j: Math.floor(k / lado), sentido });
  }
  return passos;
}

/**
 * Circuito jogável sobre células prontas (usado pelo gerador e pelos testes).
 * @param {number} lado
 * @param {Celula[]} celulas
 * @param {number} linhaEntrada
 * @param {number[]} linhasSaida
 * @param {typeof NIVEIS_HACK[1]} config
 */
export function montar(lado, celulas, linhaEntrada, linhasSaida, config) {
  const indice = (i, j) => j * lado + i;
  const ligacoes = (i, j) => {
    const c = celulas[indice(i, j)];
    return girarMascara(c.base, c.giro);
  };

  /** Células que a energia alcança a partir da entrada. */
  function energizadas() {
    const acesas = new Uint8Array(lado * lado);
    if (!(ligacoes(0, linhaEntrada) & O)) return acesas;
    const fila = [[0, linhaEntrada]];
    acesas[indice(0, linhaEntrada)] = 1;
    while (fila.length) {
      const [i, j] = fila.shift();
      const m = ligacoes(i, j);
      for (const d of DIRECOES) {
        if (!(m & d.bit)) continue;
        const vi = i + d.di;
        const vj = j + d.dj;
        if (vi < 0 || vj < 0 || vi >= lado || vj >= lado) continue;
        const k = indice(vi, vj);
        if (acesas[k] || !(ligacoes(vi, vj) & d.oposto)) continue;
        acesas[k] = 1;
        fila.push([vi, vj]);
      }
    }
    return acesas;
  }

  /** Saídas alimentadas (peça da borda direita acesa e aberta para fora). */
  function saidasAcesas() {
    const acesas = energizadas();
    return linhasSaida.map((j) => acesas[indice(lado - 1, j)] === 1 && (ligacoes(lado - 1, j) & L) !== 0);
  }

  return {
    lado,
    celulas,
    linhaEntrada,
    linhasSaida,
    config,
    ligacoes,
    energizadas,
    saidasAcesas,
    /**
     * Gira a peça 90° no sentido horário (ou anti-horário com `sentido` −1).
     * @returns {{ girou: boolean, firewall: boolean }}
     */
    girar(i, j, sentido = 1) {
      const c = celulas[indice(i, j)];
      if (!c || c.fixa) return { girou: false, firewall: !!c?.fixa };
      c.giro = (((c.giro + sentido) % 4) + 4) % 4;
      return { girou: true, firewall: false };
    },
    get resolvido() {
      return saidasAcesas().every(Boolean);
    },
  };
}
