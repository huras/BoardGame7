import * as THREE from "three";
import { COM_ALVOS } from "../../fisica-personagem.js";
import { direcaoNoCone } from "../efeitos/vfx-armas.js";

const CONFIG = {
  /** Tiros por segundo com o rotor no máximo. */
  cadencia: 20,
  /** Tempo para o rotor chegar ao máximo e para parar (s); só atira acima de `giroMinimo`. */
  acelerar: 0.32,
  frear: 0.9,
  giroMinimo: 0.65,
  /** Rotor no máximo (rad/s). */
  velocidadeRotor: 42,
  /** Giro da retícula com o rotor no máximo (graus/s): bem mais lento que o rotor para não piscar. */
  giroMira: 420,
  alcance: 90,
  /** Espalhamento: cresce com o calor (rad). */
  espalhamento: [THREE.MathUtils.degToRad(0.5), THREE.MathUtils.degToRad(2.2)],
  calor: { porTiro: 0.026, limite: 1.5, esfriar: 0.5, esperaEsfriar: 0.22, travamento: 1.5 },
  quadril: 0.6,
  cor: 0xff2b55,
  corVapor: 0xe8e6e2,
};

/**
 * Arma 4 — metralhadora tripla de laser. Segurar o tiro acelera o rotor; com ele girando
 * os canos disparam feixes instantâneos em rodízio. Cada tiro esquenta; no limite a arma
 * trava ~1,5 s soltando vapor até esfriar.
 * @param {import("./registro-armas.js").ServicosArma} s
 * @param {ReturnType<typeof import("../../../manequim-lowpoly/metralhadora-braco.js").criarMetralhadoraBraco>} morfo
 */
export function criarArmaMetralhadora(s, morfo) {
  let giro = 0;
  let calor = 0;
  let travada = 0;
  let semAtirar = 0;
  let acumulado = 0;
  let cano = 0;
  let segurando = false;
  let disparando = false;
  let vapor = 0;
  let anguloMira = 0;

  const pos = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const espalhado = new THREE.Vector3();
  const fim = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const velVapor = new THREE.Vector3();

  function atirar(quadro) {
    const boca = morfo.bocas[cano % morfo.bocas.length];
    cano += 1;
    quadro.direcaoDaBoca(boca, pos, dir);
    const abertura = THREE.MathUtils.lerp(CONFIG.espalhamento[0], CONFIG.espalhamento[1], calor / CONFIG.calor.limite);
    direcaoNoCone(dir, abertura, espalhado);
    const hit = s.fisica.lancarRaio(pos, espalhado, CONFIG.alcance, COM_ALVOS);
    s.alvos()?.registrarTiro();
    if (hit) {
      fim.set(hit.ponto.x, hit.ponto.y, hit.ponto.z);
      normal.set(hit.normal.x, hit.normal.y, hit.normal.z);
      s.vfx.impacto(fim, normal, CONFIG.cor, { escala: 0.32, faiscas: 3, luz: 0 });
      const resultado = s.alvos()?.registrarImpacto({ colisor: hit.colisor, ponto: fim, normal, nivel: 0, direcao: espalhado });
      if (resultado) s.marcarAcerto(resultado.tipo);
    } else {
      fim.copy(pos).addScaledVector(espalhado, CONFIG.alcance);
      s.alvos()?.registrarErro();
    }
    s.tracadores.disparar(pos, fim, CONFIG.cor);
    s.vfx.clarao(pos, espalhado, CONFIG.cor, { escala: 0.45, faiscas: 1, luz: 0.5 });
    morfo.dispararFlash();
    s.audio.tiroLaser();
    s.coice(0.08, espalhado);
    s.tremer(0.035);

    calor = Math.min(CONFIG.calor.limite, calor + CONFIG.calor.porTiro);
    if (calor >= CONFIG.calor.limite) {
      travada = CONFIG.calor.travamento;
      s.audio.superaquecer();
    }
  }

  /** Vapor saindo dos canos enquanto a arma esfria travada. */
  function soltarVapor(dt) {
    vapor -= dt;
    if (vapor > 0) return;
    vapor = 0.045;
    const boca = morfo.bocas[Math.floor(Math.random() * morfo.bocas.length)];
    boca.getWorldPosition(pos);
    velVapor.set(Math.random() - 0.5, 1.2 + Math.random(), Math.random() - 0.5).multiplyScalar(0.6);
    s.fumaca.emitir(pos, { velocidade: velVapor, tamanho: [0.04, 0.3], vida: 0.8, cor: CONFIG.corVapor, alfa: 0.4, subida: 1.2 });
  }

  return {
    id: "metralhadora",
    nome: "Metralhadora",
    cor: CONFIG.cor,
    morfo,
    /** @param {import("./registro-armas.js").EntradaGatilho} e */
    gatilho(dt, e) {
      segurando = e.atirar && travada <= 0;
      if (e.atirar) e.manterArmado(CONFIG.quadril);
      disparando = segurando && e.armado && e.pronto;
    },
    /** @param {import("./registro-armas.js").QuadroArma} quadro */
    atualizar(dt, quadro) {
      const querGirar = segurando && quadro.selecionada;
      giro = THREE.MathUtils.clamp(giro + (querGirar ? dt / CONFIG.acelerar : -dt / CONFIG.frear), 0, 1);

      if (disparando && quadro.selecionada && giro >= CONFIG.giroMinimo) {
        semAtirar = 0;
        acumulado += dt * CONFIG.cadencia * giro;
        while (acumulado >= 1 && travada <= 0) {
          acumulado -= 1;
          atirar(quadro);
        }
      } else {
        acumulado = 0;
        semAtirar += dt;
      }

      if (travada > 0) {
        const antes = travada;
        travada = Math.max(0, travada - dt);
        calor = Math.max(0, calor - (dt * CONFIG.calor.limite) / CONFIG.calor.travamento);
        soltarVapor(dt);
        if (antes > 0 && travada === 0) {
          calor = 0;
          s.audio.resfriou();
        }
      } else if (semAtirar > CONFIG.calor.esperaEsfriar) {
        calor = Math.max(0, calor - CONFIG.calor.esfriar * dt);
      }

      anguloMira = (anguloMira + giro * CONFIG.giroMira * dt) % 120;
      morfo.definirGiro(giro * CONFIG.velocidadeRotor);
      morfo.definirCalor(calor / CONFIG.calor.limite, travada > 0);
      if (quadro.selecionada || giro > 0) s.audio.definirGiro(giro);
    },
    get ocupada() {
      return segurando || giro > 0.3;
    },
    get carregando() {
      return segurando;
    },
    bocaCarga: null,
    hud() {
      const quente = calor > CONFIG.calor.limite * 0.75;
      const status = travada > 0 ? "SUPERAQUECIDA" : quente ? "quente!" : "";
      return {
        anel: calor / CONFIG.calor.limite,
        cor: travada > 0 ? 0xff5a1f : CONFIG.cor,
        pulsando: travada > 0 || quente,
        status,
        alerta: travada > 0,
        giro: anguloMira,
      };
    },
    aoDesequipar() {
      segurando = false;
      disparando = false;
    },
    get depuracao() {
      return `rotor ${(giro * 100).toFixed(0)}% · calor ${((calor / CONFIG.calor.limite) * 100).toFixed(0)}%${travada > 0 ? ` · travada ${travada.toFixed(1)} s` : ""}`;
    },
    limpar() {
      giro = 0;
      calor = 0;
      travada = 0;
      acumulado = 0;
      segurando = false;
      disparando = false;
      s.audio.pararMotor();
    },
    liberar() {
      s.audio.pararMotor();
    },
  };
}
