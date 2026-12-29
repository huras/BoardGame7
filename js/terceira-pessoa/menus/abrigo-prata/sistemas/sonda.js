import * as THREE from "three";
import { DISTANCIA_FOCO } from "../layout/enquadramento.js";

/**
 * Captura uma única vez o entorno no ponto das personagens. Um painel claro fora de quadro,
 * atrás da câmera, faz o papel do céu aberto e desenha o brilho no tecido acetinado.
 */
export function capturarSonda({ cena, renderer, perfil }) {
  const geo = new THREE.PlaneGeometry(5, 2.5);
  const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.55, 1.6), side: THREE.DoubleSide });
  const painel = new THREE.Mesh(geo, mat);
  painel.position.set(-1.2, 2.2, 0.8);
  painel.lookAt(0, 1.1, -DISTANCIA_FOCO);
  cena.add(painel);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const alvo = pmrem.fromScene(cena, 0.02, 0.1, 80, { size: perfil.sonda, position: new THREE.Vector3(0.05, 1.15, -DISTANCIA_FOCO) });
  pmrem.dispose();
  painel.removeFromParent();
  geo.dispose();
  mat.dispose();
  renderer.setRenderTarget(null);
  return { textura: alvo.texture, liberar: () => alvo.dispose() };
}
