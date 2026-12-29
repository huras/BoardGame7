import * as THREE from "three";

const CONFIG = {
  alturaPivo: 1.5,
  /** Quanto o pivô desce (m) com o personagem todo agachado. */
  quedaAgachado: 0.48,
  arfagemMin: -1.15,
  arfagemMax: 0.7,
  distancias: { min: 1.4, max: 6, padrao: 3.4, mira: 1.5 },
  ombro: { normal: 0.42, mira: 0.62, alturaMira: 0.12 },
  fov: { base: 58, corrida: 64, mira: 48 },
  /** Tempo de assentamento do pivô (s): horizontal firme, vertical macio para degraus. */
  seguir: { horizontal: 0.06, vertical: 0.16 },
  raioColisao: 0.22,
  /** Velocidade (m/s) com que o braço volta a esticar depois de uma parede. */
  voltaBraco: 3.5,
  passoZoom: 0.5,
  /** Recentralização com o controle: atraso sem mexer no analógico e taxa (rad/s). */
  recentrar: { atraso: 1.4, taxa: 1.1 },
  /** Tremor: giro máximo com trauma 1 (rad) e quanto trauma some por segundo. */
  tremor: { angulo: THREE.MathUtils.degToRad(1.6), queda: 1.9 },
  /** Vista do inventário: corpo inteiro, de frente e um pouco de viés, à esquerda do painel. */
  inspecao: { alturaPivo: 0.92, distancia: 2.3, ombro: 0.62, arfagem: -0.08, vies: 0.4, taxa: 9 },
};

/** Mola criticamente amortecida (SmoothDamp): chega no alvo sem passar e sem tranco. */
export function suavizarMola(atual, alvo, estado, tempo, dt) {
  const omega = 2 / Math.max(1e-4, tempo);
  const x = omega * dt;
  const exp = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
  const diferenca = atual - alvo;
  const temp = (estado.v + omega * diferenca) * dt;
  estado.v = (estado.v - omega * temp) * exp;
  return alvo + (diferenca + temp) * exp;
}

function anguloMaisCurto(de, para) {
  return Math.atan2(Math.sin(para - de), Math.cos(para - de));
}

/**
 * Câmera em terceira pessoa com braço de mola: guinada/arfagem com limites, ombro deslocado
 * (maior na mira), pivô com mola, braço encurtado por shape cast e zoom.
 * @param {THREE.PerspectiveCamera} camera
 * @param {{ lancarEsfera: (origem, destino, raio: number) => number }} fisica
 */
export function criarCameraOrbital(camera, fisica) {
  let guinada = 0;
  let arfagem = -0.22;
  let distanciaZoom = CONFIG.distancias.padrao;
  let braco = distanciaZoom;
  let mira = 0;
  let corrida = 0;
  let semGiro = 0;
  const pivo = new THREE.Vector3();
  const velPivo = { x: { v: 0 }, y: { v: 0 }, z: { v: 0 } };
  let iniciado = false;
  /** 0..1: quanto do enquadramento do inventário está aplicado. */
  let inspecao = 0;
  let inspecionando = false;
  let guardado = null;
  let giroInspecao = null;

  const rotacao = new THREE.Euler(0, 0, 0, "YXZ");
  const quat = new THREE.Quaternion();
  const pontoOmbro = new THREE.Vector3();
  const desejada = new THREE.Vector3();
  const tmp = new THREE.Vector3();
  let trauma = 0;
  let tempoTremor = 0;
  const eulerTremor = new THREE.Euler();
  const quatTremor = new THREE.Quaternion();

  /** Ruído suave determinístico (soma de senos) para o tremor não parecer serrilhado. */
  const ondular = (freq, fase) => Math.sin(tempoTremor * freq + fase) * 0.6 + Math.sin(tempoTremor * freq * 2.13 + fase * 1.7) * 0.4;

  /**
   * Tremor por trauma: a intensidade é trauma², então golpes pequenos quase não mexem
   * e explosões perto sacodem. Só gira a vista; `pontoMirado` usa a orientação limpa.
   */
  function aplicarTremor(dt) {
    if (trauma <= 0) return;
    tempoTremor += dt;
    const forca = trauma * trauma * CONFIG.tremor.angulo;
    eulerTremor.set(ondular(23, 1.1) * forca, ondular(19, 4.3) * forca, ondular(15, 2.7) * forca * 0.6);
    camera.quaternion.multiply(quatTremor.setFromEuler(eulerTremor));
    trauma = Math.max(0, trauma - CONFIG.tremor.queda * dt);
  }

  /** Aplica o giro do quadro (mouse/analógico em radianos) e o zoom. */
  function girar(entrada) {
    if (entrada.olhar.x || entrada.olhar.y) giroInspecao = null;
    guinada -= entrada.olhar.x;
    arfagem = THREE.MathUtils.clamp(arfagem - entrada.olhar.y, CONFIG.arfagemMin, CONFIG.arfagemMax);
    if (entrada.zoom) {
      distanciaZoom = THREE.MathUtils.clamp(
        distanciaZoom + entrada.zoom * CONFIG.passoZoom,
        CONFIG.distancias.min,
        CONFIG.distancias.max,
      );
    }
    semGiro = entrada.olhar.x || entrada.olhar.y ? 0 : semGiro;
  }

  /**
   * Posiciona a câmera atrás do alvo.
   * @param {number} dt
   * @param {{ alvo: THREE.Vector3, mirando: boolean, correndo: number, rumo?: number, recentrar?: boolean, movendo?: boolean, agachado?: number }} estado
   *   correndo: 0..1; rumo: para onde o corpo olha (usado na recentralização do controle);
   *   agachado: 0..1, o quanto o corpo está agachado (o pivô desce junto, com a mola vertical)
   */
  function atualizar(dt, estado) {
    const kInspecao = 1 - Math.exp(-CONFIG.inspecao.taxa * dt);
    inspecao += ((inspecionando ? 1 : 0) - inspecao) * kInspecao;
    if (giroInspecao != null) {
      guinada += anguloMaisCurto(guinada, giroInspecao) * kInspecao;
      arfagem += (CONFIG.inspecao.arfagem - arfagem) * kInspecao;
      if (Math.abs(anguloMaisCurto(guinada, giroInspecao)) < 0.002) giroInspecao = null;
    }
    /* Em tela estreita o painel fica embaixo: o corpo fica no centro e mais alto. */
    const estreita = camera.aspect < 1;
    const alturaInspecao = estreita ? CONFIG.inspecao.alturaPivo - 0.5 : CONFIG.inspecao.alturaPivo;
    const alturaPivo = THREE.MathUtils.lerp(CONFIG.alturaPivo, alturaInspecao, inspecao) - CONFIG.quedaAgachado * (estado.agachado ?? 0);
    if (!iniciado) {
      pivo.set(estado.alvo.x, estado.alvo.y + alturaPivo, estado.alvo.z);
      iniciado = true;
    }
    pivo.x = suavizarMola(pivo.x, estado.alvo.x, velPivo.x, CONFIG.seguir.horizontal, dt);
    pivo.z = suavizarMola(pivo.z, estado.alvo.z, velPivo.z, CONFIG.seguir.horizontal, dt);
    pivo.y = suavizarMola(pivo.y, estado.alvo.y + alturaPivo, velPivo.y, CONFIG.seguir.vertical, dt);

    const kMira = 1 - Math.exp(-12 * dt);
    mira += ((estado.mirando ? 1 : 0) - mira) * kMira;
    corrida += (estado.correndo - corrida) * (1 - Math.exp(-3 * dt));

    semGiro += dt;
    if (estado.recentrar && estado.movendo && !estado.mirando && semGiro > CONFIG.recentrar.atraso) {
      const falta = anguloMaisCurto(guinada, estado.rumo + Math.PI);
      guinada += THREE.MathUtils.clamp(falta, -1, 1) * CONFIG.recentrar.taxa * dt;
    }

    rotacao.set(arfagem, guinada, 0);
    quat.setFromEuler(rotacao);
    const ombroInspecao = estreita ? 0 : CONFIG.inspecao.ombro;
    const ombro = THREE.MathUtils.lerp(THREE.MathUtils.lerp(CONFIG.ombro.normal, CONFIG.ombro.mira, mira), ombroInspecao, inspecao);
    pontoOmbro.set(ombro, CONFIG.ombro.alturaMira * mira, 0).applyQuaternion(quat).add(pivo);

    const fracOmbro = fisica.lancarEsfera(pivo, pontoOmbro, CONFIG.raioColisao);
    pontoOmbro.lerpVectors(pivo, pontoOmbro, fracOmbro);

    const distancia = THREE.MathUtils.lerp(distanciaZoom, CONFIG.distancias.mira, mira);
    desejada.set(0, 0, distancia).applyQuaternion(quat).add(pontoOmbro);
    const fracBraco = fisica.lancarEsfera(pontoOmbro, desejada, CONFIG.raioColisao);
    const livre = Math.max(0.15, distancia * fracBraco - 0.05);
    braco = livre < braco ? livre : Math.min(livre, braco + CONFIG.voltaBraco * dt);

    camera.position.set(0, 0, braco).applyQuaternion(quat).add(pontoOmbro);
    camera.quaternion.copy(quat);
    aplicarTremor(dt);

    const fov = THREE.MathUtils.lerp(
      THREE.MathUtils.lerp(CONFIG.fov.base, CONFIG.fov.corrida, corrida),
      CONFIG.fov.mira,
      mira,
    );
    if (Math.abs(camera.fov - fov) > 0.01) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
  }

  return {
    girar,
    atualizar,
    /** Guinada da câmera: a frente dela no plano é (−sen, 0, −cos). */
    get guinada() {
      return guinada;
    },
    get arfagem() {
      return arfagem;
    },
    get braco() {
      return braco;
    },
    /** Ponto para onde a câmera mira, a `alcance` metros (para a cabeça olhar). */
    pontoMirado(alcance = 20, alvo = tmp) {
      return alvo.set(0, 0, -alcance).applyQuaternion(quat).add(camera.position);
    },
    definirGuinada(valor) {
      guinada = valor;
      giroInspecao = null;
      if (guardado) guardado.guinada = valor;
    },
    /** Vira a câmera para a frente do corpo e enquadra ele inteiro; `null` devolve a vista de antes. */
    inspecionar(rumo) {
      if (rumo != null) {
        guardado ??= { guinada, arfagem, distanciaZoom };
        inspecionando = true;
        giroInspecao = rumo + CONFIG.inspecao.vies;
        distanciaZoom = CONFIG.inspecao.distancia;
      } else if (guardado) {
        ({ guinada, arfagem, distanciaZoom } = guardado);
        guardado = null;
        inspecionando = false;
        giroInspecao = null;
      }
    },
    /** @param {number} forca trauma somado (0..1; satura em 1) */
    tremer(forca) {
      trauma = Math.min(1, trauma + forca);
    },
  };
}
