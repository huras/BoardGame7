import { COR_MAPA as COR, desenharAlfinete, desenharInimiga, desenharMarco, desenharSeta } from "../minimapa/icones-mapa.js";

const FONTE = '"Nunito Sans", sans-serif';
const TITULO = '"Cinzel", serif';

/**
 * Mapa aberto em duas camadas: a fixa (foto do cenário, grade e planta) fica num canvas à parte e
 * só é refeita quando a vista muda; a viva (ícones, rótulos e jogadora) vai por cima a cada quadro.
 * @param {HTMLCanvasElement} canvas
 * @param {ReturnType<typeof import("./vista-mapa.js").criarVistaMapa>} vista
 */
export function criarDesenhoMapa(canvas, vista) {
  const ctx = canvas.getContext("2d");
  const fixa = document.createElement("canvas");
  const cf = fixa.getContext("2d");
  const p = { x: 0, y: 0 };
  const vistas = { x: NaN, z: NaN, escala: NaN, versao: -1, sala: null, captura: undefined };
  const rotulos = [];
  const traco = [0, 0];
  let dpr = 1;
  let fonteRotulo = "";
  let fonteDado = "";

  function redimensionar(l, a, d) {
    dpr = d;
    for (const c of [canvas, fixa]) {
      c.width = Math.round(l * dpr);
      c.height = Math.round(a * dpr);
    }
    fonteRotulo = `700 ${11 * dpr}px ${TITULO}`;
    fonteDado = `700 ${11 * dpr}px ${FONTE}`;
    vistas.x = NaN;
  }

  function mundoParaCanvas(c) {
    const { x, z, escala } = vista.atual;
    const s = escala * dpr;
    c.setTransform(s, 0, 0, s, vista.largura / 2 * dpr - x * s, vista.altura / 2 * dpr - z * s);
  }

  function tela(x, z) {
    vista.paraTela(x, z, p);
    p.x *= dpr;
    p.y *= dpr;
    return p;
  }

  function desenharGrade(c) {
    const { x, z, escala } = vista.atual;
    const passo = 10 ** Math.ceil(Math.log10(48 / escala));
    const sub = passo / 5;
    const x0 = x - vista.largura / 2 / escala;
    const x1 = x + vista.largura / 2 / escala;
    const z0 = z - vista.altura / 2 / escala;
    const z1 = z + vista.altura / 2 / escala;
    for (const [intervalo, alfa] of [[sub, 0.05], [passo, 0.11]]) {
      c.strokeStyle = `rgba(140, 210, 240, ${alfa})`;
      c.lineWidth = 1 / escala;
      c.beginPath();
      for (let i = Math.floor(x0 / intervalo) * intervalo; i <= x1; i += intervalo) {
        c.moveTo(i, z0);
        c.lineTo(i, z1);
      }
      for (let i = Math.floor(z0 / intervalo) * intervalo; i <= z1; i += intervalo) {
        c.moveTo(x0, i);
        c.lineTo(x1, i);
      }
      c.stroke();
    }
  }

  /** Foto do cenário, esmaecida fora das salas visitadas quando o mapa tem névoa. */
  function desenharCaptura(c, estado, camada, captura) {
    const { imagem, area, modo } = captura;
    const w = area.x1 - area.x0;
    const h = area.z1 - area.z0;
    const brilho = modo === "aberto" ? 0.95 : 0.6;
    c.imageSmoothingEnabled = true;
    c.imageSmoothingQuality = "high";
    if (estado.planta.salas.length === 1) {
      c.globalAlpha = brilho;
      c.drawImage(imagem, area.x0, area.z0, w, h);
      c.globalAlpha = 1;
      return;
    }
    // Salas ainda não visitadas aparecem só como um vulto.
    c.save();
    c.clip(camada.reveladasFundo);
    c.globalAlpha = brilho * 0.22;
    c.drawImage(imagem, area.x0, area.z0, w, h);
    c.restore();
    c.save();
    c.clip(camada.visitadasFundo);
    c.globalAlpha = brilho;
    c.drawImage(imagem, area.x0, area.z0, w, h);
    c.restore();
    c.globalAlpha = 1;
  }

  function desenharFixa(estado, camada, captura) {
    cf.setTransform(1, 0, 0, 1, 0, 0);
    cf.clearRect(0, 0, fixa.width, fixa.height);
    mundoParaCanvas(cf);
    desenharGrade(cf);
    if (captura) desenharCaptura(cf, estado, camada, captura);
    const umaSala = estado.planta.salas.length === 1 && captura;
    if (umaSala) {
      cf.globalAlpha = 0.35;
      camada.desenharSalas(cf, 1 / vista.atual.escala, null, false);
      cf.globalAlpha = 1;
    } else camada.desenharSalas(cf, 1 / vista.atual.escala, estado.salaAtual, !captura);
  }

  function texto(conteudo, x, y, fonte, cor, evitar) {
    ctx.font = fonte;
    const w = ctx.measureText(conteudo).width;
    const h = 13 * dpr;
    const caixa = [x - w / 2 - 6 * dpr, y - h, x + w / 2 + 6 * dpr, y + h];
    if (evitar && rotulos.some((r) => r[0] < caixa[2] && r[2] > caixa[0] && r[1] < caixa[3] && r[3] > caixa[1])) return;
    rotulos.push(caixa);
    ctx.lineWidth = 3.5 * dpr;
    ctx.lineJoin = "round";
    ctx.strokeStyle = COR.contornoIcone;
    ctx.strokeText(conteudo, x, y);
    ctx.fillStyle = cor;
    ctx.fillText(conteudo, x, y);
  }

  function desenharRotulos(estado) {
    const { salas } = estado.planta;
    if (salas.length === 1) return;
    const escala = vista.atual.escala;
    const atual = estado.salaPorId.get(estado.salaAtual);
    const ordem = atual ? [atual, ...salas] : salas;
    rotulos.length = 0;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.letterSpacing = `${1.2 * dpr}px`;
    for (let i = 0; i < ordem.length; i += 1) {
      const s = ordem[i];
      if (i > 0 && s === atual) continue;
      if (!estado.exploracao.visitadas.has(s.id)) continue;
      const w = (s.x[1] - s.x[0]) * escala;
      const h = (s.z[1] - s.z[0]) * escala;
      if (Math.max(w, h) < 40) continue;
      let { x, y } = tela((s.x[0] + s.x[1]) / 2, (s.z[0] + s.z[1]) / 2);
      if (x < 0 || y < 0 || x > canvas.width || y > canvas.height) continue;
      // Não cobre a seta da personagem.
      const jy = tela(estado.pose.x, estado.pose.z).y;
      if (Math.abs(x - p.x) < 130 * dpr && Math.abs(y - jy) < 26 * dpr) y = jy + (y > jy ? 30 : -30) * dpr;
      texto(s.nome.toUpperCase(), x, y, fonteRotulo, s === atual ? COR.atualBorda : COR.texto, true);
    }
    ctx.letterSpacing = "0px";
  }

  function desenharJogadora(estado) {
    const { pose, tempo } = estado;
    let { x, y } = tela(pose.x, pose.z);
    if (x < 0 || y < 0 || x > canvas.width || y > canvas.height) {
      // Fora da vista: a seta fica na borda apontando para onde a personagem está.
      const cx = canvas.width / 2;
      const cy = canvas.height / 2;
      const k = Math.min((cx - 64 * dpr) / Math.abs(x - cx || 1e-6), (cy - 90 * dpr) / Math.abs(y - cy || 1e-6));
      const angulo = Math.atan2(x - cx, cy - y);
      x = cx + (x - cx) * k;
      y = cy + (y - cy) * k;
      ctx.globalAlpha = 0.85;
      desenharSeta(ctx, x, y, angulo, 8 * dpr, 1.2 * dpr);
      ctx.globalAlpha = 1;
      return;
    }
    const vistaAng = Math.atan2(pose.fz, pose.fx);
    const alcance = 70 * dpr;
    const g = ctx.createRadialGradient(x, y, 0, x, y, alcance);
    g.addColorStop(0, "rgba(160, 230, 255, 0.38)");
    g.addColorStop(1, "rgba(160, 230, 255, 0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.arc(x, y, alcance, vistaAng - 0.55, vistaAng + 0.55);
    ctx.closePath();
    ctx.fill();

    const pulso = (tempo * 0.8) % 1;
    ctx.globalAlpha = (1 - pulso) * 0.6;
    ctx.strokeStyle = COR.atualBorda;
    ctx.lineWidth = 2 * dpr;
    ctx.beginPath();
    ctx.arc(x, y, (8 + pulso * 16) * dpr, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
    desenharSeta(ctx, x, y, Math.atan2(Math.sin(pose.rumo), -Math.cos(pose.rumo)), 10 * dpr, 1.3 * dpr);
  }

  function desenharPonto(estado) {
    const a = estado.alfinete;
    if (!a) return;
    const j = { ...tela(estado.pose.x, estado.pose.z) };
    const { x, y } = tela(a.x, a.z);
    traco[0] = 6 * dpr;
    traco[1] = 5 * dpr;
    ctx.setLineDash(traco);
    ctx.lineDashOffset = -estado.tempo * 14 * dpr;
    ctx.strokeStyle = "rgba(255, 210, 122, 0.7)";
    ctx.lineWidth = 1.8 * dpr;
    ctx.beginPath();
    ctx.moveTo(j.x, j.y);
    ctx.lineTo(x, y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.lineDashOffset = 0;
    desenharAlfinete(ctx, x, y, 7 * dpr, dpr);
    const d = Math.round(Math.hypot(a.x - estado.pose.x, a.z - estado.pose.z));
    texto(`${d} m`, x, y + 12 * dpr, fonteDado, COR.alfinete, false);
  }

  /**
   * @param {ReturnType<typeof import("./estado-mapa.js").criarEstadoMapa>} estado
   * @param {ReturnType<typeof import("../minimapa/camada-planta.js").criarCamadaPlanta>} camada
   * @param {{ imagem: HTMLCanvasElement, area: object, modo: string } | null} captura
   */
  function desenhar(estado, camada, captura) {
    const v = vista.atual;
    const versao = estado.exploracao.versao;
    if (v.x !== vistas.x || v.z !== vistas.z || v.escala !== vistas.escala || versao !== vistas.versao || estado.salaAtual !== vistas.sala || captura !== vistas.captura) {
      Object.assign(vistas, { x: v.x, z: v.z, escala: v.escala, versao, sala: estado.salaAtual, captura });
      desenharFixa(estado, camada, captura);
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(fixa, 0, 0);
    mundoParaCanvas(ctx);
    ctx.lineCap = "round";
    camada.desenharPortas(ctx, 1.4 / v.escala, estado.tempo);
    ctx.setTransform(1, 0, 0, 1, 0, 0);

    rotulos.length = 0;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    desenharRotulos(estado);
    const k = 1.7 * dpr;
    for (const marco of estado.marcos) {
      tela(marco.x, marco.z);
      desenharMarco(ctx, marco, p.x, p.y, k);
    }
    for (let i = 0; i < estado.inimigas.total; i += 1) {
      const ini = estado.inimigas.lista[i];
      tela(ini.x, ini.z);
      desenharInimiga(ctx, p.x, p.y, ini.combate, 1.5 * dpr);
    }
    desenharPonto(estado);
    desenharJogadora(estado);
  }

  return {
    redimensionar,
    desenhar,
    invalidar() {
      vistas.x = NaN;
    },
  };
}
