import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

/**
 * Viewport Three.js reutilizável: renderer + câmera + órbita + luzes de selva.
 * @param {HTMLCanvasElement} canvas
 */
export function criarCenaPreview(canvas) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: "high-performance",
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setClearColor(0x0a1210, 1);
  renderer.info.autoReset = true;

  const cena = new THREE.Scene();
  cena.fog = new THREE.Fog(0x0a1210, 8, 22);

  const camera = new THREE.PerspectiveCamera(40, 1, 0.04, 80);
  camera.position.set(2.6, 2.1, 3.4);

  const controles = new OrbitControls(camera, canvas);
  controles.enableDamping = true;
  controles.dampingFactor = 0.055;
  controles.target.set(0, 0.7, 0);
  controles.minDistance = 0.6;
  controles.maxDistance = 18;
  controles.maxPolarAngle = Math.PI * 0.495;

  const hemi = new THREE.HemisphereLight(0xd0e8c4, 0x4a3a22, 1.05);
  cena.add(hemi);

  const sol = new THREE.DirectionalLight(0xfff0d8, 1.32);
  sol.position.set(4.2, 7.5, 3.2);
  sol.castShadow = true;
  sol.shadow.mapSize.set(1024, 1024);
  sol.shadow.camera.near = 0.4;
  sol.shadow.camera.far = 24;
  sol.shadow.camera.left = -5;
  sol.shadow.camera.right = 5;
  sol.shadow.camera.top = 5;
  sol.shadow.camera.bottom = -5;
  sol.shadow.bias = -0.0008;
  if ("intensity" in sol.shadow) sol.shadow.intensity = 0.7;
  cena.add(sol);
  cena.add(sol.target);

  const fill = new THREE.DirectionalLight(0x9bb8d4, 0.36);
  fill.position.set(-5, 4.5, -3);
  cena.add(fill);

  const chao = new THREE.Mesh(
    new THREE.CircleGeometry(6, 64),
    new THREE.MeshStandardMaterial({
      color: 0x2f4a34,
      roughness: 0.94,
      metalness: 0.02,
    }),
  );
  chao.rotation.x = -Math.PI / 2;
  chao.receiveShadow = true;
  chao.name = "chao-preview";
  cena.add(chao);

  const grade = new THREE.GridHelper(8, 16, 0x6a8060, 0x243028);
  grade.position.y = 0.003;
  grade.name = "grade-preview";
  cena.add(grade);

  /** @type {THREE.Group} */
  const conteudo = new THREE.Group();
  conteudo.name = "conteudo-vegetacao";
  cena.add(conteudo);

  const caixa = new THREE.Box3();
  const centro = new THREE.Vector3();
  const tamanho = new THREE.Vector3();

  /**
   * Enquadra o conteúdo atual (esfera envolvente).
   * @param {number} [padding]
   */
  function enquadrar(padding = 1.55) {
    caixa.setFromObject(conteudo);
    if (caixa.isEmpty()) {
      controles.target.set(0, 0.55, 0);
      camera.position.set(2.4, 1.8, 3.0);
      controles.update();
      return;
    }
    caixa.getCenter(centro);
    caixa.getSize(tamanho);
    const raio =
      Math.max(tamanho.x, tamanho.y, tamanho.z) * 0.5 * padding || 1;
    const fov = (camera.fov * Math.PI) / 180;
    const dist = raio / Math.sin(fov * 0.5);
    const dir = new THREE.Vector3(0.72, 0.55, 0.85).normalize();
    controles.target.copy(centro);
    camera.position.copy(centro).addScaledVector(dir, dist);
    controles.minDistance = Math.max(0.35, raio * 0.35);
    controles.maxDistance = Math.max(8, dist * 3.2);
    camera.near = Math.max(0.02, dist / 200);
    camera.far = Math.max(40, dist * 8);
    camera.updateProjectionMatrix();
    controles.update();
  }

  /**
   * @param {boolean} visivel
   */
  function definirGrade(visivel) {
    grade.visible = visivel;
  }

  /**
   * @param {boolean} visivel
   */
  function definirChao(visivel) {
    chao.visible = visivel;
  }

  function redimensionar() {
    const ret = canvas.getBoundingClientRect();
    const w = Math.max(1, Math.floor(ret.width));
    const h = Math.max(1, Math.floor(ret.height));
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  /**
   * Libera meshes filhos do grupo de conteúdo (geos/mats próprios).
   * @param {(obj: THREE.Object3D) => boolean} [preservar]
   */
  function limparConteudo(preservar) {
    const remover = [...conteudo.children];
    for (const filho of remover) {
      if (preservar?.(filho)) continue;
      conteudo.remove(filho);
      filho.traverse((o) => {
        // Arquétipos reutilizam BufferGeometry do cache — não dispose.
        if (o.geometry && !o.userData?.geoCompartilhada) {
          o.geometry.dispose?.();
        }
        const mats = o.material
          ? Array.isArray(o.material)
            ? o.material
            : [o.material]
          : [];
        for (const m of mats) {
          if (!m || m.userData?.compartilhado) continue;
          m.dispose?.();
        }
      });
    }
  }

  return {
    renderer,
    cena,
    camera,
    controles,
    sol,
    conteudo,
    chao,
    grade,
    enquadrar,
    definirGrade,
    definirChao,
    redimensionar,
    limparConteudo,
  };
}
