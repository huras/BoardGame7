import * as THREE from "three";

/**
 * Raycast drag de peças + órbita quando ocioso.
 */
export function criarEntrada({ canvas, camera, cena, aoInicioArraste, aoMoverArraste, aoFimArraste, aoResetPeca }) {
  const raycaster = new THREE.Raycaster();
  const ponteiroNdc = new THREE.Vector2();
  const planoArraste = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.55);
  const hit = new THREE.Vector3();
  const offset = new THREE.Vector3();

  let pecaAtiva = null;
  let arrastando = false;
  let pointerId = null;

  function atualizarNdc(evento) {
    const ret = canvas.getBoundingClientRect();
    ponteiroNdc.x = ((evento.clientX - ret.left) / ret.width) * 2 - 1;
    ponteiroNdc.y = -((evento.clientY - ret.top) / ret.height) * 2 + 1;
  }

  function coletarArrastaveis() {
    const lista = [];
    cena.grupoPecas.traverse((o) => {
      if (o.userData?.arrastavel) lista.push(o);
    });
    cena.grupoBandeja.traverse((o) => {
      if (o.userData?.arrastavel) lista.push(o);
    });
    return lista;
  }

  function encontrarPeca(intersects) {
    for (const hitObj of intersects) {
      let o = hitObj.object;
      while (o && !o.userData?.arrastavel) o = o.parent;
      if (o?.userData?.arrastavel) return o;
    }
    return null;
  }

  function pontoNoPlano() {
    raycaster.setFromCamera(ponteiroNdc, camera);
    if (raycaster.ray.intersectPlane(planoArraste, hit)) return hit.clone();
    return null;
  }

  function emPointerDown(evento) {
    if (evento.button !== 0) return;
    atualizarNdc(evento);
    raycaster.setFromCamera(ponteiroNdc, camera);
    const alvos = coletarArrastaveis();
    const meshes = [];
    for (const p of alvos) {
      p.traverse((o) => {
        if (o.isMesh) meshes.push(o);
      });
    }
    const hits = raycaster.intersectObjects(meshes, false);
    const peca = encontrarPeca(hits);
    if (!peca) return;

    evento.preventDefault();
    evento.stopPropagation();
    pointerId = evento.pointerId;
    canvas.setPointerCapture?.(pointerId);
    arrastando = true;
    pecaAtiva = peca;
    canvas.classList.add("esta-arrastando");

    const ponto = pontoNoPlano();
    if (ponto) {
      offset.copy(peca.position).sub(ponto);
      offset.y = 0;
    } else {
      offset.set(0, 0, 0);
    }

    aoInicioArraste?.(peca);
  }

  function emPointerMove(evento) {
    if (!arrastando || !pecaAtiva) return;
    if (pointerId != null && evento.pointerId !== pointerId) return;
    atualizarNdc(evento);
    const ponto = pontoNoPlano();
    if (!ponto) return;
    const alvo = ponto.add(offset);
    alvo.y = Math.max(0.55, pecaAtiva.position.y);
    aoMoverArraste?.(pecaAtiva, alvo);
  }

  function emPointerUp(evento) {
    if (!arrastando) return;
    if (pointerId != null && evento.pointerId !== pointerId) return;
    const peca = pecaAtiva;
    arrastando = false;
    pecaAtiva = null;
    pointerId = null;
    canvas.classList.remove("esta-arrastando");
    canvas.releasePointerCapture?.(evento.pointerId);
    if (peca) {
      atualizarNdc(evento);
      const ponto = pontoNoPlano();
      aoFimArraste?.(peca, ponto ?? peca.position.clone());
    }
  }

  function emTecla(evento) {
    if (evento.key === "Escape" && arrastando && pecaAtiva) {
      const peca = pecaAtiva;
      arrastando = false;
      pecaAtiva = null;
      canvas.classList.remove("esta-arrastando");
      aoFimArraste?.(peca, peca.position.clone(), { cancelado: true });
    }
    if ((evento.key === "r" || evento.key === "R") && !arrastando) {
      atualizarNdc(
        /** @type {any} */ ({
          clientX: canvas.getBoundingClientRect().left + canvas.clientWidth / 2,
          clientY: canvas.getBoundingClientRect().top + canvas.clientHeight / 2,
        })
      );
      // reset da última hover não disponível — usa seleção por ray no centro
      aoResetPeca?.();
    }
  }

  function anexar() {
    canvas.addEventListener("pointerdown", emPointerDown, true);
    canvas.addEventListener("pointermove", emPointerMove);
    canvas.addEventListener("pointerup", emPointerUp);
    canvas.addEventListener("pointercancel", emPointerUp);
    window.addEventListener("keydown", emTecla);
    return () => {
      canvas.removeEventListener("pointerdown", emPointerDown, true);
      canvas.removeEventListener("pointermove", emPointerMove);
      canvas.removeEventListener("pointerup", emPointerUp);
      canvas.removeEventListener("pointercancel", emPointerUp);
      window.removeEventListener("keydown", emTecla);
    };
  }

  return {
    anexar,
    get arrastando() {
      return arrastando;
    },
    get pecaAtiva() {
      return pecaAtiva;
    },
  };
}
