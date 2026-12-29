import * as THREE from "three";

/**
 * Pool de luzes pontuais: a caverna tem dezenas de fontes (lava, cascatas, escotilhas, estações,
 * propulsores) mas só `TAMANHO_POOL` PointLights existem. A cada quadro as âncoras das salas
 * visíveis mais fortes perto do observador (a câmera) ganham uma luz; trocas acontecem com fade
 * (sem estalo) e a quantidade de luzes nunca muda (sem recompilar shader).
 *
 * Âncora: { sala, posicao: Vector3, cor: Color, intensidade, alcance, tremula?, preenchimento? } — objetos vivos,
 * quem é dono atualiza posição, cor e intensidade.
 * `preenchimento` reserva vagas: a lava perto da câmera não pode apagar a luz do teto.
 */

const TAMANHO_POOL = 10;
/** Vagas só para o preenchimento de parede e teto das salas de rocha. */
const VAGAS_PREENCHIMENTO = 4;
/** Velocidade do fade (1/s). */
const TAXA_FADE = 5;
/** Escala geral (as intensidades das âncoras são relativas). */
const ESCALA = 6;

/**
 * @typedef {{ sala: string, posicao: THREE.Vector3, cor: THREE.Color, intensidade: number, alcance: number, tremula?: number, preenchimento?: boolean }} AncoraLuz
 */

/**
 * @param {{ grupo: THREE.Object3D }} p
 */
export function criarLuzesCaverna({ grupo }) {
  /** @type {AncoraLuz[]} */
  const ancoras = [];
  const vagas = Array.from({ length: TAMANHO_POOL }, () => {
    const luz = new THREE.PointLight(0xffffff, 0, 8, 2);
    luz.castShadow = false;
    grupo.add(luz);
    return { luz, ancora: /** @type {AncoraLuz | null} */ (null), fator: 0, saindo: false };
  });
  const desejadas = new Set();
  const pontuadas = [];
  const preenchimentos = [];
  let tempo = 0;

  /** Relevância: intensidade pelo inverso da distância (alcance amortece). */
  function pontuar(a, foco) {
    const d = a.posicao.distanceTo(foco);
    return (a.intensidade * a.alcance) / (1 + d * d * 0.08);
  }

  return {
    /** @param {AncoraLuz | AncoraLuz[]} a */
    adicionar(a) {
      if (Array.isArray(a)) ancoras.push(...a);
      else ancoras.push(a);
    },
    /**
     * @param {number} dt
     * @param {THREE.Vector3} foco
     * @param {Set<string>} salasVisiveis
     */
    atualizar(dt, foco, salasVisiveis) {
      tempo += dt;
      pontuadas.length = 0;
      preenchimentos.length = 0;
      for (const a of ancoras) {
        if (a.intensidade <= 0.01 || !salasVisiveis.has(a.sala)) continue;
        a._nota = pontuar(a, foco);
        if (a.preenchimento) preenchimentos.push(a);
        else pontuadas.push(a);
      }
      preenchimentos.sort((x, y) => y._nota - x._nota);
      pontuadas.sort((x, y) => y._nota - x._nota);
      desejadas.clear();
      const nFill = Math.min(VAGAS_PREENCHIMENTO, preenchimentos.length);
      for (let i = 0; i < nFill; i += 1) desejadas.add(preenchimentos[i]);
      const vagasLivres = TAMANHO_POOL - nFill;
      for (let i = 0; i < Math.min(vagasLivres, pontuadas.length); i += 1) desejadas.add(pontuadas[i]);
      for (let i = nFill; i < preenchimentos.length && desejadas.size < TAMANHO_POOL; i += 1) desejadas.add(preenchimentos[i]);

      // Quem saiu da lista apaga; as vagas livres recebem as novas.
      for (const v of vagas) if (v.ancora && !desejadas.has(v.ancora)) v.saindo = true;
      for (const a of desejadas) {
        let tem = false;
        for (const v of vagas) {
          if (v.ancora === a) {
            v.saindo = false;
            tem = true;
            break;
          }
        }
        if (tem) continue;
        const livre = vagas.find((v) => !v.ancora);
        if (!livre) continue;
        livre.ancora = a;
        livre.fator = 0;
        livre.saindo = false;
      }

      for (const v of vagas) {
        const a = v.ancora;
        // Luz sem âncora fica visível com intensidade 0: esconder mudaria a contagem de luzes do shader.
        if (!a) {
          v.luz.intensity = 0;
          continue;
        }
        v.fator += (v.saindo ? -1 : 1) * TAXA_FADE * dt;
        if (v.fator <= 0) {
          v.ancora = null;
          v.fator = 0;
          v.luz.intensity = 0;
          continue;
        }
        v.fator = Math.min(1, v.fator);
        const t = a.tremula ?? 0;
        const tremor = t ? 1 + t * (Math.sin(tempo * 13.1 + a.posicao.x) * 0.5 + Math.sin(tempo * 7.3 + a.posicao.z * 1.7) * 0.5) : 1;
        v.luz.position.copy(a.posicao);
        v.luz.color.copy(a.cor);
        v.luz.distance = a.alcance;
        v.luz.intensity = a.intensidade * ESCALA * v.fator * tremor;
      }
    },
    liberar() {
      for (const v of vagas) {
        v.luz.removeFromParent();
        v.luz.dispose();
      }
      ancoras.length = 0;
    },
  };
}
