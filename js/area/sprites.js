/**
 * Procedural sprite drawing helpers — no image assets needed for Phase 1.
 * All functions draw on a 2D canvas context using cell-space coordinates
 * already converted to screen space by the renderer.
 *
 * Real sprites can replace these functions later by switching from ctx.fill/rect
 * to ctx.drawImage inside the same signatures.
 */

import { TIPO_OBSTACULO } from "./obstaculos.js";
import { ESCALA_VILA } from "./cabanas.js";

const CORES = Object.freeze({
  arvore_copa:    "#2e5e20",
  arvore_copa2:   "#3a7629",
  arvore_tronco:  "#5c3a18",
  arvore_sombra:  "rgba(0,0,0,0.22)",
  rocha_base:     "#6b6460",
  rocha_clara:    "#8a807a",
  rocha_sombra:   "rgba(0,0,0,0.28)",
  arbusto:        "#4e7232",
  arbusto_borda:  "#3a5a22",
  jogador_corpo:  "#e8c87a",
  jogador_borda:  "#8a5e20",
  jogador_sombra: "rgba(0,0,0,0.3)",
  entidade_anel:  "rgba(255,220,80,0.7)",
  entidade_borda: "rgba(200,170,30,1)",
  prompt_bg:      "rgba(0,0,0,0.68)",
  prompt_texto:   "#f0e0a0",
  grama_tufo:     "#4a6e2a",
});

/**
 * Draw a procedural tree at screen coordinates.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} sx   - screen X of foot center
 * @param {number} sy   - screen Y of foot center
 * @param {number} tc   - tamanho da célula em pixels
 */
export function desenharArvore(ctx, sx, sy, tc) {
  const tw = tc * 1.6;
  const th = tc * 2.8;

  // Shadow ellipse
  ctx.save();
  ctx.fillStyle = CORES.arvore_sombra;
  ctx.beginPath();
  ctx.ellipse(sx, sy + 2, tw * 0.55, tc * 0.22, 0, 0, Math.PI * 2);
  ctx.fill();

  // Trunk
  const tx = sx - tc * 0.22;
  const ty = sy - tc * 0.5;
  ctx.fillStyle = CORES.arvore_tronco;
  ctx.fillRect(tx, ty, tc * 0.44, tc * 0.5);

  // Canopy layers (back to front)
  ctx.fillStyle = CORES.arvore_copa2;
  ctx.beginPath();
  ctx.ellipse(sx, sy - tc * 1.2, tw * 0.52, tc * 0.62, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = CORES.arvore_copa;
  ctx.beginPath();
  ctx.ellipse(sx, sy - tc * 1.5, tw * 0.45, tc * 0.58, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/**
 * Draw a procedural rock cluster.
 */
export function desenharRocha(ctx, sx, sy, tc) {
  ctx.save();
  ctx.fillStyle = CORES.rocha_sombra;
  ctx.beginPath();
  ctx.ellipse(sx, sy + 2, tc * 0.62, tc * 0.2, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = CORES.rocha_base;
  ctx.beginPath();
  ctx.moveTo(sx - tc * 0.48, sy + tc * 0.05);
  ctx.lineTo(sx - tc * 0.32, sy - tc * 0.55);
  ctx.lineTo(sx + tc * 0.05, sy - tc * 0.7);
  ctx.lineTo(sx + tc * 0.52, sy - tc * 0.4);
  ctx.lineTo(sx + tc * 0.4,  sy + tc * 0.08);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = CORES.rocha_clara;
  ctx.beginPath();
  ctx.moveTo(sx - tc * 0.28, sy - tc * 0.25);
  ctx.lineTo(sx - tc * 0.1,  sy - tc * 0.65);
  ctx.lineTo(sx + tc * 0.18, sy - tc * 0.55);
  ctx.lineTo(sx + tc * 0.1,  sy - tc * 0.18);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

/**
 * Draw a procedural bush/shrub.
 */
export function desenharArbusto(ctx, sx, sy, tc) {
  ctx.save();
  ctx.fillStyle = CORES.arbusto_borda;
  ctx.beginPath();
  ctx.ellipse(sx, sy - tc * 0.22, tc * 0.5, tc * 0.38, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = CORES.arbusto;
  ctx.beginPath();
  ctx.ellipse(sx - tc * 0.12, sy - tc * 0.3, tc * 0.38, tc * 0.3, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(sx + tc * 0.15, sy - tc * 0.28, tc * 0.35, tc * 0.28, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * Draw the player character as a procedural figure.
 * @param {object} [opts]
 */
export function desenharJogador(ctx, sx, sy, tc, direcao, animFrame, opts = {}) {
  ctx.save();

  if (opts.invuln && Math.floor(performance.now() / 80) % 2 === 0) {
    ctx.globalAlpha = 0.45;
  }
  if (opts.flashDano) {
    ctx.filter = "brightness(1.8) sepia(0.4) hue-rotate(-30deg)";
  }

  // Shadow
  ctx.fillStyle = CORES.jogador_sombra;
  ctx.beginPath();
  ctx.ellipse(sx, sy + 2, tc * 0.32, tc * 0.12, 0, 0, Math.PI * 2);
  ctx.fill();

  // Body
  ctx.fillStyle = CORES.jogador_corpo;
  ctx.strokeStyle = CORES.jogador_borda;
  ctx.lineWidth = 1.5;

  // Legs animation
  const lx = animFrame % 2 === 0 ? -2 : 2;
  ctx.fillStyle = CORES.jogador_borda;
  ctx.fillRect(sx - 4 + lx * 0.5, sy - tc * 0.18, 4, tc * 0.22);
  ctx.fillRect(sx      - lx * 0.5, sy - tc * 0.18, 4, tc * 0.22);

  // Torso
  ctx.fillStyle = CORES.jogador_corpo;
  const tx = sx - tc * 0.22;
  const ty = sy - tc * 0.62;
  ctx.beginPath();
  ctx.roundRect(tx, ty, tc * 0.44, tc * 0.46, 3);
  ctx.fill();
  ctx.stroke();

  // Head
  ctx.fillStyle = "#d4a55c";
  ctx.beginPath();
  ctx.arc(sx, sy - tc * 0.72, tc * 0.22, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Eyes based on direction
  ctx.fillStyle = "#1a1008";
  if (direcao !== 3) { // not facing north
    ctx.beginPath();
    ctx.arc(sx - 2, sy - tc * 0.72, 1.5, 0, Math.PI * 2);
    ctx.arc(sx + 2, sy - tc * 0.72, 1.5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

/**
 * Draw a card entity glowing orb.
 */
export function desenharEntidade(ctx, sx, sy, tc, entidade, promtAtivo, tempo, portalPerto) {
  if (entidade.estrutura === "vila-tribal") {
    const perto = portalPerto?.id === entidade.id;
    desenharPortaoVilaOverworld(ctx, sx, sy, tc, entidade.nome, entidade.portal, perto, entidade.y);
    return;
  }
  const bob = Math.sin(tempo * 2.5 + entidade.x) * tc * 0.06;
  const ey = sy - tc * 0.8 + bob;

  ctx.save();

  // Ground glow
  ctx.fillStyle = CORES.entidade_anel;
  ctx.beginPath();
  ctx.ellipse(sx, sy, tc * 0.4, tc * 0.15, 0, 0, Math.PI * 2);
  ctx.fill();

  // Card art or fallback orb
  if (entidade.img && entidade.img.complete && entidade.img.naturalWidth > 0) {
    const ww = tc * 1.2;
    const hh = tc * 1.7;
    if (entidade.flashHit > 0) {
      ctx.filter = "brightness(2) saturate(0.5)";
    }
    ctx.drawImage(entidade.img, sx - ww / 2, ey - hh + tc * 0.1, ww, hh);
    ctx.filter = "none";
    ctx.strokeStyle = entidade.hostil ? "rgba(220,80,60,1)" : CORES.entidade_borda;
    ctx.lineWidth = 2;
    ctx.strokeRect(sx - ww / 2, ey - hh + tc * 0.1, ww, hh);
  } else {
    // Glowing orb fallback
    const g = ctx.createRadialGradient(sx, ey, 1, sx, ey, tc * 0.42);
    g.addColorStop(0, entidade.hostil ? "rgba(255,140,100,0.95)" : "rgba(255,230,120,0.95)");
    g.addColorStop(0.6, entidade.hostil ? "rgba(200,60,40,0.6)" : "rgba(200,160,40,0.6)");
    g.addColorStop(1, "rgba(150,100,10,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(sx, ey, tc * 0.42, 0, Math.PI * 2);
    ctx.fill();
  }

  // Hostile HP bar
  if (entidade.hostil && entidade.hpMax > 0 && !entidade.coletada) {
    const barW = tc * 1.1;
    const barH = Math.max(4, tc * 0.12);
    const bx = sx - barW / 2;
    const by = ey - tc * 1.85;
    const ratio = Math.max(0, Math.min(1, entidade.hp / entidade.hpMax));
    ctx.fillStyle = "rgba(0,0,0,0.65)";
    ctx.fillRect(bx, by, barW, barH);
    ctx.fillStyle = ratio > 0.35 ? "#6ec89a" : "#e87878";
    ctx.fillRect(bx, by, barW * ratio, barH);
    ctx.strokeStyle = "rgba(255,255,255,0.35)";
    ctx.lineWidth = 1;
    ctx.strokeRect(bx, by, barW, barH);
  }

  // Prompt
  if (promtAtivo && !entidade.hostil) {
    const texto = "E: " + entidade.nome;
    ctx.font = `bold ${Math.round(tc * 0.45)}px sans-serif`;
    const mt = ctx.measureText(texto);
    const pw = mt.width + 10;
    const ph = tc * 0.52;
    const px = sx - pw / 2;
    const py = ey - tc * 0.7 - ph;
    ctx.fillStyle = CORES.prompt_bg;
    ctx.beginPath();
    ctx.roundRect(px, py, pw, ph, 4);
    ctx.fill();
    ctx.fillStyle = CORES.prompt_texto;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(texto, sx, py + ph / 2);
  }

  ctx.restore();
}

function desenharPortaoVilaOverworld(ctx, sx, sy, tc, nome, portal, perto, ancoraY) {
  const largura = tc * ESCALA_VILA * 1.35;
  const altura = tc * ESCALA_VILA * 0.95;

  ctx.save();
  ctx.fillStyle = "rgba(40, 25, 10, 0.28)";
  ctx.beginPath();
  ctx.ellipse(sx, sy + tc * 0.1, largura * 0.62, tc * ESCALA_VILA * 0.28, 0, 0, Math.PI * 2);
  ctx.fill();

  if (portal && perto) {
    const py = sy + tc * (portal.cy - ancoraY);
    ctx.fillStyle = "rgba(255, 220, 120, 0.32)";
    ctx.fillRect(
      sx - tc * portal.metadeX,
      py - tc * portal.metadeY,
      tc * portal.metadeX * 2,
      tc * portal.metadeY * 2
    );
  }

  ctx.fillStyle = "#6a4520";
  ctx.fillRect(sx - largura * 0.48, sy - altura, largura * 0.96, altura * 0.72);
  ctx.fillStyle = "#9a6838";
  ctx.beginPath();
  ctx.moveTo(sx - largura * 0.52, sy - altura * 0.72);
  ctx.lineTo(sx, sy - altura * 1.05);
  ctx.lineTo(sx + largura * 0.52, sy - altura * 0.72);
  ctx.closePath();
  ctx.fill();

  const portaLarg = tc * ESCALA_VILA * 0.55;
  ctx.fillStyle = "#120904";
  ctx.fillRect(sx - portaLarg / 2, sy - altura * 0.42, portaLarg, altura * 0.42);

  ctx.fillStyle = "#5a3820";
  ctx.fillRect(sx - largura * 0.48, sy - altura * 0.15, largura * 0.18, altura * 0.15);
  ctx.fillRect(sx + largura * 0.3, sy - altura * 0.15, largura * 0.18, altura * 0.15);

  const rotulo = perto ? "Enter village" : nome;
  ctx.font = `bold ${Math.round(tc * 0.42)}px sans-serif`;
  const mt = ctx.measureText(rotulo);
  const pw = mt.width + 14;
  const ph = tc * 0.54;
  const py = sy - altura * 1.18;
  ctx.fillStyle = CORES.prompt_bg;
  ctx.beginPath();
  ctx.roundRect(sx - pw / 2, py, pw, ph, 4);
  ctx.fill();
  ctx.fillStyle = CORES.prompt_texto;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(rotulo, sx, py + ph / 2);
  ctx.restore();
}

/** Draw hut cluster on an interior village map. */
export function desenharCabanasInterior(ctx, grade, tc, cabanas) {
  if (!cabanas?.length) return;

  for (const cabana of cabanas) {
    const sx = grade.paraTelaX(cabana.hx);
    const sy = grade.paraTelaY(cabana.hy);
    const bw = tc * cabana.bw;
    const bh = tc * cabana.bh;

    ctx.fillStyle = "#7a4d25";
    ctx.fillRect(sx - bw / 2, sy - bh, bw, bh);
    ctx.fillStyle = "#b7864a";
    ctx.beginPath();
    ctx.moveTo(sx - bw * 0.62, sy - bh);
    ctx.lineTo(sx, sy - bh - tc * 0.35);
    ctx.lineTo(sx + bw * 0.62, sy - bh);
    ctx.closePath();
    ctx.fill();

    const portaLarg = tc * cabana.portaLarg;
    ctx.fillStyle = "#1a0f06";
    ctx.fillRect(sx - portaLarg / 2, sy - bh * 0.58, portaLarg, bh * 0.58);

    const icx = grade.paraTelaX(cabana.interior.cx);
    const icy = grade.paraTelaY(cabana.interior.cy);
    ctx.fillStyle = "rgba(62, 42, 24, 0.88)";
    ctx.beginPath();
    ctx.arc(icx, icy, tc * cabana.interior.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(30, 18, 8, 0.45)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
}

/**
 * Dispatch to the right drawing function by obstacle type.
 */
export function desenharObstaculo(ctx, sx, sy, tc, obstaculo) {
  switch (obstaculo.tipo) {
    case TIPO_OBSTACULO.ARVORE:   desenharArvore(ctx, sx, sy, tc); break;
    case TIPO_OBSTACULO.ROCHA:    desenharRocha(ctx, sx, sy, tc); break;
    case TIPO_OBSTACULO.ARBUSTO:  desenharArbusto(ctx, sx, sy, tc); break;
  }
}

/**
 * Draw a minimap at top-right corner.
 */
export function desenharMinimap(ctx, jogX, jogY, colunas, linhas, larguraTela, larg = 80, alt = 60) {
  const mx = larguraTela - larg - 12;
  const my = 12;
  const escX = larg / colunas;
  const escY = alt / linhas;

  ctx.save();
  ctx.fillStyle = "rgba(0,0,0,0.55)";
  ctx.beginPath();
  ctx.roundRect(mx, my, larg, alt, 4);
  ctx.fill();

  ctx.fillStyle = "rgba(80,180,60,0.45)";
  ctx.fillRect(mx, my, larg, alt);

  ctx.fillStyle = "#f0d060";
  const px = mx + jogX * escX;
  const py = my + jogY * escY;
  ctx.beginPath();
  ctx.arc(px, py, 3, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "rgba(255,255,255,0.3)";
  ctx.lineWidth = 1;
  ctx.strokeRect(mx, my, larg, alt);
  ctx.restore();
}

/**
 * Context HUD — overworld vs interior map.
 */
export function desenharHudMapa(ctx, largura, altura, tc, modoMapa, modoCombate = false) {
  const texto = modoCombate
    ? "Z/J: Attack · Esc: Flee"
    : modoMapa === "interno"
      ? "Walk south to leave · Esc = back outside"
      : "Esc: Sair da área";
  ctx.save();
  ctx.font = `${Math.round(tc * 0.45)}px sans-serif`;
  const mt = ctx.measureText(texto);
  const px = largura / 2 - mt.width / 2 - 8;
  const py = altura - tc * 1.2;
  ctx.fillStyle = "rgba(0,0,0,0.55)";
  ctx.beginPath();
  ctx.roundRect(px, py, mt.width + 16, tc * 0.7, 4);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.82)";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(texto, largura / 2, py + tc * 0.35);
  ctx.restore();
}

/**
 * Draw melee swipe hitbox (cell → screen via grade).
 */
export function desenharHitboxAtaque(ctx, grade, tc, box) {
  if (!box) return;
  const x = grade.paraTelaX(box.x);
  const y = grade.paraTelaY(box.y);
  const w = box.w * tc;
  const h = box.h * tc;
  ctx.save();
  ctx.fillStyle = "rgba(255, 220, 120, 0.35)";
  ctx.strokeStyle = "rgba(255, 240, 180, 0.85)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 4);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

/**
 * Draw "ESC: Leave area" HUD prompt.
 */
export function desenharHudSair(ctx, largura, altura, tc) {
  desenharHudMapa(ctx, largura, altura, tc, "overworld");
}
