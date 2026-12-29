import * as THREE from "three";

const CONFIG = {
  tela: { largura: 256, altura: 160 },
  /** Lockout depois de uma invasão que falhou (s), por nível. */
  travamento: [0, 6, 9, 12],
  /** Redesenho da tela animada (s). */
  quadro: 1 / 12,
  raio: 3,
};

const COR = {
  trancado: "#ff3048",
  invadindo: "#5ff6ff",
  travado: "#ffa21a",
  liberado: "#4dff88",
};

/** Cor do marcador da varredura por estado. */
export const COR_MARCADOR_PAINEL = { trancado: 0xff3048, invadindo: 0x5ff6ff, travado: 0xffa21a, liberado: 0x4dff88 };

/**
 * Painel de parede que controla uma porta de segurança: carcaça, moldura acesa e tela em
 * canvas (estado, nível e progresso da invasão). É um interagível: com o drone, a jogadora
 * manda invadir; a falha trava o painel por alguns segundos.
 * @param {{
 *   id: string,
 *   grupo: THREE.Object3D,
 *   m: Record<string, THREE.Material>,
 *   posicao: [number, number, number],
 *   giro: number,
 *   nivel: 1 | 2 | 3,
 *   porta: ReturnType<typeof import("./porta-seguranca.js").criarPortaSeguranca>,
 *   rotulo?: string,
 * }} p
 *   posicao: centro da tela · giro: a tela olha para o +Z local girado em Y
 */
export function criarPainelAcesso({ id, grupo, m, posicao, giro, nivel, porta, rotulo = "PORTA" }) {
  const raiz = new THREE.Group();
  raiz.position.set(...posicao);
  raiz.rotation.y = giro;
  grupo.add(raiz);
  const disposaveis = [];

  const tela = document.createElement("canvas");
  tela.width = CONFIG.tela.largura;
  tela.height = CONFIG.tela.altura;
  const ctx = tela.getContext("2d");
  const textura = new THREE.CanvasTexture(tela);
  textura.colorSpace = THREE.SRGBColorSpace;
  textura.anisotropy = 4;
  const matTela = new THREE.MeshBasicMaterial({ map: textura, toneMapped: false });
  const matMoldura = new THREE.MeshStandardMaterial({ color: 0x120306, emissive: 0xff3048, emissiveIntensity: 1.3, roughness: 0.4 });
  disposaveis.push(textura, matTela, matMoldura);

  const malha = (g, mat, x, y, z) => {
    disposaveis.push(g);
    const mm = new THREE.Mesh(g, mat);
    mm.position.set(x, y, z);
    mm.castShadow = true;
    mm.receiveShadow = true;
    raiz.add(mm);
    return mm;
  };
  malha(new THREE.BoxGeometry(0.62, 0.86, 0.08), m.grafite, 0, -0.08, -0.04);
  malha(new THREE.BoxGeometry(0.56, 0.4, 0.02), matMoldura, 0, 0, 0.005);
  malha(new THREE.PlaneGeometry(0.52, 0.325), matTela, 0, 0, 0.017).castShadow = false;
  malha(new THREE.BoxGeometry(0.4, 0.2, 0.03), m.aco, 0, -0.34, 0.0);
  for (let k = 0; k < 3; k += 1) malha(new THREE.BoxGeometry(0.08, 0.05, 0.02), matMoldura, -0.11 + k * 0.11, -0.34, 0.02);
  malha(new THREE.CylinderGeometry(0.015, 0.015, 0.5, 8), m.acoClaro, 0.33, -0.2, -0.05);

  let estado = porta.trancada ? "trancado" : "liberado";
  let travadoPor = 0;
  let progresso = 0;
  let relogio = 0;
  let proximoQuadro = 0;
  let sujo = true;

  const normal = { x: Math.sin(giro), z: Math.cos(giro) };

  function desenhar() {
    const { width: w, height: h } = tela;
    const cor = COR[estado];
    ctx.fillStyle = "#02070b";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = `${cor}55`;
    ctx.lineWidth = 1;
    for (let y = 0; y < h; y += 4) {
      ctx.beginPath();
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(w, y + 0.5);
      ctx.stroke();
    }
    ctx.fillStyle = cor;
    ctx.font = "bold 15px monospace";
    ctx.textBaseline = "top";
    ctx.fillText(rotulo, 12, 10);
    ctx.font = "12px monospace";
    ctx.fillText(`SEG ${"■".repeat(nivel)}${"□".repeat(3 - nivel)}`, w - 86, 12);
    ctx.fillRect(12, 32, w - 24, 2);

    ctx.font = "bold 22px monospace";
    const titulo = { trancado: "TRANCADO", invadindo: "INVADINDO", travado: "BLOQUEADO", liberado: "LIBERADO" }[estado];
    ctx.fillText(titulo, 12, 48);
    ctx.font = "12px monospace";
    if (estado === "trancado") {
      ctx.fillText("ACESSO RESTRITO", 12, 80);
      ctx.fillText("CREDENCIAL NÃO DETECTADA", 12, 96);
    } else if (estado === "invadindo") {
      for (let k = 0; k < 5; k += 1) {
        const hex = Math.floor((Math.sin(relogio * 7 + k * 3.1) * 0.5 + 0.5) * 0xffffff).toString(16).padStart(6, "0");
        ctx.fillText(`0x${hex.toUpperCase()} ${k % 2 ? "OK" : ".."}`, 12 + (k % 2) * 118, 80 + Math.floor(k / 2) * 16);
      }
      ctx.strokeStyle = cor;
      ctx.strokeRect(12, h - 26, w - 24, 12);
      ctx.fillRect(14, h - 24, (w - 28) * progresso, 8);
    } else if (estado === "travado") {
      ctx.fillText("INTRUSÃO DETECTADA", 12, 80);
      ctx.fillText(`NOVA TENTATIVA EM ${Math.ceil(travadoPor)}s`, 12, 96);
    } else {
      ctx.fillText("TRAVAS SOLTAS", 12, 80);
      ctx.fillText("APROXIME-SE PARA ABRIR", 12, 96);
    }
    textura.needsUpdate = true;
    matMoldura.emissive.set(cor);
  }

  const painel = {
    id,
    nivel,
    rotulo,
    get estado() {
      return estado;
    },
    get corMarcador() {
      return COR_MARCADOR_PAINEL[estado];
    },
    /** Ponto da tela no mundo e onde o drone deve pairar (na frente dela). */
    posicaoTela: new THREE.Vector3(...posicao),
    pontoPairar: new THREE.Vector3(posicao[0] + normal.x * 0.6, posicao[1] + 0.15, posicao[2] + normal.z * 0.6),
    /** @type {import("../../../interacao/campo-interacao.js").Interagivel} */
    interagivel: null,
    comecarInvasao() {
      estado = "invadindo";
      progresso = 0;
      sujo = true;
    },
    /** Progresso 0..1 mostrado na tela enquanto o minigame roda. */
    definirProgresso(valor) {
      progresso = valor;
    },
    /** @param {boolean} sucesso */
    terminarInvasao(sucesso, ouvinte = null) {
      if (sucesso) {
        estado = "liberado";
        porta.liberar(ouvinte);
      } else {
        estado = "travado";
        travadoPor = CONFIG.travamento[nivel];
        porta.definirTravada(true);
      }
      sujo = true;
    },
    /** Invasão cancelada antes de começar o minigame: volta a trancado sem punição. */
    cancelarInvasao() {
      if (estado === "invadindo") estado = "trancado";
      sujo = true;
    },
    atualizar(dt) {
      relogio += dt;
      if (estado === "travado") {
        travadoPor -= dt;
        if (travadoPor <= 0) {
          estado = "trancado";
          porta.definirTravada(false);
          sujo = true;
        }
      }
      const animada = estado === "invadindo" || estado === "travado";
      if (sujo || (animada && relogio >= proximoQuadro)) {
        proximoQuadro = relogio + CONFIG.quadro;
        sujo = false;
        desenhar();
      }
    },
    liberar() {
      raiz.removeFromParent();
      for (const d of disposaveis) d.dispose();
    },
  };

  painel.interagivel = {
    id,
    posicao: { x: posicao[0], y: posicao[1], z: posicao[2] },
    raio: CONFIG.raio,
    rotulo: `Invadir painel ${rotulo} · segurança ${nivel}`,
    tipo: "painel",
    normal,
    exige: "drone",
    disponivel: () => estado === "trancado",
    estado: () => estado,
    cor: () => painel.corMarcador,
    interagir: (contexto) => contexto.invadir?.(painel),
  };

  desenhar();
  return painel;
}
