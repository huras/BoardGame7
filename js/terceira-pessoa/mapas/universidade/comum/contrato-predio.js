/**
 * Contrato dos prédios da universidade. Cada prédio é montado em coordenadas locais por uma
 * função `montar({ fisica, origem, giro, recursos })` e devolve um `Predio`. Céu, sol global e
 * paisagem ficam com quem hospeda o prédio (o mapa avulso ou o campus).
 */

/**
 * @typedef {{ min: [number, number, number], max: [number, number, number] }} Caixa
 */

/**
 * @typedef {{
 *   id: string,
 *   nome: string,
 *   posicao: { x: number, y: number, z: number },
 *   rumo: number,
 *   largura: number,
 *   altura: number,
 *   nivel: "terreo" | "superior",
 *   porta: PortaPredio,
 * }} ConexaoPredio
 *   Ponto no limiar externo de uma entrada, em coordenadas do mundo. `rumo` aponta para fora.
 */

/**
 * @typedef {{
 *   id: string,
 *   readonly aberta: boolean,
 *   readonly abertura: number,
 *   abrir: (imediato?: boolean) => void,
 *   fechar: (imediato?: boolean) => void,
 *   atualizar: (dt: number) => void,
 * }} PortaPredio
 */

/**
 * @typedef {{
 *   id: string,
 *   nome: string,
 *   posicionamento: ReturnType<typeof import("./posicionamento.js").criarPosicionamento>,
 *   grupo: import("three").Group,
 *   colisores: unknown[],
 *   limites: Caixa,
 *   interior: { local: Caixa, mundo: Caixa, contem: (p: {x:number,y:number,z:number}) => boolean },
 *   conexoes: ConexaoPredio[],
 *   conexao: (id: string) => ConexaoPredio | null,
 *   planta: import("../../../cenario.js").PlantaMinimapa,
 *   pontos: Record<string, { posicao: {x:number,y:number,z:number}, rumo: number }>,
 *   permiteBorda: (labio: {x:number,y:number,z:number}) => boolean,
 *   superficieEm: (p: {x:number,y:number,z:number}) => "madeira" | "concreto" | null,
 *   capturarSonda: (renderer: import("three").WebGLRenderer, cena: import("three").Scene) => import("three").Texture | null,
 *   atualizar: (dt: number, quadro: { camera?: import("three").Camera, foco: {x:number,y:number,z:number} }) => void,
 *   definirDepuracao: (ligada: boolean) => void,
 *   liberar: () => void,
 * }} Predio
 *   limites: caixa externa no mundo · interior: volume interno · planta: salas e portas no mundo
 */

const CAMPOS = ["id", "nome", "posicionamento", "grupo", "colisores", "limites", "interior", "conexoes", "conexao", "planta", "pontos", "permiteBorda", "superficieEm", "capturarSonda", "atualizar", "definirDepuracao", "liberar"];

/** Confere se o objeto cumpre o contrato e o devolve. */
export function validarPredio(predio) {
  const faltam = CAMPOS.filter((c) => predio[c] === undefined);
  if (faltam.length) throw new Error(`Prédio "${predio.id}" sem: ${faltam.join(", ")}`);
  return predio;
}

export const dentroDaCaixa = ({ min, max }, p, folga = 0) =>
  p.x >= min[0] - folga && p.x <= max[0] + folga && p.y >= min[1] - folga && p.y <= max[1] + folga && p.z >= min[2] - folga && p.z <= max[2] + folga;

/** Volume interno consultável no mundo. */
export function criarInterior(posicionamento, local) {
  const tmp = { x: 0, y: 0, z: 0 };
  return {
    local,
    mundo: posicionamento.envolver(local),
    contem: (p, folga = 0) => dentroDaCaixa(local, posicionamento.paraLocal(p, tmp), folga),
  };
}

/** Leva uma conexão descrita no espaço local para o mundo. */
export function criarConexao(posicionamento, { id, nome, posicao, rumo, largura, altura, nivel = "terreo" }, porta) {
  return { id, nome, posicao: posicionamento.paraMundo(posicao), rumo: posicionamento.rumoParaMundo(rumo), largura, altura, nivel, porta };
}

/**
 * Leva a planta local (salas e portas no formato do minimapa) para o mundo. Com giro fora dos
 * eixos, as salas ganham contorno e as portas usam o eixo dominante.
 */
export function plantaNoMundo(posicionamento, { salas, portas = [], salaEm, ...resto }) {
  const tmp = { x: 0, y: 0, z: 0 };
  const salasMundo = salas.map((s) => {
    const contorno = s.contorno
      ? s.contorno.map(([x, z]) => {
          const p = posicionamento.paraMundo([x, 0, z]);
          return [p.x, p.z];
        })
      : posicionamento.contorno(s.x, s.z);
    const xs = contorno.map((p) => p[0]);
    const zs = contorno.map((p) => p[1]);
    const sala = { ...s, x: [Math.min(...xs), Math.max(...xs)], z: [Math.min(...zs), Math.max(...zs)] };
    if (s.contorno || !posicionamento.alinhado) sala.contorno = contorno;
    return sala;
  });
  const portasMundo = portas.map((d) => {
    const ponto = (f) => posicionamento.paraMundo(d.eixo === "x" ? [d.plano, 0, f] : [f, 0, d.plano]);
    const a = ponto(d.faixa[0]);
    const b = ponto(d.faixa[1]);
    const eixo = Math.abs(b.z - a.z) > Math.abs(b.x - a.x) ? "x" : "z";
    const outro = eixo === "x" ? "z" : "x";
    return { ...d, eixo, plano: (a[eixo] + b[eixo]) / 2, faixa: [Math.min(a[outro], b[outro]), Math.max(a[outro], b[outro])] };
  });
  return {
    ...resto,
    salas: salasMundo,
    portas: portasMundo,
    salaEm(x, z) {
      tmp.x = x;
      tmp.y = posicionamento.origem[1];
      tmp.z = z;
      posicionamento.paraLocal(tmp, tmp);
      return salaEm(tmp.x, tmp.z);
    },
  };
}
