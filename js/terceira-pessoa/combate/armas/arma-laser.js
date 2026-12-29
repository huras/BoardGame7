import * as THREE from "three";
import { COM_ALVOS } from "../../fisica-personagem.js";
import { criarFeixesLaser } from "../efeitos/feixe-laser.js";

const CONFIG = {
  /** Tempo de carga até o disparo (s); soltar antes cancela. */
  carga: 1,
  /** Espera depois do disparo antes de poder carregar de novo (s). */
  recarga: 0.45,
  alcance: 120,
  /** Alvos atravessados por um feixe (blindagem para na hora). */
  perfurar: 5,
  /** Peso do tiro no campo (força e pontos), como o carregado cheio do canhão. */
  nivel: 2,
  poder: 1,
  quadril: 0.8,
  recuo: 0.85,
  tremor: 0.3,
  cor: 0xb46cff,
  /** Faíscas de cavar: intervalo (s) com carga zero e com carga cheia. */
  arranhar: [0.09, 0.03],
  /** Fumaça ionizada ao longo do feixe: uma baforada a cada tantos metros. */
  passoFumaca: 1.6,
};

/**
 * Arma 5 — laser de garras. Segurar carrega por 1 s com as garras cavando na frente do bico e
 * dispara sozinho no fim: feixe fino, instantâneo e brutal que atravessa alvos até bater no
 * cenário ou numa blindagem. Soltar antes da hora perde a carga.
 * @param {import("./registro-armas.js").ServicosArma} s
 * @param {ReturnType<typeof import("../../../manequim-lowpoly/laser-braco.js").criarLaserBraco>} morfo
 */
export function criarArmaLaser(s, morfo) {
  const feixes = criarFeixesLaser(s.cena);
  let carga = 0;
  let cargaVisual = 0;
  let carregando = false;
  let pendente = false;
  let recarga = 0;
  let arranhao = 0;
  let disparos = 0;
  let perfurados = 0;

  const pos = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const origem = new THREE.Vector3();
  const fim = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const tmp = new THREE.Vector3();
  const velFumaca = new THREE.Vector3();

  function cancelar() {
    if (carregando && carga > 0.15) s.audio.falhouLaser();
    carregando = false;
    carga = 0;
    s.audio.pararCargaLaser();
  }

  function disparar(quadro) {
    quadro.direcaoDaBoca(morfo.boca, pos, dir);
    const campo = s.alvos();
    campo?.registrarTiro();
    origem.copy(pos);
    let restante = CONFIG.alcance;
    let excluir = null;
    let acertos = 0;
    fim.copy(pos).addScaledVector(dir, restante);
    for (let i = 0; i <= CONFIG.perfurar; i += 1) {
      const hit = s.fisica.lancarRaio(origem, dir, restante, COM_ALVOS, excluir);
      if (!hit) {
        fim.copy(origem).addScaledVector(dir, restante);
        break;
      }
      fim.set(hit.ponto.x, hit.ponto.y, hit.ponto.z);
      normal.set(hit.normal.x, hit.normal.y, hit.normal.z);
      const parte = campo?.parteDoColisor(hit.colisor) ?? null;
      if (!parte) {
        // Cenário para o feixe; props destrutíveis ainda levam o dano.
        campo?.registrarImpacto(
          { colisor: hit.colisor, ponto: fim, normal, nivel: CONFIG.nivel, direcao: dir, poder: CONFIG.poder },
          { quebrarSeErrar: false },
        );
        s.vfx.impacto(fim, normal, CONFIG.cor, { escala: 1.7, faiscas: 16, luz: 2 });
        s.fumaca.emitir(fim, { velocidade: normal, tamanho: [0.08, 0.45], vida: 0.9, cor: 0x3a3340, alfa: 0.45, subida: 0.5 });
        break;
      }
      const resultado = campo.registrarImpacto(
        { colisor: hit.colisor, ponto: fim, normal, nivel: CONFIG.nivel, direcao: dir, poder: CONFIG.poder },
        { quebrarSeErrar: false, contarAcerto: acertos === 0 },
      );
      s.vfx.impacto(fim, normal, CONFIG.cor, { escala: 1.3, faiscas: 12, luz: 1.5 });
      if (resultado) {
        acertos += 1;
        s.marcarAcerto(resultado.tipo);
        if (resultado.tipo === "ricochete") break;
      }
      origem.copy(fim);
      restante -= hit.distancia;
      excluir = hit.colisor;
      if (restante <= 0.01) break;
    }
    if (acertos === 0) campo?.registrarErro();
    perfurados += Math.max(0, acertos - 1);
    disparos += 1;

    feixes.disparar(pos, fim, CONFIG.cor);
    soltarRastro();
    s.vfx.clarao(pos, dir, CONFIG.cor, { escala: 1.8, faiscas: 10, luz: 2.5 });
    morfo.disparar();
    s.audio.pararCargaLaser();
    s.audio.tiroFeixe();
    s.coice(CONFIG.recuo, dir);
    s.tremer(CONFIG.tremor);
    s.reprodutor?.tocarUmaVez("disparo-carregado");
  }

  /** Ar ionizado: fumaça fina e faíscas espalhadas pelo caminho do feixe. */
  function soltarRastro() {
    const comprimento = pos.distanceTo(fim);
    const passos = Math.min(40, Math.floor(comprimento / CONFIG.passoFumaca));
    for (let i = 1; i <= passos; i += 1) {
      tmp.copy(pos).lerp(fim, (i - Math.random() * 0.8) / (passos + 1));
      velFumaca.set(Math.random() - 0.5, Math.random() * 0.6, Math.random() - 0.5).multiplyScalar(0.4);
      s.fumaca.emitir(tmp, { velocidade: velFumaca, tamanho: [0.03, 0.16], vida: 0.55, cor: 0xd9c8ff, alfa: 0.22, subida: 0.3 });
      if (i % 3 === 0) s.vfx.faiscas(tmp, dir, 1.2, 1, CONFIG.cor, 0.5);
    }
  }

  /** Faíscas e estalos das garras cavando o ar na frente do bico. */
  function cavar(dt) {
    arranhao -= dt;
    if (arranhao > 0) return;
    arranhao = THREE.MathUtils.lerp(CONFIG.arranhar[0], CONFIG.arranhar[1], carga) * (0.6 + Math.random() * 0.8);
    const ponta = morfo.pontas[Math.floor(Math.random() * morfo.pontas.length)];
    ponta.getWorldPosition(tmp);
    morfo.boca.getWorldPosition(origem);
    normal.subVectors(tmp, origem).normalize();
    s.vfx.faiscas(tmp, normal, 0.9, 1 + Math.floor(carga * 2), CONFIG.cor, 0.3 + carga * 0.3);
    s.audio.arranharLaser(carga);
  }

  return {
    id: "laser",
    nome: "Laser",
    cor: CONFIG.cor,
    morfo,
    /** @param {import("./registro-armas.js").EntradaGatilho} e */
    gatilho(dt, e) {
      if (e.atirar) e.manterArmado(CONFIG.quadril);
      if (!carregando && !pendente && e.atirar && recarga <= 0) {
        carregando = true;
        carga = 0;
        arranhao = 0;
      }
      if (!carregando) return;
      if (!e.atirar) {
        cancelar();
        return;
      }
      if (e.armado) carga = Math.min(1, carga + dt / CONFIG.carga);
      if (carga >= 1 && e.pronto) {
        carregando = false;
        pendente = true;
      }
    },
    /** @param {import("./registro-armas.js").QuadroArma} quadro */
    atualizar(dt, quadro) {
      recarga = Math.max(0, recarga - dt);
      if (pendente) {
        pendente = false;
        disparar(quadro);
        carga = 0;
        cargaVisual = 0;
        recarga = CONFIG.recarga;
      }
      cargaVisual = carregando ? carga : Math.max(0, cargaVisual - dt * 5);
      morfo.definirCarga(quadro.selecionada ? cargaVisual : 0);
      if (quadro.selecionada) {
        s.vfx.definirCarga(cargaVisual * 0.8, CONFIG.cor, cargaVisual > 0.8);
        s.audio.definirCargaLaser(carregando ? carga : 0);
        if (carregando && quadro.armado) cavar(dt);
      }
      feixes.atualizar(dt);
    },
    get ocupada() {
      return carregando || pendente;
    },
    get carregando() {
      return carregando;
    },
    get bocaCarga() {
      return morfo.boca;
    },
    hud() {
      const esfriando = recarga > 0 && !carregando;
      return {
        anel: esfriando ? 1 - recarga / CONFIG.recarga : carga,
        cor: esfriando ? 0x6b5a80 : CONFIG.cor,
        pulsando: carga > 0.8,
        status: "",
      };
    },
    aoDesequipar() {
      cancelar();
      pendente = false;
      cargaVisual = 0;
      s.vfx.definirCarga(0, CONFIG.cor, false);
    },
    get depuracao() {
      return `carga ${(carga * 100).toFixed(0)}%${recarga > 0 ? ` · recarga ${recarga.toFixed(2)} s` : ""} · disparos ${disparos} · perfurados ${perfurados}`;
    },
    limpar() {
      carregando = false;
      pendente = false;
      carga = 0;
      cargaVisual = 0;
      recarga = 0;
      feixes.limpar();
      s.audio.pararCargaLaser();
    },
    liberar() {
      s.audio.pararCargaLaser();
      feixes.liberar();
    },
  };
}
