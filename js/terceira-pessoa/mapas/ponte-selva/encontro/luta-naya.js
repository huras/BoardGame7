import * as THREE from "three";
import { faseDoGolpe } from "../../../combate/corpo-a-corpo/golpes.js";
import { EXPLOSAO, danoDoAcerto } from "../../../destrutiveis/tipos-destrutiveis.js";
import { lerDificuldade } from "../../../inimigos/dificuldade-inimigos.js";
import { criarSorteio } from "../../../menus/comum/ruido.js";
import { GUARDA, alturaPonte, sobrePonte } from "../layout/layout-ponte.js";
import { LUTA_NAYA, criarCerebroNaya, golpeAlcanca } from "./cerebro-naya.js";
import { criarGuardaNaya } from "./guarda-naya.js";

/** Aviso no chão durante o preparo de um golpe. */
function criarAviso(grupo) {
  const geo = new THREE.RingGeometry(0.55, 0.75, 40).rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({ color: 0xff6a3a, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  const malha = new THREE.Mesh(geo, mat);
  malha.visible = false;
  malha.renderOrder = 6;
  grupo.add(malha);
  return {
    mostrar(p, forca) {
      malha.visible = forca > 0.01;
      malha.position.set(p.x, p.y + 0.06, p.z);
      malha.scale.setScalar(0.8 + forca * 0.6);
      mat.opacity = forca * 0.8;
    },
    liberar() {
      malha.removeFromParent();
      geo.dispose();
      mat.dispose();
    },
  };
}

/**
 * Campo de inimigos da Ponte da Selva: a Naya, com a mesma interface de `criarCampoInimigos`.
 * @param {{
 *   fisica: any, efeitos: any, jogador: any, animacao: any, balanco: any,
 *   maquina: ReturnType<typeof import("./maquina-pedagio.js").criarMaquinaPedagio>,
 *   audio: ReturnType<typeof import("../sistemas/audio.js").criarAudioSelva>,
 *   dificuldade?: string, aoReiniciar?: () => void,
 * }} p
 */
export function criarLutaNaya({ fisica, efeitos, jogador, animacao, balanco, maquina, audio, dificuldade: idDificuldade, aoReiniciar }) {
  const dificuldade = lerDificuldade(idDificuldade);
  const grupo = new THREE.Group();
  grupo.name = "inimigas";
  const cerebro = criarCerebroNaya({ sorteio: criarSorteio(0x9a7a), dificuldade });
  const dona = { id: 0, vida: LUTA_NAYA.vida, vidaMaxima: LUTA_NAYA.vida };
  const guarda = criarGuardaNaya({ grupo, fisica, animacao, balanco, dona });
  const { hitboxes, posicao, estadoPose } = guarda;
  Object.assign(dona, { corpo: guarda, capsula: { posicao } });
  Object.defineProperties(dona, {
    vivo: { get: () => maquina.bloqueada, enumerable: true },
    emCombate: { get: () => maquina.estado === "luta", enumerable: true },
    x: { get: () => posicao.x },
    z: { get: () => posicao.z },
  });
  const inimigas = [dona];
  const travaveis = hitboxes.partes.filter((p) => p.travavel).map((parte) => ({ parte, colisor: parte.colisor }));
  const aviso = criarAviso(grupo);
  const fase = { fase: "pronta", preparo: 0, impacto: 0 };
  const direcao = new THREE.Vector3();
  const posCamera = new THREE.Vector3();
  let lado = 1;
  let trocaLado = 2;
  let cedendo = 0;
  let deFrente = false;

  function ferir(dano, dir, critico = false) {
    if (!maquina.bloqueada || maquina.estado === "conversa" || !jogador.vivo) return null;
    if (maquina.estado === "espera") maquina.golpeada();
    dona.vida -= dano;
    guarda.golpear(dir, Math.min(1, dano / 60));
    audio.impacto(Math.min(1.2, 0.5 + dano / 80));
    if (dona.vida <= 0) {
      dona.vida = 0;
      maquina.vencer();
      return { tipo: "abate" };
    }
    cerebro.apanhar(dano);
    return { tipo: critico ? "critico" : "acerto" };
  }

  function registrarImpacto(acerto) {
    const parte = hitboxes.parteDoColisor(acerto.colisor);
    if (!parte?.atingivel) return null;
    const dano = danoDoAcerto(acerto.nivel ?? 1, acerto.poder ?? 0) * parte.multiplicador;
    if (acerto.direcao) direcao.set(acerto.direcao.x, 0, acerto.direcao.z);
    else direcao.set(posicao.x - jogador.posicao.x, 0, posicao.z - jogador.posicao.z);
    return ferir(dano, direcao.normalize(), parte.zona === "cabeca");
  }

  function registrarExplosao({ ponto, raio }) {
    if (!maquina.bloqueada) return null;
    const d = Math.hypot(posicao.x - ponto.x, posicao.y + 1 - ponto.y, posicao.z - ponto.z);
    if (d > raio + 0.4) return null;
    const fracao = 1 - Math.min(1, d / (raio + 0.4));
    direcao.set(posicao.x - ponto.x, 0, posicao.z - ponto.z).normalize();
    return ferir(EXPLOSAO.dano * fracao, direcao);
  }

  function maisProxima(ponto, raioMax, saida) {
    let melhor = null;
    let menor = raioMax * raioMax;
    for (const { parte } of travaveis) {
      if (!parte.atingivel) continue;
      const d2 = parte.centro.distanceToSquared(ponto);
      if (d2 < menor) {
        menor = d2;
        melhor = parte;
        saida.copy(parte.centro);
      }
    }
    return melhor;
  }

  function lutar(dt) {
    const jp = jogador.posicao;
    const dx = jp.x - posicao.x;
    const dz = jp.z - posicao.z;
    const d = Math.hypot(dx, dz) || 1e-3;
    const ux = dx / d;
    const uz = dz / d;
    const s = cerebro.atualizar(dt, d);
    const para = Math.atan2(dx, dz);
    if (s.iniciou) audio.rangido(0.6);
    if (s.golpeou) audio.golpe();

    if (s.estado === "ataque") {
      /* Mira durante o preparo e trava a direção no golpe. */
      if (s.tempo < s.ataque.recuo * 0.8) guarda.virar(para, dt, 8);
      const fx = Math.sin(guarda.rumo);
      const fz = Math.cos(guarda.rumo);
      const v = d > 0.9 ? s.avanco : 0;
      guarda.mover(dt, fx * v, fz * v);
      faseDoGolpe(s.ataque, s.tempo, fase);
      estadoPose.golpe = s.ataque;
      estadoPose.preparo = fase.preparo;
      estadoPose.impacto = fase.impacto;
      aviso.mostrar(posicao, fase.fase === "preparo" ? fase.preparo : 0);
      if (s.impactou) {
        const altura = sobrePonte(jp.x, jp.z) ? jp.y - alturaPonte(jp.z) : 0;
        if (Math.abs(jp.y - posicao.y) < 2 && golpeAlcanca(s.ataque, d, fx * ux + fz * uz, altura)) {
          if (jogador.receberDano(s.ataque.dano * dificuldade.dano, posicao, 0.8)) {
            audio.impacto(1.1);
            efeitos.vfx.impacto(jogador.peito, direcao.set(-ux, 0.2, -uz).normalize(), 0xffb070, { escala: 0.6, faiscas: 6, luz: 0.2 });
          }
        }
      }
      return;
    }
    estadoPose.golpe = null;
    estadoPose.preparo = estadoPose.impacto = 0;
    aviso.mostrar(posicao, 0);
    guarda.virar(para, dt, 8);
    if (s.estado === "atordoada") {
      guarda.mover(dt, -ux * 1.2, -uz * 1.2);
      return;
    }
    trocaLado -= dt;
    if (trocaLado <= 0) {
      trocaLado = 1.5 + Math.random() * 1.5;
      lado = Math.abs(jp.x) > 0.4 ? -Math.sign(jp.x) : -lado;
    }
    const { andar, correr } = guarda.velocidades;
    const falta = d - LUTA_NAYA.distancia;
    const v = falta > 2 ? correr * 0.8 : THREE.MathUtils.clamp(falta * 2.5, -andar, andar * 1.4);
    /* Fica um pouco de lado, para não sumir atrás do jogador na câmera. */
    const desvio = (posicao.x - jp.x) * lado;
    const lateral = Math.abs(falta) < 1.5 ? THREE.MathUtils.clamp((0.7 - desvio) * 2, -0.8, 1) * lado : 0;
    guarda.mover(dt, ux * v + lateral, uz * v);
  }

  function atualizar(dt, quadro) {
    const jp = jogador.posicao;
    const d = Math.hypot(jp.x - posicao.x, jp.z - posicao.z);
    const estado = maquina.estado;
    const emLuta = estado === "luta" && jogador.vivo;
    estadoPose.guarda += ((emLuta ? 1 : 0) - estadoPose.guarda) * (1 - Math.exp(-8 * dt));
    if (!emLuta) {
      estadoPose.golpe = null;
      estadoPose.preparo = estadoPose.impacto = 0;
      aviso.mostrar(posicao, 0);
    }
    let olharPara = null;
    if (emLuta) {
      lutar(dt);
      olharPara = jogador.olho;
    } else if (estado === "espera") {
      deFrente = guarda.vigiar(dt, jp, jogador.vivo ? d : Infinity);
      if (guarda.atencao !== "costas") olharPara = jogador.olho;
    } else if (estado === "liberada") {
      cedendo = Math.max(0, cedendo - dt);
      if (cedendo > 1) guarda.mover(dt, 0, 0);
      else guarda.afastar(dt, jp);
      if (d < 10) olharPara = jogador.olho;
    } else {
      guarda.encarar(dt, jp);
      olharPara = jogador.olho;
    }
    estadoPose.curvada += ((cedendo > 0 ? 1 : 0) - estadoPose.curvada) * (1 - Math.exp(-5 * dt));
    posCamera.setFromMatrixPosition(quadro.camera.matrixWorld);
    guarda.animar(dt, { olharPara, distanciaCamera: posCamera.distanceTo(posicao), emLuta });
  }

  /** Reage às mudanças do pedágio. */
  function aoMudar(novo, anterior, motivo) {
    if (novo === "luta") {
      cerebro.reiniciar();
      dona.vida = LUTA_NAYA.vida;
      guarda.machadinha.sacar();
      guarda.definirBarreira(GUARDA.arena[0] - 0.6);
      return;
    }
    guarda.machadinha.guardar();
    if (novo === "liberada") {
      hitboxes.ligar(false);
      guarda.definirBarreira(null);
      cedendo = motivo === "venceu" ? 2.2 : 0;
      return;
    }
    if (novo === "espera") {
      dona.vida = LUTA_NAYA.vida;
      cedendo = 0;
      hitboxes.ligar(true);
      if (motivo === "reinicio") guarda.reiniciar();
      /* Quem perdeu continua na arena até renascer. */
      if (motivo !== "perdeu") guarda.definirBarreira(GUARDA.barreira);
    }
  }

  return {
    grupo,
    marcaAcerto: true,
    registrarImpacto,
    registrarExplosao,
    registrarTiro() {},
    parteDoColisor: hitboxes.parteDoColisor,
    maisProxima,
    travaveis,
    reiniciar() {
      aoReiniciar?.();
    },
    atualizar,
    eventosJogador() {
      if (!jogador.vivo && maquina.estado === "luta") maquina.perder();
    },
    inimigas,
    dificuldade,
    guarda,
    cerebro,
    aoMudar,
    /** Depois de um retorno ao checkpoint, ela volta ao posto. */
    voltarAoPosto() {
      if (maquina.estado !== "espera") return;
      guarda.reiniciar();
      guarda.definirBarreira(GUARDA.barreira);
    },
    get deFrente() {
      return deFrente;
    },
    get ativo() {
      return true;
    },
    get vivas() {
      return dona.vivo ? 1 : 0;
    },
    liberar() {
      aviso.liberar();
      guarda.liberar();
      grupo.removeFromParent();
    },
  };
}
