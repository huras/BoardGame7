import * as THREE from "three";
import { criarSorteio } from "../../../manequim-lowpoly/geometria.js";

/**
 * Materiais PBR da fábrica com texturas procedurais em canvas (tudo azulejável). Cada material
 * leva em `userData.metrosUv` quantos metros uma repetição da textura cobre: o lote estático
 * projeta UV pelo mundo, então a densidade de texel é a mesma em qualquer peça.
 */

const ANISOTROPIA = 8;

function criarCanvas(lado) {
  const canvas = document.createElement("canvas");
  canvas.width = lado;
  canvas.height = lado;
  return { canvas, ctx: canvas.getContext("2d") };
}

/** Desenha `fn(x, y)` na posição e nas cópias que atravessam a borda (textura sem emenda). */
function desenharEnvolvendo(lado, x, y, alcance, fn) {
  for (const dx of [-lado, 0, lado]) {
    for (const dy of [-lado, 0, lado]) {
      const px = x + dx;
      const py = y + dy;
      if (px + alcance < 0 || px - alcance > lado || py + alcance < 0 || py - alcance > lado) continue;
      fn(px, py);
    }
  }
}

function manchas(ctx, lado, sorteio, { quantidade, raio: [r0, r1], cor, alfa: [a0, a1] }) {
  for (let i = 0; i < quantidade; i += 1) {
    const x = sorteio() * lado;
    const y = sorteio() * lado;
    const r = r0 + sorteio() * (r1 - r0);
    const a = a0 + sorteio() * (a1 - a0);
    desenharEnvolvendo(lado, x, y, r, (px, py) => {
      const g = ctx.createRadialGradient(px, py, 0, px, py, r);
      g.addColorStop(0, `rgba(${cor},${a})`);
      g.addColorStop(1, `rgba(${cor},0)`);
      ctx.fillStyle = g;
      ctx.fillRect(px - r, py - r, r * 2, r * 2);
    });
  }
}

function pontilhar(ctx, lado, sorteio, quantidade, cores) {
  for (let i = 0; i < quantidade; i += 1) {
    ctx.fillStyle = cores[Math.floor(sorteio() * cores.length)];
    const t = 1 + sorteio() * 2;
    ctx.fillRect(sorteio() * lado, sorteio() * lado, t, t);
  }
}

/** Trincas: passeios aleatórios finos e escuros. */
function trincas(ctx, lado, sorteio, quantidade) {
  ctx.lineCap = "round";
  for (let i = 0; i < quantidade; i += 1) {
    let x = sorteio() * lado;
    let y = sorteio() * lado;
    let ang = sorteio() * Math.PI * 2;
    const passos = 10 + Math.floor(sorteio() * 30);
    ctx.strokeStyle = `rgba(20,20,22,${0.25 + sorteio() * 0.3})`;
    ctx.lineWidth = 0.8 + sorteio() * 1.2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let p = 0; p < passos; p += 1) {
      ang += (sorteio() - 0.5) * 1.1;
      x += Math.cos(ang) * 6;
      y += Math.sin(ang) * 6;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
}

function texturaDe(canvas, cor = true) {
  const textura = new THREE.CanvasTexture(canvas);
  if (cor) textura.colorSpace = THREE.SRGBColorSpace;
  textura.wrapS = THREE.RepeatWrapping;
  textura.wrapT = THREE.RepeatWrapping;
  textura.anisotropy = ANISOTROPIA;
  return textura;
}

/* ---------------- texturas ---------------- */

function canvasConcreto(sorteio, { base, lado = 1024, oleo = 14 }) {
  const { canvas, ctx } = criarCanvas(lado);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, lado, lado);
  manchas(ctx, lado, sorteio, { quantidade: 70, raio: [40, 200], cor: "255,255,255", alfa: [0.02, 0.06] });
  manchas(ctx, lado, sorteio, { quantidade: 70, raio: [30, 160], cor: "0,0,0", alfa: [0.03, 0.09] });
  manchas(ctx, lado, sorteio, { quantidade: oleo, raio: [20, 70], cor: "10,8,6", alfa: [0.12, 0.3] });
  pontilhar(ctx, lado, sorteio, 9000, ["rgba(0,0,0,0.18)", "rgba(255,255,255,0.12)", "rgba(40,40,40,0.2)"]);
  trincas(ctx, lado, sorteio, 10);
  // Juntas de dilatação nas bordas: o piso vira placas de concreto.
  ctx.fillStyle = "rgba(15,15,15,0.55)";
  ctx.fillRect(0, 0, lado, 3);
  ctx.fillRect(0, 0, 3, lado);
  return canvas;
}

function canvasAsfalto(sorteio) {
  const lado = 1024;
  const { canvas, ctx } = criarCanvas(lado);
  ctx.fillStyle = "#2c2d2f";
  ctx.fillRect(0, 0, lado, lado);
  pontilhar(ctx, lado, sorteio, 30000, ["rgba(0,0,0,0.35)", "rgba(120,120,120,0.25)", "rgba(80,78,74,0.3)"]);
  manchas(ctx, lado, sorteio, { quantidade: 40, raio: [40, 180], cor: "0,0,0", alfa: [0.05, 0.14] });
  manchas(ctx, lado, sorteio, { quantidade: 25, raio: [30, 120], cor: "90,90,95", alfa: [0.03, 0.08] });
  trincas(ctx, lado, sorteio, 14);
  return canvas;
}

/** Chapa ondulada vertical em tons de cinza (a cor vem do material), com escorridos de sujeira. */
function canvasOndulado(sorteio, { ondas = 8, lado = 512 } = {}) {
  const { canvas, ctx } = criarCanvas(lado);
  const passo = lado / ondas;
  for (let x = 0; x < lado; x += 1) {
    const f = Math.cos(((x % passo) / passo) * Math.PI * 2);
    const v = Math.round(178 + f * 42);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(x, 0, 1, lado);
  }
  for (let i = 0; i < 60; i += 1) {
    const x = sorteio() * lado;
    const comprimento = 40 + sorteio() * lado * 0.7;
    const y = sorteio() * lado;
    const g = ctx.createLinearGradient(0, y, 0, y + comprimento);
    g.addColorStop(0, "rgba(30,24,18,0)");
    g.addColorStop(0.2, `rgba(30,24,18,${0.08 + sorteio() * 0.18})`);
    g.addColorStop(1, "rgba(30,24,18,0)");
    ctx.fillStyle = g;
    const largura = 2 + sorteio() * 5;
    desenharEnvolvendo(lado, x, y, comprimento, (px, py) => {
      ctx.save();
      ctx.translate(0, py - y);
      ctx.fillRect(px, y, largura, comprimento);
      ctx.restore();
    });
  }
  manchas(ctx, lado, sorteio, { quantidade: 30, raio: [20, 90], cor: "0,0,0", alfa: [0.03, 0.1] });
  // Emenda das chapas.
  ctx.fillStyle = "rgba(0,0,0,0.35)";
  ctx.fillRect(0, lado - 3, lado, 3);
  return canvas;
}

function canvasBlocos(sorteio) {
  const lado = 512;
  const { canvas, ctx } = criarCanvas(lado);
  ctx.fillStyle = "#8d9094";
  ctx.fillRect(0, 0, lado, lado);
  const largura = lado / 6;
  const altura = lado / 12;
  for (let linha = 0; linha < 12; linha += 1) {
    const desvio = linha % 2 ? largura / 2 : 0;
    for (let c = -1; c < 7; c += 1) {
      const v = 128 + Math.floor((sorteio() - 0.5) * 22);
      ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
      ctx.fillRect(c * largura + desvio + 2, linha * altura + 2, largura - 4, altura - 4);
    }
  }
  pontilhar(ctx, lado, sorteio, 5000, ["rgba(0,0,0,0.2)", "rgba(255,255,255,0.12)"]);
  manchas(ctx, lado, sorteio, { quantidade: 25, raio: [30, 120], cor: "0,0,0", alfa: [0.04, 0.12] });
  return canvas;
}

/** Desgaste genérico (tons de cinza): base clara com riscos e manchas, para tingir pelo material. */
function canvasDesgaste(sorteio, { riscos = 260, lado = 512 } = {}) {
  const { canvas, ctx } = criarCanvas(lado);
  ctx.fillStyle = "#e6e6e6";
  ctx.fillRect(0, 0, lado, lado);
  manchas(ctx, lado, sorteio, { quantidade: 50, raio: [20, 110], cor: "0,0,0", alfa: [0.03, 0.12] });
  ctx.lineCap = "round";
  for (let i = 0; i < riscos; i += 1) {
    const x = sorteio() * lado;
    const y = sorteio() * lado;
    const ang = sorteio() * Math.PI;
    const c = 4 + sorteio() * 26;
    ctx.strokeStyle = sorteio() < 0.5 ? `rgba(255,255,255,${0.2 + sorteio() * 0.4})` : `rgba(40,40,40,${0.15 + sorteio() * 0.3})`;
    ctx.lineWidth = 0.6 + sorteio();
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(ang) * c, y + Math.sin(ang) * c);
    ctx.stroke();
  }
  pontilhar(ctx, lado, sorteio, 3000, ["rgba(0,0,0,0.12)", "rgba(255,255,255,0.15)"]);
  return canvas;
}

function canvasListras(sorteio) {
  const lado = 256;
  const { canvas, ctx } = criarCanvas(lado);
  ctx.fillStyle = "#151515";
  ctx.fillRect(0, 0, lado, lado);
  ctx.fillStyle = "#e7b416";
  for (let i = -2; i < 4; i += 1) {
    ctx.beginPath();
    const x = i * (lado / 2);
    ctx.moveTo(x, lado);
    ctx.lineTo(x + lado / 4, lado);
    ctx.lineTo(x + lado / 4 + lado, 0);
    ctx.lineTo(x + lado, 0);
    ctx.closePath();
    ctx.fill();
  }
  manchas(ctx, lado, sorteio, { quantidade: 20, raio: [10, 50], cor: "0,0,0", alfa: [0.1, 0.3] });
  pontilhar(ctx, lado, sorteio, 1500, ["rgba(0,0,0,0.35)", "rgba(255,255,255,0.18)"]);
  return canvas;
}

function canvasGrade() {
  const lado = 256;
  const { canvas, ctx } = criarCanvas(lado);
  ctx.clearRect(0, 0, lado, lado);
  ctx.fillStyle = "#d0d0d0";
  const barras = 8;
  const passo = lado / barras;
  for (let i = 0; i < barras; i += 1) {
    ctx.fillRect(i * passo, 0, 5, lado);
    ctx.fillRect(0, i * passo, lado, 3);
  }
  return canvas;
}

function canvasMadeira(sorteio) {
  const lado = 512;
  const { canvas, ctx } = criarCanvas(lado);
  const tabuas = 5;
  const altura = lado / tabuas;
  for (let t = 0; t < tabuas; t += 1) {
    const v = 150 + Math.floor((sorteio() - 0.5) * 40);
    ctx.fillStyle = `rgb(${v},${Math.floor(v * 0.72)},${Math.floor(v * 0.45)})`;
    ctx.fillRect(0, t * altura, lado, altura);
    for (let i = 0; i < 26; i += 1) {
      ctx.strokeStyle = `rgba(60,35,15,${0.08 + sorteio() * 0.16})`;
      ctx.lineWidth = 1 + sorteio() * 2;
      const y = t * altura + sorteio() * altura;
      ctx.beginPath();
      ctx.moveTo(0, y);
      for (let x = 0; x <= lado; x += 32) ctx.lineTo(x, y + Math.sin(x * 0.02 + i) * 3);
      ctx.stroke();
    }
    ctx.fillStyle = "rgba(25,15,8,0.6)";
    ctx.fillRect(0, t * altura, lado, 3);
  }
  return canvas;
}

function canvasEsteira(sorteio) {
  const lado = 256;
  const { canvas, ctx } = criarCanvas(lado);
  ctx.fillStyle = "#1b1c1f";
  ctx.fillRect(0, 0, lado, lado);
  for (let i = 0; i < 8; i += 1) {
    ctx.fillStyle = "rgba(255,255,255,0.07)";
    ctx.fillRect(i * 32, 0, 6, lado);
    ctx.fillStyle = "rgba(0,0,0,0.5)";
    ctx.fillRect(i * 32 + 6, 0, 2, lado);
  }
  pontilhar(ctx, lado, sorteio, 1200, ["rgba(255,255,255,0.05)", "rgba(0,0,0,0.3)"]);
  return canvas;
}

/** Painéis compostos do laboratório: placas claras com emenda funda e parafusos nos cantos. */
function canvasPaineis(sorteio) {
  const lado = 512;
  const { canvas, ctx } = criarCanvas(lado);
  ctx.fillStyle = "#e4e7ea";
  ctx.fillRect(0, 0, lado, lado);
  const placas = 2;
  const passo = lado / placas;
  for (let i = 0; i < placas; i += 1) {
    for (let j = 0; j < placas; j += 1) {
      const v = 226 + Math.floor((sorteio() - 0.5) * 10);
      ctx.fillStyle = `rgb(${v},${v + 2},${v + 4})`;
      ctx.fillRect(i * passo + 4, j * passo + 4, passo - 8, passo - 8);
      ctx.fillStyle = "rgba(0,0,0,0.35)";
      for (const [cx, cy] of [[16, 16], [passo - 16, 16], [16, passo - 16], [passo - 16, passo - 16]]) {
        ctx.beginPath();
        ctx.arc(i * passo + cx, j * passo + cy, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.fillStyle = "rgba(20,24,28,0.75)";
  for (let k = 0; k <= placas; k += 1) {
    ctx.fillRect(k * passo - 2, 0, 4, lado);
    ctx.fillRect(0, k * passo - 2, lado, 4);
  }
  manchas(ctx, lado, sorteio, { quantidade: 18, raio: [30, 120], cor: "0,0,0", alfa: [0.01, 0.04] });
  return canvas;
}

/** Ladrilho técnico escuro do laboratório, com junta fina clara. */
function canvasLadrilhos(sorteio) {
  const lado = 512;
  const { canvas, ctx } = criarCanvas(lado);
  const n = 4;
  const passo = lado / n;
  for (let i = 0; i < n; i += 1) {
    for (let j = 0; j < n; j += 1) {
      const v = 40 + Math.floor((sorteio() - 0.5) * 8);
      ctx.fillStyle = `rgb(${v},${v + 4},${v + 10})`;
      ctx.fillRect(i * passo, j * passo, passo, passo);
    }
  }
  ctx.fillStyle = "rgba(170,190,205,0.35)";
  for (let k = 0; k <= n; k += 1) {
    ctx.fillRect(k * passo - 1, 0, 2, lado);
    ctx.fillRect(0, k * passo - 1, lado, 2);
  }
  pontilhar(ctx, lado, sorteio, 2500, ["rgba(255,255,255,0.05)", "rgba(0,0,0,0.2)"]);
  manchas(ctx, lado, sorteio, { quantidade: 20, raio: [30, 140], cor: "255,255,255", alfa: [0.01, 0.04] });
  return canvas;
}

/* ---------------- reflexo ---------------- */

/**
 * Mapa de ambiente com a cara da fábrica à noite: sala escura com faixas de luz no teto,
 * um painel laranja (fornos) e um ciano (energia dos androides). Sem isso o metal fica chapado.
 */
function criarReflexo(renderer) {
  const cena = new THREE.Scene();
  const descartar = [];
  const caixa = new THREE.BoxGeometry(1, 1, 1);
  descartar.push(caixa);
  const sala = new THREE.Mesh(caixa, new THREE.MeshBasicMaterial({ color: 0x15181d, side: THREE.BackSide }));
  sala.scale.set(40, 14, 40);
  sala.position.y = 5;
  cena.add(sala);
  descartar.push(sala.material);
  const painel = (cor, intensidade, posicao, escala) => {
    const material = new THREE.MeshBasicMaterial({ color: new THREE.Color(cor).multiplyScalar(intensidade) });
    const m = new THREE.Mesh(caixa, material);
    m.position.fromArray(posicao);
    m.scale.fromArray(escala);
    cena.add(m);
    descartar.push(material);
  };
  for (let x = -15; x <= 15; x += 7.5) painel(0xfff1dc, 9, [x, 11.5, 0], [0.8, 0.2, 30]);
  painel(0xff6a1a, 5, [0, 3, -19.5], [26, 4, 0.5]);
  painel(0x49a6ff, 4, [19.5, 4, 0], [0.5, 2, 18]);
  painel(0x9ab0c8, 1.2, [-19.5, 6, 0], [0.5, 8, 30]);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const alvo = pmrem.fromScene(cena, 0.035);
  pmrem.dispose();
  for (const d of descartar) d.dispose();
  return alvo;
}

/* ---------------- materiais ---------------- */

/**
 * @param {THREE.WebGLRenderer} renderer
 */
export function criarMateriaisFabrica(renderer) {
  const sorteio = criarSorteio(2077);
  const disposaveis = [];
  const guardar = (x) => {
    disposaveis.push(x);
    return x;
  };

  const tex = {
    concreto: guardar(texturaDe(canvasConcreto(sorteio, { base: "#6b6f72" }))),
    concretoClaro: guardar(texturaDe(canvasConcreto(sorteio, { base: "#8e9295", oleo: 4 }))),
    asfalto: guardar(texturaDe(canvasAsfalto(sorteio))),
    ondulado: guardar(texturaDe(canvasOndulado(sorteio))),
    onduladoFino: guardar(texturaDe(canvasOndulado(sorteio, { ondas: 16 }))),
    blocos: guardar(texturaDe(canvasBlocos(sorteio))),
    desgaste: guardar(texturaDe(canvasDesgaste(sorteio))),
    listras: guardar(texturaDe(canvasListras(sorteio))),
    grade: guardar(texturaDe(canvasGrade(), false)),
    madeira: guardar(texturaDe(canvasMadeira(sorteio))),
    esteira: guardar(texturaDe(canvasEsteira(sorteio))),
    paineis: guardar(texturaDe(canvasPaineis(sorteio))),
    ladrilhos: guardar(texturaDe(canvasLadrilhos(sorteio))),
  };

  /** Material padrão com UV em metros e relevo opcional pela própria textura. */
  const padrao = (opcoes, metrosUv = 1, relevo = 0) => {
    const m = guardar(new THREE.MeshStandardMaterial(opcoes));
    m.userData.metrosUv = metrosUv;
    if (relevo && opcoes.map) {
      m.bumpMap = opcoes.map;
      m.bumpScale = relevo;
    }
    return m;
  };
  const emissivo = (cor, intensidade) =>
    guardar(new THREE.MeshStandardMaterial({ color: 0x111111, emissive: cor, emissiveIntensity: intensidade, roughness: 0.5 }));

  const materiais = {
    piso: padrao({ map: tex.concreto, roughness: 0.62, metalness: 0.05 }, 6, 1.2),
    pisoPolido: padrao({ map: tex.concretoClaro, color: 0xa8b0b0, roughness: 0.4, metalness: 0 }, 8, 0.6),
    asfalto: padrao({ map: tex.asfalto, roughness: 0.88 }, 7, 1.5),
    blocos: padrao({ map: tex.blocos, roughness: 0.85 }, 2.4, 1.5),
    concreto: padrao({ map: tex.concretoClaro, roughness: 0.8 }, 4, 1),
    paredeMetal: padrao({ map: tex.ondulado, color: 0x5b6672, roughness: 0.55, metalness: 0.45 }, 2, 2),
    teto: padrao({ map: tex.ondulado, color: 0x2a2f35, roughness: 0.7, metalness: 0.4 }, 2, 1),
    aco: padrao({ map: tex.desgaste, color: 0x3a3f46, roughness: 0.42, metalness: 0.75 }, 1.5, 0.4),
    acoClaro: padrao({ map: tex.desgaste, color: 0x9aa1a9, roughness: 0.34, metalness: 0.85 }, 1.5, 0.3),
    amarelo: padrao({ map: tex.desgaste, color: 0xe8a90e, roughness: 0.5, metalness: 0.2 }, 1.2, 0.4),
    laranja: padrao({ map: tex.desgaste, color: 0xe65c17, roughness: 0.36, metalness: 0.25 }, 1, 0.3),
    grafite: padrao({ map: tex.desgaste, color: 0x24272c, roughness: 0.45, metalness: 0.6 }, 1, 0.3),
    cromo: padrao({ color: 0xdfe3e8, roughness: 0.14, metalness: 1 }),
    borracha: padrao({ color: 0x151619, roughness: 0.9 }),
    esteira: padrao({ map: tex.esteira, roughness: 0.8 }, 0.5),
    listras: padrao({ map: tex.listras, roughness: 0.55, metalness: 0.15 }, 0.8, 0.5),
    madeira: padrao({ map: tex.madeira, roughness: 0.82 }, 1.2, 1),
    conteinerVermelho: padrao({ map: tex.onduladoFino, color: 0x8e2a22, roughness: 0.6, metalness: 0.4 }, 1.4, 2),
    conteinerAzul: padrao({ map: tex.onduladoFino, color: 0x1f4f7a, roughness: 0.6, metalness: 0.4 }, 1.4, 2),
    conteinerVerde: padrao({ map: tex.onduladoFino, color: 0x2f5d3c, roughness: 0.6, metalness: 0.4 }, 1.4, 2),
    cabo: padrao({ color: 0x0e0f11, roughness: 0.6 }),
    marinho: padrao({ map: tex.desgaste, color: 0x2e3d6e, roughness: 0.4, metalness: 0.3 }, 1, 0.3),
    branco: padrao({ map: tex.desgaste, color: 0xe9ecf0, roughness: 0.3, metalness: 0.2 }, 1, 0.2),
    lampada: emissivo(0xffe6c0, 9),
    lampadaFria: emissivo(0xd4e6ff, 7),
    ciano: emissivo(0x49a6ff, 6),
    laranjaQuente: emissivo(0xff5a14, 7),
    vermelho: emissivo(0xff2a1a, 6),
    verde: emissivo(0x3dff7a, 4),
    ceu: emissivo(0x6f8fb8, 1.6),
    // Laboratório subterrâneo
    paredeLab: padrao({ map: tex.paineis, color: 0xf2f5f8, roughness: 0.36, metalness: 0.08 }, 2.4, 0.5),
    pisoLab: padrao({ map: tex.ladrilhos, roughness: 0.22, metalness: 0.35 }, 2.4, 0.3),
    tetoLab: padrao({ map: tex.paineis, color: 0x9aa3ad, roughness: 0.5, metalness: 0.2 }, 1.8, 0.4),
    luzLab: emissivo(0xe4f4ff, 3.2),
    cianoLab: emissivo(0x35e6ff, 2.2),
    emergencia: emissivo(0xff2a3c, 3),
  };

  const grade = guardar(
    new THREE.MeshStandardMaterial({
      map: tex.grade,
      alphaMap: tex.grade,
      alphaTest: 0.5,
      color: 0x8a9097,
      roughness: 0.45,
      metalness: 0.8,
      side: THREE.DoubleSide,
    }),
  );
  grade.userData.metrosUv = 0.6;
  materiais.grade = grade;

  // Vidro precisa se ler como superfície: tom esverdeado, opacidade que escurece o fundo e um
  // reflexo próprio forte (o da cena é fraco de propósito) para o brilho correr pela chapa.
  const vidro = guardar(
    new THREE.MeshPhysicalMaterial({
      color: 0x6f9fb2,
      roughness: 0.05,
      metalness: 0,
      clearcoat: 1,
      clearcoatRoughness: 0.03,
      envMapIntensity: 2.2,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  materiais.vidro = vidro;
  materiais.vidroLab = guardar(
    new THREE.MeshPhysicalMaterial({
      color: 0x8fdbe6,
      roughness: 0.03,
      metalness: 0,
      clearcoat: 1,
      clearcoatRoughness: 0.02,
      envMapIntensity: 2.4,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  materiais.liquidoCrio = guardar(
    new THREE.MeshStandardMaterial({
      color: 0x0c5a6a,
      emissive: 0x1ad1ff,
      emissiveIntensity: 0.35,
      roughness: 0.1,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    }),
  );

  const reflexo = criarReflexo(renderer);
  disposaveis.push(reflexo);
  materiais.vidro.envMap = reflexo.texture;
  materiais.vidroLab.envMap = reflexo.texture;

  return {
    materiais,
    texturas: tex,
    reflexo: reflexo.texture,
    liberar() {
      for (const d of disposaveis) d.dispose();
    },
  };
}

/* ---------------- decalques ---------------- */

/**
 * Textura de decalque com texto (letras de bombsite, avisos, logotipo). Fundo transparente.
 * @param {{ texto: string, largura?: number, altura?: number, fonte?: string, cor?: string, contorno?: string,
 *   moldura?: boolean, desgaste?: number, semente?: number }} opcoes
 */
export function texturaTexto({
  texto,
  largura = 512,
  altura = 512,
  fonte = "900 360px Arial Black, Arial, sans-serif",
  cor = "#e7b416",
  contorno = null,
  moldura = false,
  desgaste = 0.25,
  semente = 7,
}) {
  const canvas = document.createElement("canvas");
  canvas.width = largura;
  canvas.height = altura;
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, largura, altura);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = fonte;
  // Encolhe a fonte até a linha mais larga caber com folga.
  const larguraMaxima = Math.max(...texto.split("\n").map((l) => ctx.measureText(l).width));
  if (larguraMaxima > largura * 0.92) {
    const fator = (largura * 0.92) / larguraMaxima;
    ctx.font = fonte.replace(/(\d+(?:\.\d+)?)px/, (_, px) => `${Math.floor(Number(px) * fator)}px`);
  }
  if (moldura) {
    ctx.strokeStyle = cor;
    ctx.lineWidth = Math.min(largura, altura) * 0.05;
    ctx.strokeRect(ctx.lineWidth, ctx.lineWidth, largura - ctx.lineWidth * 2, altura - ctx.lineWidth * 2);
  }
  if (contorno) {
    ctx.strokeStyle = contorno;
    ctx.lineWidth = 10;
    ctx.strokeText(texto, largura / 2, altura / 2);
  }
  ctx.fillStyle = cor;
  const linhas = texto.split("\n");
  const passo = altura / (linhas.length + 0.4);
  linhas.forEach((l, i) => ctx.fillText(l, largura / 2, passo * (i + 0.7)));
  // Tinta gasta: apaga pedaços para não parecer adesivo novo.
  const sorteio = criarSorteio(semente);
  ctx.globalCompositeOperation = "destination-out";
  for (let i = 0; i < 900 * desgaste; i += 1) {
    ctx.fillStyle = `rgba(0,0,0,${0.2 + sorteio() * 0.6})`;
    const r = 1 + sorteio() * 6;
    ctx.beginPath();
    ctx.arc(sorteio() * largura, sorteio() * altura, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalCompositeOperation = "source-over";
  const textura = new THREE.CanvasTexture(canvas);
  textura.colorSpace = THREE.SRGBColorSpace;
  textura.anisotropy = ANISOTROPIA;
  return textura;
}
