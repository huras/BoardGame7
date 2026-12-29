/**
 * Desenha a pose do rosto em dois decalques projetados na cabeça:
 * - olhos (pálpebras, íris, cílios, sobrancelhas, rubor);
 * - boca (lábios, interior, dentes, língua).
 * Cada camada só redesenha e reenvia a textura quando os números dela mudam (comparação com tolerância).
 *
 * Coordenadas de desenho: "px de referência" = PX por unidade do modelo; o canvas real usa
 * RESOLUCAO dessa escala. Dentro do olho o sistema é local (origem no centro do olho, x positivo
 * apontando para o canto externo), como no desenho estático original.
 */
import * as THREE from "three";
import { projetarDecalque } from "../rosto.js";
import { poseNeutra } from "./pose-rosto.js";

const PX = 6400;
const RESOLUCAO = 0.8;
const TOLERANCIA = 0.003;

export const REGIOES = {
  olhos: { xMin: -0.078, xMax: 0.078, yMin: 1.452, yMax: 1.546 },
  boca: { xMin: -0.04, xMax: 0.04, yMin: 1.404, yMax: 1.444 },
};

/* Pálpebras: as duas curvas usam os mesmos x de controle, então dá para limitar ponto a ponto. */
const CANTO_INTERNO = [-150, 48];
const XS = [-120, -30, 50, 120, 158, 160];
const TOPO_ABERTO = [-80, -128, -118, -106, -50, 0];
const TOPO_FECHADO = [86, 108, 106, 96, 48, 0];
const BAIXO_NEUTRO = [100, 124, 120, 110, 60, 0];
/* Pálpebra inferior apertada em arco para cima: com o olho fechado vira o "^^" do riso. */
const BAIXO_APERTADO = [8, -34, -40, -32, -16, 0];
/* Quanto a ponta interna/externa da pálpebra superior desce com a sobrancelha (raiva/tristeza). */
const QUEDA_INTERNA = [34, 22, 6, 0, 0, 0];
const QUEDA_EXTERNA = [0, 0, 6, 18, 20, 0];

const COR = {
  esclera: "#f3ebe6",
  irisEscura: "#2a130c",
  irisMedia: "#6b3820",
  irisClara: "#bd7a48",
  contornoIris: "#2e160e",
  pupila: "#1a0a07",
  cilios: "#24110c",
  sobrancelha: "#5a3020",
  labio: "#8a4436",
  contornoBoca: "#6b2a24",
  interiorBoca: "#5e0f1e",
  dentes: "#fbf6f2",
  lingua: "#d4677a",
};

/** Paleta do rosto que está sendo desenhado (cada rosto troca antes de desenhar). */
let cor = COR;
/** Traço do rosto atual: espessura da sobrancelha, asa do cílio e arco da sobrancelha. */
let traco = { espessuraSobrancelha: 1, asaCilio: 1, arcoSobrancelha: 0.0105 };

const lerp = (a, b, t) => a + (b - a) * t;
const limitar01 = (v) => Math.min(1, Math.max(0, v));

function criarCamada(geoCabeca, regiao) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.round((regiao.xMax - regiao.xMin) * PX * RESOLUCAO);
  canvas.height = Math.round((regiao.yMax - regiao.yMin) * PX * RESOLUCAO);
  const ctx = canvas.getContext("2d");

  const textura = new THREE.CanvasTexture(canvas);
  textura.colorSpace = THREE.SRGBColorSpace;
  textura.anisotropy = 8;
  const material = new THREE.MeshStandardMaterial({
    map: textura,
    transparent: true,
    depthWrite: false,
    roughness: 0.6,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const geo = projetarDecalque(geoCabeca, regiao);
  const malha = new THREE.Mesh(geo, material);
  malha.receiveShadow = true;

  return {
    canvas,
    ctx,
    textura,
    material,
    geo,
    malha,
    assinatura: null,
    px: (x) => (x - regiao.xMin) * PX,
    py: (y) => (regiao.yMax - y) * PX,
    limpar() {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(RESOLUCAO, 0, 0, RESOLUCAO, 0, 0);
    },
  };
}

/** true (e guarda os valores) se algum número mudou além da tolerância. */
function mudou(camada, valores) {
  const anterior = camada.assinatura;
  if (anterior && anterior.length === valores.length) {
    let diferente = false;
    for (let i = 0; i < valores.length; i += 1) {
      if (Math.abs(anterior[i] - valores[i]) > TOLERANCIA) {
        diferente = true;
        break;
      }
    }
    if (!diferente) return false;
    for (let i = 0; i < valores.length; i += 1) anterior[i] = valores[i];
    return true;
  }
  camada.assinatura = Float64Array.from(valores);
  return true;
}

/* ---------- olhos ---------- */

const topo = new Float64Array(6);
const baixo = new Float64Array(6);
const vinco = new Float64Array(6);

function calcularPalpebras(olho, inclinacaoSobrancelha) {
  const raiva = Math.max(0, -inclinacaoSobrancelha);
  const pena = Math.max(0, inclinacaoSobrancelha);
  for (let i = 0; i < 6; i += 1) {
    baixo[i] = lerp(BAIXO_NEUTRO[i], BAIXO_APERTADO[i], olho.apertoInferior);
    topo[i] = lerp(TOPO_FECHADO[i], TOPO_ABERTO[i], olho.abertura) + QUEDA_INTERNA[i] * raiva + QUEDA_EXTERNA[i] * pena;
    if (i < 5) topo[i] = Math.min(topo[i], baixo[i] - 1.5);
    vinco[i] = TOPO_ABERTO[i] + (topo[i] - TOPO_ABERTO[i]) * 0.35;
  }
}

function tracarTopo(ctx, d = 0) {
  ctx.moveTo(CANTO_INTERNO[0], CANTO_INTERNO[1] + d);
  ctx.bezierCurveTo(XS[0], topo[0] + d, XS[1], topo[1] + d, XS[2], topo[2] + d);
  ctx.bezierCurveTo(XS[3], topo[3] + d, XS[4], topo[4] + d, XS[5], topo[5] + d);
}

function tracarBaixoAoContrario(ctx) {
  ctx.bezierCurveTo(XS[4], baixo[4], XS[3], baixo[3], XS[2], baixo[2]);
  ctx.bezierCurveTo(XS[1], baixo[1], XS[0], baixo[0], CANTO_INTERNO[0], CANTO_INTERNO[1]);
}

function desenharInteriorOlho(ctx, lado, olho) {
  const dx = olho.olharX * 70 * lado;
  const dy = -olho.olharY * 45;

  ctx.fillStyle = cor.esclera;
  ctx.fillRect(-200, -200, 400, 400);

  const iris = ctx.createLinearGradient(0, -130 + dy, 0, 125 + dy);
  iris.addColorStop(0, cor.irisEscura);
  iris.addColorStop(0.5, cor.irisMedia);
  iris.addColorStop(1, cor.irisClara);
  ctx.fillStyle = iris;
  ctx.beginPath();
  ctx.ellipse(6 + dx, -2 + dy, 92, 126, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "rgba(236, 168, 104, 0.3)";
  ctx.beginPath();
  ctx.ellipse(6 + dx, 62 + dy, 62, 38, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.lineWidth = 11;
  ctx.strokeStyle = cor.contornoIris;
  ctx.beginPath();
  ctx.ellipse(6 + dx, -2 + dy, 92, 126, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = cor.pupila;
  ctx.beginPath();
  ctx.ellipse(6 + dx, -6 + dy, 40 * olho.pupila, 60 * olho.pupila, 0, 0, Math.PI * 2);
  ctx.fill();

  // Sombra da pálpebra superior sobre o globo: acompanha a borda da pálpebra.
  ctx.strokeStyle = "rgba(40, 16, 12, 0.42)";
  ctx.lineWidth = 74;
  ctx.beginPath();
  tracarTopo(ctx);
  ctx.stroke();

  const bx = dx * 0.3;
  const by = dy * 0.3;
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.ellipse(-28 + bx + dx * 0.55, -52 + by + dy * 0.55, 23, 29, -0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 0.75;
  ctx.beginPath();
  ctx.ellipse(38 + bx + dx * 0.55, 52 + by + dy * 0.55, 12, 15, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

function desenharOlho(ctx, lado, olho, inclinacaoSobrancelha) {
  calcularPalpebras(olho, inclinacaoSobrancelha);
  const aberto = limitar01(olho.abertura);
  let fresta = 0;
  for (let i = 0; i < 5; i += 1) fresta = Math.max(fresta, baixo[i] - topo[i]);

  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  if (fresta > 4) {
    ctx.save();
    ctx.beginPath();
    tracarTopo(ctx);
    tracarBaixoAoContrario(ctx);
    ctx.closePath();
    ctx.clip();
    desenharInteriorOlho(ctx, lado, olho);
    ctx.restore();
  }

  ctx.strokeStyle = "rgba(70, 34, 24, 0.6)";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(-70, baixo[1] - 4);
  ctx.quadraticCurveTo(40, baixo[2] + 24, 128, (baixo[3] + baixo[4]) / 2);
  ctx.stroke();

  ctx.strokeStyle = "rgba(120, 66, 48, 0.6)";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(-100, vinco[0] - 42);
  ctx.quadraticCurveTo(20, vinco[1] - 72, 150, vinco[4] - 84);
  ctx.stroke();

  // Faixa de cílios superior + "asa" no canto externo.
  ctx.strokeStyle = cor.cilios;
  ctx.lineWidth = 22 + 12 * aberto;
  ctx.beginPath();
  tracarTopo(ctx, -6);
  ctx.stroke();

  ctx.fillStyle = cor.cilios;
  ctx.beginPath();
  ctx.moveTo(108, topo[3] - 16);
  ctx.quadraticCurveTo(168, topo[4] - 24 * traco.asaCilio, 198, lerp(30, -36, aberto) * traco.asaCilio);
  ctx.quadraticCurveTo(180, lerp(36, -24, aberto) * traco.asaCilio, 164, topo[4] * 0.4 + 14);
  ctx.closePath();
  ctx.fill();
}

function desenharSobrancelha(ctx, camada, lado, s) {
  const { px, py } = camada;
  const yi = 1.519 + s.altura * 0.009 + s.inclinacaoInterna * 0.0095;
  const yo = 1.52 + s.altura * 0.009 - s.inclinacaoInterna * 0.003;
  const yc = (yi + yo) / 2 + traco.arcoSobrancelha + s.curva * 0.006 - Math.abs(s.inclinacaoInterna) * 0.003;
  const p0x = px(0.018 * lado);
  const p0y = py(yi);
  const p1x = px(0.042 * lado);
  const p1y = py(yc);
  const p2x = px(0.067 * lado);
  const p2y = py(yo);

  const AMOSTRAS = 14;
  const superior = [];
  const inferior = [];
  for (let k = 0; k <= AMOSTRAS; k += 1) {
    const t = k / AMOSTRAS;
    const u = 1 - t;
    const x = u * u * p0x + 2 * u * t * p1x + t * t * p2x;
    const y = u * u * p0y + 2 * u * t * p1y + t * t * p2y;
    const tx = 2 * u * (p1x - p0x) + 2 * t * (p2x - p1x);
    const ty = 2 * u * (p1y - p0y) + 2 * t * (p2y - p1y);
    const comp = Math.hypot(tx, ty) || 1;
    const nx = -ty / comp;
    const ny = tx / comp;
    const meia = (lerp(22, 5, t) * Math.sin(Math.min(1, t * 6 + 0.35) * Math.PI * 0.5) * traco.espessuraSobrancelha) / 2;
    superior.push(x + nx * meia * lado, y + ny * meia * lado);
    inferior.push(x - nx * meia * lado, y - ny * meia * lado);
  }

  ctx.fillStyle = cor.sobrancelha;
  ctx.beginPath();
  ctx.moveTo(superior[0], superior[1]);
  for (let k = 2; k < superior.length; k += 2) ctx.lineTo(superior[k], superior[k + 1]);
  for (let k = inferior.length - 2; k >= 0; k -= 2) ctx.lineTo(inferior[k], inferior[k + 1]);
  ctx.closePath();
  ctx.fill();
}

function desenharRubor(ctx, camada, intensidade) {
  if (intensidade < 0.01) return;
  const { px, py } = camada;
  for (const lado of [-1, 1]) {
    const cx = px(0.054 * lado);
    const cy = py(1.4615);
    const raio = 0.017 * PX;
    const gradiente = ctx.createRadialGradient(cx, cy, 0, cx, cy, raio);
    gradiente.addColorStop(0, `rgba(235, 105, 105, ${0.5 * intensidade})`);
    gradiente.addColorStop(1, "rgba(235, 105, 105, 0)");
    ctx.fillStyle = gradiente;
    ctx.beginPath();
    ctx.ellipse(cx, cy, raio, raio * 0.62, 0, 0, Math.PI * 2);
    ctx.fill();

    const tracos = limitar01((intensidade - 0.35) * 1.4);
    if (tracos > 0) {
      ctx.strokeStyle = `rgba(214, 84, 84, ${0.7 * tracos})`;
      ctx.lineWidth = 4;
      ctx.lineCap = "round";
      for (let k = -1; k <= 1; k += 1) {
        const x = cx + k * 16 * lado;
        ctx.beginPath();
        ctx.moveTo(x + 6 * lado, cy - 11);
        ctx.lineTo(x - 6 * lado, cy + 11);
        ctx.stroke();
      }
    }
  }
}

function desenharCamadaOlhos(camada, pose) {
  const { ctx, px, py } = camada;
  camada.limpar();
  desenharRubor(ctx, camada, pose.rubor);
  const lados = [
    [1, pose.olhos.esquerdo, pose.sobrancelhas.esquerda],
    [-1, pose.olhos.direito, pose.sobrancelhas.direita],
  ];
  for (const [lado, olho, sobrancelha] of lados) {
    ctx.save();
    ctx.translate(px(0.0425 * lado), py(1.486));
    ctx.scale(0.98 * lado, 0.98);
    desenharOlho(ctx, lado, olho, sobrancelha.inclinacaoInterna);
    ctx.restore();
    desenharSobrancelha(ctx, camada, lado, sobrancelha);
  }
}

/* ---------- boca ---------- */

/** Controle y de uma cúbica simétrica para que o ponto do meio caia em `meio`. */
const controleParaMeio = (meio, yA, yB) => (meio - 0.125 * (yA + yB)) / 0.75;

function desenharCamadaBoca(camada, b) {
  const { ctx, px, py } = camada;
  camada.limpar();
  ctx.save();
  ctx.translate(px(0), py(1.4275));
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  const meiaLargura = 80 * b.largura * (1 - 0.35 * b.arredondar);
  const subidaCantos = b.cantos * (b.cantos < 0 ? 30 : 22);
  const yEsq = -subidaCantos - b.assimetria * 14;
  const yDir = -subidaCantos + b.assimetria * 14;
  const yMeio = 4 + Math.max(0, b.cantos) * 4;
  const altura = b.abertura * 105;
  const yTopo = yMeio - altura * 0.3;
  const yBase = yMeio + altura * 0.7;
  const q = 0.5 + 0.4 * b.arredondar;
  const cSup = controleParaMeio(yTopo, yDir, yEsq);
  const cInf = controleParaMeio(yBase, yDir, yEsq);

  const tracarSuperior = () => {
    ctx.moveTo(-meiaLargura, yDir);
    ctx.bezierCurveTo(-meiaLargura * q, cSup, meiaLargura * q, cSup, meiaLargura, yEsq);
  };

  if (traco.batom) {
    const e = 22 * traco.batom;
    const w = meiaLargura * 1.08;
    ctx.fillStyle = cor.labio;
    ctx.beginPath();
    ctx.moveTo(-w, yDir);
    ctx.bezierCurveTo(-w * 0.5, controleParaMeio(yTopo - e, yDir, yEsq), w * 0.5, controleParaMeio(yTopo - e, yDir, yEsq), w, yEsq);
    ctx.bezierCurveTo(w * 0.5, controleParaMeio(yBase + e * 1.3, yDir, yEsq), -w * 0.5, controleParaMeio(yBase + e * 1.3, yDir, yEsq), -w, yDir);
    ctx.fill();
  }

  if (altura < 3.5) {
    ctx.strokeStyle = traco.batom ? cor.contornoBoca : cor.labio;
    ctx.lineWidth = 8;
    ctx.beginPath();
    const c = controleParaMeio(yMeio, yDir, yEsq);
    ctx.moveTo(-meiaLargura, yDir);
    ctx.bezierCurveTo(-meiaLargura * 0.5, c, meiaLargura * 0.5, c, meiaLargura, yEsq);
    ctx.stroke();
  } else {
    const contorno = new Path2D();
    contorno.moveTo(-meiaLargura, yDir);
    contorno.bezierCurveTo(-meiaLargura * q, cSup, meiaLargura * q, cSup, meiaLargura, yEsq);
    contorno.bezierCurveTo(meiaLargura * q, cInf, -meiaLargura * q, cInf, -meiaLargura, yDir);
    contorno.closePath();

    ctx.fillStyle = cor.interiorBoca;
    ctx.fill(contorno);
    ctx.save();
    ctx.clip(contorno);
    if (b.lingua > 0.01) {
      ctx.fillStyle = cor.lingua;
      ctx.beginPath();
      ctx.ellipse(0, yBase + altura * 0.1, meiaLargura * 0.62, altura * (0.18 + 0.32 * b.lingua), 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = cor.dentes;
    if (b.dentesSup > 0.01) {
      const d = (altura * 0.32 + 5) * b.dentesSup;
      ctx.beginPath();
      ctx.moveTo(-meiaLargura, yDir + d);
      ctx.bezierCurveTo(-meiaLargura * q, cSup + d, meiaLargura * q, cSup + d, meiaLargura, yEsq + d);
      ctx.lineTo(meiaLargura, -200);
      ctx.lineTo(-meiaLargura, -200);
      ctx.fill();
    }
    if (b.dentesInf > 0.01) {
      const d = (altura * 0.22 + 3) * b.dentesInf;
      ctx.beginPath();
      ctx.moveTo(-meiaLargura, yDir - d);
      ctx.bezierCurveTo(-meiaLargura * q, cInf - d, meiaLargura * q, cInf - d, meiaLargura, yEsq - d);
      ctx.lineTo(meiaLargura, 200);
      ctx.lineTo(-meiaLargura, 200);
      ctx.fill();
    }
    ctx.restore();

    ctx.strokeStyle = cor.contornoBoca;
    ctx.lineWidth = 5;
    ctx.stroke(contorno);
    ctx.strokeStyle = cor.labio;
    ctx.lineWidth = 7;
    ctx.beginPath();
    tracarSuperior();
    ctx.stroke();
  }

  const covinha = limitar01((b.cantos - 0.4) * 1.6);
  if (covinha > 0) {
    ctx.strokeStyle = `rgba(138, 68, 54, ${0.7 * covinha})`;
    ctx.lineWidth = 4;
    for (const [lado, y] of [[1, yEsq], [-1, yDir]]) {
      ctx.beginPath();
      ctx.moveTo((meiaLargura - 2) * lado, y - 7);
      ctx.quadraticCurveTo((meiaLargura + 9) * lado, y - 3, (meiaLargura + 7) * lado, y + 6);
      ctx.stroke();
    }
  }

  ctx.strokeStyle = "rgba(160, 84, 68, 0.45)";
  ctx.lineWidth = 7;
  ctx.beginPath();
  const marca = 32 * b.largura * (1 - 0.2 * b.arredondar);
  ctx.moveTo(-marca, yBase + 54);
  ctx.lineTo(marca, yBase + 54);
  ctx.stroke();
  ctx.restore();
}

/* ---------- API ---------- */

/**
 * @param {THREE.BufferGeometry} geoCabeca
 * @param {{ cores?: Partial<typeof COR>, traco?: Partial<typeof traco> }} [opcoes]
 *   cores: troca cores da paleta (íris, sobrancelha...)
 *   traco: espessura da sobrancelha, asa do cílio e arco da sobrancelha
 */
export function criarRenderizadorRosto(geoCabeca, { cores = {}, traco: tracoOpcao = {} } = {}) {
  const paleta = { ...COR, ...cores };
  const tracoRosto = { espessuraSobrancelha: 1, asaCilio: 1, arcoSobrancelha: 0.0105, ...tracoOpcao };
  const camadaOlhos = criarCamada(geoCabeca, REGIOES.olhos);
  const camadaBoca = criarCamada(geoCabeca, REGIOES.boca);
  const grupo = new THREE.Group();
  grupo.name = "rosto-expressivo";
  grupo.add(camadaOlhos.malha, camadaBoca.malha);

  const valoresOlhos = new Float64Array(17);
  const valoresBoca = new Float64Array(8);
  const contagem = { quadros: 0, olhos: 0, boca: 0 };

  function desenhar(pose, forcar = false) {
    contagem.quadros += 1;
    cor = paleta;
    traco = tracoRosto;
    const { esquerdo: oe, direito: od } = pose.olhos;
    const { esquerda: se, direita: sd } = pose.sobrancelhas;
    valoresOlhos.set([
      oe.abertura, oe.apertoInferior, oe.olharX, oe.olharY, oe.pupila,
      od.abertura, od.apertoInferior, od.olharX, od.olharY, od.pupila,
      se.altura, se.inclinacaoInterna, se.curva,
      sd.altura, sd.inclinacaoInterna, sd.curva,
      pose.rubor,
    ]);
    if (mudou(camadaOlhos, valoresOlhos) || forcar) {
      desenharCamadaOlhos(camadaOlhos, pose);
      camadaOlhos.textura.needsUpdate = true;
      contagem.olhos += 1;
    }

    const b = pose.boca;
    valoresBoca.set([b.abertura, b.largura, b.cantos, b.arredondar, b.dentesSup, b.dentesInf, b.lingua, b.assimetria]);
    if (mudou(camadaBoca, valoresBoca) || forcar) {
      desenharCamadaBoca(camadaBoca, b);
      camadaBoca.textura.needsUpdate = true;
      contagem.boca += 1;
    }
  }

  desenhar(poseNeutra(), true);

  return {
    grupo,
    desenhar,
    contagem,
    disposaveis: [
      camadaOlhos.geo, camadaOlhos.material, camadaOlhos.textura,
      camadaBoca.geo, camadaBoca.material, camadaBoca.textura,
    ],
  };
}
