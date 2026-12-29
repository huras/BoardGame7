import * as THREE from "three";

const LIMITE_ARRASTE_PX = 6;
const LIMITE_CLIQUE_MS = 500;
const CLASSE_SOBRE_CASA = "vitrine__canvas--sobre-peca";

/**
 * Seleção de casas no mapa. Em vez de testar o raio contra mais de mil
 * instâncias, intersecta com o plano do mapa e converte o ponto em casa (O(1)).
 * Distingue clique de arraste (o OrbitControls usa o mesmo ponteiro): só vira
 * clique se o ponteiro mal se moveu.
 *
 * `casaNoPonto(x, z)` devolve o índice da casa ou -1; `alturaPlano()` devolve a
 * altura do plano de seleção.
 */
export function ativarPonteiroMapa({
  canvas,
  camera,
  casaNoPonto,
  alturaPlano,
  aoDestacar,
  aoClicar,
}) {
  const raio = new THREE.Raycaster();
  const ponto = new THREE.Vector2();
  const plano = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const interseccao = new THREE.Vector3();
  let destaque = -1;
  let inicio = null;

  function acertar(evento) {
    const retangulo = canvas.getBoundingClientRect();
    ponto.set(
      ((evento.clientX - retangulo.left) / retangulo.width) * 2 - 1,
      -((evento.clientY - retangulo.top) / retangulo.height) * 2 + 1
    );
    raio.setFromCamera(ponto, camera);
    plano.constant = -alturaPlano();
    if (!raio.ray.intersectPlane(plano, interseccao)) return -1;
    return casaNoPonto(interseccao.x, interseccao.z);
  }

  function trocarDestaque(casa) {
    if (casa === destaque) return;
    destaque = casa;
    canvas.classList.toggle(CLASSE_SOBRE_CASA, casa >= 0);
    aoDestacar(casa);
  }

  canvas.addEventListener("pointermove", (evento) => {
    // Durante a órbita ou o pan (botão pressionado) o destaque some
    trocarDestaque(evento.buttons ? -1 : acertar(evento));
  });

  canvas.addEventListener("pointerleave", () => trocarDestaque(-1));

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
