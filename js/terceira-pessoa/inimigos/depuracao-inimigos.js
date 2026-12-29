import * as THREE from "three";
import { ARMADILHA } from "./cerebro/armadilha.js";
import { PERCEPCAO } from "./cerebro/percepcao.js";

const PONTOS_CAMINHO = 96;
const SEGMENTOS_ARCO = 10;
const CORES_ALERTA = { calma: 0x49a6ff, suspeita: 0xffb13b, combate: 0xff3326 };
/** Raio de armar da desligada: lilás desarmada, magenta já armada. */
const COR_DESARMADA = 0xa98bff;
const COR_ARMADA = 0xff4fd8;

/**
 * Sobreposição de depuração das inimigas (F1): células bloqueadas da grade, pontos de cobertura
 * (livres/reservados, com a normal), caminho de cada uma, cone de visão colorido pelo alerta e
 * uma etiqueta com estado, consciência, ficha, papel e vida. Montada só na primeira vez que liga.
 * @param {{ grupo: THREE.Object3D, grade: object, tatica: object, inimigas: object[], esquadrao: object }} opcoes
 */
export function criarDepuracaoInimigos({ grupo, grade, tatica, inimigas }) {
  let ligada = false;
  let montada = null;
  const tela = new THREE.Vector3();

  function montar() {
    const raiz = new THREE.Group();
    raiz.name = "depuracao-inimigas";
    const disposaveis = [];

    // Grade: um quadrado achatado por célula bloqueada.
    let bloqueadas = 0;
    for (let i = 0; i < grade.total; i += 1) if (!grade.livre(i)) bloqueadas += 1;
    const geoCelula = new THREE.PlaneGeometry(grade.celula * 0.9, grade.celula * 0.9).rotateX(-Math.PI / 2);
    const matCelula = new THREE.MeshBasicMaterial({ color: 0xff2d55, transparent: true, opacity: 0.22, depthWrite: false });
    const celulas = new THREE.InstancedMesh(geoCelula, matCelula, Math.max(1, bloqueadas));
    const m = new THREE.Matrix4();
    const c = { x: 0, z: 0 };
    let k = 0;
    for (let i = 0; i < grade.total; i += 1) {
      if (grade.livre(i)) continue;
      grade.centro(i, c);
      m.makeTranslation(c.x, grade.pisoDe(i) + 0.04, c.z);
      celulas.setMatrixAt(k, m);
      k += 1;
    }
    celulas.count = bloqueadas;
    raiz.add(celulas);
    disposaveis.push(geoCelula, matCelula);

    // Coberturas: ponto + traço da normal; a cor muda quando alguém reserva.
    const nCob = tatica.pontos.length;
    const posCob = new Float32Array(nCob * 6);
    const corCob = new Float32Array(nCob * 6);
    tatica.pontos.forEach((p, i) => {
      const base = p.y ?? 0;
      const y = base + (p.alta ? 1.6 : 1);
      posCob.set([p.x, base + 0.05, p.z, p.x + p.nx * 0.5, y, p.z + p.nz * 0.5], i * 6);
    });
    const geoCob = new THREE.BufferGeometry();
    geoCob.setAttribute("position", new THREE.BufferAttribute(posCob, 3));
    geoCob.setAttribute("color", new THREE.BufferAttribute(corCob, 3).setUsage(THREE.DynamicDrawUsage));
    const matLinha = new THREE.LineBasicMaterial({ vertexColors: true, depthTest: false, transparent: true });
    const coberturas = new THREE.LineSegments(geoCob, matLinha);
    coberturas.renderOrder = 10;
    raiz.add(coberturas);
    disposaveis.push(geoCob, matLinha);

    // Por inimiga: caminho, cone e etiqueta.
    const matCaminho = new THREE.LineBasicMaterial({ color: 0x7dff9b, depthTest: false });
    disposaveis.push(matCaminho);
    const paiDom = document.querySelector("[data-canvas-jogo]")?.parentElement ?? document.body;
    const caixa = document.createElement("div");
    caixa.className = "terceira-pessoa__inimigas-depuracao";
    paiDom.append(caixa);
    const porInimiga = inimigas.map(() => {
      const geoCaminho = new THREE.BufferGeometry();
      geoCaminho.setAttribute("position", new THREE.BufferAttribute(new Float32Array(PONTOS_CAMINHO * 3), 3).setUsage(THREE.DynamicDrawUsage));
      const caminho = new THREE.Line(geoCaminho, matCaminho);
      caminho.frustumCulled = false;
      caminho.renderOrder = 11;
      const geoCone = new THREE.BufferGeometry();
      geoCone.setAttribute("position", new THREE.BufferAttribute(new Float32Array((SEGMENTOS_ARCO + 3) * 3), 3).setUsage(THREE.DynamicDrawUsage));
      const matCone = new THREE.LineBasicMaterial({ color: CORES_ALERTA.calma, depthTest: false });
      const cone = new THREE.Line(geoCone, matCone);
      cone.frustumCulled = false;
      cone.renderOrder = 11;
      raiz.add(caminho, cone);
      disposaveis.push(geoCaminho, geoCone, matCone);
      const etiqueta = document.createElement("div");
      etiqueta.className = "terceira-pessoa__inimiga-etiqueta";
      caixa.append(etiqueta);
      return { caminho, cone, matCone, etiqueta, texto: "" };
    });
    grupo.add(raiz);
    return { raiz, coberturas, corCob, porInimiga, caixa, disposaveis };
  }

  function desenharCoberturas() {
    const { corCob, coberturas } = montada;
    tatica.pontos.forEach((p, i) => {
      const r = p.ocupante >= 0 ? 1 : p.alta ? 0.4 : 0.25;
      const g = p.ocupante >= 0 ? 0.85 : p.alta ? 0.6 : 0.9;
      const b = p.ocupante >= 0 ? 0.2 : 1;
      corCob.set([r, g, b, r, g, b], i * 6);
    });
    coberturas.geometry.attributes.color.needsUpdate = true;
  }

  function desenharInimiga(inimiga, d, camera, largura, altura) {
    const vivo = inimiga.vivo;
    d.caminho.visible = vivo;
    d.cone.visible = vivo;
    d.etiqueta.hidden = !vivo;
    if (!vivo) return;
    const y = inimiga.capsula.posicao.y + 0.08;

    const pos = d.caminho.geometry.attributes.position;
    let n = 0;
    pos.setXYZ(n++, inimiga.x, y, inimiga.z);
    for (let i = inimiga.indiceCaminho * 2; i < inimiga.caminho.length && n < PONTOS_CAMINHO; i += 2) {
      const px = inimiga.caminho[i];
      const pz = inimiga.caminho[i + 1];
      pos.setXYZ(n++, px, grade.pisoDe(grade.celulaDe(px, pz)) + 0.08, pz);
    }
    d.caminho.geometry.setDrawRange(0, n);
    pos.needsUpdate = true;

    const cone = d.cone.geometry.attributes.position;
    const a0 = inimiga.armadilha;
    if (inimiga.adormecida) {
      // Desligada: o círculo do raio de armar no lugar do cone.
      const pontos = SEGMENTOS_ARCO + 3;
      for (let i = 0; i < pontos; i += 1) {
        const a = (Math.PI * 2 * i) / (pontos - 1);
        cone.setXYZ(i, inimiga.x + Math.sin(a) * ARMADILHA.raioArmar, y, inimiga.z + Math.cos(a) * ARMADILHA.raioArmar);
      }
      d.matCone.color.setHex(a0.armada ? COR_ARMADA : COR_DESARMADA);
    } else {
      // Cone: centro → arco → centro, na direção do rumo, com o alcance limitado a 8 m para não poluir.
      const rumo = inimiga.corpo.grupo.rotation.y;
      const r = 8;
      cone.setXYZ(0, inimiga.x, y, inimiga.z);
      for (let i = 0; i <= SEGMENTOS_ARCO; i += 1) {
        const a = rumo - PERCEPCAO.meioCone + (2 * PERCEPCAO.meioCone * i) / SEGMENTOS_ARCO;
        cone.setXYZ(i + 1, inimiga.x + Math.sin(a) * r, y, inimiga.z + Math.cos(a) * r);
      }
      cone.setXYZ(SEGMENTOS_ARCO + 2, inimiga.x, y, inimiga.z);
      d.matCone.color.setHex(CORES_ALERTA[inimiga.maquina.intencao.alerta] ?? CORES_ALERTA.calma);
    }
    cone.needsUpdate = true;

    const p = inimiga.percepcao;
    const s = inimiga.esquadrao;
    const texto = inimiga.adormecida
      ? `#${inimiga.id} ${a0.estado}${a0.armada ? " armada" : ""}${a0.espera >= 0 ? ` ${a0.espera.toFixed(1)}s` : ""}${a0.motivo ? ` (${a0.motivo})` : ""} · ${Math.max(0, Math.round(inimiga.vida))}`
      : `#${inimiga.id} ${inimiga.maquina.estado}${inimiga.maquina.subestado ? `/${inimiga.maquina.subestado}` : ""} · ${Math.round(p.consciencia * 100)}%${p.vendo ? " vê" : ""}${s.temFicha ? " ★" : ""}${inimiga.agachada ? " agachada" : ""} · ${s.papel} · ${Math.max(0, Math.round(inimiga.vida))}`;
    if (texto !== d.texto) {
      d.texto = texto;
      d.etiqueta.textContent = texto;
    }
    tela.set(inimiga.x, inimiga.capsula.posicao.y + 2.15, inimiga.z).project(camera);
    const fora = tela.z > 1 || Math.abs(tela.x) > 1.1 || Math.abs(tela.y) > 1.1;
    d.etiqueta.hidden = fora;
    if (!fora) d.etiqueta.style.transform = `translate(${((tela.x + 1) / 2) * largura}px, ${((1 - tela.y) / 2) * altura}px) translate(-50%, -100%)`;
  }

  function alternar() {
    ligada = !ligada;
    if (ligada && !montada) montada = montar();
    if (montada) {
      montada.raiz.visible = ligada;
      montada.caixa.hidden = !ligada;
    }
  }

  const aoTeclar = (ev) => {
    if (ev.code !== "F1") return;
    ev.preventDefault();
    alternar();
  };
  window.addEventListener("keydown", aoTeclar);

  return {
    alternar,
    get ligada() {
      return ligada;
    },
    /** @param {THREE.Camera} [camera] */
    atualizar(camera) {
      if (!ligada || !montada || !camera) return;
      desenharCoberturas();
      const ret = montada.caixa.getBoundingClientRect();
      inimigas.forEach((inimiga, i) => desenharInimiga(inimiga, montada.porInimiga[i], camera, ret.width, ret.height));
    },
    liberar() {
      window.removeEventListener("keydown", aoTeclar);
      if (!montada) return;
      montada.raiz.removeFromParent();
      montada.caixa.remove();
      for (const d of montada.disposaveis) d.dispose();
    },
  };
}
