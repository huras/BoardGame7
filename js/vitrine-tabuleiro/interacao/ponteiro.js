import * as THREE from "three";

const LIMITE_ARRASTE_PX = 6;
const LIMITE_CLIQUE_MS = 500;

/**
 * Seleção por raycast. Distingue clique de arraste de órbita (OrbitControls
 * usa o mesmo ponteiro): só vira clique se o ponteiro mal se moveu.
 */
export function ativarPonteiro({ canvas, camera, malhas, aoDestacar, aoClicar }) {
  const raio = new THREE.Raycaster();
  const ponto = new THREE.Vector2();
  let destaqueId = null;
  let inicio = null;

  function acertar(evento) {
    const retangulo = canvas.getBoundingClientRect();
    ponto.set(
      ((evento.clientX - retangulo.left) / retangulo.width) * 2 - 1,
      -((evento.clientY - retangulo.top) / retangulo.height) * 2 + 1
    );
    raio.setFromCamera(ponto, camera);
    return raio.intersectObjects(malhas, false)[0]?.object.userData.id ?? null;
  }

  function trocarDestaque(id) {
    if (id === destaqueId) return;
    destaqueId = id;
    canvas.classList.toggle("vitrine__canvas--sobre-peca", id !== null);
    aoDestacar(id);
  }

  canvas.addEventListener("pointermove", (evento) => {
    // Durante a órbita (botão pressionado) o destaque some para não competir
    trocarDestaque(evento.buttons ? null : acertar(evento));
  });

  canvas.addEventListener("pointerleave", () => trocarDestaque(null));

  canvas.addEventListener("pointerdown", (evento) => {
    inicio = { x: evento.clientX, y: evento.clientY, tempo: performance.now() };
  });

  canvas.addEventListener("pointerup", (evento) => {
    if (!inicio) return;
    const deslocamento = Math.hypot(evento.clientX - inicio.x, evento.clientY - inicio.y);
    const duracao = performance.now() - inicio.tempo;
    inicio = null;
    if (deslocamento > LIMITE_ARRASTE_PX || duracao > LIMITE_CLIQUE_MS) return;
    aoClicar(acertar(evento));
  });
}
