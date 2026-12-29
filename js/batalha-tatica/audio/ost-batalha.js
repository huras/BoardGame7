/** BGM da batalha tática — loop por estágio + mute persistente. */

const CHAVE_PREFS = "boardgame7-batalha-tatica-ost";
const VOLUME_PADRAO = 0.55;

function carregarPrefs() {
  try {
    const bruto = localStorage.getItem(CHAVE_PREFS);
    if (!bruto) return null;
    return JSON.parse(bruto);
  } catch {
    return null;
  }
}

/**
 * @param {{ mudo: boolean, volume: number }} estado
 * @param {{ ignorarVolumePrefs?: boolean }} [opcoes]
 */
function salvarPrefs(estado, opcoes = {}) {
  try {
    const atual = carregarPrefs() || {};
    localStorage.setItem(
      CHAVE_PREFS,
      JSON.stringify({
        mudo: estado.mudo,
        // Ambience compartilha só o mute — não sobrescreve volume da OST
        volume: opcoes.ignorarVolumePrefs
          ? Number.isFinite(atual.volume)
            ? atual.volume
            : VOLUME_PADRAO
          : estado.volume,
      }),
    );
  } catch {
    // ignore
  }
}

/**
 * @param {{
 *   volume?: number,
 *   ignorarVolumePrefs?: boolean,
 *   aoMudar?: (s: object) => void,
 * }} [opcoes]
 */
export function criarOstBatalha(opcoes = {}) {
  const prefs = carregarPrefs();
  const ignorarVolumePrefs = Boolean(opcoes.ignorarVolumePrefs);
  // Prefs antigas com 0.38 ficavam abaixo do ambience percebido — sobe pro novo padrão
  let volumePrefs = Number.isFinite(prefs?.volume) ? Number(prefs.volume) : null;
  if (volumePrefs != null && Math.abs(volumePrefs - 0.38) < 0.001) {
    volumePrefs = VOLUME_PADRAO;
  }
  const estado = {
    mudo: Boolean(prefs?.mudo),
    volume: ignorarVolumePrefs
      ? Math.min(1, Math.max(0, opcoes.volume ?? VOLUME_PADRAO))
      : volumePrefs != null
        ? Math.min(1, Math.max(0, volumePrefs))
        : opcoes.volume ?? VOLUME_PADRAO,
    desbloqueado: false,
    tentandoTocar: false,
    caminhoAtual: null,
  };

  const audio = new Audio();
  audio.preload = "auto";
  audio.loop = true;
  let geracaoFade = 0;

  function aplicarVolume() {
    audio.volume = estado.mudo ? 0 : estado.volume;
    audio.muted = estado.mudo;
  }

  function notificar() {
    salvarPrefs(estado, { ignorarVolumePrefs });
    opcoes.aoMudar?.({
      mudo: estado.mudo,
      volume: estado.volume,
      tocando: !audio.paused,
      caminho: estado.caminhoAtual,
    });
  }

  function cancelarFade() {
    geracaoFade += 1;
  }

  async function tentarTocar() {
    if (!estado.caminhoAtual) return;
    if (estado.tentandoTocar) return;
    estado.tentandoTocar = true;
    aplicarVolume();
    try {
      await audio.play();
      estado.desbloqueado = true;
    } catch {
      // Autoplay bloqueado até gesto do usuário.
    } finally {
      estado.tentandoTocar = false;
      notificar();
    }
  }

  function desbloquearComGesto() {
    if (estado.desbloqueado && !audio.paused) return;
    void tentarTocar();
  }

  /**
   * Troca (ou inicia) a faixa do estágio. `null` / vazio para.
   * @param {string | null | undefined} caminho
   */
  function tocar(caminho) {
    cancelarFade();
    const url = caminho ? String(caminho) : null;
    if (!url) {
      parar();
      return;
    }
    if (estado.caminhoAtual === url && !audio.paused) {
      aplicarVolume();
      notificar();
      return;
    }
    estado.caminhoAtual = url;
    const abs = new URL(url, window.location.href).href;
    if (audio.src !== abs) {
      audio.src = abs;
      audio.load();
    }
    aplicarVolume();
    void tentarTocar();
  }

  function parar() {
    cancelarFade();
    estado.caminhoAtual = null;
    audio.pause();
    try {
      audio.currentTime = 0;
    } catch {
      // ignore
    }
    aplicarVolume();
    notificar();
  }

  /**
   * Silencia a faixa atual com fade e para. Não altera o mute do usuário.
   * @param {number} [ms]
   */
  async function fadeOut(ms = 800) {
    const token = ++geracaoFade;
    const dur = Math.max(0, Number(ms) || 0);
    if (!estado.caminhoAtual || audio.paused) {
      parar();
      return;
    }
    if (dur <= 0 || estado.mudo) {
      parar();
      return;
    }

    const volumeInicio = audio.volume;
    const t0 = performance.now();
    await new Promise((resolver) => {
      const passo = (agora) => {
        if (token !== geracaoFade) {
          resolver();
          return;
        }
        const t = Math.min(1, (agora - t0) / dur);
        audio.volume = volumeInicio * (1 - t);
        if (t < 1) {
          requestAnimationFrame(passo);
          return;
        }
        if (token === geracaoFade) {
          estado.caminhoAtual = null;
          audio.pause();
          try {
            audio.currentTime = 0;
          } catch {
            // ignore
          }
          aplicarVolume();
          notificar();
        }
        resolver();
      };
      requestAnimationFrame(passo);
    });
  }

  function definirMudo(mudo) {
    estado.mudo = Boolean(mudo);
    aplicarVolume();
    notificar();
    if (!estado.mudo && estado.caminhoAtual) void tentarTocar();
  }

  function alternarMudo() {
    definirMudo(!estado.mudo);
    return estado.mudo;
  }

  function estaMudo() {
    return estado.mudo;
  }

  aplicarVolume();
  notificar();

  return {
    tocar,
    parar,
    fadeOut,
    tentarTocar,
    desbloquearComGesto,
    definirMudo,
    alternarMudo,
    estaMudo,
    get mudo() {
      return estado.mudo;
    },
    get caminhoAtual() {
      return estado.caminhoAtual;
    },
  };
}
