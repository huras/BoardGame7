import * as THREE from "three";
import { suavizarMola } from "../../camera-orbital.js";
import { COM_ALVOS } from "../../fisica-personagem.js";
import { centroDaParte } from "../armas/misseis.js";
import { criarHudMira } from "../hud-mira.js";
import { DURACAO_ARREMESSO, INSTANTE_SOLTURA, pesoDoArremesso } from "./animacao-arremesso.js";
import { criarPoseLanca } from "./pose-lanca.js";
import { VOO, criarVooLanca } from "./voo-lanca.js";

const { smoothstep } = THREE.MathUtils;

/** Durações das fases da estocada (s). */
export const ESTOCADA = {
  recuo: 0.14,
  avanco: 0.1,
  pausa: 0.08,
  volta: 0.26,
};
export const DURACAO_ESTOCADA = ESTOCADA.recuo + ESTOCADA.avanco + ESTOCADA.pausa + ESTOCADA.volta;
/** Instante em que a lança chega à extensão máxima. */
export const INSTANTE_IMPACTO = ESTOCADA.recuo + ESTOCADA.avanco;

const CONFIG = {
  cor: 0xe0a040,
  tempoGuarda: 0.1,
  /** Depois da estocada a lança fica erguida por este tempo (s). */
  manterGuarda: 0.45,
  /** Distância do peito até o alvo em que ela se vira para ele (m). */
  alcanceAlvo: 2.4,
  /** Folga dos raios além da ponta e para trás da pega (m). */
  folgaPonta: 0.35,
  recuoRaio: 1.1,
  abertura: 0.16,
  desalinho: 0.35,
  esperaGiro: 0.45,
  nivel: 1,
  tremor: 0.06,
  alcanceArremesso: 60,
  arremessoLivre: 35,
  nivelArremesso: 2,
  /** Cosseno do cone em que o arremesso sem mira procura um alvo. */
  coneArremesso: 0.94,
  tempoPegada: 0.25,
};

/**
 * Fase e pesos da estocada no instante `t`.
 * @param {number} t segundos desde o início
 * @param {{ fase: string, recuo: number, golpe: number }} saida
 */
export function faseDaEstocada(t, saida = { fase: "pronta", recuo: 0, golpe: 0 }) {
  const { recuo, avanco, pausa, volta } = ESTOCADA;
  if (t < 0 || t >= DURACAO_ESTOCADA) {
    saida.fase = "pronta";
    saida.recuo = 0;
    saida.golpe = 0;
  } else if (t < recuo) {
    saida.fase = "recuo";
    saida.recuo = smoothstep(t, 0, recuo);
    saida.golpe = 0;
  } else if (t < recuo + avanco) {
    const u = (t - recuo) / avanco;
    saida.fase = "avanco";
    saida.recuo = 1 - u;
    saida.golpe = u * u * (3 - 2 * u);
  } else if (t < recuo + avanco + pausa) {
    saida.fase = "extensao";
    saida.recuo = 0;
    saida.golpe = 1;
  } else {
    saida.fase = "volta";
    saida.recuo = 0;
    saida.golpe = 1 - smoothstep(t - recuo - avanco - pausa, 0, volta);
  }
  return saida;
}

/**
 * Combate corpo a corpo com a lança. O clique dá uma estocada; segurando a mira ela ergue a lança
 * em guarda e encara a câmera. Sem mirar, vira para um alvo próximo ao alcance.
 * O botão de detonar arremessa a lança e, com ela fora, chama de volta.
 * @param {{
 *   fisica: any,
 *   camada?: ReturnType<typeof import("./animacao-arremesso.js").criarCamadaArremesso> | null,
 *   camera: THREE.Camera,
 *   personagem: import("../../personagem-jogavel.js").PersonagemJogavel,
 *   efeitosMundo: ReturnType<typeof import("../../efeitos-mundo.js").criarEfeitosMundo>,
 *   alvos: () => any,
 *   elementos?: { mira?: HTMLElement | null, acerto?: HTMLElement | null },
 *   tremer?: (forca: number) => void,
 * }} p
 */
export function criarCombateLanca({ fisica, camera, personagem, camada = null, efeitosMundo, alvos, elementos = {}, tremer = () => {} }) {
  const { lanca } = personagem;
  const { vfx, audio, fumaca } = efeitosMundo;
  const pose = criarPoseLanca(lanca, personagem);
  const hud = criarHudMira(elementos.mira ?? null, elementos.acerto ?? null);
  const marcarAcerto = (tipo) => hud.marcarAcerto(tipo);
  efeitosMundo.definirMarcador(marcarAcerto);
  const peito = personagem.articulacoes.Spine2 ?? personagem.articulacoes.Hips;

  const guarda = { valor: 0, vel: { v: 0 } };
  const decisao = { forcarMira: false, rumoMira: null };
  const fase = { fase: "pronta", recuo: 0, golpe: 0 };
  const estadoPose = { guarda: 0, recuo: 0, golpe: 0, alvo: null, arremesso: 0, destino: null, pegada: 1 };
  let arremesso = -1;
  let arremessoPendente = false;
  let soltarAgora = false;
  let arremessos = 0;
  let corpoInteiro = 1;
  let pegada = 1;
  let alvoArremesso = null;
  let rumoArremesso = 0;
  let guinada = 0;
  let movendo = false;
  let dePe = true;
  const destino = new THREE.Vector3();
  const mao = new THREE.Vector3();
  const dirMao = new THREE.Vector3();
  const saidaLanca = new THREE.Vector3();
  let alvoSeguido = null;
  const centroSeguido = new THREE.Vector3();
  const velAlvo = new THREE.Vector3();
  let mirando = false;
  let apertado = false;
  let pendente = false;
  let esperaGiro = 0;
  let tempo = -1;
  let manter = 0;
  let golpes = 0;
  let acertos = 0;
  let alvo = null;
  let rumoAlvo = null;

  const origem = new THREE.Vector3();
  const pontoAlvo = new THREE.Vector3();
  const candidato = new THREE.Vector3();
  const frenteCamera = new THREE.Vector3();
  const origemCamera = new THREE.Vector3();
  const mira = new THREE.Vector3();
  const inicio = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const lado = new THREE.Vector3();
  const cima = new THREE.Vector3();
  const fim = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const tmp = new THREE.Vector3();
  const DESVIOS = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]];

  const equipada = () => lanca.grupo.visible;

  const voo = criarVooLanca(fisica, (hit, direcao) => {
    const campo = alvos();
    fim.set(hit.ponto.x, hit.ponto.y, hit.ponto.z);
    normal.set(hit.normal.x, hit.normal.y, hit.normal.z);
    if (normal.lengthSq() < 1e-6) normal.copy(direcao).negate();
    const parte = campo?.parteDoColisor?.(hit.colisor) ?? null;
    const resultado = campo?.registrarImpacto({ colisor: hit.colisor, ponto: fim, normal, nivel: CONFIG.nivelArremesso, direcao });
    vfx.impacto(fim, normal, CONFIG.cor, { escala: resultado ? 0.9 : 0.45, faiscas: resultado ? 10 : 4, luz: 0.3 });
    audio.impactoLanca();
    if (resultado) {
      acertos += 1;
      tremer(CONFIG.tremor);
      marcarAcerto(resultado.tipo);
    }
    return parte;
  }, () => alvos()?.registrarErro?.());

  const foraDaMao = () => voo.estado !== "mao";

  function cancelarArremesso() {
    arremesso = -1;
    arremessoPendente = false;
    soltarAgora = false;
    alvoArremesso = null;
    pegada = 1;
    voo.zerar();
  }

  /** Ponto para onde a lança vai: o que está na mira ou, sem mirar, um alvo perto dela. */
  function medirDestino() {
    const campo = alvos();
    peito.getWorldPosition(origem);
    camera.getWorldPosition(origemCamera);
    camera.getWorldDirection(frenteCamera);
    /* Começa o raio à frente do corpo, para não pegar o que está entre a câmera e ela. */
    const avanco = Math.max(0, tmp.subVectors(origem, origemCamera).dot(frenteCamera));
    inicio.copy(origemCamera).addScaledVector(frenteCamera, avanco);
    const hit = fisica.lancarRaio(inicio, frenteCamera, CONFIG.alcanceArremesso, COM_ALVOS);
    const distancia = hit ? hit.distancia : CONFIG.arremessoLivre;
    destino.copy(inicio).addScaledVector(frenteCamera, distancia);
    const direto = hit ? campo?.parteDoColisor?.(hit.colisor) ?? null : null;
    const anterior = alvoArremesso;
    alvoArremesso = direto?.atingivel ? direto : null;
    if (!mirando && !alvoArremesso) {
      /* Sem mirar, a câmera costuma olhar para o chão: o arremesso segue na horizontal. */
      dir.set(frenteCamera.x, 0, frenteCamera.z).normalize();
      if (arremesso >= 0) alvoArremesso = anterior?.atingivel ? anterior : null;
      else if (campo) {
        let melhor = Infinity;
        const considerar = (parte, centro) => {
          tmp.subVectors(centro, origem);
          const d = tmp.length();
          const h = Math.hypot(tmp.x, tmp.z);
          if (d < 2 || d > CONFIG.alcanceArremesso || Math.abs(tmp.y) > h * 0.6) return;
          const alinhado = (tmp.x * dir.x + tmp.z * dir.z) / h;
          if (alinhado < CONFIG.coneArremesso) return;
          const nota = (1 - alinhado) * 40 + d * 0.05 - (parte === anterior ? 0.5 : 0);
          if (nota >= melhor) return;
          tmp.divideScalar(d);
          const visto = fisica.lancarRaio(origem, tmp, d, COM_ALVOS);
          if (visto && visto.distancia < d - 1 && !campo.parteDoColisor?.(visto.colisor)) return;
          melhor = nota;
          alvoArremesso = parte;
        };
        for (const { parte } of campo.travaveis ?? []) {
          if (parte.atingivel) considerar(parte, centroDaParte(parte, candidato));
        }
        if (campo.maisProxima) {
          for (let d = 4; d <= CONFIG.alcanceArremesso; d += 3) {
            fim.copy(origem).addScaledVector(dir, d);
            const parte = campo.maisProxima(fim, 1.5 + d * 0.15, candidato);
            if (parte) considerar(parte, candidato);
          }
        }
      }
      destino.copy(origem).addScaledVector(dir, CONFIG.arremessoLivre);
    } else if (tmp.subVectors(destino, origem).dot(frenteCamera) < 3) {
      destino.copy(origem).addScaledVector(frenteCamera, CONFIG.arremessoLivre);
    }
    if (alvoArremesso && !(mirando && alvoArremesso === direto)) centroDaParte(alvoArremesso, destino);
    rumoArremesso = Math.atan2(destino.x - origem.x, destino.z - origem.z);
    return destino;
  }

  function soltarLanca() {
    medirDestino();
    lanca.grupo.getWorldPosition(saidaLanca);
    /* Antecipa o alvo que está andando. */
    if (alvoArremesso && alvoArremesso === alvoSeguido) {
      const t = saidaLanca.distanceTo(destino) / VOO.velocidade;
      destino.addScaledVector(velAlvo, t);
    }
    alvos()?.registrarTiro?.();
    audio.estocadaLanca();
    voo.lancar(saidaLanca, destino);
    peito.getWorldPosition(origem);
    voo.conferirSaida(origem);
    arremessos += 1;
  }

  function atualizarArremesso(dt) {
    if (!foraDaMao() && (arremesso >= 0 && arremesso < INSTANTE_SOLTURA || soltarAgora)) {
      medirDestino();
      if (alvoArremesso) {
        centroDaParte(alvoArremesso, candidato);
        if (alvoArremesso === alvoSeguido && dt > 0) velAlvo.lerp(tmp.subVectors(candidato, centroSeguido).divideScalar(dt).clampLength(0, 8), 0.3);
        else velAlvo.set(0, 0, 0);
        centroSeguido.copy(candidato);
      }
      alvoSeguido = alvoArremesso;
      const peso = pesoDoArremesso(Math.max(0, arremesso));
      estadoPose.guarda = camada ? guarda.valor : 1;
      estadoPose.recuo = camada ? 0 : 1 - smoothstep(arremesso, INSTANTE_SOLTURA - 0.12, INSTANTE_SOLTURA);
      estadoPose.golpe = camada ? 0 : smoothstep(arremesso, INSTANTE_SOLTURA - 0.12, INSTANTE_SOLTURA);
      estadoPose.alvo = camada ? null : destino;
      estadoPose.arremesso = camada ? peso : 0;
      estadoPose.destino = destino;
      estadoPose.pegada = 1;
      pose.atualizar(dt, estadoPose);
      if (!soltarAgora) return;
      soltarAgora = false;
      soltarLanca();
      pose.soltar(0);
      pose.colocar(voo.posicao, voo.direcao);
      return;
    }
    if (!foraDaMao()) {
      /* Terminou o gesto com a lança de volta na mão. */
      estadoPose.guarda = 0;
      estadoPose.recuo = 0;
      estadoPose.golpe = 0;
      estadoPose.alvo = null;
      estadoPose.arremesso = 0;
      estadoPose.destino = null;
      pegada = Math.min(1, pegada + dt / CONFIG.tempoPegada);
      estadoPose.pegada = pegada;
      pose.atualizar(dt, estadoPose);
      return;
    }
    pose.soltar(dt);
    pose.pegaDaMao(mao);
    dirMao.set(0, 1, 0.1).applyQuaternion(personagem.grupo.quaternion).normalize();
    if (voo.atualizar(dt, mao, dirMao)) pegada = 0;
    pose.colocar(voo.posicao, voo.direcao);
  }

  function cancelar() {
    tempo = -1;
    pendente = false;
    esperaGiro = 0;
    manter = 0;
    faseDaEstocada(-1, fase);
  }

  /** Alvo mais próximo dentro do alcance, à frente ou dos lados. */
  function procurarAlvo() {
    alvo = null;
    rumoAlvo = null;
    const campo = alvos();
    if (!campo) return;
    peito.getWorldPosition(origem);
    camera.getWorldDirection(frenteCamera);
    frenteCamera.y = 0;
    frenteCamera.normalize();
    let menor = CONFIG.alcanceAlvo;
    const considerar = (parte, centro) => {
      tmp.subVectors(centro, origem);
      const d = tmp.length();
      if (d >= menor || d < 0.2) return;
      const h = Math.hypot(tmp.x, tmp.z) || 1;
      if ((tmp.x * frenteCamera.x + tmp.z * frenteCamera.z) / h < -0.3) return;
      menor = d;
      alvo = parte;
      pontoAlvo.copy(centro);
    };
    for (const { parte } of campo.travaveis ?? []) {
      if (parte.atingivel) considerar(parte, centroDaParte(parte, candidato));
    }
    if (!alvo && campo.maisProxima) {
      /* Procura um pouco à frente, para preferir o que está no caminho. */
      inicio.copy(origem).addScaledVector(frenteCamera, 0.8);
      inicio.y += 0.1;
      const parte = campo.maisProxima(inicio, CONFIG.alcanceAlvo, candidato);
      if (parte) considerar(parte, candidato);
    }
    if (alvo) rumoAlvo = Math.atan2(pontoAlvo.x - origem.x, pontoAlvo.z - origem.z);
  }

  function medirMira() {
    camera.getWorldPosition(origemCamera);
    camera.getWorldDirection(frenteCamera);
    const hit = fisica.lancarRaio(origemCamera, frenteCamera, 30, COM_ALVOS);
    if (hit) mira.set(hit.ponto.x, hit.ponto.y, hit.ponto.z);
    else mira.copy(origemCamera).addScaledVector(frenteCamera, 30);
    /* Mirando o chão, a lança continua quase na horizontal. */
    peito.getWorldPosition(origem);
    if (!(hit && alvos()?.parteDoColisor?.(hit.colisor))) mira.y = THREE.MathUtils.clamp(mira.y, origem.y - 0.35, origem.y + 0.4);
    return mira;
  }

  /** Raios curtos ao longo da lança na extensão máxima. */
  function atingir() {
    const campo = alvos();
    dir.copy(pose.direcao);
    lado.crossVectors(dir, THREE.Object3D.DEFAULT_UP);
    if (lado.lengthSq() < 1e-6) lado.set(1, 0, 0);
    lado.normalize();
    cima.crossVectors(lado, dir).normalize();
    const alcance = CONFIG.recuoRaio + CONFIG.folgaPonta;
    let melhor = null;
    let melhorAlvo = false;
    for (const [x, y] of DESVIOS) {
      inicio.copy(pose.ponta).addScaledVector(dir, -CONFIG.recuoRaio)
        .addScaledVector(lado, x * CONFIG.abertura).addScaledVector(cima, y * CONFIG.abertura);
      const hit = fisica.lancarRaio(inicio, dir, alcance, COM_ALVOS);
      if (!hit) continue;
      const ehAlvo = !!campo?.parteDoColisor?.(hit.colisor);
      if (!melhor || (ehAlvo && !melhorAlvo) || (ehAlvo === melhorAlvo && hit.distancia < melhor.distancia)) {
        melhor = hit;
        melhorAlvo = ehAlvo;
      }
    }
    /* O alvo escolhido ainda conta se a ponta passar raspando. */
    if (!melhorAlvo && alvo) {
      inicio.copy(pose.ponta).addScaledVector(dir, -CONFIG.recuoRaio);
      tmp.subVectors(pontoAlvo, inicio);
      const d = tmp.length();
      if (d > 1e-3 && d < alcance + 0.2) {
        tmp.divideScalar(d);
        const hit = fisica.lancarRaio(inicio, tmp, d + 0.2, COM_ALVOS);
        if (hit && campo?.parteDoColisor?.(hit.colisor) && tmp.dot(dir) > 0.8) {
          melhor = hit;
          melhorAlvo = true;
          dir.copy(tmp);
        }
      }
    }
    if (!melhor) return;
    fim.set(melhor.ponto.x, melhor.ponto.y, melhor.ponto.z);
    normal.set(melhor.normal.x, melhor.normal.y, melhor.normal.z);
    /* Só a estocada que pega num alvo conta no placar. */
    if (melhorAlvo) campo?.registrarTiro?.();
    const resultado = campo?.registrarImpacto({ colisor: melhor.colisor, ponto: fim, normal, nivel: CONFIG.nivel, direcao: dir }, { quebrarSeErrar: false });
    vfx.impacto(fim, normal, CONFIG.cor, { escala: resultado ? 0.7 : 0.4, faiscas: resultado ? 8 : 4, luz: 0.3 });
    audio.impactoLanca();
    tremer(resultado ? CONFIG.tremor : CONFIG.tremor * 0.5);
    if (resultado) {
      acertos += 1;
      marcarAcerto(resultado.tipo);
    }
  }

  return {
    /**
     * @param {number} dt
     * @param {{ mirar: boolean, atirar: boolean, detonar?: boolean, mover?: { x: number, y: number } }} e
     * @returns {{ forcarMira: boolean, rumoMira: number | null }}
     */
    decidir(dt, e) {
      if (!equipada()) {
        cancelar();
        cancelarArremesso();
        mirando = false;
        apertado = e.atirar;
        alvo = null;
        rumoAlvo = null;
        guarda.valor = 0;
        guarda.vel.v = 0;
        decisao.forcarMira = false;
        decisao.rumoMira = null;
        return decisao;
      }
      mirando = e.mirar;
      movendo = !!e.mover && Math.hypot(e.mover.x, e.mover.y) > 0.1;
      const clicou = e.atirar && !apertado;
      apertado = e.atirar;
      if (foraDaMao()) {
        if (e.detonar || clicou) voo.chamar();
      } else if (e.detonar && arremesso < 0 && !arremessoPendente) {
        cancelar();
        arremessoPendente = true;
        medirDestino();
      } else if (clicou && tempo < 0 && arremesso < 0 && !arremessoPendente) {
        pendente = true;
      }
      if (arremessoPendente) {
        arremessoPendente = false;
        arremesso = 0;
        guinada = 0;
        alvoSeguido = null;
        corpoInteiro = movendo || !dePe || pose.velocidade > 0.8 ? 0 : 1;
      } else if (arremesso >= 0) {
        const antes = arremesso;
        arremesso += dt;
        if (antes < INSTANTE_SOLTURA && arremesso >= INSTANTE_SOLTURA) soltarAgora = true;
        if (arremesso >= DURACAO_ARREMESSO) arremesso = -1;
      }
      if (arremesso >= 0 || soltarAgora || foraDaMao()) {
        alvo = null;
        rumoAlvo = null;
        manter = 0;
        guarda.valor = THREE.MathUtils.clamp(suavizarMola(guarda.valor, 0, guarda.vel, CONFIG.tempoGuarda, dt), 0, 1);
        const virando = arremesso >= 0 && arremesso < INSTANTE_SOLTURA + 0.15;
        decisao.forcarMira = virando;
        decisao.rumoMira = virando ? rumoArremesso : null;
        return decisao;
      }
      if (pendente || tempo >= 0) manter = CONFIG.manterGuarda;
      else manter = Math.max(0, manter - dt);

      const ativo = mirando || manter > 0;
      guarda.valor = THREE.MathUtils.clamp(suavizarMola(guarda.valor, ativo ? 1 : 0, guarda.vel, CONFIG.tempoGuarda, dt), 0, 1);
      if (!mirando && manter > 0) {
        if (pendente || !alvo) procurarAlvo();
        else if (alvo.atingivel) {
          peito.getWorldPosition(origem);
          centroDaParte(alvo, pontoAlvo);
          rumoAlvo = Math.atan2(pontoAlvo.x - origem.x, pontoAlvo.z - origem.z);
        } else {
          alvo = null;
          rumoAlvo = null;
        }
      } else {
        alvo = null;
        rumoAlvo = null;
      }
      /* Sem alvo por perto, a estocada segue para onde ela já olha. */
      decisao.forcarMira = !mirando && manter > 0 && rumoAlvo !== null;
      decisao.rumoMira = decisao.forcarMira ? rumoAlvo : null;
      return decisao;
    },
    /** O clipe do arremesso entra aqui; a lança é posada em `atualizar`, com a pose final do corpo. */
    posAnimacao(dt) {
      if (arremesso < 0 || !camada) return;
      const inteiro = movendo || !dePe || pose.velocidade > 0.8 ? 0 : 1;
      corpoInteiro += (inteiro - corpoInteiro) * (1 - Math.exp(-dt * 10));
      if (arremesso < INSTANTE_SOLTURA) {
        const falta = rumoArremesso - personagem.grupo.rotation.y;
        const limite = THREE.MathUtils.lerp(0.9, Math.PI, corpoInteiro);
        guinada = THREE.MathUtils.clamp(Math.atan2(Math.sin(falta), Math.cos(falta)), -limite, limite);
      } else {
        guinada *= Math.exp(-dt * 6);
      }
      camada.aplicar(arremesso, pesoDoArremesso(arremesso), corpoInteiro, guinada);
    },
    /**
     * @param {number} dt
     * @param {{ rumo: number, dePe?: boolean }} contexto
     */
    atualizar(dt, { rumo, dePe: emPe = true } = { rumo: 0 }) {
      dePe = emPe;
      if (!equipada()) {
        pose.atualizar(dt);
        hud.atualizarAcerto(dt);
        hud.atualizar({ visivel: false, repouso: true, anel: 0, cor: CONFIG.cor, pulsando: false, arma: "lanca" });
        return;
      }
      if (arremesso >= 0 || soltarAgora || foraDaMao()) {
        atualizarArremesso(dt);
        hud.atualizarAcerto(dt);
        hud.atualizar({ visivel: mirando, repouso: !mirando, anel: 0, cor: CONFIG.cor, pulsando: false, arma: "canhao", giro: 0 });
        return;
      }
      let impacto = false;
      if (pendente) esperaGiro += dt;
      /* Espera um instante o corpo virar para o alvo antes de estocar. */
      const desalinho = rumoAlvo === null ? 0 : Math.abs(Math.atan2(Math.sin(rumoAlvo - rumo), Math.cos(rumoAlvo - rumo)));
      if (pendente && guarda.valor > 0.5 && (desalinho < CONFIG.desalinho || esperaGiro > CONFIG.esperaGiro)) {
        pendente = false;
        esperaGiro = 0;
        tempo = 0;
        golpes += 1;
      } else if (tempo >= 0) {
        const antes = tempo;
        tempo += dt;
        if (antes < ESTOCADA.recuo && tempo >= ESTOCADA.recuo) audio.estocadaLanca();
        if (antes < INSTANTE_IMPACTO && tempo >= INSTANTE_IMPACTO) impacto = true;
        if (tempo >= DURACAO_ESTOCADA) tempo = -1;
      }
      faseDaEstocada(impacto ? INSTANTE_IMPACTO : tempo, fase);
      estadoPose.guarda = guarda.valor;
      estadoPose.recuo = fase.recuo;
      estadoPose.golpe = fase.golpe;
      estadoPose.alvo = alvo ? pontoAlvo : mirando ? medirMira() : null;
      estadoPose.arremesso = 0;
      estadoPose.destino = null;
      pegada = Math.min(1, pegada + dt / CONFIG.tempoPegada);
      estadoPose.pegada = pegada;
      pose.atualizar(dt, estadoPose);
      if (impacto) atingir();

      hud.atualizarAcerto(dt);
      hud.atualizar({
        visivel: mirando,
        repouso: !mirando,
        anel: tempo >= 0 ? tempo / DURACAO_ESTOCADA : 0,
        cor: CONFIG.cor,
        pulsando: false,
        arma: "canhao",
        giro: 0,
      });
    },
    /** Lança nas costas enquanto escala, se pendura ou pilota. */
    guardar(dt) {
      cancelar();
      cancelarArremesso();
      alvo = null;
      rumoAlvo = null;
      guarda.valor = 0;
      guarda.vel.v = 0;
      pose.guardar(dt);
      hud.esconder();
    },
    /** Devolve a lança à mão na hora (troca de mapa, teleporte). */
    recolher() {
      cancelar();
      cancelarArremesso();
    },
    get alvoAuto() {
      if (arremesso >= 0 && alvoArremesso) return destino;
      return alvo ? pontoAlvo : null;
    },
    get depuracao() {
      return {
        arma: "Lança",
        montada: !equipada() ? "nenhuma" : foraDaMao() ? voo.estado : pose.guardada ? "costas" : "mão",
        fase: arremesso >= 0 ? "arremesso" : fase.fase,
        progresso: arremesso >= 0 ? arremesso / DURACAO_ARREMESSO : tempo >= 0 ? tempo / DURACAO_ESTOCADA : 0,
        peso: arremesso >= 0 ? pesoDoArremesso(arremesso) : guarda.valor,
        alinhamento: alvo ? tmp.subVectors(pontoAlvo, pose.ponta).normalize().dot(pose.direcao) : 0,
        detalhe: `estocadas ${golpes} · arremessos ${arremessos} · acertos ${acertos}`,
        fumaca: fumaca.total,
        slots: [],
        cobertura: 0,
        autoMira: alvo ? `alvo próximo: ${alvo.nome ?? "alvo"}` : "alvo próximo: nenhum",
      };
    },
    liberar() {
      cancelar();
      cancelarArremesso();
      apertado = false;
      alvo = null;
      rumoAlvo = null;
      guarda.valor = 0;
      guarda.vel.v = 0;
      pose.zerar();
      efeitosMundo.definirMarcador(null);
      hud.esconder();
    },
  };
}
