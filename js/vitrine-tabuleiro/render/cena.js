import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { PARAMETROS } from "../dados/parametros.js";

const ALVO_CAMERA = new THREE.Vector3(0, 0.1, 0);

function montarLuzes(cena, limiteSombra) {
  cena.add(new THREE.HemisphereLight(0xbfd8ff, 0x0a1218, 0.7));

  const sol = new THREE.DirectionalLight(0xfff1dc, 2.6);
  sol.position.set(-3.5, 7, 4.5);
  sol.castShadow = true;
  sol.shadow.mapSize.set(2048, 2048);
  sol.shadow.camera.left = -limiteSombra;
  sol.shadow.camera.right = limiteSombra;
  sol.shadow.camera.top = limiteSombra;
  sol.shadow.camera.bottom = -limiteSombra;
  sol.shadow.camera.near = 0.5;
  sol.shadow.camera.far = 20;
  sol.shadow.bias = -0.0004;
  sol.shadow.normalBias = 0.02;
  sol.shadow.radius = 3;
  cena.add(sol);

  const contraluz = new THREE.DirectionalLight(0x7ec8f0, 1.1);
  contraluz.position.set(4, 3, -5);
  cena.add(contraluz);
  return sol;
}

function montarAmbiente(renderer, cena) {
  const gerador = new THREE.PMREMGenerator(renderer);
  const ambiente = new RoomEnvironment();
  cena.environment = gerador.fromScene(ambiente, 0.04).texture;
  cena.environmentIntensity = 0.35;
  ambiente.dispose();
  gerador.dispose();
}

/**
 * Cena, câmera, controles de órbita e laço de renderização sob demanda:
 * só desenha enquanto algo muda (animação, mola ou órbita com inércia).
 * `raioEnquadramento` e `limiteSombra` podem ser trocados depois com
 * `definirEnquadramento` (tabuleiros que mudam de tamanho).
 *
 * Opções para mapas grandes: `permitirPan` liga o arrasto lateral (limitado por
 * `limitePan` em `definirEnquadramento`), `azimuteLivre` libera a rotação
 * horizontal, `faixaZoom` define a distância mínima e máxima (múltiplos do
 * enquadramento) e `sombras: false` desliga o mapa de sombras.
 */
export function criarCena(
  canvas,
  {
    raioEnquadramento = PARAMETROS.raioEnquadramento,
    limiteSombra = 4,
    permitirPan = false,
    azimuteLivre = false,
    faixaZoom = { minimo: 0.6, maximo: 1.35 },
    sombras = true,
    anguloPolarInicial = PARAMETROS.anguloPolarInicial,
    anguloPolarMin = PARAMETROS.anguloPolarMin,
    anguloPolarMax = PARAMETROS.anguloPolarMax,
    panNoPlanoDaTela = false,
  } = {}
) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: "high-performance",
  });
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = sombras;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const cena = new THREE.Scene();
  const sol = montarLuzes(cena, limiteSombra);
  sol.castShadow = sombras;
  let raioAtual = raioEnquadramento;
  montarAmbiente(renderer, cena);

  const camera = new THREE.PerspectiveCamera(PARAMETROS.campoDeVisao, 1, 0.1, 60);
  camera.position.setFromSpherical(
    new THREE.Spherical(10, anguloPolarInicial, 0)
  );
  camera.position.add(ALVO_CAMERA);

  const controles = new OrbitControls(camera, canvas);
  controles.target.copy(ALVO_CAMERA);
  controles.enablePan = permitirPan;
  controles.screenSpacePanning = panNoPlanoDaTela;
  controles.enableDamping = true;
  controles.dampingFactor = 0.09;
  controles.rotateSpeed = 0.7;
  controles.zoomSpeed = 0.6;
  controles.minPolarAngle = anguloPolarMin;
  controles.maxPolarAngle = anguloPolarMax;
  controles.minAzimuthAngle = azimuteLivre ? -Infinity : -PARAMETROS.anguloAzimuteMax;
  controles.maxAzimuthAngle = azimuteLivre ? Infinity : PARAMETROS.anguloAzimuteMax;

  /** Limite do alvo da câmera no plano do chão ({ x, z }); null = sem limite. */
  let limitePanAtual = null;

  const callbacks = [];
  let idQuadro = 0;
  let ultimoTempo = 0;
  let distanciaBase = 0;

  let emCiclo = false;

  function pedirQuadro() {
    if (idQuadro) return;
    if (!emCiclo) ultimoTempo = performance.now();
    idQuadro = requestAnimationFrame(ciclo);
  }

  function ciclo(agora) {
    idQuadro = 0;
    emCiclo = true;
    const dt = Math.min(0.05, Math.max(0.001, (agora - ultimoTempo) / 1000));
    ultimoTempo = agora;

    let continuar = false;
    for (const aoQuadro of callbacks) {
      if (aoQuadro(dt)) continuar = true;
    }
    if (controles.update(dt)) continuar = true;

    renderer.render(cena, camera);
    emCiclo = false;
    if (continuar) pedirQuadro();
  }

  /** Enquadra a placa inteira, respeitando a proporção do contêiner. */
  function redimensionar() {
    const largura = canvas.clientWidth;
    const altura = canvas.clientHeight;
    if (largura < 2 || altura < 2) return;

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(largura, altura, false);
    camera.aspect = largura / altura;
    camera.updateProjectionMatrix();

    const campoVertical = THREE.MathUtils.degToRad(camera.fov);
    const campoHorizontal = 2 * Math.atan(Math.tan(campoVertical / 2) * camera.aspect);
    const metade = Math.min(campoVertical, campoHorizontal) / 2;
    const novaDistancia = raioAtual / Math.sin(metade);

    const razao = distanciaBase ? controles.getDistance() / distanciaBase : 1;
    distanciaBase = novaDistancia;
    controles.minDistance = novaDistancia * faixaZoom.minimo;
    controles.maxDistance = novaDistancia * faixaZoom.maximo;

    // Mapas grandes ficam longe da câmera: o plano distante acompanha o enquadramento
    camera.far = Math.max(60, controles.maxDistance * 3);
    camera.updateProjectionMatrix();

    const deslocamento = camera.position.clone().sub(controles.target);
    deslocamento.setLength(novaDistancia * razao);
    camera.position.copy(controles.target).add(deslocamento);
    controles.update();
    pedirQuadro();
  }

  /** Reenquadra a câmera e a área de sombra para um tabuleiro de outro tamanho. */
  function definirEnquadramento({ raio, limiteSombra: novoLimite, limitePan = null }) {
    raioAtual = raio;
    limitePanAtual = limitePan;
    const sombra = sol.shadow.camera;
    sombra.left = -novoLimite;
    sombra.right = novoLimite;
    sombra.top = novoLimite;
    sombra.bottom = -novoLimite;
    sombra.updateProjectionMatrix();
    // Volta o alvo para o centro ao trocar de mapa, para não ficar fora do novo limite
    const deslocamentoAlvo = ALVO_CAMERA.clone().sub(controles.target);
    controles.target.add(deslocamentoAlvo);
    camera.position.add(deslocamentoAlvo);
    redimensionar();
  }

  /** Mantém o alvo da câmera dentro de `limitePan`, movendo a câmera junto. */
  function limitarAlvo() {
    if (!limitePanAtual) return;
    const alvo = controles.target;
    const x = THREE.MathUtils.clamp(alvo.x, -limitePanAtual.x, limitePanAtual.x);
    const z = THREE.MathUtils.clamp(alvo.z, -limitePanAtual.z, limitePanAtual.z);
    if (x === alvo.x && z === alvo.z) return;
    const ajuste = new THREE.Vector3(x - alvo.x, 0, z - alvo.z);
    alvo.add(ajuste);
    camera.position.add(ajuste);
  }

  /**
   * Desloca alvo e câmera no plano do chão (para pan por teclado).
   * @param {number} deltaX
   * @param {number} deltaZ
   */
  function panar(deltaX, deltaZ) {
    if (!deltaX && !deltaZ) return;
    const ajuste = new THREE.Vector3(deltaX, 0, deltaZ);
    controles.target.add(ajuste);
    camera.position.add(ajuste);
    limitarAlvo();
    pedirQuadro();
  }

  /**
   * Nível de zoom relativo ao enquadramento padrão.
   * 1 = distância base; >1 = mais perto; <1 = mais longe.
   */
  function obterNivelZoom() {
    if (!distanciaBase) return 1;
    return distanciaBase / Math.max(1e-6, controles.getDistance());
  }

  /**
   * Coloca o alvo no centro informado e ajusta a distância para caber `raio`
   * no enquadramento (peça no meio, destinos visíveis).
   * @param {{ x: number, z: number }} centro
   * @param {number} raio
   */
  function focarNoPlano(centro, raio) {
    const offset = camera.position.clone().sub(controles.target);
    const alvoY = controles.target.y;
    controles.target.set(centro.x, alvoY, centro.z);

    const campoVertical = THREE.MathUtils.degToRad(camera.fov);
    const campoHorizontal =
      2 * Math.atan(Math.tan(campoVertical / 2) * camera.aspect);
    const metade = Math.min(campoVertical, campoHorizontal) / 2;
    const distIdeal = Math.max(0.6, raio) / Math.sin(metade);
    const dist = THREE.MathUtils.clamp(
      distIdeal,
      controles.minDistance || distIdeal * 0.5,
      controles.maxDistance || distIdeal * 2,
    );
    if (offset.lengthSq() < 1e-8) {
      // Top-down: fica acima do alvo; senão, ângulo de órbita padrão
      offset.set(0, 1, 0.001);
    }
    offset.setLength(dist);
    camera.position.copy(controles.target).add(offset);
    limitarAlvo();
    controles.update();
    pedirQuadro();
  }

  /**
   * Foca um ponto do plano com nível de zoom relativo (1 = 100%, 6 = 600%).
   * @param {{ x: number, z: number }} centro
   * @param {number} nivelZoom
   */
  function focarComZoom(centro, nivelZoom) {
    const offset = camera.position.clone().sub(controles.target);
    const alvoY = controles.target.y;
    controles.target.set(centro.x, alvoY, centro.z);
    const base = distanciaBase || controles.getDistance() || 8;
    const dist = THREE.MathUtils.clamp(
      base / Math.max(0.01, nivelZoom),
      controles.minDistance || base * 0.1,
      controles.maxDistance || base * 2,
    );
    if (offset.lengthSq() < 1e-8) offset.set(0, 1, 0.001);
    offset.setLength(dist);
    camera.position.copy(controles.target).add(offset);
    limitarAlvo();
    controles.update();
    pedirQuadro();
  }

  const observador = new ResizeObserver(redimensionar);
  observador.observe(canvas);
  controles.addEventListener("change", () => {
    limitarAlvo();
    pedirQuadro();
  });
  canvas.addEventListener("webglcontextlost", (evento) => evento.preventDefault());
  canvas.addEventListener("webglcontextrestored", pedirQuadro);

  function destruir() {
    cancelAnimationFrame(idQuadro);
    observador.disconnect();
    controles.dispose();
    renderer.dispose();
  }

  return {
    renderer,
    cena,
    camera,
    controles,
    pedirQuadro,
    panar,
    obterNivelZoom,
    focarNoPlano,
    focarComZoom,
    /** Registra um callback por quadro; deve devolver true enquanto precisar de mais quadros. */
    aoQuadro(callback) {
      callbacks.push(callback);
    },
    redimensionar,
    definirEnquadramento,
    destruir,
  };
}
