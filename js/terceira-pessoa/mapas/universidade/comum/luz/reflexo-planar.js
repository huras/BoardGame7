import * as THREE from "three";

/**
 * Reflexo planar em meia resolução para pisos polidos. Desenha a cena espelhada antes do piso e
 * entrega a textura com mipmaps, que o shader do piso borra conforme a rugosidade.
 */

export const GLSL_REFLEXO_PLANAR = /* glsl */ `
uniform sampler2D uRefTex;
uniform mat4 uRefMatriz;
uniform vec3 uRefAjuste; // x: ativo, y: 1/largura, z: 1/altura
vec3 reflexoPlanar(vec3 pLocal, vec2 desvio, float rugosidade) {
  vec4 c = uRefMatriz * vec4(pLocal, 1.0);
  vec2 uv = c.xy / c.w + desvio;
  float lod = clamp(rugosidade * 9.0, 0.0, 5.0);
  /* O brilho de um piso visto rasante se estica na vertical. */
  float e = uRefAjuste.z * exp2(lod) * 1.2;
  vec3 s = textureLod(uRefTex, uv, lod).rgb * 0.4;
  s += textureLod(uRefTex, uv + vec2(0.0, e), lod).rgb * 0.2;
  s += textureLod(uRefTex, uv - vec2(0.0, e), lod).rgb * 0.2;
  s += textureLod(uRefTex, uv + vec2(0.0, e * 2.2), lod).rgb * 0.1;
  s += textureLod(uRefTex, uv - vec2(0.0, e * 2.2), lod).rgb * 0.1;
  return min(s, vec3(12.0));
}
`;

/**
 * @param {{ malha: THREE.Mesh, altura: number, paraMundo: THREE.Matrix4, escala?: number, ocultar?: () => THREE.Object3D[] }} o
 *   altura: Y do plano no mundo · paraMundo: matriz local -> mundo do prédio
 */
export function criarReflexoPlanar({ malha, altura, paraMundo, escala = 0.5, ocultar = () => [] }) {
  const alvo = new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const cam = new THREE.PerspectiveCamera();
  const uniformes = {
    uRefTex: { value: alvo.texture },
    uRefMatriz: { value: new THREE.Matrix4() },
    uRefAjuste: { value: new THREE.Vector3(0, 1 / 16, 1 / 16) },
  };
  const tam = new THREE.Vector2();
  const olho = new THREE.Vector3();
  const frente = new THREE.Vector3();
  const cima = new THREE.Vector3();
  const mira = new THREE.Vector3();
  const plano = new THREE.Plane();
  const corte = new THREE.Vector4();
  const q = new THREE.Vector4();
  const normal = new THREE.Vector3(0, 1, 0);
  const vies = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  let ligado = true;
  let desenhando = false;

  function desenhar(renderer, cena, camera) {
    if (desenhando) return;
    olho.setFromMatrixPosition(camera.matrixWorld);
    if (!ligado || !camera.isPerspectiveCamera || camera.parent?.isCubeCamera || olho.y <= altura + 0.05) {
      uniformes.uRefAjuste.value.x = 0;
      return;
    }
    const atual = renderer.getRenderTarget();
    if (atual) tam.set(atual.width, atual.height);
    else renderer.getDrawingBufferSize(tam);
    const w = Math.max(16, Math.round(tam.x * escala)), h = Math.max(16, Math.round(tam.y * escala));
    if (alvo.width !== w || alvo.height !== h) alvo.setSize(w, h);

    frente.set(0, 0, -1).transformDirection(camera.matrixWorld);
    cima.set(0, 1, 0).transformDirection(camera.matrixWorld);
    cam.position.set(olho.x, 2 * altura - olho.y, olho.z);
    mira.copy(cam.position).add(frente.setY(-frente.y));
    cam.up.set(cima.x, -cima.y, cima.z);
    cam.lookAt(mira);
    cam.near = camera.near;
    cam.far = camera.far;
    cam.updateMatrixWorld();
    cam.projectionMatrix.copy(camera.projectionMatrix);
    uniformes.uRefMatriz.value.multiplyMatrices(vies, cam.projectionMatrix).multiply(cam.matrixWorldInverse).multiply(paraMundo);

    /* Plano próximo oblíquo: corta o que está abaixo do piso. */
    plano.set(normal, -altura + 0.01).applyMatrix4(cam.matrixWorldInverse);
    corte.set(plano.normal.x, plano.normal.y, plano.normal.z, plano.constant);
    const e = cam.projectionMatrix.elements;
    q.set((Math.sign(corte.x) + e[8]) / e[0], (Math.sign(corte.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]);
    corte.multiplyScalar(2 / corte.dot(q));
    e[2] = corte.x;
    e[6] = corte.y;
    e[10] = corte.z + 1 - 0.003;
    e[14] = corte.w;
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();

    const escondidos = [malha, ...ocultar()].filter((o) => o?.visible);
    for (const o of escondidos) o.visible = false;
    const sombraAuto = renderer.shadowMap.autoUpdate;
    const xr = renderer.xr.enabled;
    desenhando = true;
    renderer.shadowMap.autoUpdate = false;
    renderer.xr.enabled = false;
    renderer.setRenderTarget(alvo);
    renderer.state.buffers.depth.setMask(true);
    if (renderer.autoClear === false) renderer.clear();
    renderer.render(cena, cam);
    renderer.xr.enabled = xr;
    renderer.shadowMap.autoUpdate = sombraAuto;
    renderer.setRenderTarget(atual);
    const vp = camera.viewport;
    if (vp !== undefined) renderer.state.viewport(vp);
    for (const o of escondidos) o.visible = true;
    desenhando = false;
    uniformes.uRefAjuste.value.set(1, 1 / w, 1 / h);
  }

  malha.onBeforeRender = desenhar;
  return {
    uniformes,
    definir(v) {
      ligado = v;
      if (!v) uniformes.uRefAjuste.value.x = 0;
    },
    liberar() {
      malha.onBeforeRender = () => {};
      alvo.dispose();
    },
  };
}
