import * as THREE from "three";
import { criarMalhaDrone } from "./malha-drone.js";
import { criarMaquinaDrone } from "./maquina-drone.js";
import { criarPropulsores } from "../extras/propulsores.js";

/**
 * Drone companheiro: junta a malha, a máquina de voo e os efeitos (jatinhos, lanterna, feixe de
 * invasão e varredura). Desvia do cenário varrendo uma esfera a cada passo e escorregando pela
 * parede; se ficar preso sem ver a dona, reaparece perto dela.
 */

const CONFIG = {
  tilt: { ganho: 0.028, maximo: 0.55, resposta: 8 },
  giro: { resposta: 5, respostaLente: 12 },
  preso: { tempo: 1.6, distancia: 3 },
  lanterna: {
    cor: 0xe4f4ff,
    intensidade: 26,
    alcance: 16,
    angulo: 0.44,
    penumbra: 0.6,
    decaimento: 1.4,
    comprimentoCone: 5.5,
    resposta: 7,
    limiarEscuridao: 0.5,
  },
  varredura: { recarga: 4, duracao: 1.2, alcance: 24, marcadores: 24, visivel: 7 },
  feixe: { cor: 0x5ff6ff },
  jatos: { cores: { nucleo: 0xeafcff, chama: 0x5cc8ff, borda: 0x1450ff, luz: 0x66ccff } },
};

const FRENTE = new THREE.Vector3(0, 0, 1);

/** Cone de luz visível: aditivo, some na ponta e na silhueta (não vira um cone sólido). */
function criarMaterialCone(cor) {
  return new THREE.ShaderMaterial({
    uniforms: { uCor: { value: new THREE.Color(cor) }, uForca: { value: 0 } },
    vertexShader: /* glsl */ `
      varying float vT;
      varying vec3 vNormal;
      varying vec3 vVista;
      void main() {
        vT = uv.y;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vVista = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uCor;
      uniform float uForca;
      varying float vT;
      varying vec3 vNormal;
      varying vec3 vVista;
      void main() {
        float borda = pow(abs(dot(normalize(vNormal), normalize(vVista))), 1.6);
        float ao_longo = pow(vT, 1.8);
        gl_FragColor = vec4(uCor * borda * ao_longo * uForca * 0.16, 1.0);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

/** Feixe de invasão: leque de linhas de varredura correndo da lente para o painel. */
function criarMaterialFeixe(cor) {
  return new THREE.ShaderMaterial({
    uniforms: { uCor: { value: new THREE.Color(cor) }, uTempo: { value: 0 }, uForca: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uCor;
      uniform float uTempo;
      uniform float uForca;
      varying vec2 vUv;
      void main() {
        float linhas = smoothstep(0.55, 1.0, sin(vUv.y * 60.0 - uTempo * 18.0) * 0.5 + 0.5);
        float fatias = smoothstep(0.7, 1.0, sin(vUv.x * 6.2832 * 6.0 + uTempo * 3.0) * 0.5 + 0.5);
        float a = (0.18 + linhas * 0.6 + fatias * 0.25) * uForca;
        gl_FragColor = vec4(uCor * a, 1.0);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

/** Onda da varredura: casca esférica com borda brilhante que cresce e atravessa paredes. */
function criarMaterialOnda(cor) {
  return new THREE.ShaderMaterial({
    uniforms: { uCor: { value: new THREE.Color(cor) }, uForca: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec3 vNormal;
      varying vec3 vVista;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vVista = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uCor;
      uniform float uForca;
      varying vec3 vNormal;
      varying vec3 vVista;
      void main() {
        float f = 1.0 - abs(dot(normalize(vNormal), normalize(vVista)));
        float a = pow(f, 3.0) * uForca;
        gl_FragColor = vec4(uCor * a * 0.9, 1.0);
      }
    `,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

/** Ícone dos marcadores (losango com miolo), desenhado uma vez em canvas. */
function criarTexturaMarcador() {
  const lado = 64;
  const tela = document.createElement("canvas");
  tela.width = lado;
  tela.height = lado;
  const ctx = tela.getContext("2d");
  ctx.translate(lado / 2, lado / 2);
  ctx.rotate(Math.PI / 4);
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 5;
  ctx.strokeRect(-17, -17, 34, 34);
  ctx.fillStyle = "rgba(255,255,255,0.9)";
  ctx.fillRect(-7, -7, 14, 14);
  const textura = new THREE.CanvasTexture(tela);
  textura.colorSpace = THREE.SRGBColorSpace;
  return textura;
}

/**
 * @param {{
 *   cena: THREE.Scene,
 *   fisica: ReturnType<typeof import("../fisica-personagem.js").criarFisica>,
 *   sintetizador?: any,
 *   inicio: { x: number, y: number, z: number },
 * }} p
 */
export function criarDroneCompanheiro({ cena, fisica, sintetizador = null, inicio }) {
  const malha = criarMalhaDrone();
  cena.add(malha.raiz);
  const maquina = criarMaquinaDrone({ x: inicio.x, y: inicio.y + 2, z: inicio.z });
  malha.raiz.position.set(maquina.posicao.x, maquina.posicao.y, maquina.posicao.z);

  const jatos = criarPropulsores(cena, {
    ancoras: malha.ancorasJato,
    cores: CONFIG.jatos.cores,
    ajustes: {
      prumo: 0.15,
      som: false,
      chama: { raio: 0.016, comprimentoBase: 0.03, comprimentoExtra: 0.14, cobertura: 0.2 },
      fumaca: { porSegundo: 0 },
      luz: { intensidade: 1.4, alcance: 1.4, recuo: 0.05 },
    },
  });

  // Lanterna: luz de verdade com sombra e um cone aditivo para o facho aparecer no ar.
  const cfgL = CONFIG.lanterna;
  const lanterna = new THREE.SpotLight(cfgL.cor, 0, cfgL.alcance, cfgL.angulo, cfgL.penumbra, cfgL.decaimento);
  lanterna.castShadow = true;
  lanterna.shadow.mapSize.set(512, 512);
  lanterna.shadow.bias = -0.0008;
  lanterna.shadow.camera.near = 0.2;
  lanterna.position.copy(malha.pontaLente.position).add(new THREE.Vector3(0, 0, 0.05));
  malha.olhar.add(lanterna);
  const miraLanterna = new THREE.Object3D();
  miraLanterna.position.set(0, 0, 4);
  malha.olhar.add(miraLanterna);
  lanterna.target = miraLanterna;
  const raioCone = Math.tan(cfgL.angulo) * cfgL.comprimentoCone;
  const geoCone = new THREE.CylinderGeometry(0.05, raioCone, cfgL.comprimentoCone, 28, 1, true);
  geoCone.rotateX(-Math.PI / 2).translate(0, 0, cfgL.comprimentoCone / 2 + malha.pontaLente.position.z);
  const matCone = criarMaterialCone(cfgL.cor);
  const cone = new THREE.Mesh(geoCone, matCone);
  cone.visible = false;
  cone.renderOrder = 4;
  malha.olhar.add(cone);
  /** null: automática (liga no escuro) · true/false: escolha da jogadora. */
  let lanternaManual = null;
  let forcaLanterna = 0;

  // Feixe de invasão: cilindro aberto da lente até o painel.
  const geoFeixe = new THREE.CylinderGeometry(0.008, 0.16, 1, 24, 1, true);
  geoFeixe.translate(0, -0.5, 0).rotateX(-Math.PI / 2);
  const matFeixe = criarMaterialFeixe(CONFIG.feixe.cor);
  const feixe = new THREE.Mesh(geoFeixe, matFeixe);
  feixe.visible = false;
  feixe.frustumCulled = false;
  feixe.renderOrder = 4;
  cena.add(feixe);
  /** @type {THREE.Vector3 | null} */
  let pontoPainel = null;
  let forcaFeixe = 0;

  // Varredura: onda e marcadores que atravessam paredes por alguns segundos.
  const geoOnda = new THREE.SphereGeometry(1, 48, 24);
  const matOnda = criarMaterialOnda(CONFIG.feixe.cor);
  const onda = new THREE.Mesh(geoOnda, matOnda);
  onda.visible = false;
  onda.frustumCulled = false;
  onda.renderOrder = 5;
  cena.add(onda);
  const texturaMarcador = criarTexturaMarcador();
  const marcadores = Array.from({ length: CONFIG.varredura.marcadores }, () => {
    const material = new THREE.SpriteMaterial({
      map: texturaMarcador,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const sprite = new THREE.Sprite(material);
    sprite.visible = false;
    sprite.renderOrder = 6;
    sprite.scale.setScalar(0.4);
    cena.add(sprite);
    return { sprite, material, atraso: 0, vida: 0 };
  });
  let recargaVarredura = 0;
  let tempoOnda = -1;
  const origemOnda = new THREE.Vector3();

  let tempo = 0;
  let presoHa = 0;
  const anterior = new THREE.Vector3();
  const novo = new THREE.Vector3();
  const passo = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const velocidade = new THREE.Vector3();
  const olharMundo = new THREE.Vector3();
  const tmp = new THREE.Vector3();
  const quatCorpo = new THREE.Quaternion();
  const quatLente = new THREE.Quaternion();
  const quatAlvo = new THREE.Quaternion();
  const euler = new THREE.Euler(0, 0, 0, "YXZ");
  let guinada = 0;
  let inclX = 0;
  let inclZ = 0;

  const som = {
    lanterna(ligada) {
      sintetizador?.tom({ tipo: "square", de: ligada ? 1800 : 1200, para: ligada ? 2400 : 800, duracao: 0.05, volume: 0.05 });
    },
    varredura() {
      sintetizador?.tom({ tipo: "sine", de: 300, para: 2400, duracao: 0.9, volume: 0.1, filtro: { tipo: "bandpass", de: 600, para: 3200, q: 2 } });
      sintetizador?.tom({ tipo: "triangle", de: 1320, duracao: 0.4, volume: 0.05, atraso: 0.15 });
    },
    marcador(k) {
      sintetizador?.tom({ tipo: "sine", de: 1760 + k * 60, duracao: 0.06, volume: 0.04 });
    },
    hack() {
      sintetizador?.chiado({ duracao: 0.35, volume: 0.06, filtro: { tipo: "bandpass", de: 3000, para: 5500, q: 4 } });
    },
  };

  /** Move da posição anterior até a da máquina escorregando pelas superfícies. */
  function moverComColisao() {
    novo.set(maquina.posicao.x, maquina.posicao.y, maquina.posicao.z);
    passo.subVectors(novo, anterior);
    if (passo.lengthSq() < 1e-10) return false;
    let bateu = false;
    for (let tentativa = 0; tentativa < 2; tentativa += 1) {
      const destino = tmp.copy(anterior).add(passo);
      const acerto = fisica.varrerEsfera(anterior, destino, malha.raio);
      if (!acerto) {
        anterior.copy(destino);
        break;
      }
      bateu = true;
      normal.set(acerto.normal.x, acerto.normal.y, acerto.normal.z);
      if (normal.dot(passo) > 0) normal.negate();
      anterior.addScaledVector(passo, Math.max(0, acerto.fracao - 0.02));
      passo.multiplyScalar(1 - acerto.fracao);
      passo.addScaledVector(normal, -passo.dot(normal));
      const v = maquina.velocidade;
      const vn = v.x * normal.x + v.y * normal.y + v.z * normal.z;
      if (vn < 0) {
        v.x -= normal.x * vn;
        v.y -= normal.y * vn;
        v.z -= normal.z * vn;
      }
    }
    maquina.posicao.x = anterior.x;
    maquina.posicao.y = anterior.y;
    maquina.posicao.z = anterior.z;
    return bateu;
  }

  function atualizarInclinacao(dt, alvoOlhar) {
    const a = maquina.aceleracao;
    const { ganho, maximo, resposta } = CONFIG.tilt;
    const k = 1 - Math.exp(-resposta * dt);
    inclX += (THREE.MathUtils.clamp(a.z * ganho, -maximo, maximo) - inclX) * k;
    inclZ += (THREE.MathUtils.clamp(-a.x * ganho, -maximo, maximo) - inclZ) * k;
    olharMundo.subVectors(alvoOlhar, malha.raiz.position);
    if (olharMundo.lengthSq() > 1e-6) {
      const alvoGuinada = Math.atan2(olharMundo.x, olharMundo.z);
      let delta = alvoGuinada - guinada;
      delta = Math.atan2(Math.sin(delta), Math.cos(delta));
      guinada += delta * (1 - Math.exp(-CONFIG.giro.resposta * dt));
    }
    // A inclinação é no mundo (para onde acelera), a guinada vira o corpo.
    euler.set(inclX, 0, inclZ, "XYZ");
    quatCorpo.setFromEuler(euler);
    quatAlvo.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, guinada);
    malha.corpo.quaternion.multiplyQuaternions(quatCorpo, quatAlvo);

    // Lente: gira o resto do caminho até o alvo, no espaço do corpo.
    malha.corpo.updateMatrixWorld();
    malha.corpo.getWorldQuaternion(quatCorpo).invert();
    tmp.copy(olharMundo).normalize().applyQuaternion(quatCorpo);
    quatAlvo.setFromUnitVectors(FRENTE, tmp);
    quatLente.copy(malha.olhar.quaternion).slerp(quatAlvo, 1 - Math.exp(-CONFIG.giro.respostaLente * dt));
    malha.olhar.quaternion.copy(quatLente);
  }

  function atualizarLanterna(dt, escuridao) {
    const ligada = lanternaManual ?? escuridao > CONFIG.lanterna.limiarEscuridao;
    forcaLanterna += ((ligada ? 1 : 0) - forcaLanterna) * (1 - Math.exp(-CONFIG.lanterna.resposta * dt));
    if (forcaLanterna < 0.003) forcaLanterna = 0;
    const tremida = 1 + (Math.sin(tempo * 37) * Math.sin(tempo * 13.3)) * 0.02;
    lanterna.intensity = CONFIG.lanterna.intensidade * forcaLanterna * tremida;
    lanterna.visible = forcaLanterna > 0;
    cone.visible = forcaLanterna > 0.02;
    matCone.uniforms.uForca.value = forcaLanterna;
  }

  function atualizarFeixe(dt) {
    const ativo = maquina.estado === "hackear" && pontoPainel;
    forcaFeixe += ((ativo ? 1 : 0) - forcaFeixe) * (1 - Math.exp(-10 * dt));
    feixe.visible = forcaFeixe > 0.02 && pontoPainel !== null;
    if (!feixe.visible) return;
    malha.pontaLente.getWorldPosition(tmp);
    feixe.position.copy(tmp);
    const distancia = tmp.distanceTo(pontoPainel);
    feixe.lookAt(pontoPainel);
    feixe.scale.set(1, 1, distancia);
    matFeixe.uniforms.uTempo.value = tempo;
    matFeixe.uniforms.uForca.value = forcaFeixe * (0.8 + Math.random() * 0.2);
  }

  function atualizarVarredura(dt) {
    recargaVarredura = Math.max(0, recargaVarredura - dt);
    if (tempoOnda >= 0) {
      tempoOnda += dt;
      const t = tempoOnda / CONFIG.varredura.duracao;
      if (t >= 1) {
        tempoOnda = -1;
        onda.visible = false;
      } else {
        const r = CONFIG.varredura.alcance * (1 - (1 - t) ** 3);
        onda.visible = true;
        onda.position.copy(origemOnda);
        onda.scale.setScalar(Math.max(0.01, r));
        matOnda.uniforms.uForca.value = (1 - t) ** 1.5;
      }
    }
    marcadores.forEach((m, k) => {
      if (m.vida <= 0) return;
      if (m.atraso > 0) {
        m.atraso -= dt;
        if (m.atraso <= 0) {
          m.sprite.visible = true;
          som.marcador(k);
        }
        return;
      }
      m.vida -= dt;
      const aparecer = Math.min(1, (CONFIG.varredura.visivel - m.vida) * 5);
      const sumir = Math.min(1, m.vida / 0.8);
      m.material.opacity = Math.min(aparecer, sumir) * (0.75 + 0.25 * Math.sin(tempo * 6 + k));
      m.sprite.scale.setScalar(0.32 + (1 - aparecer) * 0.5);
      if (m.vida <= 0) m.sprite.visible = false;
    });
  }

  return {
    malha,
    maquina,
    get estado() {
      return maquina.estado;
    },
    get ocupado() {
      return maquina.estado === "voarAte" || maquina.estado === "hackear";
    },
    /** Posição do bico da lente no mundo (para tiros e feixes). */
    pontaLente(saida) {
      return malha.pontaLente.getWorldPosition(saida);
    },
    /**
     * @param {{x,y,z}} pontoPairar onde o drone para (na frente do painel)
     * @param {{x,y,z}} painel ponto da tela do painel (o feixe mira nele)
     */
    mandarHackear(pontoPairar, painel) {
      if (!maquina.mandarHackear(pontoPairar)) return false;
      pontoPainel = new THREE.Vector3(painel.x, painel.y, painel.z);
      return true;
    },
    encerrarHack() {
      maquina.encerrarHack();
      pontoPainel = null;
    },
    alternarLanterna(escuridao) {
      const ligadaAgora = lanternaManual ?? escuridao > CONFIG.lanterna.limiarEscuridao;
      lanternaManual = !ligadaAgora;
      som.lanterna(lanternaManual);
    },
    get lanternaLigada() {
      return forcaLanterna > 0.5;
    },
    /**
     * Dispara a varredura e acende marcadores nos itens achados (ordenados pela distância, a
     * onda chega neles na ordem certa).
     * @param {{ posicao: {x,y,z}, cor: number }[]} achados
     * @returns {boolean} false se ainda está recarregando
     */
    escanear(achados) {
      if (recargaVarredura > 0) return false;
      recargaVarredura = CONFIG.varredura.recarga;
      tempoOnda = 0;
      origemOnda.copy(malha.raiz.position);
      som.varredura();
      const ordenados = achados
        .map((a) => ({ ...a, d: origemOnda.distanceTo(tmp.set(a.posicao.x, a.posicao.y, a.posicao.z)) }))
        .filter((a) => a.d <= CONFIG.varredura.alcance)
        .sort((a, b) => a.d - b.d)
        .slice(0, marcadores.length);
      for (const m of marcadores) {
        m.vida = 0;
        m.sprite.visible = false;
      }
      ordenados.forEach((a, k) => {
        const m = marcadores[k];
        const r = a.d / CONFIG.varredura.alcance;
        m.atraso = CONFIG.varredura.duracao * (1 - (1 - r) ** (1 / 3)) + 0.01;
        m.vida = CONFIG.varredura.visivel;
        m.material.color.setHex(a.cor);
        m.material.opacity = 0;
        m.sprite.position.set(a.posicao.x, a.posicao.y + 0.35, a.posicao.z);
      });
      return true;
    },
    get recargaVarredura() {
      return recargaVarredura / CONFIG.varredura.recarga;
    },
    teleportar(p) {
      maquina.teleportar({ x: p.x, y: p.y + 2, z: p.z });
      malha.raiz.position.set(p.x, p.y + 2, p.z);
    },
    /**
     * @param {number} dt
     * @param {{
     *   dono: THREE.Vector3,
     *   fixo?: THREE.Vector3 | null,
     *   olharPara?: THREE.Vector3 | null,
     *   escuridao?: number,
     * }} ctx
     *   fixo: ponto de pairar (mirando) · olharPara: para onde a lente aponta · escuridao: 0..1 no lugar do drone
     * @returns {"chegou" | "voltou" | null}
     */
    atualizar(dt, { dono, fixo = null, olharPara = null, escuridao = 0 }) {
      tempo += dt;
      anterior.copy(malha.raiz.position);
      const evento = maquina.atualizar(dt, { dono, fixo });
      const bateu = moverComColisao();
      malha.raiz.position.copy(anterior);

      // Preso atrás de parede longe da dona: reaparece junto dela.
      const longe = malha.raiz.position.distanceTo(dono) > CONFIG.preso.distancia;
      presoHa = bateu && longe && maquina.estado !== "hackear" ? presoHa + dt : 0;
      if (presoHa > CONFIG.preso.tempo) {
        presoHa = 0;
        this.teleportar(dono);
      }

      velocidade.set(maquina.velocidade.x, maquina.velocidade.y, maquina.velocidade.z);
      const alvoOlhar = olharPara ?? pontoPainel ?? tmp.copy(malha.raiz.position).addScaledVector(velocidade, 0.5).add(FRENTE);
      atualizarInclinacao(dt, alvoOlhar);
      const embalo = Math.min(1, velocidade.length() / 6);
      const hackeando = maquina.estado === "hackear";
      malha.atualizar(dt, {
        embalo,
        brilho: hackeando ? 2.2 + Math.sin(tempo * 20) * 0.6 : 1 + forcaLanterna * 0.8,
        corIris: hackeando ? 0xb6ff3b : 0x7fe4ff,
      });
      malha.raiz.updateMatrixWorld(true);
      const empuxo = 0.22 + 0.55 * Math.min(1, Math.hypot(maquina.aceleracao.x, maquina.aceleracao.y, maquina.aceleracao.z) / 14);
      jatos.atualizar(dt, { empuxo }, velocidade);
      atualizarLanterna(dt, escuridao);
      atualizarFeixe(dt);
      if (evento === "chegou") som.hack();
      atualizarVarredura(dt);
      return evento;
    },
    liberar() {
      jatos.liberar();
      malha.liberar();
      lanterna.dispose();
      geoCone.dispose();
      matCone.dispose();
      cena.remove(feixe, onda);
      geoFeixe.dispose();
      matFeixe.dispose();
      geoOnda.dispose();
      matOnda.dispose();
      for (const m of marcadores) {
        cena.remove(m.sprite);
        m.material.dispose();
      }
      texturaMarcador.dispose();
    },
  };
}
