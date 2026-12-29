import { posicaoDaCasa, vizinhasDaCasa } from "./grade-deslocada.js";
import { criarRuido, sementeComSal } from "./ruido.js";

/** Proporções e escalas da geração. Os percentuais valem para qualquer semente. */
export const PARAMETROS_GERACAO = Object.freeze({
  proporcaoAgua: 0.35,
  proporcaoMontanha: 0.08,
  proporcaoColina: 0.1,
  proporcaoLagosExtras: 0.02,
  // Quantas "ondas" de continente cabem na largura do mapa
  escalaContinentes: 5,
  distanciaMinimaLagoDoMar: 3,
  // Água isolada maior que essa fração do mapa continua sendo mar (mar interior)
  fracaoMaximaDeLago: 0.03,
});

const SAL = Object.freeze({
  altitude: 1,
  umidade: 2,
  temperatura: 3,
  lagos: 4,
  cristas: 5,
});

const TERRA = 0;
const MAR = 1;
const LAGO = 2;

function passoSuave(a, b, x) {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/** Valor que deixa `fracao` das posições do vetor abaixo dele (percentil por ordenação). */
function limiarPorFracao(valores, fracao) {
  const ordenados = Float32Array.from(valores).sort();
  const posicao = Math.min(ordenados.length - 1, Math.max(0, Math.floor(ordenados.length * fracao)));
  return ordenados[posicao];
}

/** Distância (em casas, pelas 6 vizinhas) até a fonte mais próxima; -1 se inalcançável. */
function distanciaAteFontes(vizinhas, ehFonte) {
  const distancia = new Int16Array(vizinhas.length).fill(-1);
  const fila = new Int32Array(vizinhas.length);
  let inicio = 0;
  let fim = 0;
  for (let i = 0; i < vizinhas.length; i += 1) {
    if (ehFonte(i)) {
      distancia[i] = 0;
      fila[fim] = i;
      fim += 1;
    }
  }
  while (inicio < fim) {
    const atual = fila[inicio];
    inicio += 1;
    for (const vizinha of vizinhas[atual]) {
      if (distancia[vizinha] !== -1) continue;
      distancia[vizinha] = distancia[atual] + 1;
      fila[fim] = vizinha;
      fim += 1;
    }
  }
  return distancia;
}

/** Marca cada casa de água como mar ou lago, conforme a componente conexa a que pertence. */
function classificarAgua(grade, vizinhas, agua, fracaoMaximaDeLago) {
  const tipo = new Uint8Array(grade.total);
  const visitada = new Uint8Array(grade.total);
  const fila = new Int32Array(grade.total);

  for (let origem = 0; origem < grade.total; origem += 1) {
    if (!agua[origem] || visitada[origem]) continue;

    let inicio = 0;
    let fim = 0;
    fila[fim] = origem;
    fim += 1;
    visitada[origem] = 1;
    let tocaBorda = false;

    while (inicio < fim) {
      const atual = fila[inicio];
      inicio += 1;
      const { linha, coluna } = posicaoDaCasa(grade, atual);
      if (
        linha === 0 ||
        coluna === 0 ||
        linha === grade.altura - 1 ||
        coluna === grade.largura - 1
      ) {
        tocaBorda = true;
      }
      for (const vizinha of vizinhas[atual]) {
        if (!agua[vizinha] || visitada[vizinha]) continue;
        visitada[vizinha] = 1;
        fila[fim] = vizinha;
        fim += 1;
      }
    }

    const ehMar = tocaBorda || fim > grade.total * fracaoMaximaDeLago;
    for (let k = 0; k < fim; k += 1) tipo[fila[k]] = ehMar ? MAR : LAGO;
  }
  return tipo;
}

/**
 * Gera o mapa de biomas. Função pura: a mesma grade e semente dão sempre o mesmo mapa.
 * Retorna `biomaPorCasa` (ids de bioma) e os campos intermediários, úteis para depurar.
 */
export function gerarMapa(grade, semente, opcoes = {}) {
  const p = { ...PARAMETROS_GERACAO, ...opcoes };
  const { largura, altura, total } = grade;

  const ruidoAltitude = criarRuido(sementeComSal(semente, SAL.altitude));
  const ruidoUmidade = criarRuido(sementeComSal(semente, SAL.umidade));
  const ruidoTemperatura = criarRuido(sementeComSal(semente, SAL.temperatura));
  const ruidoLagos = criarRuido(sementeComSal(semente, SAL.lagos));
  const ruidoCristas = criarRuido(sementeComSal(semente, SAL.cristas));

  // Vizinhanças calculadas uma vez e reaproveitadas por todas as etapas
  const vizinhas = Array.from({ length: total }, (_, i) => vizinhasDaCasa(grade, i));

  const altitude = new Float32Array(total);
  const pontuacaoMontanha = new Float32Array(total);
  const latitude = new Float32Array(total);
  const coordenadas = new Float32Array(total * 2);

  for (let i = 0; i < total; i += 1) {
    const { linha, coluna } = posicaoDaCasa(grade, i);
    const x = (coluna + (linha % 2 === 1 ? 0.5 : 0)) / largura;
    const z = linha / altura;
    coordenadas[i * 2] = x;
    coordenadas[i * 2 + 1] = z;

    const nx = x * 2 - 1;
    const nz = z * 2 - 1;
    latitude[i] = Math.abs(nz);

    // A máscara afunda as bordas para o mapa sempre ficar cercado de mar
    const queda = passoSuave(0.55, 1.1, Math.hypot(nx, nz * 0.85));
    const base = ruidoAltitude.fractal(x * p.escalaContinentes, z * p.escalaContinentes, 5);
    const ehBorda =
      linha === 0 || coluna === 0 || linha === altura - 1 || coluna === largura - 1;
    altitude[i] = ehBorda ? -1 : (base - 0.5) * 2 - queda * 0.4;

    const cristas = 1 - Math.abs(2 * ruidoCristas.fractal(x * 6, z * 6, 3) - 1);
    pontuacaoMontanha[i] = altitude[i] * 0.55 + cristas * 0.45;
  }

  // Nível do mar por percentil: a proporção de água é a mesma em qualquer semente
  const nivelMar = limiarPorFracao(altitude, p.proporcaoAgua);
  const agua = new Uint8Array(total);
  for (let i = 0; i < total; i += 1) agua[i] = altitude[i] <= nivelMar ? 1 : 0;

  const tipoAgua = classificarAgua(grade, vizinhas, agua, p.fracaoMaximaDeLago);

  // Lagos extras: terras baixas longe do mar, escolhidas pelo ruído de lagos
  const distanciaMar = distanciaAteFontes(vizinhas, (i) => tipoAgua[i] === MAR);
  const candidatosLago = [];
  for (let i = 0; i < total; i += 1) {
    if (tipoAgua[i] !== TERRA || agua[i]) continue;
    if (distanciaMar[i] !== -1 && distanciaMar[i] < p.distanciaMinimaLagoDoMar) continue;
    const forca = ruidoLagos.fractal(coordenadas[i * 2] * 11, coordenadas[i * 2 + 1] * 11, 2);
    candidatosLago.push({ i, forca });
  }
  candidatosLago.sort((a, b) => b.forca - a.forca);
  const quantidadeLagos = Math.max(2, Math.round(total * p.proporcaoLagosExtras));
  for (const { i } of candidatosLago.slice(0, quantidadeLagos)) tipoAgua[i] = LAGO;

  // Montanhas e colinas: faixas do topo da pontuação entre as casas de terra
  const terra = [];
  for (let i = 0; i < total; i += 1) if (tipoAgua[i] === TERRA) terra.push(i);
  terra.sort((a, b) => pontuacaoMontanha[b] - pontuacaoMontanha[a]);
  const quantidadeMontanhas = Math.round(terra.length * p.proporcaoMontanha);
  const quantidadeColinas = Math.round(terra.length * p.proporcaoColina);
  const ehMontanha = new Uint8Array(total);
  const ehColina = new Uint8Array(total);
  terra.forEach((casa, posicao) => {
    if (posicao < quantidadeMontanhas) ehMontanha[casa] = 1;
    else if (posicao < quantidadeMontanhas + quantidadeColinas) ehColina[casa] = 1;
  });

  const distanciaAgua = distanciaAteFontes(vizinhas, (i) => tipoAgua[i] !== TERRA);

  const temperatura = new Float32Array(total);
  const umidade = new Float32Array(total);
  for (let i = 0; i < total; i += 1) {
    const x = coordenadas[i * 2];
    const z = coordenadas[i * 2 + 1];
    const ruidoT = ruidoTemperatura.fractal(x * 3, z * 3, 3) - 0.5;
    const elevacao = Math.max(0, altitude[i] - nivelMar);
    temperatura[i] = Math.min(
      1,
      Math.max(0, 1 - latitude[i] ** 1.4 * 0.95 + ruidoT * 0.3 - elevacao * 0.25)
    );

    const proximidade =
      distanciaAgua[i] <= 0 ? 1 : 1 - Math.min(distanciaAgua[i] - 1, 6) / 6;
    const ruidoU = Math.min(
      1,
      Math.max(0, (ruidoUmidade.fractal(x * 4, z * 4, 3) - 0.5) * 1.9 + 0.5)
    );
    umidade[i] = ruidoU * 0.7 + proximidade * 0.3;
  }

  const biomaPorCasa = new Array(total);
  for (let i = 0; i < total; i += 1) {
    if (tipoAgua[i] === MAR) {
      biomaPorCasa[i] = "mar";
    } else if (tipoAgua[i] === LAGO) {
      biomaPorCasa[i] = "lago";
    } else if (ehMontanha[i]) {
      biomaPorCasa[i] = "montanha";
    } else if (vizinhas[i].some((vizinha) => tipoAgua[vizinha] === MAR)) {
      biomaPorCasa[i] = "costa";
    } else if (ehColina[i]) {
      biomaPorCasa[i] = "colina";
    } else {
      biomaPorCasa[i] = biomaDeTerra(temperatura[i], umidade[i], altitude[i] - nivelMar);
    }
  }

  return { biomaPorCasa, altitude, temperatura, umidade, nivelMar };
}

/** Escolhe o bioma de uma casa de terra comum pela temperatura, umidade e baixada. */
function biomaDeTerra(temperatura, umidade, alturaSobreMar) {
  if (temperatura < 0.24) return "neve";
  if (temperatura < 0.38) return "tundra";
  if (umidade > 0.7 && alturaSobreMar < 0.08 && temperatura > 0.4) return "pantano";
  if (temperatura >= 0.66) {
    if (umidade < 0.33) return "deserto";
    if (umidade < 0.58) return "savana";
    return "selva";
  }
  return umidade < 0.5 ? "planicie" : "floresta";
}

/** Contagem de casas por bioma (para legenda e testes). */
export function contarBiomas(biomaPorCasa) {
  const contagem = new Map();
  for (const id of biomaPorCasa) contagem.set(id, (contagem.get(id) ?? 0) + 1);
  return contagem;
}
