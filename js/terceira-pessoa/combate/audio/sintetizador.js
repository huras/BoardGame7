/**
 * Base de síntese WebAudio compartilhada pelos sons das armas: um contexto (criado só no
 * primeiro som, depois de um gesto do usuário), ganho mestre, buffer de ruído e atalhos para
 * tons com glissando e ruído filtrado com envelope. Pausa com a aba oculta.
 * @param {number} volume ganho mestre
 */
export function criarSintetizador(volume = 0.42) {
  /** @type {AudioContext | null} */
  let ctx = null;
  let mestre = null;
  let ruido = null;
  let mudo = false;

  function contexto() {
    if (ctx) return ctx;
    const Contexto = window.AudioContext || window.webkitAudioContext;
    if (!Contexto) return null;
    ctx = new Contexto();
    mestre = ctx.createGain();
    mestre.gain.value = mudo ? 0 : volume;
    mestre.connect(ctx.destination);
    const amostras = Math.floor(ctx.sampleRate * 1.5);
    ruido = ctx.createBuffer(1, amostras, ctx.sampleRate);
    const dados = ruido.getChannelData(0);
    for (let i = 0; i < amostras; i += 1) dados[i] = Math.random() * 2 - 1;
    return ctx;
  }

  const aoMudarVisibilidade = () => {
    if (!ctx) return;
    if (document.hidden) ctx.suspend();
    else ctx.resume();
  };
  document.addEventListener("visibilitychange", aoMudarVisibilidade);

  // O navegador só libera o áudio depois de um gesto: o primeiro clique/tecla/toque destrava,
  // sem esperar algum som do jogo pedir o contexto.
  const GESTOS = ["pointerdown", "keydown", "touchstart"];
  const aoGesto = () => {
    const c = pronto();
    if (!c) return soltarGestos();
    c.resume().then(() => {
      if (c.state === "running") soltarGestos();
    });
  };
  function soltarGestos() {
    for (const g of GESTOS) window.removeEventListener(g, aoGesto, true);
  }
  for (const g of GESTOS) window.addEventListener(g, aoGesto, true);

  /** Contexto pronto para tocar agora, ou null sem WebAudio. */
  function pronto() {
    const c = contexto();
    if (!c) return null;
    if (c.state === "suspended" && !document.hidden) c.resume();
    return c;
  }

  /** Envelope curto: sobe rápido e cai exponencialmente. */
  function envelope(c, vol, duracao, inicio = c.currentTime, ataque = 0.006) {
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, inicio);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), inicio + ataque);
    g.gain.exponentialRampToValueAtTime(0.0001, inicio + duracao);
    return g;
  }

  function criarFiltro(c, t, duracao, { tipo = "lowpass", de, para = de, q = 1 }) {
    const f = c.createBiquadFilter();
    f.type = tipo;
    f.Q.value = q;
    f.frequency.setValueAtTime(de, t);
    if (para !== de) f.frequency.exponentialRampToValueAtTime(para, t + duracao);
    return f;
  }

  /**
   * Oscilador com glissando exponencial e envelope.
   * @param {{
   *   tipo?: OscillatorType, de: number, para?: number, duracao: number, volume: number,
   *   atraso?: number, ataque?: number, filtro?: { tipo?: BiquadFilterType, de: number, para?: number, q?: number },
   * }} p
   */
  function tom({ tipo = "sine", de, para = de, duracao, volume: vol, atraso = 0, ataque, filtro = null }) {
    const c = pronto();
    if (!c) return;
    const t = c.currentTime + atraso;
    const osc = c.createOscillator();
    osc.type = tipo;
    osc.frequency.setValueAtTime(de, t);
    if (para !== de) osc.frequency.exponentialRampToValueAtTime(para, t + duracao);
    let saida = osc;
    if (filtro) saida = saida.connect(criarFiltro(c, t, duracao, filtro));
    saida.connect(envelope(c, vol, duracao, t, ataque)).connect(mestre);
    osc.start(t);
    osc.stop(t + duracao + 0.03);
  }

  /**
   * Ruído filtrado com envelope (estalos, sopros, explosões).
   * @param {{
   *   duracao: number, volume: number, atraso?: number, ataque?: number,
   *   filtro: { tipo?: BiquadFilterType, de: number, para?: number, q?: number },
   * }} p
   */
  function chiado({ duracao, volume: vol, atraso = 0, ataque, filtro }) {
    const c = pronto();
    if (!c) return;
    const t = c.currentTime + atraso;
    const fonte = c.createBufferSource();
    fonte.buffer = ruido;
    fonte.loop = duracao > 1.4;
    fonte.connect(criarFiltro(c, t, duracao, filtro)).connect(envelope(c, vol, duracao, t, ataque)).connect(mestre);
    fonte.start(t, Math.random() * 0.5);
    fonte.stop(t + duracao + 0.03);
  }

  return {
    pronto,
    envelope,
    tom,
    chiado,
    /** Já existe contexto (para sons de ambiente que não devem criá-lo sozinhos). */
    get ativo() {
      return ctx !== null;
    },
    /** Contexto destravado e tocando de fato (já houve gesto e a aba está visível). */
    get tocando() {
      return ctx?.state === "running";
    },
    get mestre() {
      return mestre;
    },
    get ruido() {
      return ruido;
    },
    definirMudo(valor) {
      mudo = valor;
      if (mestre) mestre.gain.value = mudo ? 0 : volume;
    },
    liberar() {
      document.removeEventListener("visibilitychange", aoMudarVisibilidade);
      soltarGestos();
      ctx?.close();
      ctx = null;
    },
  };
}
