import { criarSorteio, limitar } from "../../../comum/ruido.js";

export const LIMITES = Object.freeze({ guinada: 0.3, arfagem: 0.12, olho: 0.25, peso: 0.012, respiro: 1 });

const aproxima = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

/**
 * Comportamento ocioso: respiração, troca de peso, piscadas e olhar.
 * `alvo` em -1..1, com x para a direita da tela e y para baixo.
 */
export function criarComportamento({ semente = 1 } = {}) {
  const s = criarSorteio(semente);
  const fase = s() * 20, ritmo = 1.3 + s() * 0.4;
  const pose = { respiro: 0, peso: 0, guinada: 0, arfagem: 0, inclina: 0, olhoX: 0, olhoY: 0, piscar: 0, bracos: 0 };
  let t = fase, proxPisca = 1 + s() * 3, pisca = -1, proxOlhar = 2 + s() * 3, reacao = 0, atenta = 0;
  const vago = { x: 0, y: 0 };
  let sacada = 0, proxSacada = 0;

  return {
    pose,
    reagir() {
      reacao = 1;
      if (pisca < 0 && s() < 0.6) pisca = 0;
    },
    iniciar() {
      atenta = 1;
    },
    atualizar(dt, alvo, intensidade = 1) {
      t += dt;
      reacao = Math.max(0, reacao - dt * 0.8);
      pose.respiro = Math.sin(t * ritmo) * (0.4 + 0.6 * intensidade);
      pose.peso = (Math.sin(t * 0.31) * 0.7 + Math.sin(t * 0.53 + 1) * 0.3) * LIMITES.peso * intensidade;
      pose.bracos = Math.sin(t * ritmo - 0.6) * 0.008 * intensidade;

      proxOlhar -= dt;
      if (proxOlhar <= 0) {
        proxOlhar = 3 + s() * 5;
        const solto = s() < 0.45;
        vago.x = solto ? (s() * 2 - 1) * 0.8 : 0;
        vago.y = solto ? (s() - 0.4) * 0.6 : 0;
      }
      proxSacada -= dt;
      if (proxSacada <= 0) {
        proxSacada = 0.6 + s() * 2;
        sacada = (s() - 0.5) * 0.06;
      }
      const foco = 1 - atenta;
      const ax = limitar((alvo.x * 0.7 + vago.x * 0.6) * foco, -1, 1) * intensidade;
      const ay = limitar((alvo.y * 0.7 + vago.y * 0.6) * foco, -1, 1) * intensidade;
      const aceno = Math.sin(reacao * Math.PI) * 0.04 * intensidade;
      pose.guinada = limitar(aproxima(pose.guinada, ax * LIMITES.guinada * 0.8, 2.5, dt), -LIMITES.guinada, LIMITES.guinada);
      pose.arfagem = limitar(aproxima(pose.arfagem, ay * 0.07 + aceno, 4, dt), -LIMITES.arfagem, LIMITES.arfagem);
      pose.inclina = aproxima(pose.inclina, -ax * 0.03 + Math.sin(reacao * Math.PI) * 0.025 * intensidade, 3, dt);
      pose.olhoX = limitar(aproxima(pose.olhoX, ax * 0.18 + sacada * intensidade, 18, dt), -LIMITES.olho, LIMITES.olho);
      pose.olhoY = limitar(aproxima(pose.olhoY, ay * 0.1, 18, dt), -0.15, 0.15);

      proxPisca -= dt;
      if (proxPisca <= 0 && pisca < 0) {
        pisca = 0;
        proxPisca = 2.5 + s() * 4;
      }
      if (pisca >= 0) {
        pisca += dt / 0.22;
        pose.piscar = Math.sin(Math.min(1, pisca) * Math.PI);
        if (pisca >= 1) {
          pisca = -1;
          pose.piscar = 0;
        }
      }
      return pose;
    },
  };
}

/** Guarda a pose de pé das juntas do manequim para a animação ociosa. */
export function guardarRepouso(articulacoes) {
  const nomes = ["Hips", "Spine", "Spine2", "LeftArm", "RightArm", "LeftUpLeg", "RightUpLeg", "LeftFoot", "RightFoot"];
  return Object.fromEntries(nomes.map((nome) => {
    const o = articulacoes[nome];
    return [nome, { x: o.position.x, y: o.position.y, rx: o.rotation.x, rz: o.rotation.z }];
  }));
}

/** Pose ociosa no esqueleto esculpido das exploradoras anteriores. */
export function aplicarPoseEscultura(p, o) {
  o.quadril.position.x = o.quadril.userData.base.x + p.peso;
  // As pernas compensam o deslocamento para os pés ficarem plantados.
  const comp = -p.peso / 0.82;
  o.coxaE.rotation.z = o.coxaD.rotation.z = comp;
  o.peE.rotation.z = o.peD.rotation.z = -comp;
  o.coluna.rotation.z = -p.peso * 1.2;
  o.peito.rotation.z = p.peso * 0.6;
  o.peito.rotation.x = -p.respiro * 0.008;
  o.peito.position.y = o.peito.userData.base.y + p.respiro * 0.002;
  o.bracoE.rotation.z = p.bracos;
  o.bracoD.rotation.z = -p.bracos;
  o.pescoco.rotation.set(p.arfagem * 0.4, p.guinada * 0.4, p.inclina * 0.4, "YXZ");
  o.cabeca.rotation.set(p.arfagem * 0.6, p.guinada * 0.6, p.inclina * 0.6, "YXZ");
}

export function aplicarPose(p, articulacoes, repouso) {
  const hips = articulacoes.Hips;
  hips.position.x = repouso.Hips.x + p.peso;
  // As pernas compensam o deslocamento para os pés ficarem plantados.
  const comp = -p.peso / 0.82;
  articulacoes.LeftUpLeg.rotation.z = repouso.LeftUpLeg.rz + comp;
  articulacoes.RightUpLeg.rotation.z = repouso.RightUpLeg.rz + comp;
  articulacoes.LeftFoot.rotation.z = repouso.LeftFoot.rz - comp;
  articulacoes.RightFoot.rotation.z = repouso.RightFoot.rz - comp;
  articulacoes.Spine.rotation.z = repouso.Spine.rz - p.peso * 1.2;
  articulacoes.Spine2.rotation.z = repouso.Spine2.rz + p.peso * 0.6;
  articulacoes.Spine2.rotation.x = repouso.Spine2.rx - p.respiro * 0.008;
  articulacoes.Spine2.position.y = repouso.Spine2.y + p.respiro * 0.002;
  articulacoes.LeftArm.rotation.z = repouso.LeftArm.rz + p.bracos;
  articulacoes.RightArm.rotation.z = repouso.RightArm.rz - p.bracos;
}
