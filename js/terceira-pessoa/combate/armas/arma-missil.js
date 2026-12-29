import * as THREE from "three";
import { COM_ALVOS } from "../../fisica-personagem.js";
import { centroDaParte, criarMisseis } from "./misseis.js";

const CONFIG = {
  /** Cone de aquisição em volta do centro da tela e cone maior para manter a trava (rad). */
  aquisicao: THREE.MathUtils.degToRad(8),
  manter: THREE.MathUtils.degToRad(16),
  alcance: 75,
  tempoTrava: 0.45,
  intervaloBipe: 0.11,
  recarga: 0.38,
  bufferTiro: 1.1,
  tiroQuadril: 1.2,
  /** O míssil guiado sai um pouco para cima para fazer a curva bonita. */
  arco: 0.22,
  explosao: { raio: 2.2, cor: 0xff8a2a },
  cores: { ocioso: 0x3ee6ff, travando: 0xffb02e, travado: 0xff3030, clarao: 0xffb060 },
};

/**
 * Arma 2 — lança-mísseis. Segurar o tiro com um drone na retícula forma a trava (um alvo);
 * soltar lança um míssil guiado. Tiro sem trava vai reto. Só partes `travavel` travam.
 * @param {import("./registro-armas.js").ServicosArma} s
 * @param {ReturnType<typeof import("../../../manequim-lowpoly/missil-braco.js").criarMissilBraco>} morfo
 */
export function criarArmaMissil(s, morfo) {
  const misseis = criarMisseis({
    cena: s.cena,
    fisica: s.fisica,
    fumaca: s.fumaca,
    aoExplodir(ponto, normal) {
      s.explosoes.explodir(ponto, normal, { raio: CONFIG.explosao.raio, cor: CONFIG.explosao.cor, forca: 1 });
    },
  });

  const cosAquisicao = Math.cos(CONFIG.aquisicao);
  const cosManter = Math.cos(CONFIG.manter);
  let atirarAntes = false;
  let segurando = false;
  /** @type {{ parte: object, colisor: object } | null} */
  let candidato = null;
  let progresso = 0;
  /** @type {{ parte: object, colisor: object } | null} */
  let travado = null;
  let pendente = null;
  let lancar = null;
  let recarga = 0;
  let bipe = 0;
  let tubo = 0;

  const pos = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const paraAlvo = new THREE.Vector3();
  const pontoTrava = new THREE.Vector3();
  const empurrar = new THREE.Vector3();
  const travaHud = { ponto: pontoTrava, fracao: 0, travado: false };

  function largarTrava() {
    candidato = null;
    progresso = 0;
    travado = null;
  }

  /** Cosseno do ângulo entre a frente da câmera e o centro da parte (−2 se fora do alcance). */
  function alinhamento(entrada, quadro) {
    centroDaParte(entrada.parte, paraAlvo);
    paraAlvo.sub(quadro.origemCamera);
    const distancia = paraAlvo.length();
    if (distancia > CONFIG.alcance || distancia < 1e-3) return -2;
    return paraAlvo.divideScalar(distancia).dot(quadro.frenteCamera);
  }

  /** O colisor atingido é a própria parte ou outra parte do mesmo dono (braço na frente do peito). */
  function mesmoDono(colisor, entrada) {
    if (colisor.handle === entrada.colisor.handle) return true;
    const dona = entrada.parte.dona;
    return !!dona && s.alvos()?.parteDoColisor?.(colisor)?.dona === dona;
  }

  /** Nada do cenário entre a câmera e o centro da parte. */
  function visivel(entrada, quadro) {
    centroDaParte(entrada.parte, paraAlvo);
    paraAlvo.sub(quadro.origemCamera);
    const distancia = paraAlvo.length();
    const hit = s.fisica.lancarRaio(quadro.origemCamera, paraAlvo.divideScalar(distancia), distancia + 0.5, COM_ALVOS);
    return hit !== null && mesmoDono(hit.colisor, entrada);
  }

  /** A retícula está em cima de um dono travável (qualquer parte dele): esse é o candidato. */
  function travavelSobReticula(quadro, travaveis) {
    const colisor = quadro.colisorCamera;
    if (!colisor) return null;
    for (const entrada of travaveis) {
      if (entrada.parte.atingivel && mesmoDono(colisor, entrada)) return entrada;
    }
    return null;
  }

  /** A trava segue valendo: com auto-mira, enquanto ela apontar para o mesmo alvo; senão, pelo cone. */
  function travaMantida(quadro) {
    if (!travado.parte.atingivel) return false;
    if (quadro.autoMira) return quadro.autoMira.parte === travado.parte;
    return alinhamento(travado, quadro) >= cosManter && visivel(travado, quadro);
  }

  function avaliarTrava(dt, quadro) {
    if (travado) {
      if (travaMantida(quadro)) return;
      s.audio.perdeuTrava();
      largarTrava();
    }
    const travaveis = s.alvos()?.travaveis ?? [];
    // No tiro do quadril, o alvo da auto-mira (já visto e no alcance) é o candidato.
    let melhor = quadro.autoMira ?? travavelSobReticula(quadro, travaveis);
    if (!melhor) {
      let melhorCos = cosAquisicao;
      for (const entrada of travaveis) {
        if (!entrada.parte.atingivel) continue;
        const cos = alinhamento(entrada, quadro);
        if (cos > melhorCos) {
          melhorCos = cos;
          melhor = entrada;
        }
      }
      if (melhor && !visivel(melhor, quadro)) melhor = null;
    }
    if (melhor !== candidato) {
      candidato = melhor;
      progresso = 0;
      bipe = 0;
      return;
    }
    if (!candidato) return;
    progresso = Math.min(1, progresso + dt / CONFIG.tempoTrava);
    bipe -= dt;
    if (progresso >= 1) {
      travado = candidato;
      s.audio.travado();
    } else if (bipe <= 0) {
      bipe = CONFIG.intervaloBipe;
      s.audio.travando(progresso);
    }
  }

  function disparar(alvoTravado, quadro) {
    // Toque no tiro do quadril: sem trava formada, o míssil sai guiado ao alvo da auto-mira.
    const alvo = alvoTravado ?? quadro.autoMira?.parte ?? null;
    quadro.direcaoDaBoca(morfo.bocas[tubo % morfo.bocas.length], pos, dir);
    if (alvo) dir.y += CONFIG.arco;
    dir.normalize();
    if (!misseis.disparar(pos, dir, alvo, alvo ? null : quadro.alvoCamera)) return;
    s.alvos()?.registrarTiro();
    morfo.lancar(tubo);
    tubo += 1;
    s.vfx.clarao(pos, dir, CONFIG.cores.clarao, { escala: 1.3, faiscas: 6, luz: 1.4 });
    for (let i = 0; i < 4; i += 1) {
      empurrar.copy(dir).multiplyScalar(-1.2 - Math.random()).add(paraAlvo.randomDirection().multiplyScalar(0.4));
      s.fumaca.emitir(pos, { velocidade: empurrar, tamanho: [0.08, 0.5], vida: 0.9, alfa: 0.5, subida: 0.3 });
    }
    s.audio.lancarMissil();
    s.coice(0.6, dir);
    s.reprodutor?.tocarUmaVez("disparo");
    recarga = CONFIG.recarga;
  }

  return {
    id: "missil",
    nome: "Mísseis",
    cor: CONFIG.cores.travando,
    morfo,
    /** @param {import("./registro-armas.js").EntradaGatilho} e */
    gatilho(dt, e) {
      const apertou = e.atirar && !atirarAntes;
      const soltou = !e.atirar && atirarAntes;
      atirarAntes = e.atirar;
      recarga = Math.max(0, recarga - dt);

      if (apertou) {
        segurando = true;
        largarTrava();
        e.manterArmado(CONFIG.tiroQuadril);
      }
      if (soltou && segurando) {
        segurando = false;
        pendente = { alvo: travado?.parte ?? null, espera: 0 };
        e.manterArmado(CONFIG.tiroQuadril);
        largarTrava();
      }
      if (pendente) {
        pendente.espera += dt;
        if (e.armado && e.pronto && recarga <= 0) {
          lancar = pendente;
          pendente = null;
        } else if (pendente.espera > CONFIG.bufferTiro) {
          pendente = null;
        }
      }
    },
    /** @param {import("./registro-armas.js").QuadroArma} quadro */
    atualizar(dt, quadro) {
      if (segurando && quadro.selecionada && quadro.armado) avaliarTrava(dt, quadro);
      else if (!segurando) largarTrava();
      if (lancar) {
        disparar(lancar.alvo, quadro);
        lancar = null;
      }
      morfo.definirTrava(travado ? 1 : progresso, travado !== null);
      misseis.atualizar(dt);
    },
    get ocupada() {
      return segurando || pendente !== null || lancar !== null;
    },
    get carregando() {
      return segurando && candidato !== null;
    },
    bocaCarga: null,
    hud() {
      const alvo = travado ?? candidato;
      let trava = null;
      if (alvo) {
        centroDaParte(alvo.parte, pontoTrava);
        travaHud.fracao = travado ? 1 : progresso;
        travaHud.travado = travado !== null;
        trava = travaHud;
      }
      const cor = travado ? CONFIG.cores.travado : candidato ? CONFIG.cores.travando : CONFIG.cores.ocioso;
      const status = travado ? "TRAVADO — solte para lançar" : candidato ? "travando…" : segurando ? "procurando drone" : "";
      return { anel: travado ? 1 : progresso, cor, pulsando: travado !== null, status, trava };
    },
    aoDesequipar() {
      segurando = false;
      pendente = null;
      lancar = null;
      largarTrava();
    },
    get depuracao() {
      const estado = travado ? "travado" : candidato ? `travando ${(progresso * 100).toFixed(0)}%` : "livre";
      return `mísseis em voo ${misseis.total} · trava ${estado}`;
    },
    misseis,
    limpar() {
      this.aoDesequipar();
      atirarAntes = false;
      misseis.limpar();
    },
    liberar() {
      misseis.liberar();
    },
  };
}
