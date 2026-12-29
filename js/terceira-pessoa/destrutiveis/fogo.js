import * as THREE from "three";
import { criarOpcoesParticula, criarParticulas } from "./particulas.js";

const CHAMA = {
  corInicio: new THREE.Color(1, 0.82, 0.42),
  corFim: new THREE.Color(0.75, 0.12, 0.02),
  corFumaca: 0x2a2420,
  /** Partículas por segundo de um jato de pavio e por m² de poça em chamas. */
  taxaJato: 150,
  taxaPoca: 70,
};
const LUZ = { cor: 0xff7a2a, alcance: 7.5, intensidade: 14 };

/**
 * Fogo dos props: jato de chama pelo furo do tambor aceso e chamas sobre poça de óleo.
 * Partículas aditivas num só `Points` e uma luz pontual sempre na cena (intensidade 0 quando não
 * há fogo: acender e apagar não muda a contagem de luzes nem recompila shaders), posta no fogo
 * mais forte do quadro, com tremulação.
 * @param {THREE.Object3D} pai
 * @param {ReturnType<typeof import("../efeitos-mundo.js").criarEfeitosMundo>} efeitos
 */
export function criarFogo(pai, efeitos) {
  const chamas = criarParticulas(pai, { capacidade: 1400, aditivo: true, suave: 0, chama: true });
  const luz = new THREE.PointLight(LUZ.cor, 0, LUZ.alcance, 2);
  luz.castShadow = false;
  pai.add(luz);
  const o = criarOpcoesParticula();
  o.cor.copy(CHAMA.corInicio);
  o.corFim = CHAMA.corFim;
  const p = new THREE.Vector3();
  const v = new THREE.Vector3();
  const velFumaca = new THREE.Vector3();
  const pedidoLuz = new THREE.Vector3();
  let forcaPedida = 0;
  /** Força do fogo mais forte no último quadro (som). */
  let forcaQuadro = 0;
  let relogio = 0;
  let restoJato = 0;
  let restoPoca = 0;
  let restoFumaca = 0;

  /** Luz do quadro no fogo mais forte pedido. */
  function pedirLuz(ponto, forca) {
    if (forca <= forcaPedida) return;
    forcaPedida = forca;
    pedidoLuz.copy(ponto);
  }

  /**
   * Jato de chama saindo de um furo (tambor aceso).
   * @param {THREE.Vector3} ponto boca do furo
   * @param {THREE.Vector3} direcao normal do furo (unitária)
   * @param {number} forca 0..1 (cresce perto da explosão)
   */
  function jato(ponto, direcao, forca, dt) {
    restoJato += CHAMA.taxaJato * (0.5 + forca) * dt;
    while (restoJato >= 1) {
      restoJato -= 1;
      const rapidez = 2.2 + forca * 2.5 + Math.random() * 1.2;
      v.copy(direcao).multiplyScalar(rapidez);
      v.x += (Math.random() - 0.5) * 0.8;
      v.y += 0.8 + Math.random() * 0.8;
      v.z += (Math.random() - 0.5) * 0.8;
      o.vida = 0.25 + Math.random() * 0.25;
      o.tamanho = 0.12 + forca * 0.08;
      o.tamanhoFim = 0.2 + forca * 0.14;
      o.alfa = 0.9;
      o.alfaFim = 0;
      o.gravidade = -0.35;
      o.arrasto = 2.2;
      chamas.emitir(ponto, v, o);
    }
    pedirLuz(ponto, 0.6 + forca * 0.6);
    fumacar(ponto, 6, 0.25, dt);
  }

  /**
   * Chamas sobre uma poça (disco de raio `raio` em `centro`).
   * @param {number} forca 0..1 (apaga no fim)
   */
  function poca(centro, raio, forca, dt) {
    restoPoca += CHAMA.taxaPoca * Math.min(6, Math.PI * raio * raio) * forca * dt;
    while (restoPoca >= 1) {
      restoPoca -= 1;
      const ang = Math.random() * Math.PI * 2;
      const d = Math.sqrt(Math.random()) * raio * 0.85;
      p.set(centro.x + Math.cos(ang) * d, centro.y + 0.03, centro.z + Math.sin(ang) * d);
      v.set((Math.random() - 0.5) * 0.4, 1.1 + Math.random() * 1.4, (Math.random() - 0.5) * 0.4);
      o.vida = 0.45 + Math.random() * 0.45;
      // Língua de fogo: nasce larga rente à poça e afina subindo.
      o.tamanho = 0.32 + Math.random() * 0.2;
      o.tamanhoFim = 0.1 + Math.random() * 0.08;
      o.alfa = 0.75 * forca;
      o.alfaFim = 0;
      o.gravidade = -0.15;
      o.arrasto = 1.4;
      chamas.emitir(p, v, o);
    }
    p.set(centro.x, centro.y + 0.6, centro.z);
    pedirLuz(p, forca * (0.7 + Math.min(1, raio * 0.5)));
    fumacar(p, 3 + raio * 2, 0.4 + raio * 0.2, dt);
  }

  function fumacar(ponto, taxa, tamanho, dt) {
    restoFumaca += taxa * dt;
    while (restoFumaca >= 1) {
      restoFumaca -= 1;
      velFumaca.set((Math.random() - 0.5) * 0.3, 1 + Math.random() * 0.8, (Math.random() - 0.5) * 0.3);
      efeitos.fumaca.emitir(ponto, {
        velocidade: velFumaca,
        tamanho: [tamanho * 0.6, tamanho * 2.6],
        vida: 1.6 + Math.random() * 1.2,
        cor: CHAMA.corFumaca,
        alfa: 0.45,
        subida: 1,
      });
    }
  }

  function atualizar(dt) {
    relogio += dt;
    chamas.atualizar(dt);
    if (forcaPedida > 0) {
      luz.position.copy(pedidoLuz);
      const tremor = 0.75 + 0.15 * Math.sin(relogio * 31) + 0.1 * Math.sin(relogio * 57 + 1.3);
      luz.intensity = LUZ.intensidade * forcaPedida * tremor;
    } else {
      luz.intensity = 0;
    }
    forcaQuadro = forcaPedida;
    forcaPedida = 0;
  }

  return {
    jato,
    poca,
    pedirLuz,
    atualizar,
    /** Fogo mais forte do último quadro: força (0..~1.6) e onde está. */
    get forca() {
      return forcaQuadro;
    },
    posicao: luz.position,
    limpar() {
      chamas.limpar();
      luz.intensity = 0;
      forcaPedida = 0;
      forcaQuadro = 0;
    },
    liberar() {
      chamas.liberar();
      luz.removeFromParent();
      luz.dispose();
    },
  };
}
