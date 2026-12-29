const GRAVIDADE = 2000;
const TAMANHO_CUBO = 56;
const DURACAO_HIT = 0.5;
const IMPULSO_BASE = 720;
const RESTITUICAO_HARD = 0.42;
const LIMIAR_CONTATO = 14;
const CHAO_FOLGA = 18;
const AMORTECIMENTO_POUSO = 0.22;
const ESCALA_ALTURA = 0.15;
const HP_MAX = 100;
const CUSTO_HARD_POR_SEGUNDO = 1;
const POTENCIA_MINIMA = 0.5;
const POTENCIA_SUSTENTADA = 0.7;
const POTENCIA_LANCAMENTO = 0.8;
const BONUS_FRAME_MAX = 0.5;
const COMBO_BONUS = 0.03;
const COMBO_MAX = 8;

const canvas = document.querySelector("[data-canvas-cubos]");
const ctx = canvas.getContext("2d");
const elAltura = document.querySelector("[data-altura]");
const elRecorde = document.querySelector("[data-recorde]");
const elTiming = document.querySelector("[data-timing]");
const elFeedback = document.querySelector("[data-feedback]");
const elHpValor = document.querySelector("[data-hp-valor]");
const elHpBarra = document.querySelector("[data-hp-barra]");
const btnImpulsar = document.querySelector("[data-impulsar]");
const btnReiniciar = document.querySelector("[data-reiniciar]");

const estado = {
  largura: 0,
  altura: 0,
  dpr: 1,
  chaoY: 0,
  centroX: 0,
  recorde: 0,
  alturaAtual: 0,
  ultimoTiming: null,
  particulas: [],
  onda: null,
  tempoFeedback: 0,
  hitAtivo: false,
  tempoHit: 0,
  forcaHitAtual: 0,
  picoForcaHit: 0,
  transferiuNesteHit: false,
  hp: HP_MAX,
  jaImpulsionouNesteContato: false,
  estavaEmContato: false,
  combo: 0,
  marcasContato: [],
  barraCongelada: null,
  tempoBarra: 0,
};

const cuboBaixo = {
  x: 0,
  y: 0,
};

const cuboCima = {
  x: 0,
  y: 0, // base = ponto de contato
  vy: 0,
  apoiado: true,
};

let ultimoTempo = 0;
let animacaoId = 0;
let espacoTravado = false;
let jaAvisouFim = false;

/** Envelope triangular: 0 nas bordas, 1 no centro (0.25s). */
function envelopeForcaHit(tempoHit) {
  if (tempoHit < 0 || tempoHit > DURACAO_HIT) return 0;
  const centro = DURACAO_HIT / 2;
  return 1 - Math.abs(tempoHit - centro) / centro;
}

/** Potência de bounce: 50%+ com bônus de frame; hard sustentado fica forte. */
function potenciaBounce(tempoHit) {
  if (tempoHit > DURACAO_HIT) return POTENCIA_SUSTENTADA;
  return POTENCIA_MINIMA + BONUS_FRAME_MAX * envelopeForcaHit(tempoHit);
}

function reiniciarCena() {
  const meio = estado.centroX;
  cuboBaixo.x = meio;
  cuboBaixo.y = estado.chaoY;

  cuboCima.x = meio;
  cuboCima.y = topoCuboBaixo();
  cuboCima.vy = 0;
  cuboCima.apoiado = true;

  estado.alturaAtual = 0;
  estado.ultimoTiming = null;
  estado.particulas = [];
  estado.onda = null;
  estado.hitAtivo = false;
  estado.tempoHit = 0;
  estado.forcaHitAtual = 0;
  estado.picoForcaHit = 0;
  estado.transferiuNesteHit = false;
  estado.hp = HP_MAX;
  estado.jaImpulsionouNesteContato = false;
  estado.estavaEmContato = false;
  estado.combo = 0;
  estado.marcasContato = [];
  estado.barraCongelada = null;
  estado.tempoBarra = 0;
  jaAvisouFim = false;
  atualizarHud();
}

function redimensionar() {
  const ret = canvas.parentElement.getBoundingClientRect();
  estado.dpr = Math.min(window.devicePixelRatio || 1, 2);
  estado.largura = Math.max(1, Math.floor(ret.width));
  estado.altura = Math.max(1, Math.floor(ret.height));
  canvas.width = Math.floor(estado.largura * estado.dpr);
  canvas.height = Math.floor(estado.altura * estado.dpr);
  canvas.style.width = `${estado.largura}px`;
  canvas.style.height = `${estado.altura}px`;
  ctx.setTransform(estado.dpr, 0, 0, estado.dpr, 0, 0);

  estado.centroX = estado.largura / 2;
  estado.chaoY = estado.altura - CHAO_FOLGA - 8;

  const deslocamento = estado.chaoY - cuboBaixo.y;
  cuboBaixo.x = estado.centroX;
  cuboBaixo.y = estado.chaoY;
  cuboCima.x = estado.centroX;
  cuboCima.y += deslocamento;
}

function topoCuboBaixo() {
  return cuboBaixo.y - TAMANHO_CUBO;
}

function baseCuboCima() {
  return cuboCima.y;
}

function distanciaEntreCubos() {
  return baseCuboCima() - topoCuboBaixo();
}

function emContato() {
  const d = distanciaEntreCubos();
  return d >= -LIMIAR_CONTATO && d <= LIMIAR_CONTATO * 3;
}

function estaHitando() {
  return (
    estado.hitAtivo &&
    emContato() &&
    estado.jaImpulsionouNesteContato &&
    potenciaBounce(estado.tempoHit) > 0.01
  );
}

function rotuloTiming(qualidade) {
  if (estado.combo >= 5) return { texto: `Combo x${estado.combo}!`, chave: "perfeito" };
  if (qualidade >= 0.95) return { texto: "Perfeito!", chave: "perfeito" };
  if (qualidade >= 0.82) return { texto: "Ótimo", chave: "otimo" };
  if (qualidade >= 0.68) return { texto: "Bom", chave: "bom" };
  if (qualidade >= 0.55) return { texto: "Fraco", chave: "fraco" };
  return { texto: "Sem contato", chave: "erro" };
}

function mostrarFeedback(rotulo) {
  if (!elFeedback) return;
  elFeedback.hidden = false;
  elFeedback.textContent = rotulo.texto;
  elFeedback.dataset.qualidade = rotulo.chave;
  estado.tempoFeedback = 0.75;
  elFeedback.style.animation = "none";
  void elFeedback.offsetWidth;
  elFeedback.style.animation = "";
}

function criarParticulas(forca) {
  const quantidade = 4 + Math.round(forca * 12);
  const baseY = topoCuboBaixo();
  for (let i = 0; i < quantidade; i += 1) {
    const angulo = -Math.PI / 2 + (Math.random() - 0.5) * 1.4;
    const velocidade = 100 + forca * 300 * Math.random();
    estado.particulas.push({
      x: cuboBaixo.x + (Math.random() - 0.5) * TAMANHO_CUBO * 0.7,
      y: baseY,
      vx: Math.cos(angulo) * velocidade * 0.45,
      vy: Math.sin(angulo) * velocidade,
      vida: 0.3 + Math.random() * 0.35,
      idade: 0,
      raio: 2 + Math.random() * 3,
    });
  }
}

function aplicarImpulsoBounce(potencia, registrarMarca = true) {
  const queda = Math.max(0, cuboCima.vy);
  const comboMult = 1 + Math.min(estado.combo, COMBO_MAX) * COMBO_BONUS;
  const impulsoBruto = (IMPULSO_BASE * potencia + queda * RESTITUICAO_HARD) * comboMult;
  // Cap pra não explodir a altura em poucos quiques
  const impulso = Math.min(impulsoBruto, 1350);

  cuboCima.apoiado = false;
  cuboCima.vy = -impulso;
  cuboCima.y = Math.min(cuboCima.y, topoCuboBaixo());

  estado.transferiuNesteHit = true;
  estado.jaImpulsionouNesteContato = true;
  estado.combo = Math.min(COMBO_MAX, estado.combo + 1);

  if (potencia > estado.picoForcaHit) {
    estado.picoForcaHit = potencia;
  }

  estado.onda = {
    raio: TAMANHO_CUBO * 0.3,
    opacidade: 0.55 + potencia * 0.4,
    max: 70 + potencia * 90,
  };

  criarParticulas(Math.min(1, potencia * 0.85 + estado.combo * 0.04));
  if (registrarMarca) {
    estado.marcasContato.push(estado.tempoHit);
  }
}

function tentarBounceHard(potenciaForcada = null, registrarMarca = true) {
  if (!estado.hitAtivo) return false;
  if (!emContato()) return false;
  if (estado.jaImpulsionouNesteContato) return false;

  const potencia = potenciaForcada ?? potenciaBounce(estado.tempoHit);
  if (potencia <= 0.01) return false;

  aplicarImpulsoBounce(potencia, registrarMarca);
  return true;
}

function iniciarHit() {
  if (estado.hitAtivo) return;
  if (estado.hp <= 0) {
    mostrarFeedback({ texto: "Sem HP", chave: "erro" });
    return;
  }

  estado.hitAtivo = true;
  estado.tempoHit = 0;
  estado.forcaHitAtual = potenciaBounce(0);
  estado.picoForcaHit = 0;
  estado.transferiuNesteHit = false;
  estado.ultimoTiming = "HARD";
  estado.jaImpulsionouNesteContato = false;
  estado.marcasContato = [];
  estado.barraCongelada = null;
  estado.tempoBarra = 0;

  // Encostado / apoiado: não começa no pior frame do triângulo
  if (emContato() || cuboCima.apoiado) {
    const pot = Math.max(potenciaBounce(0), POTENCIA_LANCAMENTO);
    estado.forcaHitAtual = pot;
    tentarBounceHard(pot, false);
  }

  atualizarHud();
}

function encerrarHit() {
  if (!estado.hitAtivo) return;

  const rotulo = estado.transferiuNesteHit
    ? rotuloTiming(estado.picoForcaHit)
    : estado.hp <= 0
      ? { texto: "Sem HP", chave: "erro" }
      : { texto: "Soltou", chave: "fraco" };

  estado.ultimoTiming = rotulo.texto;
  if (estado.transferiuNesteHit || estado.hp <= 0) {
    mostrarFeedback(rotulo);
  }

  if (estado.marcasContato.length > 0) {
    estado.barraCongelada = {
      tempoHit: estado.tempoHit,
      forca: estado.forcaHitAtual,
      marcas: estado.marcasContato.slice(),
    };
    estado.tempoBarra = 0.85;
  }

  estado.hitAtivo = false;
  estado.tempoHit = 0;
  estado.forcaHitAtual = 0;
  // Soltar no ar não zera combo; pouso mole zera
  atualizarHud();
}

function avisarFimRitual() {
  if (jaAvisouFim) return;
  jaAvisouFim = true;
  try {
    window.parent?.postMessage({ tipo: "minigame-cubos-fim" }, "*");
  } catch {
    /* ignore */
  }
}

function consumirHpHard(dt) {
  if (!estado.hitAtivo) return;
  estado.hp = Math.max(0, estado.hp - CUSTO_HARD_POR_SEGUNDO * dt);
  if (estado.hp <= 0) {
    encerrarHit();
    avisarFimRitual();
  }
}

function atualizarContatoHard() {
  if (!estado.hitAtivo) {
    estado.estavaEmContato = emContato();
    return;
  }

  const forca = potenciaBounce(estado.tempoHit);
  estado.forcaHitAtual = forca;

  const contato = emContato();
  if (!contato) {
    estado.jaImpulsionouNesteContato = false;
  } else {
    tentarBounceHard();
  }
  estado.estavaEmContato = contato;
}

function atualizarHud() {
  if (elAltura) elAltura.textContent = String(Math.round(estado.alturaAtual));
  if (elRecorde) elRecorde.textContent = String(Math.round(estado.recorde));

  if (elTiming) {
    if (estado.hitAtivo) {
      const comboTxt = estado.combo > 1 ? ` · x${estado.combo}` : "";
      elTiming.textContent = `${Math.round(estado.forcaHitAtual * 100)}%${comboTxt}`;
    } else {
      elTiming.textContent = estado.ultimoTiming || "—";
    }
  }

  if (elHpValor) {
    elHpValor.textContent = `${Math.ceil(estado.hp)}/${HP_MAX}`;
  }
  if (elHpBarra) {
    const pct = Math.max(0, Math.min(100, (estado.hp / HP_MAX) * 100));
    elHpBarra.style.width = `${pct}%`;
    elHpBarra.dataset.baixo = estado.hp <= 25 ? "true" : "false";
    elHpBarra.dataset.hard = estado.hitAtivo ? "true" : "false";
  }

  if (btnImpulsar) {
    btnImpulsar.disabled = estado.hp <= 0;
    btnImpulsar.classList.toggle("esta-hard", estado.hitAtivo);
  }
}

function atualizarFisica(dt) {
  if (estado.hitAtivo) {
    estado.tempoHit += dt;
    consumirHpHard(dt);
    if (estado.hitAtivo) {
      atualizarContatoHard();
    }
  } else {
    estado.estavaEmContato = emContato();
    if (!estado.estavaEmContato) {
      estado.jaImpulsionouNesteContato = false;
    }
  }

  if (estado.onda) {
    estado.onda.raio += dt * 220;
    estado.onda.opacidade -= dt * 1.8;
    if (estado.onda.opacidade <= 0 || estado.onda.raio > estado.onda.max) {
      estado.onda = null;
    }
  }

  estado.particulas = estado.particulas.filter((p) => {
    p.idade += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += GRAVIDADE * 0.35 * dt;
    return p.idade < p.vida;
  });

  if (estado.tempoFeedback > 0) {
    estado.tempoFeedback -= dt;
    if (estado.tempoFeedback <= 0 && elFeedback) {
      elFeedback.hidden = true;
    }
  }

  if (!estado.hitAtivo && estado.tempoBarra > 0) {
    estado.tempoBarra -= dt;
    if (estado.tempoBarra <= 0) {
      estado.tempoBarra = 0;
      estado.barraCongelada = null;
    }
  }

  if (cuboCima.apoiado) {
    cuboCima.y = topoCuboBaixo();
    cuboCima.vy = 0;
  } else {
    cuboCima.vy += GRAVIDADE * dt;
    cuboCima.y += cuboCima.vy * dt;

    const topo = topoCuboBaixo();
    const base = baseCuboCima();

    if (base >= topo && cuboCima.vy >= 0) {
      cuboCima.y = topo;
      if (estado.hitAtivo) {
        estado.jaImpulsionouNesteContato = false;
        atualizarContatoHard();
        if (cuboCima.vy >= 0) {
          cuboCima.vy = 0;
          cuboCima.apoiado = true;
          estado.combo = 0;
        }
      } else if (cuboCima.vy < 90) {
        cuboCima.vy = 0;
        cuboCima.apoiado = true;
        estado.combo = 0;
      } else {
        cuboCima.vy = -cuboCima.vy * AMORTECIMENTO_POUSO;
        if (Math.abs(cuboCima.vy) < 40) {
          cuboCima.vy = 0;
          cuboCima.apoiado = true;
          estado.combo = 0;
        }
      }
    }
  }

  const alturaPx = Math.max(0, estado.chaoY - TAMANHO_CUBO - cuboCima.y);
  estado.alturaAtual = alturaPx * ESCALA_ALTURA;
  if (estado.alturaAtual > estado.recorde) {
    estado.recorde = estado.alturaAtual;
  }
  atualizarHud();
}

function desenharChao() {
  const y = estado.chaoY;
  const grad = ctx.createLinearGradient(0, y - 4, 0, estado.altura);
  grad.addColorStop(0, "rgba(154, 212, 240, 0.35)");
  grad.addColorStop(0.12, "rgba(26, 58, 40, 0.85)");
  grad.addColorStop(1, "rgba(2, 8, 15, 0.95)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, y, estado.largura, estado.altura - y);

  ctx.strokeStyle = "rgba(200, 232, 255, 0.35)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(estado.largura * 0.12, y);
  ctx.lineTo(estado.largura * 0.88, y);
  ctx.stroke();
}

function desenharCuboMetal(x, y, tamanho, hard, hitando, forca) {
  const w = tamanho;
  const h = tamanho;
  const esquerda = x - w / 2;
  const topo = y - h;
  const profundidade = tamanho * 0.18;
  const brilho = hard ? (hitando ? 0.35 + forca * 0.4 : 0.18) : 0;

  const frente = ctx.createLinearGradient(esquerda, topo, esquerda + w, topo + h);
  if (hard) {
    frente.addColorStop(0, `rgb(${168 + brilho * 70}, ${176 + brilho * 60}, ${186 + brilho * 50})`);
    frente.addColorStop(0.45, `rgb(${110 + brilho * 80}, ${118 + brilho * 70}, ${128 + brilho * 60})`);
    frente.addColorStop(1, `rgb(${58 + brilho * 40}, ${62 + brilho * 40}, ${70 + brilho * 40})`);
  } else {
    frente.addColorStop(0, "rgb(92, 98, 108)");
    frente.addColorStop(0.5, "rgb(64, 70, 78)");
    frente.addColorStop(1, "rgb(42, 46, 52)");
  }

  // Face lateral
  ctx.fillStyle = hard ? "#4a5058" : "#2e333a";
  ctx.beginPath();
  ctx.moveTo(esquerda + w, topo);
  ctx.lineTo(esquerda + w + profundidade, topo - profundidade * 0.55);
  ctx.lineTo(esquerda + w + profundidade, topo + h - profundidade * 0.55);
  ctx.lineTo(esquerda + w, topo + h);
  ctx.closePath();
  ctx.fill();

  // Face superior
  ctx.fillStyle = hard ? "#c5ccd6" : "#7a828c";
  ctx.beginPath();
  ctx.moveTo(esquerda, topo);
  ctx.lineTo(esquerda + profundidade, topo - profundidade * 0.55);
  ctx.lineTo(esquerda + w + profundidade, topo - profundidade * 0.55);
  ctx.lineTo(esquerda + w, topo);
  ctx.closePath();
  ctx.fill();

  // Face frontal
  ctx.fillStyle = frente;
  ctx.fillRect(esquerda, topo, w, h);

  // Reflexo metálico
  const reflexo = ctx.createLinearGradient(esquerda, topo, esquerda + w * 0.55, topo + h);
  reflexo.addColorStop(0, `rgba(255, 255, 255, ${hard ? 0.35 + brilho * 0.25 : 0.12})`);
  reflexo.addColorStop(0.35, "rgba(255, 255, 255, 0)");
  reflexo.addColorStop(1, "rgba(0, 0, 0, 0.18)");
  ctx.fillStyle = reflexo;
  ctx.fillRect(esquerda, topo, w, h);

  // Painéis
  ctx.strokeStyle = hard ? "rgba(230, 236, 245, 0.35)" : "rgba(160, 170, 180, 0.2)";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(esquerda + 0.75, topo + 0.75, w - 1.5, h - 1.5);
  ctx.beginPath();
  ctx.moveTo(esquerda + w * 0.5, topo + 4);
  ctx.lineTo(esquerda + w * 0.5, topo + h - 4);
  ctx.moveTo(esquerda + 4, topo + h * 0.5);
  ctx.lineTo(esquerda + w - 4, topo + h * 0.5);
  ctx.stroke();

  if (hitando) {
    const pisca = 0.4 + 0.6 * Math.abs(Math.sin(performance.now() / 40));
    ctx.strokeStyle = `rgba(210, 230, 255, ${0.35 * pisca + forca * 0.4})`;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(esquerda - 2, topo - 2, w + 4, h + 4);
  }
}

function desenharCubo(
  x,
  y,
  tamanho,
  corTopo,
  corFrente,
  corLado,
  origem = "centro"
) {
  const w = tamanho;
  const h = tamanho;
  const esquerda = x - w / 2;
  const topo = origem === "base" ? y - h : y - h / 2;
  const profundidade = tamanho * 0.18;

  ctx.fillStyle = corLado;
  ctx.beginPath();
  ctx.moveTo(esquerda + w, topo);
  ctx.lineTo(esquerda + w + profundidade, topo - profundidade * 0.55);
  ctx.lineTo(esquerda + w + profundidade, topo + h - profundidade * 0.55);
  ctx.lineTo(esquerda + w, topo + h);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = corTopo;
  ctx.beginPath();
  ctx.moveTo(esquerda, topo);
  ctx.lineTo(esquerda + profundidade, topo - profundidade * 0.55);
  ctx.lineTo(esquerda + w + profundidade, topo - profundidade * 0.55);
  ctx.lineTo(esquerda + w, topo);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = corFrente;
  ctx.fillRect(esquerda, topo, w, h);

  ctx.strokeStyle = "rgba(232, 244, 252, 0.28)";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(esquerda + 0.75, topo + 0.75, w - 1.5, h - 1.5);
}

function desenharMarcaContato(mx, y, altura, recente) {
  ctx.save();
  ctx.strokeStyle = recente ? "#ff3b3b" : "rgba(255, 70, 70, 0.55)";
  ctx.fillStyle = recente ? "#ff3b3b" : "rgba(255, 70, 70, 0.55)";
  ctx.lineWidth = recente ? 2.5 : 1.5;
  ctx.beginPath();
  ctx.moveTo(mx, y - 5);
  ctx.lineTo(mx, y + altura + 5);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(mx, y - 1);
  ctx.lineTo(mx - 4.5, y - 7);
  ctx.lineTo(mx + 4.5, y - 7);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function desenharBarraHit() {
  const congelada = !estado.hitAtivo && estado.tempoBarra > 0 && estado.barraCongelada;
  if (!estado.hitAtivo && !congelada) return;

  const tempoHit = congelada ? estado.barraCongelada.tempoHit : estado.tempoHit;
  const forca = congelada ? estado.barraCongelada.forca : estado.forcaHitAtual;
  const marcas = congelada ? estado.barraCongelada.marcas : estado.marcasContato;

  const largura = Math.min(220, estado.largura * 0.55);
  const altura = 10;
  const x = (estado.largura - largura) / 2;
  const y = 18;
  const progresso = Math.min(1, tempoHit / DURACAO_HIT);
  const sustentado = tempoHit > DURACAO_HIT;

  ctx.fillStyle = "rgba(2, 8, 15, 0.55)";
  ctx.fillRect(x - 2, y - 2, largura + 4, altura + 4);

  ctx.fillStyle = "rgba(154, 212, 240, 0.2)";
  ctx.fillRect(x, y, largura, altura);

  // Envelope: piso 50% + triângulo até 100%
  ctx.beginPath();
  ctx.moveTo(x, y + altura * 0.5);
  ctx.lineTo(x + largura / 2, y);
  ctx.lineTo(x + largura, y + altura * 0.5);
  ctx.lineTo(x + largura, y + altura);
  ctx.lineTo(x, y + altura);
  ctx.closePath();
  ctx.fillStyle = "rgba(180, 200, 220, 0.4)";
  ctx.fill();

  const cx = x + progresso * largura;
  ctx.strokeStyle = sustentado
    ? "rgba(180, 200, 220, 0.85)"
    : `rgba(210, 230, 255, ${0.45 + (forca - 0.5) * 1.1})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx, y - 3);
  ctx.lineTo(cx, y + altura + 3);
  ctx.stroke();

  marcas.forEach((tempo, indice) => {
    const p = Math.min(1, Math.max(0, tempo / DURACAO_HIT));
    desenharMarcaContato(x + p * largura, y, altura, indice === marcas.length - 1);
  });

  if (sustentado) {
    ctx.fillStyle = "rgba(200, 220, 235, 0.75)";
    ctx.font = "600 11px 'Nunito Sans', sans-serif";
    ctx.fillText("hard 70%", x + largura + 8, y + altura);
  }
}

function desenhar() {
  ctx.clearRect(0, 0, estado.largura, estado.altura);

  if (estado.recorde > 0) {
    const yRecorde =
      estado.chaoY - TAMANHO_CUBO - estado.recorde / ESCALA_ALTURA;
    ctx.strokeStyle = "rgba(126, 200, 240, 0.35)";
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(estado.largura * 0.18, yRecorde);
    ctx.lineTo(estado.largura * 0.82, yRecorde);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = "rgba(168, 224, 255, 0.55)";
    ctx.font = "600 12px 'Nunito Sans', sans-serif";
    ctx.fillText("recorde", estado.largura * 0.82 + 6, yRecorde + 4);
  }

  desenharChao();
  desenharBarraHit();

  const hitando = estaHitando();

  if (estado.onda && hitando) {
    ctx.beginPath();
    ctx.arc(cuboBaixo.x, topoCuboBaixo(), estado.onda.raio, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(200, 220, 240, ${estado.onda.opacidade})`;
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  for (const p of estado.particulas) {
    const t = 1 - p.idade / p.vida;
    ctx.fillStyle = `rgba(210, 225, 240, ${t * 0.9})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.raio * t, 0, Math.PI * 2);
    ctx.fill();
  }

  desenharCuboMetal(
    cuboBaixo.x,
    cuboBaixo.y,
    TAMANHO_CUBO,
    estado.hitAtivo,
    hitando,
    estado.forcaHitAtual
  );

  desenharCubo(
    cuboCima.x,
    cuboCima.y,
    TAMANHO_CUBO,
    "#7ec8f0",
    "#4a9ec8",
    "#2f6f90",
    "base"
  );
}

function laço(agora) {
  const dt = Math.min(0.033, (agora - ultimoTempo) / 1000 || 0.016);
  ultimoTempo = agora;
  atualizarFisica(dt);
  desenhar();
  animacaoId = requestAnimationFrame(laço);
}

function aoTeclado(evento) {
  if (evento.code !== "Space" && evento.key !== " ") return;
  evento.preventDefault();
  if (evento.repeat || espacoTravado) return;
  espacoTravado = true;
  iniciarHit();
}

function aoSoltarTeclado(evento) {
  if (evento.code === "Space" || evento.key === " ") {
    espacoTravado = false;
    encerrarHit();
  }
}

function aoSegurarImpulsar(evento) {
  evento.preventDefault();
  if (evento.button != null && evento.button !== 0) return;
  btnImpulsar?.setPointerCapture?.(evento.pointerId);
  iniciarHit();
}

function aoSoltarImpulsar(evento) {
  evento.preventDefault();
  try {
    btnImpulsar?.releasePointerCapture?.(evento.pointerId);
  } catch {
    /* ignore */
  }
  encerrarHit();
}

btnImpulsar?.addEventListener("pointerdown", aoSegurarImpulsar);
btnImpulsar?.addEventListener("pointerup", aoSoltarImpulsar);
btnImpulsar?.addEventListener("pointercancel", aoSoltarImpulsar);
btnReiniciar?.addEventListener("click", () => reiniciarCena());
window.addEventListener("keydown", aoTeclado);
window.addEventListener("keyup", aoSoltarTeclado);
window.addEventListener("blur", () => {
  espacoTravado = false;
  encerrarHit();
});
window.addEventListener("resize", () => {
  redimensionar();
});

redimensionar();
reiniciarCena();
ultimoTempo = performance.now();
animacaoId = requestAnimationFrame(laço);

window.addEventListener("beforeunload", () => {
  cancelAnimationFrame(animacaoId);
});
