import * as THREE from "three";

/** Pool fixo de luzes pontuais: só as fontes mais próximas da câmera acendem. */
export function criarPoolLuzes({ grupo, tamanho = 4 }) {
  const ancoras = [];
  const luzes = Array.from({ length: tamanho }, () => {
    const l = new THREE.PointLight(0xffffff, 0, 10, 2);
    grupo.add(l);
    return l;
  });
  let tempo = 0;
  return {
    adicionar(a) {
      ancoras.push(a);
    },
    atualizar(dt, observador) {
      tempo += dt;
      for (const a of ancoras) a.d = a.posicao.distanceToSquared(observador);
      ancoras.sort((a, b) => a.d - b.d);
      luzes.forEach((l, i) => {
        const a = ancoras[i];
        if (!a) {
          l.intensity = 0;
          return;
        }
        const d = Math.sqrt(a.d);
        const perto = 1 - THREE.MathUtils.smoothstep(d, 25, 40);
        const tremor = 1 + (a.tremula ?? 0) * (Math.sin(tempo * 11 + a.posicao.x) * 0.5 + Math.sin(tempo * 7.1 + a.posicao.z) * 0.5);
        l.position.copy(a.posicao);
        l.color.copy(a.cor);
        l.distance = a.alcance;
        l.intensity = a.intensidade * perto * tremor;
      });
    },
    liberar() {
      for (const l of luzes) {
        l.removeFromParent();
        l.dispose();
      }
    },
  };
}
