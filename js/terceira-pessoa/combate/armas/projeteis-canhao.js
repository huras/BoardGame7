import * as THREE from "three";
import { COM_ALVOS } from "../../fisica-personagem.js";
import { NIVEIS } from "./gatilho-canhao.js";

/** Quantos projéteis de cada nível podem existir ao mesmo tempo. */
const CAPACIDADE = [24, 8, 6];
/** Halo em volta do núcleo (múltiplo do raio) e fração da vida em que o tiro encolhe e some. */
const HALO = 1.9;
const SUMIR = 0.12;
const FRENTE = new THREE.Vector3(0, 0, 1);

/**
 * Reforço: um tiro rápido que alcança o carregado cheio é absorvido por ele.
 * Cada reforço soma `poder` (até `maximo`), acelera, engorda o tiro e deixa ele atravessar
 * mais um alvo; a vida ganha um pouco para o alcance não encurtar.
 */
const REFORCO = { nivelFraco: 0, nivelForte: 2, maximo: 3, aceleracao: 1.35, crescimento: 0.22, vidaExtra: 0.5, folga: 0.12 };

/**
 * Projéteis do canhão com pool fixo por nível: um InstancedMesh para o núcleo e outro para o halo
 * translúcido, esticados na direção do voo. A colisão varre o trajeto do quadro com uma esfera
 * (sem atravessar paredes finas em alta velocidade) e enxerga os alvos. Nada é alocado por quadro.
 * @param {{
 *   cena: THREE.Scene,
 *   fisica: { varrerEsfera: Function },
 *   aoImpactar: (ponto: THREE.Vector3, normal: THREE.Vector3, nivel: number, colisor: object, direcao: THREE.Vector3, poder: number) => boolean,
 *   aoExpirar?: (nivel: number) => void,
 *   aoReforcar?: (ponto: THREE.Vector3, direcao: THREE.Vector3, poder: number) => void,
 *   filtro?: number,
 *   cores?: number[],
 *   aoVoar?: (anterior: THREE.Vector3, proximo: THREE.Vector3, nivel: number) => void,
 * }} opcoes
 *   aoImpactar: devolve true se o tiro atravessa (alvo atingido com poder sobrando)
 *   aoExpirar: o tiro acabou sem bater em nada
 *   filtro: grupos que a varredura enxerga (padrão: cenário e alvos, o tiro do jogador)
 *   cores: cor de cada nível no lugar da de NIVEIS (tiros inimigos)
 *   aoVoar: trecho percorrido no quadro por um tiro que não bateu (zunido ao passar perto)
 */
export function criarProjeteisCanhao({
  cena,
  fisica,
  aoImpactar,
  aoExpirar = () => {},
  aoReforcar = () => {},
  filtro = COM_ALVOS,
  cores = null,
  aoVoar = null,
}) {
  const geo = new THREE.IcosahedronGeometry(1, 2);
  const disposaveis = [geo];
  const grupo = new THREE.Group();
  grupo.name = "projeteis-canhao";
  cena.add(grupo);

  const pools = NIVEIS.map((nivel, i) => {
    const cor = new THREE.Color(cores?.[i] ?? nivel.cor);
    const matNucleo = new THREE.MeshBasicMaterial({ color: cor.clone().lerp(new THREE.Color(1, 1, 1), 0.65), toneMapped: false });
    const matHalo = new THREE.MeshBasicMaterial({
      color: cor,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      toneMapped: false,
    });
    disposaveis.push(matNucleo, matHalo);
    const cap = CAPACIDADE[i];
    const nucleo = new THREE.InstancedMesh(geo, matNucleo, cap);
    const halo = new THREE.InstancedMesh(geo, matHalo, cap);
    for (const m of [nucleo, halo]) {
      m.count = 0;
      m.frustumCulled = false;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      grupo.add(m);
    }
    halo.renderOrder = 2;
    return {
      indice: i,
      nivel,
      nucleo,
      halo,
      cap,
      n: 0,
      pos: new Float32Array(cap * 3),
      vel: new Float32Array(cap * 3),
      vida: new Float32Array(cap),
      poder: new Float32Array(cap),
      /** Colisor do último alvo atravessado (ignorado na varredura seguinte). */
      ignorar: new Array(cap).fill(null),
    };
  });

  const anterior = new THREE.Vector3();
  const proximo = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const ponto = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const relPos = new THREE.Vector3();
  const relVel = new THREE.Vector3();
  const matriz = new THREE.Matrix4();
  const rot = new THREE.Quaternion();
  const escala = new THREE.Vector3();

  const raioDe = (p, i) => p.nivel.raio * (1 + REFORCO.crescimento * p.poder[i]);

  /**
   * @param {number} nivel índice em NIVEIS
   * @param {THREE.Vector3} origem boca do canhão
   * @param {THREE.Vector3} direcao unitária
   * @returns {boolean} se havia lugar no pool
   */
  function disparar(nivel, origem, direcao) {
    const p = pools[nivel];
    if (p.n >= p.cap) return false;
    const i = p.n;
    p.n += 1;
    const v = p.nivel.velocidade;
    p.pos.set([origem.x, origem.y, origem.z], i * 3);
    p.vel.set([direcao.x * v, direcao.y * v, direcao.z * v], i * 3);
    p.vida[i] = p.nivel.vida;
    p.poder[i] = 0;
    p.ignorar[i] = null;
    return true;
  }

  /** Tira o projétil `i` trocando com o último ativo (pool compacto). */
  function remover(p, i) {
    const u = p.n - 1;
    if (i !== u) {
      p.pos.copyWithin(i * 3, u * 3, u * 3 + 3);
      p.vel.copyWithin(i * 3, u * 3, u * 3 + 3);
      p.vida[i] = p.vida[u];
      p.poder[i] = p.poder[u];
      p.ignorar[i] = p.ignorar[u];
    }
    p.ignorar[u] = null;
    p.n = u;
  }

  /**
   * Menor distância entre dois tiros dentro do quadro (movimento relativo linear),
   * para o rápido não pular por cima do carregado entre dois quadros.
   */
  function aproximacao(pa, i, pb, j, dt) {
    relPos.fromArray(pa.pos, i * 3).sub(anterior.fromArray(pb.pos, j * 3));
    relVel.fromArray(pa.vel, i * 3).sub(anterior.fromArray(pb.vel, j * 3));
    const v2 = relVel.lengthSq();
    const t = v2 > 1e-8 ? THREE.MathUtils.clamp(-relPos.dot(relVel) / v2, 0, dt) : 0;
    return relPos.addScaledVector(relVel, t).length();
  }

  function reforcar(dt) {
    const fracos = pools[REFORCO.nivelFraco];
    const fortes = pools[REFORCO.nivelForte];
    if (fracos.n === 0 || fortes.n === 0) return;
    for (let i = fracos.n - 1; i >= 0; i -= 1) {
      for (let j = 0; j < fortes.n; j += 1) {
        if (fortes.poder[j] >= REFORCO.maximo) continue;
        const alcance = raioDe(fortes, j) + fracos.nivel.raio + REFORCO.folga;
        if (aproximacao(fracos, i, fortes, j, dt) > alcance) continue;

        const k = j * 3;
        fortes.poder[j] += 1;
        fortes.vida[j] += REFORCO.vidaExtra;
        for (let e = 0; e < 3; e += 1) fortes.vel[k + e] *= REFORCO.aceleracao;
        ponto.fromArray(fortes.pos, k);
        dir.fromArray(fortes.vel, k).normalize();
        aoReforcar(ponto, dir, fortes.poder[j]);
        remover(fracos, i);
        break;
      }
    }
  }

  /** @returns {boolean} o tiro acabou (bateu e não atravessou) */
  function colidir(p, i, dt) {
    const k = i * 3;
    anterior.fromArray(p.pos, k);
    dir.fromArray(p.vel, k);
    proximo.copy(anterior).addScaledVector(dir, dt);
    const hit = fisica.varrerEsfera(anterior, proximo, raioDe(p, i) * 0.5, filtro, p.ignorar[i]);
    if (!hit) {
      aoVoar?.(anterior, proximo, p.indice);
      proximo.toArray(p.pos, k);
      return false;
    }
    ponto.lerpVectors(anterior, proximo, hit.fracao);
    dir.normalize();
    normal.set(hit.normal.x, hit.normal.y, hit.normal.z);
    // Já encostado no início do trajeto a normal vem nula: usa o contrário do voo.
    if (normal.lengthSq() < 1e-6) normal.copy(dir).negate();
    else normal.normalize();
    const colisor = hit.colisor;
    const atravessa = aoImpactar(ponto, normal, p.indice, colisor, dir, p.poder[i]);
    if (!atravessa) return true;
    // Atravessou: gasta um reforço e segue do outro lado, ignorando esse alvo.
    p.poder[i] = Math.max(0, p.poder[i] - 1);
    p.ignorar[i] = colisor;
    proximo.toArray(p.pos, k);
    return false;
  }

  function desenhar(p) {
    for (let i = 0; i < p.n; i += 1) {
      const k = i * 3;
      const r = raioDe(p, i);
      dir.fromArray(p.vel, k).normalize();
      rot.setFromUnitVectors(FRENTE, dir);
      const sumir = Math.min(1, p.vida[i] / SUMIR);
      escala.set(r, r, r * p.nivel.alongamento * (1 + p.poder[i] * 0.3)).multiplyScalar(sumir);
      ponto.fromArray(p.pos, k);
      matriz.compose(ponto, rot, escala);
      p.nucleo.setMatrixAt(i, matriz);
      escala.multiplyScalar(HALO * (1 + p.poder[i] * 0.12));
      escala.z *= 0.8;
      matriz.compose(ponto, rot, escala);
      p.halo.setMatrixAt(i, matriz);
    }
    p.nucleo.count = p.n;
    p.halo.count = p.n;
    p.nucleo.instanceMatrix.needsUpdate = true;
    p.halo.instanceMatrix.needsUpdate = true;
  }

  function atualizar(dt) {
    reforcar(dt);
    for (const p of pools) {
      for (let i = p.n - 1; i >= 0; i -= 1) {
        p.vida[i] -= dt;
        if (p.vida[i] <= 0) {
          aoExpirar(p.indice);
          remover(p, i);
        } else if (colidir(p, i, dt)) {
          remover(p, i);
        }
      }
      desenhar(p);
    }
  }

  return {
    disparar,
    atualizar,
    /** Projéteis do nível ainda voando. */
    ativos(nivel) {
      return pools[nivel].n;
    },
    get total() {
      return pools.reduce((s, p) => s + p.n, 0);
    },
    /** Maior poder entre os carregados em voo (depuração e testes). */
    get poderMaximo() {
      const p = pools[REFORCO.nivelForte];
      let maior = 0;
      for (let i = 0; i < p.n; i += 1) maior = Math.max(maior, p.poder[i]);
      return maior;
    },
    limpar() {
      for (const p of pools) {
        p.n = 0;
        p.ignorar.fill(null);
        desenhar(p);
      }
    },
    liberar() {
      cena.remove(grupo);
      for (const p of pools) {
        p.nucleo.dispose();
        p.halo.dispose();
      }
      for (const d of disposaveis) d.dispose();
    },
  };
}
