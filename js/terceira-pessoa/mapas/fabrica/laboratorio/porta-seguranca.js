import * as THREE from "three";
import { criarMaquinaPorta } from "./maquina-porta.js";

/** Cores do estado na faixa de luz do batente. */
const COR_ESTADO = {
  trancada: 0xff2a3c,
  travada: 0xff2a3c,
  liberando: 0xffa21a,
  liberada: 0x3cff7a,
};

const CONFIG = {
  espessuraFolha: 0.16,
  batente: 0.42,
  verga: 0.5,
  /** Raio (m) em que alguém chegando abre a porta liberada. */
  raioAbrir: 3.2,
  /** Meia profundidade da soleira (m) em que a porta não fecha. */
  soleira: 0.9,
  /** Folhas entram no batente até sobrar isto à vista (m). */
  sobra: 0.12,
  /** Alcance dos sons (m): além disto a porta fica muda. */
  alcanceSom: 26,
};

/**
 * Porta de correr dupla de laboratório: batentes com listras, verga com luz de estado, folhas
 * com visor aceso e trava central. As folhas têm colisor próprio movido a cada quadro; o resto
 * da parede vem da planta. A frente é o +Z local (`giro` gira em Y).
 * @param {{
 *   grupo: THREE.Object3D,
 *   fisica: any,
 *   m: Record<string, THREE.Material>,
 *   centro: [number, number, number],
 *   giro?: number,
 *   largura?: number,
 *   altura?: number,
 *   liberada?: boolean,
 *   sintetizador?: any,
 * }} p
 *   centro: meio da soleira, no piso
 */
export function criarPortaSeguranca({ grupo, fisica, m, centro, giro = 0, largura = 3.2, altura = 3.2, liberada = false, sintetizador = null }) {
  const maquina = criarMaquinaPorta({ liberada });
  const raiz = new THREE.Group();
  raiz.position.set(...centro);
  raiz.rotation.y = giro;
  grupo.add(raiz);
  const disposaveis = [];
  const geo = (g) => (disposaveis.push(g), g);

  const matLuz = new THREE.MeshStandardMaterial({ color: 0x140406, emissive: COR_ESTADO.trancada, emissiveIntensity: 1.5, roughness: 0.4 });
  const matVisor = new THREE.MeshStandardMaterial({ color: 0x06121a, emissive: 0x1c7fb0, emissiveIntensity: 0.28, roughness: 0.05, metalness: 0.6 });
  disposaveis.push(matLuz, matVisor);

  const caixa = (pai, mat, x, y, z, sx, sy, sz) => {
    const malha = new THREE.Mesh(geo(new THREE.BoxGeometry(sx, sy, sz)), mat);
    malha.position.set(x, y, z);
    malha.castShadow = true;
    malha.receiveShadow = true;
    pai.add(malha);
    return malha;
  };

  // Batentes e verga (só visual; a parede da planta fecha o resto).
  const { batente, verga, espessuraFolha } = CONFIG;
  for (const lado of [-1, 1]) {
    const x = lado * (largura / 2 + batente / 2);
    caixa(raiz, m.grafite, x, altura / 2, 0, batente, altura, 0.6);
    caixa(raiz, m.listras, x - lado * (batente / 2 - 0.05), altura * 0.3, 0.31, 0.1, altura * 0.6, 0.02);
    caixa(raiz, matLuz, x - lado * (batente / 2 - 0.02), altura / 2, 0.305, 0.03, altura * 0.85, 0.02);
    caixa(raiz, matLuz, x - lado * (batente / 2 - 0.02), altura / 2, -0.305, 0.03, altura * 0.85, 0.02);
  }
  caixa(raiz, m.grafite, 0, altura + verga / 2, 0, largura + batente * 2, verga, 0.6);
  caixa(raiz, matLuz, 0, altura + 0.08, 0.305, largura * 0.6, 0.05, 0.02);
  caixa(raiz, matLuz, 0, altura + 0.08, -0.305, largura * 0.6, 0.05, 0.02);
  caixa(raiz, m.aco, 0, 0.02, 0, largura, 0.04, 0.7);

  // Folhas: chapa, faixa listrada, visor e meia trava central.
  const meia = largura / 2;
  const folhas = [-1, 1].map((lado) => {
    const folha = new THREE.Group();
    raiz.add(folha);
    const cx = (lado * meia) / 2;
    caixa(folha, m.paredeMetal, cx, altura / 2, 0, meia, altura, espessuraFolha);
    caixa(folha, m.aco, cx, altura - 0.08, 0, meia, 0.16, espessuraFolha + 0.02);
    caixa(folha, m.listras, cx, 0.35, 0, meia, 0.3, espessuraFolha + 0.02);
    caixa(folha, matVisor, cx + lado * 0.15, altura * 0.62, 0, meia * 0.35, altura * 0.22, espessuraFolha + 0.01);
    caixa(folha, m.grafite, lado * 0.06, altura / 2, 0, 0.12, altura, espessuraFolha + 0.04);
    caixa(folha, matLuz, lado * 0.005, altura / 2, 0, 0.012, altura * 0.7, espessuraFolha + 0.05);
    const colisor = fisica.adicionarCaixa({ x: 0, y: -50, z: 0 }, { x: meia / 2, y: altura / 2, z: espessuraFolha / 2 + 0.04 });
    return { grupo: folha, lado, colisor };
  });

  const luz = new THREE.PointLight(COR_ESTADO.trancada, 1.6, 4.5, 2);
  luz.position.set(0, altura + 0.2, 0.5);
  raiz.add(luz);

  const frente = new THREE.Vector3(Math.sin(giro), 0, Math.cos(giro));
  const eixoX = new THREE.Vector3(Math.cos(giro), 0, -Math.sin(giro));
  const quat = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), giro);
  const rotacao = { x: quat.x, y: quat.y, z: quat.z, w: quat.w };
  const origem = new THREE.Vector3(...centro);
  const tmp = new THREE.Vector3();
  let travada = false;
  let corAtual = -1;

  function posicionarFolhas() {
    const deslize = maquina.abertura * (meia - CONFIG.sobra);
    for (const f of folhas) {
      f.grupo.position.x = f.lado * deslize;
      const localX = f.lado * (meia / 2 + deslize);
      tmp.copy(origem).addScaledVector(eixoX, localX);
      fisica.posicionarColisor(f.colisor, { x: tmp.x, y: origem.y + altura / 2, z: tmp.z }, rotacao);
    }
  }
  posicionarFolhas();

  function pintar() {
    const chave = travada ? "travada" : maquina.estado === "trancada" ? "trancada" : maquina.estado === "liberando" ? "liberando" : "liberada";
    const cor = COR_ESTADO[chave];
    if (cor === corAtual) return;
    corAtual = cor;
    matLuz.emissive.setHex(cor);
    luz.color.setHex(cor);
  }

  function volumeAte(ouvinte) {
    if (!ouvinte) return 0;
    const d = Math.hypot(ouvinte.x - origem.x, ouvinte.y - origem.y, ouvinte.z - origem.z);
    return Math.max(0, 1 - d / CONFIG.alcanceSom);
  }

  const som = {
    destravar(v) {
      sintetizador?.tom({ tipo: "square", de: 220, para: 440, duracao: 0.12, volume: 0.1 * v });
      sintetizador?.tom({ tipo: "square", de: 330, para: 660, duracao: 0.12, volume: 0.1 * v, atraso: 0.18 });
      sintetizador?.chiado({ duracao: 0.5, volume: 0.12 * v, atraso: 0.4, filtro: { tipo: "highpass", de: 2400, para: 900 } });
    },
    mover(v, abrindo) {
      sintetizador?.chiado({ duracao: 0.35, volume: 0.16 * v, filtro: { tipo: "bandpass", de: abrindo ? 1800 : 1200, para: abrindo ? 700 : 500, q: 1.2 } });
      sintetizador?.tom({ tipo: "sawtooth", de: abrindo ? 70 : 60, para: abrindo ? 90 : 55, duracao: 0.8, volume: 0.08 * v, filtro: { tipo: "lowpass", de: 300 } });
    },
    batida(v) {
      sintetizador?.tom({ tipo: "sine", de: 110, para: 45, duracao: 0.2, volume: 0.22 * v });
      sintetizador?.chiado({ duracao: 0.12, volume: 0.1 * v, filtro: { tipo: "lowpass", de: 900, para: 200 } });
    },
  };

  return {
    maquina,
    frente,
    get estado() {
      return maquina.estado;
    },
    get trancada() {
      return maquina.trancada;
    },
    /** Largura do vão e giro (a navegação fecha as células do vão enquanto trancada). */
    largura,
    giro,
    centro,
    /** Tira as folhas do mundo físico (assar a navegação com o vão livre) ou devolve. */
    definirFantasma(sim) {
      if (!sim) {
        posicionarFolhas();
        return;
      }
      for (const f of folhas) fisica.posicionarColisor(f.colisor, { x: origem.x, y: -50, z: origem.z }, rotacao);
    },
    /** Painel avisa lockout (luz fica vermelha piscando até destravar). */
    definirTravada(valor) {
      travada = valor;
    },
    liberar(ouvinte = null) {
      if (maquina.liberar()) som.destravar(volumeAte(ouvinte));
    },
    /**
     * @param {number} dt
     * @param {THREE.Vector3[]} corpos quem pode abrir a porta (jogadora, drone)
     */
    atualizar(dt, corpos) {
      let perto = false;
      let naSoleira = false;
      for (const p of corpos) {
        tmp.subVectors(p, origem);
        const profundidade = Math.abs(tmp.dot(frente));
        const lateral = Math.abs(tmp.dot(eixoX));
        if (tmp.y < -1 || tmp.y > altura + 0.5) continue;
        if (Math.hypot(profundidade, lateral) < CONFIG.raioAbrir) perto = true;
        if (profundidade < CONFIG.soleira && lateral < meia) naSoleira = true;
      }
      const evento = maquina.atualizar(dt, { perto, naSoleira });
      const v = volumeAte(corpos[0]);
      if (evento === "abrindo" || evento === "fechando") som.mover(v, evento === "abrindo");
      else if (evento === "fechou" || evento === "abriu") som.batida(v * (evento === "fechou" ? 1 : 0.4));
      if (maquina.estado === "abrindo" || maquina.estado === "fechando" || evento) posicionarFolhas();
      pintar();
      matLuz.emissiveIntensity = travada ? 0.9 + Math.sin(performance.now() / 90) * 0.7 : maquina.estado === "liberando" ? 1.3 + Math.sin(performance.now() / 60) * 0.5 : 1.5;
    },
    liberarRecursos() {
      for (const f of folhas) fisica.removerColisor(f.colisor);
      raiz.removeFromParent();
      luz.dispose();
      for (const d of disposaveis) d.dispose();
    },
  };
}
