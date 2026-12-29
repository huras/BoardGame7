import RAPIER from "@dimforge/rapier3d-compat";

/**
 * Mundo de colisão da torre (Rapier). Só há colisores estáticos (cenário)
 * e cápsulas cinemáticas (personagens); não há corpos dinâmicos, então o
 * `step` serve apenas para atualizar a estrutura de consultas depois que
 * colisores são criados, removidos ou movidos.
 */

const BIT = { CENARIO: 0x0001, PERSONAGEM: 0x0002 };
const grupos = (membro, filtro) => ((membro & 0xffff) << 16) | (filtro & 0xffff);

/** Cenário colide com tudo. */
const GRUPOS_CENARIO = grupos(BIT.CENARIO, 0xffff);
/** Cápsulas de personagem não geram pares de contato: só servem de forma para o controlador. */
const GRUPOS_PERSONAGEM = grupos(BIT.PERSONAGEM, 0);
/** Filtro de consultas que enxergam apenas o cenário. */
export const SO_CENARIO = grupos(0xffff, BIT.CENARIO);

const ROTACAO_NULA = { x: 0, y: 0, z: 0, w: 1 };

let mundo = null;
let pendente = false;
let versao = 0;
let bola = null;
let raioBola = -1;
let raio = null;
const posicao = { x: 0, y: 0, z: 0 };
const velocidade = { x: 0, y: 0, z: 0 };

/** Carrega o WASM e cria o mundo; chame (e espere) uma vez antes de tudo. */
export async function iniciarFisica() {
  if (mundo) return;
  await RAPIER.init();
  mundo = new RAPIER.World({ x: 0, y: 0, z: 0 });
  raio = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 });
}

export function fisicaPronta() {
  return mundo !== null;
}

export function mundoFisico() {
  return mundo;
}

export { RAPIER };

/** Atualiza as consultas se algum colisor mudou desde a última vez. */
export function sincronizarFisica() {
  if (!pendente || !mundo) return;
  mundo.step();
  pendente = false;
}

function registrar(desc) {
  pendente = true;
  versao++;
  return mundo.createCollider(desc);
}

/** Muda sempre que um colisor do cenário é criado ou removido. */
export function versaoColisores() {
  return versao;
}

/** Caixa sólida com centro (cx, cy, cz), rotação `q` (quaternion) e meias medidas. */
export function criarCuboide(cx, cy, cz, q, hx, hy, hz) {
  const desc = RAPIER.ColliderDesc.cuboid(hx, hy, hz)
    .setTranslation(cx, cy, cz)
    .setRotation(q ?? ROTACAO_NULA)
    .setCollisionGroups(GRUPOS_CENARIO);
  return registrar(desc);
}

/** Cilindro sólido vertical com centro (cx, cy, cz). */
export function criarCilindro(cx, cy, cz, meiaAltura, raioCilindro) {
  const desc = RAPIER.ColliderDesc.cylinder(meiaAltura, raioCilindro)
    .setTranslation(cx, cy, cz)
    .setCollisionGroups(GRUPOS_CENARIO);
  return registrar(desc);
}

/** Malha de triângulos já no espaço do mundo. */
export function criarTrimesh(vertices, indices) {
  const desc = RAPIER.ColliderDesc.trimesh(vertices, indices).setCollisionGroups(GRUPOS_CENARIO);
  return registrar(desc);
}

/** Cápsula vertical de personagem com o centro em (x, y, z). */
export function criarCapsula(x, y, z, meiaAltura, raioCapsula) {
  const desc = RAPIER.ColliderDesc.capsule(meiaAltura, raioCapsula)
    .setTranslation(x, y, z)
    .setCollisionGroups(GRUPOS_PERSONAGEM);
  return registrar(desc);
}

export function moverColisor(colisor, x, y, z) {
  posicao.x = x;
  posicao.y = y;
  posicao.z = z;
  colisor.setTranslation(posicao);
  pendente = true;
}

/** Move e gira (quaternion `q`) um colisor que acompanha uma peça animada. */
export function moverColisorGirado(colisor, x, y, z, q) {
  posicao.x = x;
  posicao.y = y;
  posicao.z = z;
  colisor.setTranslation(posicao);
  colisor.setRotation(q);
  pendente = true;
}

export function removerColisor(colisor) {
  if (!colisor || !mundo) return;
  mundo.removeCollider(colisor, false);
  pendente = true;
  versao++;
}

/**
 * Primeira superfície do cenário abaixo de (x, yTopo, z), até `alcance`
 * metros; devolve a altura dela ou -Infinity.
 */
export function raioParaBaixo(x, yTopo, z, alcance) {
  sincronizarFisica();
  raio.origin.x = x;
  raio.origin.y = yTopo;
  raio.origin.z = z;
  raio.dir.x = 0;
  raio.dir.y = -1;
  raio.dir.z = 0;
  const hit = mundo.castRay(raio, alcance, true, undefined, SO_CENARIO);
  return hit ? yTopo - hit.timeOfImpact : -Infinity;
}

/** Verdadeiro se o segmento de `a` a `b` atravessa alguma superfície do cenário. */
export function segmentoCruza(ax, ay, az, bx, by, bz) {
  sincronizarFisica();
  const dx = bx - ax;
  const dy = by - ay;
  const dz = bz - az;
  const comprimento = Math.hypot(dx, dy, dz);
  if (comprimento < 1e-6) return false;
  raio.origin.x = ax;
  raio.origin.y = ay;
  raio.origin.z = az;
  raio.dir.x = dx / comprimento;
  raio.dir.y = dy / comprimento;
  raio.dir.z = dz / comprimento;
  return mundo.castRay(raio, comprimento, false, undefined, SO_CENARIO) !== null;
}

/** Verdadeiro se `forma` em (x, y, z) não encosta em nada do cenário. */
export function formaLivre(forma, x, y, z) {
  sincronizarFisica();
  posicao.x = x;
  posicao.y = y;
  posicao.z = z;
  return mundo.intersectionWithShape(posicao, ROTACAO_NULA, forma, undefined, SO_CENARIO) === null;
}

function bolaDeRaio(r) {
  if (r !== raioBola) {
    bola = new RAPIER.Ball(r);
    raioBola = r;
  }
  return bola;
}

/** Verdadeiro se uma esfera de raio `r` em (x, y, z) encosta no cenário. */
export function esferaEncosta(x, y, z, r) {
  return !formaLivre(bolaDeRaio(Math.max(0.01, r)), x, y, z);
}

/**
 * Lança uma esfera de raio `r` de `origem` até `destino` e devolve a fração
 * livre do caminho (1 = chegou sem encostar em nada). Se a esfera já começa
 * encostada (olhos junto da parede), o contato inicial é ignorado enquanto o
 * caminho se afasta dele.
 */
export function lancarEsfera(origem, destino, r) {
  sincronizarFisica();
  posicao.x = origem.x;
  posicao.y = origem.y;
  posicao.z = origem.z;
  velocidade.x = destino.x - origem.x;
  velocidade.y = destino.y - origem.y;
  velocidade.z = destino.z - origem.z;
  const hit = mundo.castShape(posicao, ROTACAO_NULA, velocidade, bolaDeRaio(r), 0, 1, false, undefined, SO_CENARIO);
  return hit ? hit.time_of_impact : 1;
}

/** Controlador de personagem cinemático com os filtros do cenário. */
export function criarControlador(offset) {
  return mundo.createCharacterController(offset);
}
