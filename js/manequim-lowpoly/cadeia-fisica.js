/**
 * Cadeia de ossos com "física" secundária (cauda, rabo de cavalo, orelhas longas...).
 *
 * Cada quadro:
 * 1. monta a pose-alvo: pose de repouso + curvatura fixa + balanço procedural (onda que desce pela cadeia);
 * 2. integra partículas por Verlet (inércia + gravidade), puxadas para a pose-alvo por molas
 *    mais rígidas na raiz e mais soltas na ponta;
 * 3. aplica restrições de comprimento e empurra as partículas para fora de cápsulas (pernas, quadril);
 * 4. gira cada osso para apontar para a partícula seguinte.
 * A raiz segue o osso pai animado, então movimentos do quadril (Mixamo) arrastam a cadeia com atraso natural.
 */
import * as THREE from "three";

const PASSO = 1 / 60;

const PADRAO = {
  /** Comprimento (mundo) além do último osso, até a ponta. */
  comprimentoPonta: 0.2,
  gravidade: new THREE.Vector3(0, -4, 0),
  /** Fração da velocidade mantida por passo de 1/60 s. */
  amortecimento: 0.9,
  /** Fração do caminho até o alvo percorrida por passo de 1/60 s, na raiz e na ponta. */
  rigidezRaiz: 0.35,
  rigidezPonta: 0.06,
  /**
   * Multiplica a mola só no plano horizontal (XZ do mundo). Abaixo de 1 a cadeia segura a forma
   * na vertical mas fica para trás e abre para fora quando o corpo gira.
   */
  rigidezHorizontal: 1,
  iteracoes: 4,
  /** Eixos (mundo, na pose de repouso) da curvatura e do balanço. */
  eixoCurva: new THREE.Vector3(1, 0, 0),
  eixoBalanco: new THREE.Vector3(0, 1, 0),
  /** (indice, total, tempo) => { curva, balanco } em radianos, relativo ao repouso de cada osso. */
  pose: () => ({ curva: 0, balanco: 0 }),
  /**
   * [{ a: Object3D, b: Object3D, raio }] cápsulas de colisão entre dois nós. Com `mundoA`/`mundoB`
   * (Vector3 já medidos no quadro) os nós não são consultados, para várias cadeias dividirem a medição.
   */
  colisores: [],
  /** Partículas a partir deste índice colidem (as primeiras costumam nascer dentro do corpo). */
  colidirDesde: 2,
  /** Altura mínima (mundo) das partículas; null desliga o chão. */
  chao: null,
};

export function criarCadeiaFisica(ossos, opcoes = {}) {
  const cfg = { ...PADRAO, ...opcoes };
  const n = ossos.length;
  ossos[0].updateWorldMatrix(true, true);

  const repouso = ossos.map((o) => o.quaternion.clone());
  const quatMundo = new THREE.Quaternion();
  const direcaoLocal = ossos.map((o, i) =>
    i < n - 1
      ? ossos[i + 1].position.clone().normalize()
      : o.position.clone().applyQuaternion(o.quaternion.clone().invert()).normalize(),
  );
  const eixosCurva = [];
  const eixosBalanco = [];
  for (const o of ossos) {
    o.getWorldQuaternion(quatMundo).invert();
    eixosCurva.push(cfg.eixoCurva.clone().applyQuaternion(quatMundo).normalize());
    eixosBalanco.push(cfg.eixoBalanco.clone().applyQuaternion(quatMundo).normalize());
  }

  const particulas = Array.from({ length: n + 1 }, () => new THREE.Vector3());
  const anteriores = Array.from({ length: n + 1 }, () => new THREE.Vector3());
  const alvos = Array.from({ length: n + 1 }, () => new THREE.Vector3());
  const comprimentos = [];
  const escala = new THREE.Vector3();
  const temp = new THREE.Vector3();
  const tempB = new THREE.Vector3();
  const qCurva = new THREE.Quaternion();
  const qBalanco = new THREE.Quaternion();
  const qPai = new THREE.Quaternion();
  const delta = new THREE.Quaternion();
  const atual = new THREE.Vector3();
  const desejado = new THREE.Vector3();
  const pa = new THREE.Vector3();
  const pb = new THREE.Vector3();

  let tempo = 0;
  let acumulado = 0;
  let iniciada = false;

  function montarAlvos() {
    for (let i = 0; i < n; i += 1) {
      const { curva, balanco } = cfg.pose(i, n, tempo);
      ossos[i].quaternion
        .copy(repouso[i])
        .multiply(qCurva.setFromAxisAngle(eixosCurva[i], curva))
        .multiply(qBalanco.setFromAxisAngle(eixosBalanco[i], balanco));
    }
    ossos[0].updateWorldMatrix(true, true);
    for (let i = 0; i < n; i += 1) ossos[i].getWorldPosition(alvos[i]);
    const ultimo = ossos[n - 1];
    ultimo.getWorldScale(escala);
    alvos[n].copy(direcaoLocal[n - 1]).multiplyScalar(cfg.comprimentoPonta / escala.x);
    ultimo.localToWorld(alvos[n]);
  }

  function reiniciar() {
    montarAlvos();
    comprimentos.length = 0;
    for (let i = 0; i <= n; i += 1) {
      particulas[i].copy(alvos[i]);
      anteriores[i].copy(alvos[i]);
      if (i > 0) comprimentos.push(alvos[i].distanceTo(alvos[i - 1]));
    }
    iniciada = true;
  }

  function colidir(p) {
    for (const { a, b, raio, mundoA, mundoB } of cfg.colisores) {
      if (mundoA) pa.copy(mundoA);
      else a.getWorldPosition(pa);
      if (mundoB) pb.copy(mundoB);
      else b.getWorldPosition(pb);
      tempB.subVectors(pb, pa);
      const t = THREE.MathUtils.clamp(temp.subVectors(p, pa).dot(tempB) / Math.max(1e-8, tempB.lengthSq()), 0, 1);
      const maisPerto = tempB.multiplyScalar(t).add(pa);
      temp.subVectors(p, maisPerto);
      const distancia = temp.length();
      if (distancia < raio && distancia > 1e-6) p.copy(maisPerto).addScaledVector(temp, raio / distancia);
    }
    if (cfg.chao !== null && p.y < cfg.chao) p.y = cfg.chao;
  }

  function passo(h) {
    const fator = h / PASSO;
    const manter = Math.pow(cfg.amortecimento, fator);
    for (let i = 1; i <= n; i += 1) {
      const p = particulas[i];
      temp.subVectors(p, anteriores[i]).multiplyScalar(manter);
      anteriores[i].copy(p);
      p.add(temp).addScaledVector(cfg.gravidade, h * h);
      const rigidez = THREE.MathUtils.lerp(cfg.rigidezRaiz, cfg.rigidezPonta, (i - 1) / Math.max(1, n - 1));
      const puxao = 1 - Math.pow(1 - rigidez, fator);
      const puxaoHorizontal = 1 - Math.pow(1 - rigidez * cfg.rigidezHorizontal, fator);
      temp.subVectors(alvos[i], p);
      p.x += temp.x * puxaoHorizontal;
      p.y += temp.y * puxao;
      p.z += temp.z * puxaoHorizontal;
    }
    particulas[0].copy(alvos[0]);
    for (let k = 0; k < cfg.iteracoes; k += 1) {
      for (let i = 1; i <= n; i += 1) {
        const p = particulas[i];
        temp.subVectors(p, particulas[i - 1]);
        const distancia = temp.length() || 1e-6;
        p.copy(particulas[i - 1]).addScaledVector(temp, comprimentos[i - 1] / distancia);
        if (i >= cfg.colidirDesde) colidir(p);
      }
    }
  }

  /** Gira cada osso (a partir da pose-alvo) para apontar para a próxima partícula. */
  function aplicarNosOssos() {
    for (let i = 0; i < n; i += 1) {
      const o = ossos[i];
      o.updateWorldMatrix(true, false);
      o.getWorldQuaternion(quatMundo);
      atual.copy(direcaoLocal[i]).applyQuaternion(quatMundo);
      o.getWorldPosition(temp);
      desejado.subVectors(particulas[i + 1], temp).normalize();
      delta.setFromUnitVectors(atual, desejado);
      o.parent.getWorldQuaternion(qPai).invert();
      o.quaternion.copy(qPai.multiply(delta.multiply(quatMundo)));
    }
    ossos[0].updateWorldMatrix(false, true);
  }

  function atualizar(dt) {
    tempo += dt;
    montarAlvos();
    if (!iniciada || particulas[0].distanceToSquared(alvos[0]) > 0.25) reiniciar();
    acumulado = Math.min(acumulado + dt, PASSO * 6);
    while (acumulado >= PASSO) {
      passo(PASSO);
      acumulado -= PASSO;
    }
    aplicarNosOssos();
  }

  /** Volta os ossos à pose de repouso original (ex.: ao desligar a física). */
  function restaurar() {
    ossos.forEach((o, i) => o.quaternion.copy(repouso[i]));
    ossos[0].updateWorldMatrix(false, true);
    iniciada = false;
  }

  /** Ajusta parâmetros em tempo real (mesmas chaves das opções). */
  function configurar(parcial) {
    Object.assign(cfg, parcial);
  }

  return { atualizar, reiniciar, restaurar, configurar, particulas };
}
