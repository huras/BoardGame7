import * as THREE from "three";

/**
 * Marcador da auto-mira: um losango pequeno projetado no peito do alvo escolhido pelo tiro do
 * quadril. `data-troca` reinicia o pulso quando o alvo muda. Só escreve no DOM quando muda.
 * @param {HTMLElement | null} elemento `[data-auto-mira]`
 */
export function criarHudAutoMira(elemento) {
  const projetado = new THREE.Vector3();
  let visivel = null;
  let x = "";
  let y = "";
  let alvoEscrito = null;
  let disparando = null;

  return {
    /**
     * @param {{ alvo: object | null, ponto: THREE.Vector3, camera: THREE.Camera, disparando: boolean }} e
     *   alvo: chave do alvo (a troca reinicia o pulso) · disparando: tiro do quadril em curso (acende)
     */
    atualizar(e) {
      if (!elemento) return;
      let mostrar = e.alvo !== null;
      if (mostrar) {
        projetado.copy(e.ponto).project(e.camera);
        mostrar = projetado.z < 1 && Math.abs(projetado.x) <= 1.05 && Math.abs(projetado.y) <= 1.05;
      }
      if (mostrar !== visivel) {
        visivel = mostrar;
        elemento.hidden = !mostrar;
      }
      if (!mostrar) {
        alvoEscrito = null;
        return;
      }
      if (e.alvo !== alvoEscrito) {
        alvoEscrito = e.alvo;
        // Reinicia a animação de aquisição.
        elemento.removeAttribute("data-troca");
        void elemento.offsetWidth;
        elemento.setAttribute("data-troca", "");
      }
      if (e.disparando !== disparando) {
        disparando = e.disparando;
        elemento.toggleAttribute("data-disparando", disparando);
      }
      const nx = `${((projetado.x + 1) * 50).toFixed(2)}%`;
      const ny = `${((1 - projetado.y) * 50).toFixed(2)}%`;
      if (nx !== x) {
        x = nx;
        elemento.style.left = nx;
      }
      if (ny !== y) {
        y = ny;
        elemento.style.top = ny;
      }
    },
    esconder() {
      if (elemento) elemento.hidden = true;
      visivel = false;
      alvoEscrito = null;
    },
  };
}
