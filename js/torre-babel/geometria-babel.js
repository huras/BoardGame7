import { ESCADA_SUPERIOR, VARIANTE_SUBIDA } from "./lod0/medidas.js";

export const ALTURA_NIVEL = 16;
export const VOLTA = Math.PI * 2;
export const ESPESSURA_LAJE = 1.2;
export const POSTES_ANDAIME = 7;
export const NIVEIS_ANDAIME = 3;
export const MEIA_LARGURA_PORTAO = 10;

export const RAIO_NUCLEO = 58;
export const RAIO_EXTRA = 90;
export const DECAIMENTO = 3;
const CHANCE_GUINDASTE = 0.6;
const CHANCE_ANDAIME = 0.45;

/** Quanto a altura precisa passar da divisa entre níveis para o nível mudar. */
const FOLGA_TROCA_NIVEL = 2;

/**
 * Nível da altura `y` com histerese: o piso de cada terraço fica bem na divisa
 * entre dois níveis, então só troca de `anterior` depois de passar da folga.
 */
export function nivelComFolga(y, anterior) {
  const nivel = Math.max(0, Math.floor(y / ALTURA_NIVEL));
  if (anterior === nivel || anterior == null || anterior < 0) return nivel;
  const base = anterior * ALTURA_NIVEL;
  if (y > base - FOLGA_TROCA_NIVEL && y < base + ALTURA_NIVEL + FOLGA_TROCA_NIVEL) return anterior;
  return nivel;
}

export function raioNivel(i) {
  return RAIO_NUCLEO + RAIO_EXTRA * Math.exp(-i / DECAIMENTO);
}

export const RAIO_BASE_BABEL = raioNivel(0);
export const ANGULO_PORTAO_BABEL = 0;

const ESPACO_BAIA = 8;
export const BAIAS_MAX = Math.ceil((VOLTA * RAIO_BASE_BABEL) / ESPACO_BAIA) + 2;

/** Divisão da fachada do nível em baias (vãos entre pilastras). */
export function baiasDoNivel(idx) {
  const r = raioNivel(idx);
  const n = Math.min(BAIAS_MAX, Math.max(12, Math.round((VOLTA * r) / ESPACO_BAIA)));
  const passo = VOLTA / n;
  return { n, passo, giro: hash(idx + 1, 3) * passo };
}

const CORES_PAREDE_NIVEL = [
  [1.55, 0.92, 0.66],
  [1.75, 1.45, 1.05],
  [1.45, 1.1, 0.8],
];

/** Tinta linear (HDR) aplicada sobre a textura de pedra da fachada do nível. */
export function corParedeNivel(idx) {
  const fator = 0.9 + hash(idx + 1, 2) * 0.2;
  const c = CORES_PAREDE_NIVEL[idx % CORES_PAREDE_NIVEL.length];
  return [c[0] * fator, c[1] * fator, c[2] * fator];
}

/** Giro da textura da fachada do nível, para o LOD0 casar com o cilindro do LOD1. */
export function rotacaoTexturaNivel(idx) {
  return hash(idx + 1, 1) * VOLTA;
}

/** Arcada inferior da baia k com luz acesa (mesma escolha no LOD0 e no LOD1). */
export function arcoBaixoAceso(idx, k) {
  return hash(idx + 1, k + 500) < 0.16;
}

/** Janela j (0 ou 1) do andar superior da baia k com luz acesa. */
export function janelaAltaAcesa(idx, k, j) {
  return hash(idx + 1, k * 2 + j + 900) < 0.14;
}

export function zonaPortao(idx, r) {
  return idx === 0 ? (MEIA_LARGURA_PORTAO + 4) / r : -1;
}

export function raioLajeExterno(i) {
  return Math.max(raioNivel(i) + 1.5, raioNivel(i + 1) + 10);
}

/** Ângulo do poço de içamento cujo topo fica no terraço `i` (espalhado pelo ângulo de ouro). */
export function anguloPoco(i) {
  return i === 0 ? 0.14 : (i * 2.39996 + 0.14) % VOLTA;
}

export function hash(i, k) {
  const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

export function noArco(ang, inicio, comprimento) {
  let d = (ang - inicio) % VOLTA;
  if (d < 0) d += VOLTA;
  return d <= comprimento;
}

export function distanciaAngular(a, b) {
  let d = Math.abs(a - b) % VOLTA;
  return d > Math.PI ? VOLTA - d : d;
}

/** Verdadeiro se o arco centrado em `ang` com meia largura `meia` toca algum intervalo [inicio, comprimento]. */
export function arcoConflita(ang, meia, intervalos) {
  for (const [inicio, comprimento] of intervalos) {
    if (distanciaAngular(ang, inicio + comprimento / 2) < meia + comprimento / 2) return true;
  }
  return false;
}

/** Maior trecho circular livre entre intervalos proibidos [inicio, comprimento]. */
export function maiorArcoLivre(intervalos) {
  if (intervalos.length === 0) return { inicio: 0, comprimento: VOLTA };
  const ordenados = intervalos
    .map(([a, c]) => [((a % VOLTA) + VOLTA) % VOLTA, c])
    .sort((p, q) => p[0] - q[0]);
  const n = ordenados.length;
  let melhor = { inicio: 0, comprimento: 0 };
  let fimAtual = ordenados[0][0] + ordenados[0][1];
  for (let i = 1; i <= n; i++) {
    const [a, c] = ordenados[i % n];
    const inicio = a + (i >= n ? VOLTA : 0);
    const vao = inicio - fimAtual;
    if (vao > melhor.comprimento) melhor = { inicio: fimAtual, comprimento: vao };
    fimAtual = Math.max(fimAtual, inicio + c);
  }
  return melhor;
}

/** Escadas que sobem de cada nível ao de cima (uma sala de escada de 3 baias cada). */
export const ESCADAS_POR_NIVEL = 3;
/** Onde o segundo lance desemboca: guarita no terraço do nível ou piso do nível de cima. */
export const DESTINO_SUBIDA = { TERRACO: 0, GALERIA: 1, SALAS: 2 };
const ORDEM_VARIANTES = [VARIANTE_SUBIDA.B, VARIANTE_SUBIDA.A, VARIANTE_SUBIDA.G];
/** Faixas de profundidade (centro do furo) aceitas para a chegada dentro do nível de cima. */
const CHEGADA_GALERIA = [2.7, 5.5];
const CHEGADA_SALAS = [8.7, 14.5];
/** Distância mínima da guarita à fachada do nível de cima (as pilastras saltam 1,15 m). */
const AFASTAMENTO_GUARITA = 3;
const U_CENTRO_FURO = (ESCADA_SUPERIOR.furoU0 + ESCADA_SUPERIOR.furoU1) / 2;
const U_MEIO_FURO = (ESCADA_SUPERIOR.furoU1 - ESCADA_SUPERIOR.furoU0) / 2;
/** Guarita sobre o furo da escada no terraço: u ao longo da fachada do nível de baixo. */
export const GUARITA = {
  u0: ESCADA_SUPERIOR.furoU0 - 2.4,
  u1: ESCADA_SUPERIOR.furoU1 + 0.3,
  meiaParede: ESCADA_SUPERIOR.meiaFuro + 0.15,
  espessura: 0.3,
  meiaPorta: 0.8,
  alturaPorta: 2.4,
  altura: 3.0,
};

/**
 * Variante do segundo lance do nível `idx`: escolhe a faixa em que o furo
 * cai num lugar válido do nível de cima (terraço longe da fachada, galeria
 * ou salas), dada a diferença de raio entre os dois níveis.
 */
export function saidaSubida(idx) {
  const d = raioNivel(idx) - raioNivel(idx + 1);
  for (const variante of ORDEM_VARIANTES) {
    const o = variante.oc - d;
    if (o <= -AFASTAMENTO_GUARITA) return { variante, destino: DESTINO_SUBIDA.TERRACO, oDestino: o };
    if (o >= CHEGADA_GALERIA[0] && o <= CHEGADA_GALERIA[1]) return { variante, destino: DESTINO_SUBIDA.GALERIA, oDestino: o };
    if (o >= CHEGADA_SALAS[0] && o <= CHEGADA_SALAS[1]) return { variante, destino: DESTINO_SUBIDA.SALAS, oDestino: o };
  }
  return null;
}

const cacheEscadas = new Map();

/**
 * Salas de escada do nível `idx`, centradas numa baia. Função pura do
 * índice: o nível de cima lê daqui onde chegam os lances sem montar o
 * layout do de baixo. Entre níveis vizinhos as escadas ficam defasadas de
 * meio intervalo, então a chegada nunca cai numa sala de escada.
 */
export function escadasDoNivel(idx) {
  if (idx < 0) return [];
  const salvo = cacheEscadas.get(idx);
  if (salvo) return salvo;
  if (cacheEscadas.size > 600) cacheEscadas.clear();
  const { n, passo, giro } = baiasDoNivel(idx);
  const radPorMetro = passo / ESPACO_BAIA;
  const saida = saidaSubida(idx);
  const intervalo = VOLTA / ESCADAS_POR_NIVEL;
  const base = 0.5 + idx * (intervalo / 2) + (hash(idx + 1, 820) - 0.5) * 0.2;
  const lista = [];
  for (let m = 0; m < ESCADAS_POR_NIVEL; m++) {
    let rel = (base + m * intervalo - giro) % VOLTA;
    if (rel < 0) rel += VOLTA;
    const kc = Math.min(n - 1, Math.floor(rel / passo));
    const theta = giro + (kc + 0.5) * passo;
    lista.push({
      kc,
      k0: (kc - 1 + n) % n,
      theta,
      radPorMetro,
      variante: saida ? saida.variante : null,
      destino: saida ? saida.destino : -1,
      oDestino: saida ? saida.oDestino : 0,
      thetaFuro: theta + U_CENTRO_FURO * radPorMetro,
      meiaAngFuro: U_MEIO_FURO * radPorMetro,
      raioFuro: saida ? raioNivel(idx) - saida.variante.oc : 0,
    });
  }
  cacheEscadas.set(idx, lista);
  return lista;
}

/** Lances do nível de baixo que chegam dentro do nível `idx` (furo no piso da galeria ou das salas). */
export function chegadasDoNivel(idx) {
  return escadasDoNivel(idx - 1)
    .filter((e) => e.variante && e.destino !== DESTINO_SUBIDA.TERRACO)
    .map((e) => ({ theta: e.thetaFuro, meiaAng: e.meiaAngFuro, o: e.oDestino, destino: e.destino }));
}

/** Escadas do nível `idx` que saem numa guarita sobre o próprio terraço. */
export function guaritasDoNivel(idx) {
  return escadasDoNivel(idx).filter((e) => e.variante && e.destino === DESTINO_SUBIDA.TERRACO);
}

export const MEIA_FURO_POCO = 1.8;
const CHANCE_POCO = 0.55;
/** Folga entre a borda do furo e a fachada do nível que o poço passa rente (pilastras e pórtico). */
const FOLGA_FACHADA_POCO = 1.6;
/** Folga entre a borda do furo e o parapeito do terraço do topo. */
const FOLGA_PARAPEITO_POCO = 1.1;
/** Meia largura, em metros, da obra do poço no terraço (sarilho de um lado, pilha do outro). */
const MEIA_OBRA_POCO = MEIA_FURO_POCO + 6.5;

/** Distância, em metros de arco, entre talhas vizinhas da mesma bateria (obra de uma não invade a outra). */
const ESPACO_TALHAS = 15;
const TALHAS_MIN = 3;
const TALHAS_MAX = 5;

/**
 * Bateria enfileirada de 3 a 5 poços com topo no terraço `T`, sem olhar os
 * vizinhos. Todos têm a mesma profundidade e o mesmo raio; cada talha tem
 * a sua defasagem no ciclo.
 */
function bateriaBruta(T) {
  if (T < 2 || hash(T + 1, 800) >= CHANCE_POCO) return [];
  const desejado = 2 + Math.floor(hash(T + 1, 801) * 2);
  const rMax = raioLajeExterno(T) - FOLGA_PARAPEITO_POCO - MEIA_FURO_POCO;
  for (let k = desejado; k >= 2; k--) {
    const rMin = raioNivel(T - k + 1) + FOLGA_FACHADA_POCO + MEIA_FURO_POCO;
    if (rMin > rMax) continue;
    const raio = (rMin + rMax) / 2;
    const quantos = TALHAS_MIN + Math.floor(hash(T + 1, 804) * (TALHAS_MAX - TALHAS_MIN + 1));
    const passo = ESPACO_TALHAS / raio;
    const lado = hash(T + 1, 803) < 0.5 ? 1 : -1;
    const lista = [];
    for (let i = 0; i < quantos; i++) {
      lista.push({
        T,
        k,
        indice: i,
        angulo: anguloPoco(T) + (i - (quantos - 1) / 2) * passo,
        raio,
        meia: MEIA_FURO_POCO,
        yTopo: (T + 1) * ALTURA_NIVEL,
        semente: hash(T + 1, 810 + i),
        lado,
      });
    }
    return lista;
  }
  return [];
}

/** Os terraços de T-k (piso de carga) a T (topo) que a bateria ocupa. */
function terracosDaBateria(lista) {
  return lista.length ? [lista[0].T - lista[0].k, lista[0].T] : null;
}

function calcularBateria(T) {
  const lista = bateriaBruta(T);
  const faixa = terracosDaBateria(lista);
  if (!faixa) return lista;
  const ocupados = [];
  for (let abaixo = T - 1; abaixo >= T - 3; abaixo--) {
    const outra = bateriaBruta(abaixo);
    const faixaOutra = terracosDaBateria(outra);
    if (!faixaOutra || faixaOutra[1] < faixa[0]) continue;
    for (const p of outra) {
      const meia = MEIA_OBRA_POCO / p.raio;
      ocupados.push([p.angulo - meia, meia * 2]);
    }
  }
  const livres = lista.filter((p) => !arcoConflita(p.angulo, MEIA_OBRA_POCO / p.raio, ocupados));
  return livres.length >= TALHAS_MIN ? livres : [];
}

const cachePocos = new Map();

/**
 * Bateria de poços de içamento com topo no terraço `T` (lista, talvez
 * vazia): de 3 a 5 furos quadrados enfileirados nos terraços T, T-1 …
 * T-k+1 (todos na faixa em balanço, fora da fachada de cada nível) e piso
 * de carga no terraço T-k. Poços que cairiam sobre a obra de uma bateria
 * mais baixa no mesmo terraço ficam de fora.
 */
export function pocosDaBateria(T) {
  if (cachePocos.has(T)) return cachePocos.get(T);
  if (cachePocos.size > 600) cachePocos.clear();
  const lista = calcularBateria(T);
  cachePocos.set(T, lista);
  return lista;
}

/** Poços que furam o terraço `j` (do topo até o último furo) ou que carregam nele (piso de carga). */
export function pocosNoTerraco(j, incluirCarga = false) {
  const lista = [];
  for (let T = j; T <= j + 3; T++) {
    for (const p of pocosDaBateria(T)) {
      const fundo = incluirCarga ? T - p.k : T - p.k + 1;
      if (j >= fundo) lista.push(p);
    }
  }
  return lista;
}

/** Furos retangulares da laje do terraço `j`: poços e saídas de escada sob guarita. */
export function furosNoTerraco(j) {
  const furos = [];
  for (const p of pocosNoTerraco(j)) {
    furos.push({ angulo: p.angulo, raio: p.raio, meiaAng: p.meia / p.raio, meiaRaio: p.meia, poco: p });
  }
  for (const e of guaritasDoNivel(j)) {
    furos.push({ angulo: e.thetaFuro, raio: e.raioFuro, meiaAng: e.meiaAngFuro, meiaRaio: ESCADA_SUPERIOR.meiaFuro, poco: null });
  }
  return furos;
}

/** Arco da guarita da escada `e` sobre o terraço, como [início, comprimento]. */
export function intervaloGuarita(e) {
  return [e.theta + GUARITA.u0 * e.radPorMetro, (GUARITA.u1 - GUARITA.u0) * e.radPorMetro];
}

/** Trechos do terraço `j` tomados por poços (furos e piso de carga) e guaritas, como [início, comprimento]. */
export function intervalosTerraco(j) {
  if (j < 0) return [];
  const lista = [];
  for (const p of pocosNoTerraco(j, true)) {
    const meia = MEIA_OBRA_POCO / p.raio;
    lista.push([p.angulo - meia, meia * 2]);
  }
  for (const e of guaritasDoNivel(j)) lista.push(intervaloGuarita(e));
  return lista;
}

export function infoAndaime(idx) {
  if (hash(idx + 1, 600) >= CHANCE_ANDAIME) return null;
  const r = raioNivel(idx);
  const raio = r + 2.4;
  const centro = anguloPoco(idx) - 0.12 - 14 / r;
  const passo = 4 / raio;
  if (arcoConflita(centro, passo * 3.5 + 2 / raio, intervalosTerraco(idx - 1))) return null;
  return {
    centro,
    raio,
    raioTabua: r + 1.8,
    raioParede: r,
    passo,
    y0: idx * ALTURA_NIVEL,
  };
}

function calcularGuindaste(idx) {
  if (idx === 0) return null;
  const bruto = calcularGuindasteBruto(idx);
  if (!bruto) return null;
  const acima = calcularGuindasteBruto(idx + 1);
  if (acima) {
    const distancia = distanciaAngular(bruto.angulo, acima.angulo) * bruto.raioMastro;
    if (distancia < bruto.alcance + acima.alcance + 30) return null;
  }
  return bruto;
}

function calcularGuindasteBruto(idx) {
  if (idx < 0 || hash(idx + 1, 700) >= CHANCE_GUINDASTE) return null;
  const s = idx + 1;
  const proibidos = [...intervalosTerraco(idx), ...intervalosTerraco(idx - 1)];
  const base = hash(s, 701) * VOLTA;
  for (const giro of [0, Math.PI, Math.PI / 2, Math.PI * 1.5]) {
    const info = montarGuindaste(idx, (base + giro) % VOLTA, hash(s, 702), hash(s, 703) < 0.5 ? 1 : -1);
    if (!arcoConflita(info.angulo, info.meiaLargura, proibidos)) return info;
  }
  return null;
}

/** Medidas do guindaste montado na borda do terraço `idx` no ângulo pedido. */
function montarGuindaste(idx, angulo, semente, lado) {
  const rOut = raioLajeExterno(idx);
  const raioMastro = rOut - 1.5;
  const folgaCeu = raioMastro - raioLajeExterno(idx + 1);
  const alto = folgaCeu >= 6;
  const alcance = alto ? Math.min(8, folgaCeu - 1.5) : 3;
  const inclinacao = alto ? 0.3 : 0.12;
  const raioColeta = raioMastro + alcance;
  const raioBordaInferior = idx === 0 ? Infinity : raioLajeExterno(idx - 1);
  return {
    idx,
    angulo,
    raioMastro,
    yBase: (idx + 1) * ALTURA_NIVEL,
    alto,
    alcance,
    altura: alto ? 18 : 10,
    inclinacao,
    comprimento: alcance / Math.cos(inclinacao),
    raioColeta,
    raioEntrega: raioMastro - alcance,
    temPisoColeta: raioBordaInferior > raioColeta + 2.5,
    raioBordaInferior,
    meiaLargura: (alcance + 14) / raioMastro,
    semente,
    lado,
  };
}

/** Pátios de carga ao pé da torre, onde as carroças das olarias descarregam. */
export const PATIOS_BASE = 6;
/** Desvios tentados em volta do ângulo ideal de cada pátio quando ele cai sobre outra obra. */
const DESVIOS_PATIO = [0, 0.05, -0.05, 0.1, -0.1, 0.16, -0.16, 0.22, -0.22, 0.3, -0.3];
let cacheBase = null;

/**
 * Guindastes do chão: um por pátio de carga, na borda do terraço 0, içando
 * do chão os fardos que as carroças trazem. Ficam fora do portão, dos poços
 * com piso de carga no terraço 0, do andaime da base e da coleta do
 * guindaste do nível 1. Cada um guarda o índice do seu pátio.
 */
export function guindastesDaBase() {
  if (cacheBase) return cacheBase;
  const proibidos = [...intervalosTerraco(0), [ANGULO_PORTAO_BABEL - 0.3, 0.6]];
  const andaime = infoAndaime(0);
  if (andaime) {
    const meia = andaime.passo * 3.5 + 4 / andaime.raio;
    proibidos.push([andaime.centro - meia, meia * 2]);
  }
  const acima = infoGuindaste(1);
  const lista = [];
  for (let p = 0; p < PATIOS_BASE; p++) {
    const ideal = ((p + 0.5) / PATIOS_BASE) * VOLTA;
    for (const desvio of DESVIOS_PATIO) {
      const angulo = (ideal + desvio + VOLTA) % VOLTA;
      const info = montarGuindaste(0, angulo, hash(p + 900, 702), hash(p + 900, 703) < 0.5 ? 1 : -1);
      if (arcoConflita(angulo, info.meiaLargura, proibidos)) continue;
      if (acima && distanciaAngular(angulo, acima.angulo) * info.raioMastro < info.alcance + acima.alcance + 30) continue;
      lista.push({ ...info, patio: p });
      break;
    }
  }
  cacheBase = lista;
  return lista;
}

/** Guindastes montados no terraço `idx`: os pátios de carga no terraço 0, senão o do nível (se houver). */
export function guindastesDoTerraco(idx) {
  if (idx === 0) return guindastesDaBase();
  const info = infoGuindaste(idx);
  return info ? [info] : [];
}

export const CASAS_POR_NIVEL = 28;
export const SEGMENTOS_LAJE = 64;
/** Pedaços extras de laje por nível, em volta dos furos. */
export const LAJES_EXTRAS = 64;
export const GUARDAS_FURO_MAX = 64;
export const PECAS_GUARITA_MAX = 24;

function casaNaObra(guindastes, guindasteAcima, ocupados, ang, rc, largura) {
  for (const g of guindastes) {
    if (distanciaAngular(ang, g.angulo) < (g.alcance + 18) / rc) return true;
  }
  if (guindasteAcima && distanciaAngular(ang, guindasteAcima.angulo) < (guindasteAcima.alcance + 9) / rc) return true;
  return arcoConflita(ang, (largura / 2 + 2) / rc, ocupados);
}

const cacheCasas = new Map();

/** Casas sobre o terraço `idx`: caixas com eixo local x tangente e z radial. */
export function casasDoNivel(idx) {
  const salvo = cacheCasas.get(idx);
  if (salvo) return salvo;
  if (cacheCasas.size > 600) cacheCasas.clear();
  const s = idx + 1;
  const livreIni = raioNivel(idx + 1) + 9;
  const livreFim = raioLajeExterno(idx) - 2;
  const lista = [];
  if (livreFim - livreIni > 4) {
    const guindastes = guindastesDoTerraco(idx);
    const guindasteAcima = infoGuindaste(idx + 1);
    const ocupados = intervalosTerraco(idx);
    for (let c = 0; c < CASAS_POR_NIVEL; c++) {
      if (hash(s, 300 + c) > 0.8) continue;
      const largura = 7 + hash(s, 330 + c) * 5;
      const profundidade = Math.min(livreFim - livreIni - 0.5, 5.6 + hash(s, 360 + c) * 2.6);
      const altura = 3.9 + hash(s, 390 + c) * 1.6;
      if (profundidade < 5) continue;
      const raio = livreIni + profundidade / 2 + hash(s, 420 + c) * (livreFim - livreIni - profundidade);
      const angulo = hash(s, 450 + c) * VOLTA;
      if (casaNaObra(guindastes, guindasteAcima, ocupados, angulo, raio, largura)) continue;
      const sobrepoe = lista.some(
        (o) => distanciaAngular(o.angulo, angulo) * Math.min(o.raio, raio) < (o.largura + largura) / 2 + 2.5,
      );
      if (sobrepoe) continue;
      lista.push({ indice: c, angulo, raio, largura, profundidade, altura });
    }
  }
  cacheCasas.set(idx, lista);
  return lista;
}

const cacheGuindastes = new Map();

/** Layout fixo do guindaste montado na borda do terraço `idx` (ou null). */
export function infoGuindaste(idx) {
  if (cacheGuindastes.has(idx)) return cacheGuindastes.get(idx);
  if (cacheGuindastes.size > 600) cacheGuindastes.clear();
  const info = calcularGuindaste(idx);
  cacheGuindastes.set(idx, info);
  return info;
}

/** Tipos de peça do nível montados por `pecasDoNivel`. */
export const PECA = {
  PAREDE: 0,
  CINTA: 1,
  ARCO_BAIXO: 2,
  ARCO_ALTO: 3,
  PILAR: 4,
  CACHORRO: 5,
  LAJE: 6,
  PARAPEITO: 7,
  GUARDA_FURO: 8,
  GUARITA: 9,
  POSTE_ANDAIME: 10,
  TABUA_ANDAIME: 11,
};

/** Peças cuja geometria tem a base em y = 0 (as demais são centradas na origem). */
export const PECA_COM_BASE = [true, false, true, true, false, false, false, false, true, true, true, false];

/** Peças sólidas para quem anda: paredes e pilares do LOD1 ficam de fora porque o LOD0 os substitui de perto. */
export const PECA_SOLIDA = [false, false, false, false, false, true, true, true, true, true, true, true];

/**
 * Monta as peças do nível `idx` chamando
 * `emitir(tipo, n, angulo, raio, y, sx, sy, sz, rotX, aceso)` para cada uma:
 * caixa (ou cilindro, arco) de escala (sx, sy, sz) em (raio·sen, y, raio·cos),
 * girada `angulo` em torno de y e `rotX` em torno de x. `n` é o índice da
 * peça dentro do tipo e `aceso` diz se o vão tem luz. Com `detalhado`, a
 * fachada fica a cargo do LOD0 (sem parede, cinta, arcos e pilares).
 * É a única fonte das peças: o render grava matrizes e a colisão cria caixas.
 */
export function pecasDoNivel(idx, detalhado, emitir) {
  const r = raioNivel(idx);
  const rProx = raioNivel(idx + 1);
  const rOut = raioLajeExterno(idx);
  const y0 = idx * ALTURA_NIVEL;
  const alturaParede = ALTURA_NIVEL - ESPESSURA_LAJE;
  const yTerraco = y0 + ALTURA_NIVEL;
  const furos = furosNoTerraco(idx);

  if (!detalhado) {
    emitir(PECA.PAREDE, 0, rotacaoTexturaNivel(idx), 0, y0, r, alturaParede, r, 0, false);
    emitir(PECA.CINTA, 0, 0, 0, y0 + 9.5, r + 1.3, 0.8, r + 1.3, 0, false);
  }

  const { n, passo, giro: giroArcos } = baiasDoNivel(idx);
  const zonaDoPortao = zonaPortao(idx, r);
  const temBalanco = rOut > r + 2;
  for (let k = 0; k < n; k++) {
    const angPilar = giroArcos + k * passo;
    const angArco = angPilar + passo / 2;
    const portaoArco = distanciaAngular(angArco, ANGULO_PORTAO_BABEL) < zonaDoPortao;
    const portaoPilar = distanciaAngular(angPilar, ANGULO_PORTAO_BABEL) < zonaDoPortao;
    if (!detalhado && !portaoArco) {
      emitir(PECA.ARCO_BAIXO, k, angArco, r, y0 + 1.2, 4.6, 4.6, 1.0, 0, arcoBaixoAceso(idx, k));
      for (let j = 0; j < 2; j++) {
        emitir(PECA.ARCO_ALTO, k * 2 + j, angPilar + passo * (0.25 + j * 0.5), r, y0 + 10.4, 1.9, 2.8, 1.0, 0, janelaAltaAcesa(idx, k, j));
      }
    }
    if (!detalhado && !portaoPilar) {
      emitir(PECA.PILAR, k, angPilar, r + 0.45, y0 + 4.75, 1.8, 9.5, 1.4, 0, false);
    }
    const sobPoco = furos.some((f) => f.poco && distanciaAngular(angPilar, f.angulo) < f.meiaAng + 0.8 / f.raio);
    if (temBalanco && !sobPoco) {
      emitir(PECA.CACHORRO, k, angPilar, (r + rOut) / 2, y0 + alturaParede - 1.0, 1.2, 2.0, rOut - r, 0, false);
    }
  }

  const rIn = rProx - 1;
  const passoLaje = VOLTA / SEGMENTOS_LAJE;
  const yLaje = y0 + ALTURA_NIVEL - ESPESSURA_LAJE / 2;
  let extra = SEGMENTOS_LAJE * 2;
  const lajeExtra = (ang, raio, sx, sz) => {
    if (extra >= SEGMENTOS_LAJE * 2 + LAJES_EXTRAS) return;
    emitir(PECA.LAJE, extra++, ang, raio, yLaje, sx, ESPESSURA_LAJE, sz, 0, false);
  };
  for (let m = 0; m < SEGMENTOS_LAJE; m++) {
    const ang = m * passoLaje;
    const largura = rOut * passoLaje * 1.04;
    const furo = furos.find((f) => distanciaAngular(f.angulo, ang) < f.meiaAng + passoLaje / 2);
    if (!furo) {
      emitir(PECA.LAJE, m * 2, ang, (rIn + rOut) / 2, yLaje, largura, ESPESSURA_LAJE, rOut - rIn, 0, false);
    } else {
      const rA = Math.max(rIn, furo.raio - furo.meiaRaio);
      const rB = Math.min(rOut, furo.raio + furo.meiaRaio);
      if (rA - rIn > 0.05) emitir(PECA.LAJE, m * 2, ang, (rIn + rA) / 2, yLaje, rA * passoLaje * 1.04, ESPESSURA_LAJE, rA - rIn, 0, false);
      if (rOut - rB > 0.05) emitir(PECA.LAJE, m * 2 + 1, ang, (rB + rOut) / 2, yLaje, largura, ESPESSURA_LAJE, rOut - rB, 0, false);
      let delta = (furo.angulo - ang) % VOLTA;
      if (delta > Math.PI) delta -= VOLTA;
      if (delta < -Math.PI) delta += VOLTA;
      const meio = passoLaje / 2;
      const trechos = [
        [-meio, Math.min(meio, delta - furo.meiaAng)],
        [Math.max(-meio, delta + furo.meiaAng), meio],
      ];
      for (const [a, b] of trechos) {
        if (b - a < 1e-4) continue;
        lajeExtra(ang + (a + b) / 2, (rA + rB) / 2, (b - a) * rB, rB - rA);
      }
    }
    emitir(PECA.PARAPEITO, m, ang, rOut - 0.3, y0 + ALTURA_NIVEL + 0.6, largura, 1.2, 0.6, 0, false);
  }

  const contagem = { [PECA.GUARDA_FURO]: 0, [PECA.GUARITA]: 0 };
  const peca = (tipo, limite, ...args) => {
    if (contagem[tipo] >= limite) return;
    emitir(tipo, contagem[tipo]++, ...args);
  };
  for (const f of furos) {
    if (!f.poco) continue;
    const topo = f.poco.T === idx;
    const afastamento = f.meiaRaio + 0.22;
    const comprimento = 2 * (f.meiaRaio + 0.3);
    for (const lado of [-1, 1]) {
      peca(PECA.GUARDA_FURO, GUARDAS_FURO_MAX, f.angulo, f.raio + lado * afastamento, yTerraco, comprimento, 1.1, 0.16, 0, false);
      if (topo && lado === f.poco.lado) continue;
      peca(PECA.GUARDA_FURO, GUARDAS_FURO_MAX, f.angulo + (lado * afastamento) / f.raio, f.raio, yTerraco, 0.16, 1.1, comprimento, 0, false);
    }
  }

  for (const e of guaritasDoNivel(idx)) {
    const R = e.raioFuro;
    const a0 = e.theta + GUARITA.u0 * e.radPorMetro;
    const a1 = e.theta + GUARITA.u1 * e.radPorMetro;
    const meio = (a0 + a1) / 2;
    const comprimento = (a1 - a0) * R;
    const { meiaParede, espessura, meiaPorta, alturaPorta, altura } = GUARITA;
    const largura = 2 * meiaParede + espessura;
    for (const lado of [-1, 1]) {
      peca(PECA.GUARITA, PECAS_GUARITA_MAX, meio, R + lado * meiaParede, yTerraco, comprimento + espessura, altura, espessura, 0, false);
      const meiaUmbral = (meiaParede - meiaPorta) / 2;
      peca(PECA.GUARITA, PECAS_GUARITA_MAX, a0, R + lado * (meiaPorta + meiaUmbral), yTerraco, espessura, altura, meiaUmbral * 2, 0, false);
    }
    peca(PECA.GUARITA, PECAS_GUARITA_MAX, a1, R, yTerraco, espessura, altura, largura, 0, false);
    peca(PECA.GUARITA, PECAS_GUARITA_MAX, a0, R, yTerraco + alturaPorta, espessura, altura - alturaPorta, meiaPorta * 2, 0, false);
    peca(PECA.GUARITA, PECAS_GUARITA_MAX, meio, R, yTerraco + altura, comprimento + 0.8, 0.35, largura + 0.5, 0, false);
  }

  const andaime = infoAndaime(idx);
  if (andaime) {
    for (let p = 0; p < POSTES_ANDAIME; p++) {
      emitir(PECA.POSTE_ANDAIME, p, andaime.centro + (p - 3) * andaime.passo, andaime.raio, y0, 0.25, 12.6, 0.25, 0, false);
    }
    for (let nv = 0; nv < NIVEIS_ANDAIME; nv++) {
      for (let p = 0; p < POSTES_ANDAIME - 1; p++) {
        emitir(
          PECA.TABUA_ANDAIME, nv * (POSTES_ANDAIME - 1) + p,
          andaime.centro + (p - 2.5) * andaime.passo, andaime.raioTabua, y0 + 4.2 * (nv + 1),
          4.1, 0.25, 1.6, 0, false,
        );
      }
    }
  }
}
