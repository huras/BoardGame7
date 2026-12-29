import { polarParaCartesiano, smoothstep } from "../../utilitarios.js";

const CORES = {
  fundo: "#1a0a10",
  peleClara: "#f0c4b6",
  pele: "#e0a090",
  peleProfunda: "#c4786e",
  sombra: "#6a2838",
  areola: "#b86a62",
  areolaEscura: "#8f3d48",
  mamilo: "#7a303c",
  parede: "#9a5558",
  paredeClara: "#d4a098",
  jogador: "#fff5f0",
  jogadorBrilho: "#ffffff",
  trilha: "rgba(255, 220, 210, 0.35)",
};

export function desenharCena({
  ctx,
  largura,
  altura,
  labirinto,
  jogador,
  params,
  shake = 0,
  tempo = 0,
  venceu = false,
  particulas,
}) {
  const cx = largura * 0.5 + shake * Math.sin(tempo * 40);
  const cy = altura * 0.52 + shake * Math.cos(tempo * 37);
  const escala = Math.min(largura, altura) * 0.42;

  ctx.clearRect(0, 0, largura, altura);
  desenharFundo(ctx, largura, altura, cx, cy, escala);
  desenharPeito(ctx, cx, cy, escala, labirinto, params, tempo);
  desenharParedes(ctx, cx, cy, escala, labirinto.paredes);
  desenharIndicadorEntrada(ctx, cx, cy, escala, labirinto, tempo);
  desenharMeta(ctx, cx, cy, escala, params, tempo, venceu);
  desenharJogador(ctx, cx, cy, escala, jogador, params, tempo);
  if (particulas) particulas.desenhar(ctx);
  desenharVinheta(ctx, largura, altura);
}

function desenharFundo(ctx, largura, altura, cx, cy, escala) {
  const g = ctx.createRadialGradient(cx, cy, escala * 0.1, cx, cy, escala * 2.2);
  g.addColorStop(0, "#3a1822");
  g.addColorStop(0.45, "#1a0a10");
  g.addColorStop(1, "#0a0406");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, largura, altura);
}

function desenharPeito(ctx, cx, cy, escala, labirinto, params, tempo) {
  const R = labirinto.raioMapa * escala;

  // volume do peito
  const pele = ctx.createRadialGradient(
    cx - R * 0.18,
    cy - R * 0.22,
    R * 0.05,
    cx,
    cy,
    R * 1.05
  );
  pele.addColorStop(0, CORES.peleClara);
  pele.addColorStop(0.35, CORES.pele);
  pele.addColorStop(0.72, CORES.peleProfunda);
  pele.addColorStop(1, CORES.sombra);

  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.fillStyle = pele;
  ctx.fill();

  // soft shadow rim
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(40, 10, 16, 0.55)";
  ctx.lineWidth = Math.max(2, R * 0.03);
  ctx.stroke();

  // highlight gloss
  const brilho = ctx.createRadialGradient(
    cx - R * 0.28,
    cy - R * 0.32,
    0,
    cx - R * 0.1,
    cy - R * 0.1,
    R * 0.55
  );
  brilho.addColorStop(0, "rgba(255, 245, 240, 0.42)");
  brilho.addColorStop(0.55, "rgba(255, 220, 210, 0.12)");
  brilho.addColorStop(1, "rgba(255, 220, 210, 0)");
  ctx.beginPath();
  ctx.arc(cx, cy, R * 0.92, 0, Math.PI * 2);
  ctx.fillStyle = brilho;
  ctx.fill();

  // breathing subtle pulse on areola region
  const pulso = 1 + Math.sin(tempo * 1.6) * 0.012;
  const rAreola = params.raioCentroMeta * escala * 2.8 * pulso;
  const areola = ctx.createRadialGradient(cx, cy, rAreola * 0.15, cx, cy, rAreola);
  areola.addColorStop(0, CORES.areola);
  areola.addColorStop(0.65, CORES.areolaEscura);
  areola.addColorStop(1, "rgba(143, 61, 72, 0)");
  ctx.beginPath();
  ctx.arc(cx, cy, rAreola, 0, Math.PI * 2);
  ctx.fillStyle = areola;
  ctx.fill();
}

function desenharParedes(ctx, cx, cy, escala, paredes) {
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  for (let i = 0; i < paredes.length; i += 1) {
    const p = paredes[i];
    const esp = Math.max(2.5, p.espessura * escala * 1.6);

    ctx.save();
    // sombra da prega
    ctx.strokeStyle = "rgba(60, 18, 28, 0.55)";
    ctx.lineWidth = esp + 2;
    tracarParede(ctx, cx, cy, escala, p);
    ctx.stroke();

    // corpo
    const gradBase = p.borda ? CORES.areolaEscura : CORES.parede;
    ctx.strokeStyle = gradBase;
    ctx.lineWidth = esp;
    tracarParede(ctx, cx, cy, escala, p);
    ctx.stroke();

    // highlight fino
    ctx.strokeStyle = "rgba(255, 210, 200, 0.28)";
    ctx.lineWidth = Math.max(1, esp * 0.28);
    tracarParede(ctx, cx, cy, escala, p);
    ctx.stroke();
    ctx.restore();
  }
}

function tracarParede(ctx, cx, cy, escala, p) {
  ctx.beginPath();
  if (p.tipo === "radial") {
    const a = polarParaCartesiano(p.r0 * escala, p.theta, cx, cy);
    const b = polarParaCartesiano(p.r1 * escala, p.theta, cx, cy);
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
  } else {
    const r = p.r * escala;
    let a0 = p.theta0;
    let a1 = p.theta1;
    // canvas arcs are clockwise if a1 < a0 depending — use normalized sweep
    const sweep = normalizarSweep(a0, a1);
    ctx.arc(cx, cy, r, a0, a0 + sweep, sweep < 0);
  }
}

function normalizarSweep(a0, a1) {
  let d = a1 - a0;
  while (d <= 0) d += Math.PI * 2;
  while (d > Math.PI * 2) d -= Math.PI * 2;
  return d;
}

function desenharIndicadorEntrada(ctx, cx, cy, escala, labirinto, tempo) {
  const n = labirinto.setoresPorAnel[labirinto.aneis - 1];
  const setor = labirinto.setorEntrada ?? 0;
  const theta = ((setor + 1) / n) * Math.PI * 2;
  const pulso = 0.55 + 0.45 * (0.5 + 0.5 * Math.sin(tempo * 3.2));
  const r = labirinto.raioMapa * escala * 1.02;
  const p = polarParaCartesiano(r, theta, cx, cy);

  ctx.beginPath();
  ctx.arc(p.x, p.y, 5 + pulso * 3, 0, Math.PI * 2);
  ctx.fillStyle = `rgba(255, 230, 220, ${0.25 + pulso * 0.35})`;
  ctx.fill();
}

function desenharVinheta(ctx, largura, altura) {
  const g = ctx.createRadialGradient(
    largura * 0.5,
    altura * 0.5,
    Math.min(largura, altura) * 0.35,
    largura * 0.5,
    altura * 0.5,
    Math.max(largura, altura) * 0.72
  );
  g.addColorStop(0, "rgba(0,0,0,0)");
  g.addColorStop(1, "rgba(12, 4, 8, 0.55)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, largura, altura);
}

function desenharMeta(ctx, cx, cy, escala, params, tempo, venceu) {
  const r = params.raioCentroMeta * escala;
  const pulso = 1 + Math.sin(tempo * 4.5) * (venceu ? 0.08 : 0.04);

  const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r * 1.35 * pulso);
  g.addColorStop(0, CORES.mamilo);
  g.addColorStop(0.55, CORES.areolaEscura);
  g.addColorStop(1, "rgba(122, 48, 60, 0)");
  ctx.beginPath();
  ctx.arc(cx, cy, r * 1.2 * pulso, 0, Math.PI * 2);
  ctx.fillStyle = g;
  ctx.fill();

  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.55 * pulso, 0, Math.PI * 2);
  ctx.fillStyle = CORES.mamilo;
  ctx.fill();

  ctx.beginPath();
  ctx.arc(cx - r * 0.15, cy - r * 0.18, r * 0.18, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(255, 200, 195, 0.35)";
  ctx.fill();
}

function desenharJogador(ctx, cx, cy, escala, jogador, params, tempo) {
  const pos = polarParaCartesiano(jogador.r * escala, jogador.theta, cx, cy);
  const raio = params.raioJogador * escala;
  const brilho = 0.65 + 0.35 * smoothstep((Math.sin(tempo * 8) + 1) * 0.5);

  // soft contact shadow
  ctx.beginPath();
  ctx.arc(pos.x + raio * 0.15, pos.y + raio * 0.2, raio * 1.15, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(40, 10, 16, 0.35)";
  ctx.fill();

  const g = ctx.createRadialGradient(
    pos.x - raio * 0.3,
    pos.y - raio * 0.35,
    raio * 0.1,
    pos.x,
    pos.y,
    raio
  );
  g.addColorStop(0, CORES.jogadorBrilho);
  g.addColorStop(0.45, CORES.jogador);
  g.addColorStop(1, "#e8b8b0");

  ctx.beginPath();
  ctx.arc(pos.x, pos.y, raio, 0, Math.PI * 2);
  ctx.fillStyle = g;
  ctx.fill();

  ctx.beginPath();
  ctx.arc(pos.x, pos.y, raio, 0, Math.PI * 2);
  ctx.strokeStyle = `rgba(255, 255, 255, ${0.35 * brilho})`;
  ctx.lineWidth = Math.max(1, raio * 0.18);
  ctx.stroke();
}

export function obterCentroEscala(largura, altura) {
  return {
    cx: largura * 0.5,
    cy: altura * 0.52,
    escala: Math.min(largura, altura) * 0.42,
  };
}
