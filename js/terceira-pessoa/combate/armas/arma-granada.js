import * as THREE from "three";
import { COM_ALVOS } from "../../fisica-personagem.js";
import { CONFIG_GRANADAS, criarGranadas } from "./granadas.js";

const CONFIG = {
  velocidade: 21,
  recarga: 0.42,
  bufferTiro: 0.9,
  tiroQuadril: 1.2,
  explosao: { raio: 2.6, cor: 0x9dff5a },
  cor: 0x7dff6a,
  /** Prévia do arco: pontos, passo de tempo entre eles (s) e raio da varredura. */
  arco: { pontos: 28, passo: 0.06, raio: 0.04 },
};

const CIMA = new THREE.Vector3(0, 1, 0);

/**
 * Ângulo de lançamento com velocidade fixa que acerta `alvo` partindo de `origem` (arco baixo).
 * Fora de alcance, sai a 45° na direção do alvo (o mais longe possível).
 * @returns {boolean} se o alvo está ao alcance
 */
export function resolverLancamento(origem, alvo, v, g, saida) {
  saida.subVectors(alvo, origem);
  const dy = saida.y;
  saida.y = 0;
  const dx = saida.length();
  if (dx < 1e-3) {
    saida.set(0, Math.sign(dy) || 1, 0);
    return true;
  }
  saida.divideScalar(dx);
  const v2 = v * v;
  const disc = v2 * v2 - g * (g * dx * dx + 2 * dy * v2);
  const alcancavel = disc >= 0;
  const theta = alcancavel ? Math.atan((v2 - Math.sqrt(disc)) / (g * dx)) : Math.PI / 4;
  saida.multiplyScalar(Math.cos(theta)).addScaledVector(CIMA, Math.sin(theta));
  return alcancavel;
}

/**
 * Arma 3 — lança-granadas adesivas. O tiro sai em arco até o ponto mirado (o braço ergue
 * para acompanhar), a granada gruda e segue o alvo; detonação remota com F / meio / B.
 * @param {import("./registro-armas.js").ServicosArma} s
 * @param {ReturnType<typeof import("../../../manequim-lowpoly/granada-braco.js").criarGranadaBraco>} morfo
 */
export function criarArmaGranada(s, morfo) {
  const granadas = criarGranadas({
    cena: s.cena,
    fisica: s.fisica,
    aoGrudar(ponto, normal, emAlvo) {
      s.audio.grudar();
      s.vfx.impacto(ponto, normal, CONFIG.cor, { escala: 0.35, faiscas: emAlvo ? 6 : 3, luz: 0 });
    },
    aoExplodir(ponto, normal) {
      s.explosoes.explodir(ponto, normal, { raio: CONFIG.explosao.raio, cor: CONFIG.explosao.cor, forca: 1.15 });
    },
    aoBipe(urgencia) {
      s.audio.bipeGranada(urgencia);
    },
  });

  const origemBoca = new THREE.Vector3();
  const dirLancamento = new THREE.Vector3();
  const pos = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const vel = new THREE.Vector3();
  let atirarAntes = false;
  let pendente = null;
  let lancar = false;
  let recarga = 0;
  let alcancavel = true;

  /* ---------- prévia do arco ---------- */
  const A = CONFIG.arco;
  const posArco = new Float32Array(A.pontos * 3);
  const geoArco = new THREE.BufferGeometry();
  geoArco.setAttribute("position", new THREE.BufferAttribute(posArco, 3).setUsage(THREE.DynamicDrawUsage));
  const matArco = new THREE.PointsMaterial({
    color: CONFIG.cor,
    size: 0.055,
    transparent: true,
    opacity: 0.75,
    depthWrite: false,
    toneMapped: false,
  });
  const arco = new THREE.Points(geoArco, matArco);
  arco.name = "arco-granada";
  arco.frustumCulled = false;
  arco.visible = false;
  s.cena.add(arco);
  const pArco = new THREE.Vector3();
  const vArco = new THREE.Vector3();
  const qArco = new THREE.Vector3();

  /** Simula o voo sem ímã até bater em algo, um ponto por passo. */
  function desenharArco() {
    pArco.copy(origemBoca);
    vArco.copy(dirLancamento).multiplyScalar(CONFIG.velocidade);
    let n = 0;
    for (; n < A.pontos; n += 1) {
      pArco.toArray(posArco, n * 3);
      vArco.y -= CONFIG_GRANADAS.gravidade * A.passo;
      qArco.copy(pArco).addScaledVector(vArco, A.passo);
      const hit = s.fisica.varrerEsfera(pArco, qArco, A.raio, COM_ALVOS);
      if (hit) {
        pArco.lerp(qArco, hit.fracao);
        n += 1;
        if (n < A.pontos) pArco.toArray(posArco, n * 3);
        n += 1;
        break;
      }
      pArco.copy(qArco);
    }
    geoArco.setDrawRange(0, Math.min(n, A.pontos));
    geoArco.attributes.position.needsUpdate = true;
  }

  function disparar(quadro) {
    morfo.boca.getWorldPosition(pos);
    resolverLancamento(pos, quadro.alvoCamera, CONFIG.velocidade, CONFIG_GRANADAS.gravidade, dir);
    vel.copy(dir).multiplyScalar(CONFIG.velocidade);
    const campo = s.alvos();
    const rastreada = quadro.colisorCamera && campo ? campo.parteDoColisor(quadro.colisorCamera) : null;
    granadas.lancar(pos, vel, rastreada);
    campo?.registrarTiro();
    morfo.dispararFlash();
    s.vfx.clarao(pos, dir, CONFIG.cor, { escala: 0.9, faiscas: 4, luz: 0.8 });
    s.fumaca.emitir(pos, { velocidade: vel.multiplyScalar(0.06), tamanho: [0.06, 0.35], vida: 0.7, alfa: 0.4, subida: 0.4 });
    s.audio.lancarGranada();
    s.coice(0.5, dir);
    s.reprodutor?.tocarUmaVez("disparo");
    recarga = CONFIG.recarga;
  }

  return {
    id: "granada",
    nome: "Granadas",
    cor: CONFIG.cor,
    morfo,
    /**
     * O braço aponta ao longo do arco de lançamento, não para o ponto mirado.
     * @param {THREE.Vector3} alvoCamera
     * @param {THREE.Vector3} saida
     */
    pontoMira(alvoCamera, saida) {
      morfo.boca.getWorldPosition(origemBoca);
      alcancavel = resolverLancamento(origemBoca, alvoCamera, CONFIG.velocidade, CONFIG_GRANADAS.gravidade, dirLancamento);
      return saida.copy(origemBoca).addScaledVector(dirLancamento, 10);
    },
    /** @param {import("./registro-armas.js").EntradaGatilho} e */
    gatilho(dt, e) {
      const apertou = e.atirar && !atirarAntes;
      atirarAntes = e.atirar;
      recarga = Math.max(0, recarga - dt);
      if (apertou) {
        pendente = { espera: 0 };
        e.manterArmado(CONFIG.tiroQuadril);
      }
      if (pendente) {
        pendente.espera += dt;
        if (e.armado && e.pronto && recarga <= 0) {
          lancar = true;
          pendente = null;
        } else if (pendente.espera > CONFIG.bufferTiro) {
          pendente = null;
        }
      }
    },
    /** @param {import("./registro-armas.js").QuadroArma} quadro */
    atualizar(dt, quadro) {
      if (lancar) {
        disparar(quadro);
        lancar = false;
      }
      granadas.atualizar(dt, s.alvos());
      morfo.definirMunicao(1 - granadas.ativas / CONFIG_GRANADAS.capacidade);
      arco.visible = quadro.selecionada && quadro.armado && quadro.mirando;
      if (arco.visible) {
        desenharArco();
        matArco.opacity = alcancavel ? 0.75 : 0.35;
      }
    },
    /** Detonação remota: funciona com qualquer arma na mão. */
    aoDetonar() {
      if (granadas.ativas === 0) return false;
      s.audio.acionarDetonador();
      granadas.detonarTodas();
      return true;
    },
    get ocupada() {
      return pendente !== null || lancar;
    },
    carregando: false,
    bocaCarga: null,
    hud() {
      const n = granadas.ativas;
      return {
        anel: 1 - n / CONFIG_GRANADAS.capacidade,
        cor: CONFIG.cor,
        pulsando: false,
        status: n > 0 ? `${n}/${CONFIG_GRANADAS.capacidade} no campo · F detona` : alcancavel ? "" : "fora de alcance",
      };
    },
    aoDesequipar() {
      pendente = null;
      lancar = false;
      arco.visible = false;
    },
    get depuracao() {
      return `granadas ${granadas.ativas}/${CONFIG_GRANADAS.capacidade} · alvo ${alcancavel ? "ao alcance" : "longe"}`;
    },
    granadas,
    limpar() {
      this.aoDesequipar();
      atirarAntes = false;
      granadas.limpar();
    },
    liberar() {
      s.cena.remove(arco);
      geoArco.dispose();
      matArco.dispose();
      granadas.liberar();
    },
  };
}
