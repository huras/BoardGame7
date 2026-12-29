import { polarParaCartesiano } from "../../utilitarios.js";

const CAPACIDADE = 180;

export function criarSistemaParticulas() {
  const pool = [];
  for (let i = 0; i < CAPACIDADE; i += 1) {
    pool.push(criarParticulaInativa());
  }

  function emitirExplosaoCentro(cx, cy, escala, quantidade = 48) {
    for (let i = 0; i < quantidade; i += 1) {
      const p = obterLivre();
      if (!p) break;
      const ang = (i / quantidade) * Math.PI * 2 + Math.random() * 0.2;
      const vel = (0.35 + Math.random() * 0.85) * escala;
      p.ativa = true;
      p.x = cx;
      p.y = cy;
      p.vx = Math.cos(ang) * vel;
      p.vy = Math.sin(ang) * vel;
      p.vida = 0.55 + Math.random() * 0.55;
      p.vidaMax = p.vida;
      p.raio = (2.2 + Math.random() * 3.5) * (escala / 220);
      p.cor = Math.random() > 0.45 ? "#ffd6cc" : "#e8a090";
      p.atrasoGravidade = 0.15;
    }
  }

  function emitirTrilha(jogador, cx, cy, escalaPx) {
    if (Math.random() > 0.55) return;
    const p = obterLivre();
    if (!p) return;
    const pos = polarParaCartesiano(jogador.r, jogador.theta, cx, cy);
    p.ativa = true;
    p.x = pos.x;
    p.y = pos.y;
    p.vx = (Math.random() - 0.5) * 12;
    p.vy = (Math.random() - 0.5) * 12;
    p.vida = 0.25 + Math.random() * 0.2;
    p.vidaMax = p.vida;
    p.raio = (1.2 + Math.random() * 1.8) * (escalaPx / 280);
    p.cor = "rgba(255, 230, 220, 0.7)";
    p.atrasoGravidade = 1;
  }

  function atualizar(dt) {
    for (let i = 0; i < pool.length; i += 1) {
      const p = pool[i];
      if (!p.ativa) continue;
      p.vida -= dt;
      if (p.vida <= 0) {
        p.ativa = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.atrasoGravidade < 1) {
        p.vy += 40 * dt;
      }
      p.vx *= 0.98;
      p.vy *= 0.98;
    }
  }

  function desenhar(ctx) {
    for (let i = 0; i < pool.length; i += 1) {
      const p = pool[i];
      if (!p.ativa) continue;
      const alpha = Math.max(0, p.vida / p.vidaMax);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.cor;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.raio * (0.6 + 0.4 * alpha), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function limpar() {
    for (let i = 0; i < pool.length; i += 1) pool[i].ativa = false;
  }

  function obterLivre() {
    for (let i = 0; i < pool.length; i += 1) {
      if (!pool[i].ativa) return pool[i];
    }
    return null;
  }

  return { emitirExplosaoCentro, emitirTrilha, atualizar, desenhar, limpar };
}

function criarParticulaInativa() {
  return {
    ativa: false,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    vida: 0,
    vidaMax: 1,
    raio: 2,
    cor: "#fff",
    atrasoGravidade: 1,
  };
}
