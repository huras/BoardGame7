import * as THREE from "three";

export const RAIO_TORRE = 7;
export const ALTURA_ANDAR = 5;
export const BASE_TORRE = 0.8;

const LADOS = 12;
const DEGRAUS = 16;
const ANDARES_ABAIXO = 40;
const TOTAL_SLOTS = 140;
const VOLTA = Math.PI * 2;
const ANGULO_FACE = VOLTA / LADOS;
const APOTEMA = RAIO_TORRE * Math.cos(Math.PI / LADOS);
export const ANGULO_PORTAO = ANGULO_FACE * 0.5;
const ANGULO_INICIO_ESCADA = ANGULO_PORTAO + ANGULO_FACE;
const RAIO_DEGRAU = RAIO_TORRE + 1.25;
const RAIO_CORRIMAO = RAIO_TORRE + 2.3;
const SUBIDA_DEGRAU = ALTURA_ANDAR / DEGRAUS;
const CORDA_CORRIMAO = 2 * RAIO_CORRIMAO * Math.sin(Math.PI / DEGRAUS);
const MATRIZ_OCULTA = new THREE.Matrix4().makeScale(0, 0, 0);

const CORES_ESTANDARTE = [0x8a1c1c, 0x2a3a7a, 0x5a2a6a, 0x1f5a3a, 0x7a5a1a].map(
  (c) => new THREE.Color(c),
);
const CORES_RUNA = [0x4fe0ff, 0xb070ff, 0x60ff9a].map((c) => new THREE.Color(c));

function hash(i, k) {
  const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function anguloDaFace(k) {
  return (k + 0.5) * ANGULO_FACE;
}

function alturaEscadaNaFace(k) {
  const frac = (anguloDaFace(k) - ANGULO_INICIO_ESCADA) / VOLTA;
  return (frac - Math.floor(frac)) * ALTURA_ANDAR;
}

const FACES_JANELA = [];
const FACES_TOCHA = [];
const FACES_SETEIRA = [];
const FACES_GAIOLA = [];
for (let k = 0; k < LADOS; k++) {
  const h = alturaEscadaNaFace(k);
  if (h < 1.0 || h > 4.0) FACES_JANELA.push(k);
  if (h >= 1.0 && h <= 2.6) FACES_TOCHA.push(k);
  if (h > 2.6 && h <= 4.0) FACES_SETEIRA.push(k);
  if (h <= 1.5) FACES_GAIOLA.push(k);
}

export function criarTexturaPedra() {
  const tela = document.createElement("canvas");
  tela.width = 512;
  tela.height = 512;
  const g = tela.getContext("2d");
  g.fillStyle = "#231f1b";
  g.fillRect(0, 0, 512, 512);
  const linhas = 8;
  const colunas = 6;
  const alt = 512 / linhas;
  const larg = 512 / colunas;
  for (let l = 0; l < linhas; l++) {
    const desloc = (l % 2) * (larg / 2);
    for (let c = -1; c <= colunas; c++) {
      const x = c * larg + desloc;
      const y = l * alt;
      const v = 66 + Math.random() * 42;
      g.fillStyle = `rgb(${v + 10},${v + 3},${v - 8})`;
      g.fillRect(x + 3, y + 3, larg - 6, alt - 6);
      for (let n = 0; n < 16; n++) {
        g.fillStyle = `rgba(0,0,0,${Math.random() * 0.2})`;
        g.fillRect(
          x + 3 + Math.random() * (larg - 12),
          y + 3 + Math.random() * (alt - 10),
          4 + Math.random() * 16,
          3 + Math.random() * 8,
        );
      }
      if (Math.random() < 0.22) {
        g.fillStyle = "rgba(70,92,38,0.38)";
        g.fillRect(x + 3, y + alt - 15, larg - 6, 12);
      }
    }
  }
  const tex = new THREE.CanvasTexture(tela);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

function criarTexturaEstandarte() {
  const tela = document.createElement("canvas");
  tela.width = 128;
  tela.height = 320;
  const g = tela.getContext("2d");
  g.fillStyle = "#ffffff";
  g.fillRect(0, 0, 128, 320);
  g.fillStyle = "#e8d08a";
  g.fillRect(0, 0, 128, 14);
  g.fillRect(8, 0, 8, 320);
  g.fillRect(112, 0, 8, 320);
  g.beginPath();
  g.arc(64, 130, 30, 0, Math.PI * 2);
  g.lineWidth = 8;
  g.strokeStyle = "#e8d08a";
  g.stroke();
  g.beginPath();
  g.arc(64, 130, 10, 0, Math.PI * 2);
  g.fillStyle = "#e8d08a";
  g.fill();
  g.fillStyle = "#ffffff";
  g.beginPath();
  g.moveTo(0, 320);
  g.lineTo(64, 270);
  g.lineTo(128, 320);
  g.fill();
  const tex = new THREE.CanvasTexture(tela);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Torre-masmorra infinita: um pool de andares instanciados que é reciclado
 * conforme o foco da câmera sobe ou desce.
 */
export function criarTorre() {
  const grupo = new THREE.Group();
  const disposaveis = [];
  const conjuntos = [];
  const aux = new THREE.Object3D();

  const texPedra = criarTexturaPedra();
  texPedra.repeat.set(8, 1);
  const texBase = texPedra.clone();
  texBase.repeat.set(10, 0.2);
  texBase.needsUpdate = true;
  const texEstandarte = criarTexturaEstandarte();
  disposaveis.push(texPedra, texBase, texEstandarte);

  const matParede = new THREE.MeshStandardMaterial({
    map: texPedra,
    bumpMap: texPedra,
    bumpScale: 1.4,
    roughness: 0.95,
    flatShading: true,
  });
  const matPedraClara = new THREE.MeshStandardMaterial({
    color: 0x8a7e6c,
    roughness: 0.9,
    flatShading: true,
  });
  const matPedraEscura = new THREE.MeshStandardMaterial({
    color: 0x4a423a,
    roughness: 0.95,
    flatShading: true,
  });
  const matEscuro = new THREE.MeshStandardMaterial({ color: 0x07060a, roughness: 1 });
  const matJanelaAcesa = new THREE.MeshStandardMaterial({
    color: 0x1a0d04,
    emissive: 0xff9a3c,
    emissiveIntensity: 1.6,
  });
  const matFerro = new THREE.MeshStandardMaterial({
    color: 0x2a2a2e,
    roughness: 0.55,
    metalness: 0.75,
  });
  const matGaiola = new THREE.MeshStandardMaterial({
    color: 0x3a3634,
    roughness: 0.6,
    metalness: 0.7,
    wireframe: true,
  });
  const matMadeira = new THREE.MeshStandardMaterial({ color: 0x4a3020, roughness: 0.9 });
  const matChama = new THREE.MeshStandardMaterial({
    color: 0x331100,
    emissive: 0xffa040,
    emissiveIntensity: 2.4,
  });
  const matRuna = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    side: THREE.DoubleSide,
  });
  const matEstandarte = new THREE.MeshStandardMaterial({
    map: texEstandarte,
    roughness: 0.85,
    side: THREE.DoubleSide,
  });
  const matBase = new THREE.MeshStandardMaterial({
    map: texBase,
    bumpMap: texBase,
    bumpScale: 1.2,
    color: 0xb8ae9c,
    roughness: 0.95,
    flatShading: true,
  });
  const matInteriorMasmorra = new THREE.MeshStandardMaterial({
    color: 0x0a0202,
    emissive: 0xff3a10,
    emissiveIntensity: 0.55,
  });
  disposaveis.push(
    matParede, matPedraClara, matPedraEscura, matEscuro, matJanelaAcesa, matFerro,
    matGaiola, matMadeira, matChama, matRuna, matEstandarte, matBase, matInteriorMasmorra,
  );

  const geoCaixa = new THREE.BoxGeometry(1, 1, 1);
  const geoParede = new THREE.CylinderGeometry(RAIO_TORRE, RAIO_TORRE, ALTURA_ANDAR, LADOS, 1, true);
  geoParede.translate(0, ALTURA_ANDAR / 2, 0);
  const geoCornija = new THREE.CylinderGeometry(RAIO_TORRE + 0.45, RAIO_TORRE + 0.45, 0.4, LADOS);
  geoCornija.translate(0, 0.2, 0);
  const geoRuna = new THREE.CylinderGeometry(RAIO_TORRE + 0.5, RAIO_TORRE + 0.5, 0.18, LADOS, 1, true);
  const geoMeioDisco = new THREE.CylinderGeometry(1, 1, 1, 10, 1, false, -Math.PI / 2, Math.PI);
  const geoMeioAnel = new THREE.CylinderGeometry(1, 1, 1, 10, 1, true, -Math.PI / 2, Math.PI);
  const geoChama = new THREE.ConeGeometry(0.16, 0.45, 5);
  const geoGaiola = new THREE.CylinderGeometry(0.55, 0.55, 1.3, 6, 2);
  const geoEstandarte = new THREE.PlaneGeometry(1.3, 3.2);
  geoEstandarte.translate(0, -1.6, 0);
  disposaveis.push(
    geoCaixa, geoParede, geoCornija, geoRuna, geoMeioDisco, geoMeioAnel,
    geoChama, geoGaiola, geoEstandarte,
  );

  function criarConjunto(geo, mat, porSlot, { sombra = true, cores = false } = {}) {
    const mesh = new THREE.InstancedMesh(geo, mat, porSlot * TOTAL_SLOTS);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.castShadow = sombra;
    mesh.receiveShadow = true;
    const branco = new THREE.Color(1, 1, 1);
    for (let i = 0; i < mesh.count; i++) {
      mesh.setMatrixAt(i, MATRIZ_OCULTA);
      if (cores) mesh.setColorAt(i, branco);
    }
    grupo.add(mesh);
    const conj = { mesh, porSlot, cores };
    conjuntos.push(conj);
    return conj;
  }

  const paredes = criarConjunto(geoParede, matParede, 1, { cores: true });
  const cornijas = criarConjunto(geoCornija, matPedraClara, 1);
  const cachorros = criarConjunto(geoCaixa, matPedraClara, LADOS);
  const pilares = criarConjunto(geoCaixa, matPedraEscura, LADOS / 2);
  const molduras = criarConjunto(geoCaixa, matPedraClara, FACES_JANELA.length * 2);
  const vidrosEscuros = criarConjunto(geoCaixa, matEscuro, FACES_JANELA.length, { sombra: false });
  const vidrosAcesos = criarConjunto(geoCaixa, matJanelaAcesa, FACES_JANELA.length, { sombra: false });
  const grades = criarConjunto(geoCaixa, matFerro, FACES_JANELA.length * 2, { sombra: false });
  const seteiras = criarConjunto(geoCaixa, matEscuro, FACES_SETEIRA.length, { sombra: false });
  const degraus = criarConjunto(geoCaixa, matPedraClara, DEGRAUS);
  const suportes = criarConjunto(geoCaixa, matPedraEscura, DEGRAUS);
  const postes = criarConjunto(geoCaixa, matFerro, DEGRAUS, { sombra: false });
  const corrimaos = criarConjunto(geoCaixa, matFerro, DEGRAUS, { sombra: false });
  const suportesTocha = criarConjunto(geoCaixa, matMadeira, FACES_TOCHA.length, { sombra: false });
  const chamas = criarConjunto(geoChama, matChama, FACES_TOCHA.length, { sombra: false });
  const estandartes = criarConjunto(geoEstandarte, matEstandarte, 2, { cores: true });
  const runas = criarConjunto(geoRuna, matRuna, 1, { sombra: false, cores: true });
  const varandas = criarConjunto(geoMeioDisco, matPedraClara, 1);
  const parapeitos = criarConjunto(geoMeioAnel, matPedraEscura, 1);
  const portas = criarConjunto(geoCaixa, matMadeira, 1, { sombra: false });
  const vigas = criarConjunto(geoCaixa, matMadeira, 1);
  const correntes = criarConjunto(geoCaixa, matFerro, 1, { sombra: false });
  const gaiolas = criarConjunto(geoGaiola, matGaiola, 1, { sombra: false });

  function posicionarPolar(conj, slot, n, angulo, raio, y, sx, sy, sz, rotZ = 0) {
    aux.position.set(raio * Math.sin(angulo), y, raio * Math.cos(angulo));
    aux.rotation.set(0, angulo, rotZ);
    aux.scale.set(sx, sy, sz);
    aux.updateMatrix();
    conj.mesh.setMatrixAt(slot * conj.porSlot + n, aux.matrix);
  }

  function posicionarTangente(conj, slot, n, angulo, raio, deslocamento, y, sx, sy, sz) {
    const x = raio * Math.sin(angulo) + Math.cos(angulo) * deslocamento;
    const z = raio * Math.cos(angulo) - Math.sin(angulo) * deslocamento;
    aux.position.set(x, y, z);
    aux.rotation.set(0, angulo, 0);
    aux.scale.set(sx, sy, sz);
    aux.updateMatrix();
    conj.mesh.setMatrixAt(slot * conj.porSlot + n, aux.matrix);
  }

  function ocultarSlot(slot) {
    for (const conj of conjuntos) {
      for (let n = 0; n < conj.porSlot; n++) {
        conj.mesh.setMatrixAt(slot * conj.porSlot + n, MATRIZ_OCULTA);
      }
    }
  }

  const corTemp = new THREE.Color();

  function configurarAndar(slot, idx) {
    ocultarSlot(slot);
    const y0 = BASE_TORRE + idx * ALTURA_ANDAR;
    const s = idx + 1;

    aux.position.set(0, y0, 0);
    aux.rotation.set(0, ANGULO_FACE * Math.floor(hash(s, 1) * LADOS), 0);
    aux.scale.set(1, 1, 1);
    aux.updateMatrix();
    paredes.mesh.setMatrixAt(slot, aux.matrix);
    const tom = 0.78 + hash(s, 2) * 0.3;
    corTemp.setRGB(tom, tom * (0.96 + hash(s, 3) * 0.06), tom * 0.94);
    paredes.mesh.setColorAt(slot, corTemp);

    aux.rotation.set(0, 0, 0);
    aux.updateMatrix();
    cornijas.mesh.setMatrixAt(slot, aux.matrix);

    for (let k = 0; k < LADOS; k++) {
      posicionarPolar(cachorros, slot, k, anguloDaFace(k), APOTEMA + 0.25, y0 - 0.22, 0.5, 0.45, 0.7);
    }
    for (let j = 0; j < LADOS / 2; j++) {
      const alturaPilar = ALTURA_ANDAR - 0.4;
      posicionarPolar(pilares, slot, j, j * 2 * ANGULO_FACE, RAIO_TORRE + 0.05, y0 + 0.4 + alturaPilar / 2, 0.9, alturaPilar, 0.9);
    }

    let faceVaranda = -1;
    if (idx > 0 && hash(s, 99) < 0.35) {
      faceVaranda = FACES_SETEIRA[Math.floor(hash(s, 98) * FACES_SETEIRA.length)];
      const ang = anguloDaFace(faceVaranda);
      posicionarPolar(varandas, slot, 0, ang, APOTEMA, y0 + 0.4 + 0.175, 2.2, 0.35, 2.2);
      posicionarPolar(parapeitos, slot, 0, ang, APOTEMA, y0 + 0.75 + 0.45, 2.2, 0.9, 2.2);
      posicionarPolar(portas, slot, 0, ang, APOTEMA, y0 + 0.75 + 1.05, 1.1, 2.1, 0.55);
    }

    let estandartesUsados = 0;
    FACES_JANELA.forEach((k, n) => {
      if (idx === 0 && k === 0) return;
      const ang = anguloDaFace(k);
      if (hash(s, k + 10) > 0.72) {
        if (estandartesUsados < 2 && k !== 0 && hash(s, k + 40) < 0.6) {
          posicionarPolar(estandartes, slot, estandartesUsados, ang, APOTEMA + 0.3, y0 + ALTURA_ANDAR - 0.25, 1, 1, 1);
          const cor = CORES_ESTANDARTE[Math.floor(hash(s, k + 41) * CORES_ESTANDARTE.length)];
          estandartes.mesh.setColorAt(slot * 2 + estandartesUsados, cor);
          estandartesUsados++;
        }
        return;
      }
      const yJanela = y0 + 2.55;
      posicionarPolar(molduras, slot, n * 2, ang, APOTEMA, yJanela, 1.3, 2.1, 0.5);
      posicionarPolar(molduras, slot, n * 2 + 1, ang, APOTEMA + 0.05, yJanela + 1.15, 1.7, 0.26, 0.62);
      const vidro = hash(s, k + 20) < 0.45 ? vidrosAcesos : vidrosEscuros;
      posicionarPolar(vidro, slot, n, ang, APOTEMA, yJanela, 0.85, 1.6, 0.54);
      posicionarTangente(grades, slot, n * 2, ang, APOTEMA + 0.29, -0.2, yJanela, 0.07, 1.6, 0.07);
      posicionarTangente(grades, slot, n * 2 + 1, ang, APOTEMA + 0.29, 0.2, yJanela, 0.07, 1.6, 0.07);
    });

    FACES_SETEIRA.forEach((k, n) => {
      if (k === faceVaranda || hash(s, k + 60) > 0.6) return;
      posicionarPolar(seteiras, slot, n, anguloDaFace(k), APOTEMA, y0 + alturaEscadaNaFace(k) - 1.5, 0.22, 0.95, 0.54);
    });

    FACES_TOCHA.forEach((k, n) => {
      if (hash(s, k + 80) > 0.4) return;
      const ang = anguloDaFace(k);
      const yTocha = y0 + alturaEscadaNaFace(k) + 1.9;
      posicionarPolar(suportesTocha, slot, n, ang, APOTEMA + 0.2, yTocha, 0.16, 0.55, 0.42);
      posicionarPolar(chamas, slot, n, ang, APOTEMA + 0.42, yTocha + 0.42, 1, 1, 1);
    });

    for (let i = 0; i < DEGRAUS; i++) {
      const ang = ANGULO_INICIO_ESCADA + (i / DEGRAUS) * VOLTA;
      const y = y0 + i * SUBIDA_DEGRAU;
      posicionarPolar(degraus, slot, i, ang, RAIO_DEGRAU, y, 2.9, 0.28, 2.3);
      posicionarPolar(suportes, slot, i, ang, RAIO_TORRE + 0.5, y - 0.48, 0.5, 0.7, 1.2);
      posicionarPolar(postes, slot, i, ang, RAIO_CORRIMAO, y + 0.64, 0.09, 1.0, 0.09);
      posicionarPolar(
        corrimaos, slot, i,
        ang + Math.PI / DEGRAUS,
        RAIO_CORRIMAO * Math.cos(Math.PI / DEGRAUS),
        y + 1.14 + SUBIDA_DEGRAU / 2,
        Math.hypot(CORDA_CORRIMAO, SUBIDA_DEGRAU), 0.08, 0.1,
        Math.atan2(SUBIDA_DEGRAU, CORDA_CORRIMAO),
      );
    }

    if (idx > 0 && idx % 10 === 0) {
      aux.position.set(0, y0 + 0.55, 0);
      aux.rotation.set(0, 0, 0);
      aux.scale.set(1, 1, 1);
      aux.updateMatrix();
      runas.mesh.setMatrixAt(slot, aux.matrix);
      runas.mesh.setColorAt(slot, CORES_RUNA[(idx / 10) % CORES_RUNA.length]);
    }

    if (idx > 0 && hash(s, 77) < 0.2) {
      const k = FACES_GAIOLA[Math.floor(hash(s, 78) * FACES_GAIOLA.length)];
      const ang = anguloDaFace(k);
      const yViga = y0 + 4.55;
      posicionarPolar(vigas, slot, 0, ang, APOTEMA + 1.8, yViga, 0.25, 0.25, 3.6);
      posicionarPolar(correntes, slot, 0, ang, APOTEMA + 3.3, yViga - 0.55, 0.05, 0.9, 0.05);
      posicionarPolar(gaiolas, slot, 0, ang + hash(s, 79) * 0.05, APOTEMA + 3.3, yViga - 1.65, 1, 1, 1);
    }
  }

  const andarPorSlot = new Array(TOTAL_SLOTS).fill(-1);

  function atualizar(alturaFoco) {
    const andarFoco = Math.floor((alturaFoco - BASE_TORRE) / ALTURA_ANDAR);
    const inicio = Math.max(0, andarFoco - ANDARES_ABAIXO);
    let mudou = false;
    for (let idx = inicio; idx < inicio + TOTAL_SLOTS; idx++) {
      const slot = idx % TOTAL_SLOTS;
      if (andarPorSlot[slot] !== idx) {
        configurarAndar(slot, idx);
        andarPorSlot[slot] = idx;
        mudou = true;
      }
    }
    if (!mudou) return;
    for (const conj of conjuntos) {
      conj.mesh.instanceMatrix.needsUpdate = true;
      if (conj.cores && conj.mesh.instanceColor) conj.mesh.instanceColor.needsUpdate = true;
    }
  }

  const luzesPortao = criarBase(grupo, {
    matBase, matPedraClara, matEscuro, matFerro, matMadeira, matChama, matInteriorMasmorra,
  }, disposaveis);

  function animar(t) {
    const tremor = Math.sin(t * 13.1) * 0.25 + Math.sin(t * 7.3 + 1.2) * 0.2;
    matChama.emissiveIntensity = 2.4 + tremor;
    matRuna.color.setScalar(1.6 + Math.sin(t * 1.4) * 0.6);
    matInteriorMasmorra.emissiveIntensity = 0.5 + Math.sin(t * 2.1) * 0.12;
    luzesPortao.forEach((luz, i) => {
      luz.intensity = 45 + Math.sin(t * 11.3 + i * 2.1) * 8 + Math.sin(t * 5.7 + i) * 5;
    });
  }

  atualizar(0);

  return { grupo, atualizar, animar, disposaveis };
}

function criarBase(grupo, mats, disposaveis) {
  const geoPlinto = new THREE.CylinderGeometry(RAIO_TORRE + 2, RAIO_TORRE + 2.4, BASE_TORRE, LADOS);
  const plinto = new THREE.Mesh(geoPlinto, mats.matBase);
  plinto.position.y = BASE_TORRE / 2;
  plinto.castShadow = true;
  plinto.receiveShadow = true;
  grupo.add(plinto);

  const geoCaixa = new THREE.BoxGeometry(1, 1, 1);
  const geoChama = new THREE.ConeGeometry(0.2, 0.55, 5);
  disposaveis.push(geoPlinto, geoCaixa, geoChama);

  const portao = new THREE.Group();
  portao.rotation.y = ANGULO_PORTAO;
  grupo.add(portao);

  function caixa(mat, x, y, z, sx, sy, sz, sombra = true) {
    const m = new THREE.Mesh(geoCaixa, mat);
    m.position.set(x, y, z);
    m.scale.set(sx, sy, sz);
    m.castShadow = sombra;
    m.receiveShadow = true;
    portao.add(m);
    return m;
  }

  const zFace = APOTEMA;
  caixa(mats.matPedraClara, 0, BASE_TORRE + 2.2, zFace, 3.6, 4.4, 0.9);
  caixa(mats.matPedraClara, 0, BASE_TORRE + 4.55, zFace + 0.1, 4.2, 0.45, 1.1);
  caixa(mats.matInteriorMasmorra, 0, BASE_TORRE + 1.75, zFace + 0.02, 2.4, 3.5, 0.95, false);
  for (let i = -2; i <= 2; i++) {
    caixa(mats.matFerro, i * 0.48, BASE_TORRE + 1.75, zFace + 0.52, 0.09, 3.5, 0.09, false);
  }
  for (let j = 0; j < 4; j++) {
    caixa(mats.matFerro, 0, BASE_TORRE + 0.4 + j * 0.95, zFace + 0.55, 2.4, 0.08, 0.08, false);
  }
  for (let d = 0; d < 3; d++) {
    const alt = BASE_TORRE * (1 - d / 3);
    caixa(mats.matBase, 0, alt / 2, RAIO_TORRE + 2.5 + d * 0.7, 3.4, alt, 0.7);
  }

  const luzes = [];
  for (const lado of [-1, 1]) {
    caixa(mats.matMadeira, lado * 2.35, BASE_TORRE + 2.6, zFace + 0.6, 0.18, 0.7, 0.4, false);
    const chama = new THREE.Mesh(geoChama, mats.matChama);
    chama.position.set(lado * 2.35, BASE_TORRE + 3.15, zFace + 0.75);
    portao.add(chama);
    const luz = new THREE.PointLight(0xff8a3a, 45, 16, 2);
    luz.position.set(lado * 2.35, BASE_TORRE + 3.3, zFace + 1.2);
    portao.add(luz);
    luzes.push(luz);
  }
  return luzes;
}
