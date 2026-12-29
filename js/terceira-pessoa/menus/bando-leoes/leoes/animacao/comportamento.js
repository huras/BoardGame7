/**
 * Comportamento procedural de um leão parado. Produz uma pose em números puros; quem
 * aplica nos ossos é o montador.
 */

const limitar = (v, a, b) => Math.min(b, Math.max(a, v));
const suave = (a, b, v) => {
  const t = limitar((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const seguir = (atual, alvo, taxa, dt) => atual + (alvo - atual) * (1 - Math.exp(-taxa * dt));

function sorteio(semente) {
  let s = (semente * 2654435761) >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const LIMITES = Object.freeze({ guinada: 0.22, arfagem: 0.3, mandibula: 0.42, orelha: 0.6, peso: 0.03 });

/** Evento esporádico: devolve 0..1 durante o disparo e -1 no resto. */
function esporadico(s, min, max, duracao) {
  let espera = min * 0.3 + s() * max;
  let t = -1;
  return {
    disparar() {
      if (t < 0) t = 0;
    },
    atualizar(dt) {
      if (t < 0) {
        espera -= dt;
        if (espera <= 0) t = 0;
        return -1;
      }
      t += dt / duracao;
      if (t >= 1) {
        t = -1;
        espera = min + s() * (max - min);
        return -1;
      }
      return t;
    },
  };
}

export function criarComportamento({ semente = 1, macho = false, olhar = 0 } = {}) {
  const s = sorteio(semente);
  const fase = s() * 100;
  const ritmo = (macho ? 1.5 : 1.9) + s() * 0.4;
  const piscar = esporadico(s, 2.5, 6.5, 0.28);
  const orelhas = [esporadico(s, 3, 9, 0.5), esporadico(s, 4, 11, 0.5)];
  let tempo = fase;
  let deriva = [0, 0];
  let proximaDeriva = 1 + s() * 3;
  let guinada = 0, arfagem = 0, reacao = 0, rugido = -1;

  const pose = {
    respiracao: 0, mandibula: 0, palpebra: 0,
    guinada: olhar, arfagem: 0, rolagem: 0,
    orelhaE: 0, orelhaD: 0, orelhasTras: 0,
    peso: 0, avanco: 0, cauda: [0, 0, 0, 0],
  };

  return {
    pose,
    /** Reação curta a uma mudança no menu. */
    reagir() {
      reacao = 1;
      orelhas[s() < 0.5 ? 0 : 1].disparar();
      if (s() < 0.3) piscar.disparar();
    },
    rugir() {
      rugido = 0;
    },
    /**
     * @param {{ x: number, y: number }} alvo desvio do olhar em -1..1
     */
    atualizar(dt, alvo, intensidade = 1) {
      tempo += dt * (0.4 + 0.6 * intensidade);
      proximaDeriva -= dt;
      if (proximaDeriva <= 0) {
        proximaDeriva = 2.5 + s() * 4;
        deriva = s() < 0.6 ? [0, 0] : [(s() - 0.5) * 1.4, (s() - 0.5) * 0.6];
      }
      reacao = seguir(reacao, 0, 2.5, dt);
      const gx = limitar(alvo.x + deriva[0], -1, 1) * intensidade;
      const gy = limitar(alvo.y + deriva[1], -1, 1) * intensidade;
      guinada = seguir(guinada, gx * 0.16, 2.2 + reacao * 2, dt);
      arfagem = seguir(arfagem, gy * 0.07, 2.2 + reacao * 2, dt);

      let r = 0;
      if (rugido >= 0) {
        rugido += dt;
        r = suave(macho ? 0 : 0.15, macho ? 0.5 : 0.8, rugido);
      }
      const forca = macho ? r : r * 0.35;

      const resp = Math.sin(tempo * ritmo * 2.2);
      pose.respiracao = resp;
      const ofego = 0.5 + 0.5 * Math.sin(tempo * ritmo * 2.2 - 0.6);
      pose.mandibula = limitar(-0.04 + ofego * 0.045 + forca * 0.22, -0.05, LIMITES.mandibula);

      const p = piscar.atualizar(dt);
      pose.palpebra = p < 0 ? 0 : Math.sin(p * Math.PI);

      pose.guinada = olhar + limitar(guinada, -LIMITES.guinada, LIMITES.guinada) * (1 - forca);
      pose.arfagem = limitar(0.06 + arfagem + resp * 0.006 - forca * 0.26, -LIMITES.arfagem, LIMITES.arfagem);
      pose.rolagem = Math.sin(tempo * 0.37) * 0.025 * intensidade;

      const tremor = (e) => {
        const t = e.atualizar(dt);
        return t < 0 ? 0 : Math.sin(t * Math.PI * 3) * (1 - t) * 0.45;
      };
      pose.orelhaE = tremor(orelhas[0]);
      pose.orelhaD = tremor(orelhas[1]);
      pose.orelhasTras = forca * 0.5 - reacao * 0.1;

      pose.peso = Math.sin(tempo * 0.31) * 0.012 * intensidade;
      pose.avanco = Math.sin(tempo * 0.23 + 1) * 0.008 * intensidade + forca * 0.03;
      for (let i = 0; i < 4; i += 1) pose.cauda[i] = Math.sin(tempo * 1.1 - i * 0.7) * (0.06 + i * 0.05) * (0.3 + 0.7 * intensidade);
      return pose;
    },
  };
}

/** Transfere a pose para os ossos. */
export function aplicarPose(pose, o) {
  o.quadril.position.x = o.quadril.userData.base.x + pose.peso;
  o.quadril.position.z = o.quadril.userData.base.z + pose.avanco;
  // As pernas compensam o deslocamento do tronco para as patas ficarem plantadas.
  const compZ = -pose.peso / 0.75;
  const compX = pose.avanco / 0.75;
  for (const n of ["bracoE", "bracoD", "coxaE", "coxaD"]) o[n].rotation.set(compX, 0, compZ);
  o.coluna.rotation.x = pose.respiracao * 0.006;
  o.peito.rotation.x = -pose.respiracao * 0.008;

  o.pescoco.rotation.set(pose.arfagem * 0.4, pose.guinada * 0.45, pose.rolagem * 0.4, "YXZ");
  o.cabeca.rotation.set(pose.arfagem * 0.6, pose.guinada * 0.55, pose.rolagem * 0.6, "YXZ");
  o.mandibula.rotation.x = pose.mandibula;
  o.orelhaE.rotation.set(-pose.orelhasTras, pose.orelhaE, -pose.orelhaE * 0.5);
  o.orelhaD.rotation.set(-pose.orelhasTras, -pose.orelhaD, pose.orelhaD * 0.5);
  o.palpebraE.rotation.x = o.palpebraD.rotation.x = pose.palpebra * 1.6;
  for (let i = 0; i < 4; i += 1) o[`cauda${i}`].rotation.set(0, pose.cauda[i], pose.cauda[i] * 0.6);
}
