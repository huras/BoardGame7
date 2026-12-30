import { criarExploracao } from "../minimapa/exploracao-minimapa.js";
import { LIMITES_RAIO, vizinhasDe } from "../minimapa/geometria-minimapa.js";

const SEM_MARCOS = [];
const MAX_INIMIGAS = 32;
/** Distância (m) em que a jogadora alcança o ponto marcado e ele some. */
const CHEGADA = 2.5;

/** Retângulo que envolve as salas. */
export function limitesDasSalas(salas) {
  const r = { x0: Infinity, z0: Infinity, x1: -Infinity, z1: -Infinity };
  for (const s of salas) {
    r.x0 = Math.min(r.x0, s.x[0]);
    r.z0 = Math.min(r.z0, s.z[0]);
    r.x1 = Math.max(r.x1, s.x[1]);
    r.z1 = Math.max(r.z1, s.z[1]);
  }
  return r;
}

/**
 * Estado do mapa dividido entre o minimapa e o mapa aberto: planta, névoa, pose da jogadora,
 * marcos, inimigas visíveis e o ponto marcado.
 */
export function criarEstadoMapa() {
  const inimigas = { lista: Array.from({ length: MAX_INIMIGAS }, () => ({ x: 0, z: 0, combate: false })), total: 0 };
  const pose = { x: 0, y: 0, z: 0, rumo: 0, fx: 0, fz: -1 };
  const estado = {
    planta: null,
    titulo: "",
    exploracao: null,
    salaPorId: new Map(),
    salaAtual: null,
    limites: null,
    pose,
    marcos: SEM_MARCOS,
    inimigas,
    alfinete: null,
    tempo: 0,
    ativo: false,
    temInimigas: false,
    definirPlanta(planta, titulo = "") {
      estado.planta = planta ?? null;
      estado.titulo = titulo;
      estado.salaPorId = new Map((planta?.salas ?? []).map((s) => [s.id, s]));
      estado.exploracao = planta ? criarExploracao(vizinhasDe(planta.portas)) : null;
      estado.limites = planta?.salas.length ? limitesDasSalas(planta.salas) : null;
      estado.salaAtual = null;
      estado.marcos = SEM_MARCOS;
      estado.alfinete = null;
      inimigas.total = 0;
    },
    /** @returns {boolean} se a jogadora entrou noutra sala */
    atualizar(dt, { camera, posicao, rumo, inimigas: lista, ativo }) {
      estado.ativo = ativo && !!estado.limites;
      if (!estado.ativo) return false;
      estado.tempo += dt;
      const e = camera.matrixWorld.elements;
      const n = Math.hypot(e[8], e[10]);
      // Câmera olhando reto para baixo: mantém a última frente.
      if (n > 1e-4) {
        pose.fx = -e[8] / n;
        pose.fz = -e[10] / n;
      }
      pose.x = posicao.x;
      pose.y = posicao.y ?? 0;
      pose.z = posicao.z;
      pose.rumo = rumo;
      const id = estado.planta.salaEm(pose.x, pose.z, pose.y);
      const mudou = id !== null && id !== estado.salaAtual;
      if (mudou) {
        estado.salaAtual = id;
        estado.exploracao.visitar(id);
      }
      estado.marcos = estado.planta.marcos?.() ?? SEM_MARCOS;
      estado.temInimigas = !!lista;
      coletarInimigas(lista);
      const a = estado.alfinete;
      if (a && Math.hypot(a.x - pose.x, a.z - pose.z) < CHEGADA) estado.alfinete = null;
      return mudou;
    },
    marcar(x, z) {
      estado.alfinete = x === null ? null : { x, z };
    },
  };

  /** Mesma regra do minimapa: em combate, ou acordadas na sala da jogadora, por perto. */
  function coletarInimigas(lista) {
    inimigas.total = 0;
    if (!lista) return;
    const r2 = LIMITES_RAIO.max ** 2;
    for (const ini of lista) {
      if (inimigas.total >= MAX_INIMIGAS) break;
      if (!ini.vivo) continue;
      const pos = ini.capsula.posicao;
      if ((pos.x - pose.x) ** 2 + (pos.z - pose.z) ** 2 > r2) continue;
      const combate = !!ini.emCombate;
      if (!combate && (ini.adormecida || estado.planta.salaEm(pos.x, pos.z, pos.y) !== estado.salaAtual)) continue;
      const alvo = inimigas.lista[inimigas.total++];
      alvo.x = pos.x;
      alvo.z = pos.z;
      alvo.combate = combate;
    }
  }

  return estado;
}

/** Salas que o mapa aberto enquadra. */
export function salasReveladas(estado) {
  return estado.planta.salas.filter((s) => estado.exploracao.reveladas.has(s.id));
}

/** Área de abertura: as salas conhecidas, sem aproximar tanto numa sala pequena que se perca a escala. */
export function areaDeAbertura(estado) {
  const l = estado.limites;
  const salas = salasReveladas(estado);
  if (!salas.length || salas.length === estado.planta.salas.length) return l;
  const r = limitesDasSalas(salas);
  const tx = l.x1 - l.x0;
  const tz = l.z1 - l.z0;
  const cx = (r.x0 + r.x1) / 2;
  const cz = (r.z0 + r.z1) / 2;
  const mx = Math.max(r.x1 - r.x0, Math.min(tx, 24, Math.max(tx, tz) * 0.3)) / 2;
  const mz = Math.max(r.z1 - r.z0, Math.min(tz, 24, Math.max(tx, tz) * 0.3)) / 2;
  return { x0: cx - mx, x1: cx + mx, z0: cz - mz, z1: cz + mz };
}
