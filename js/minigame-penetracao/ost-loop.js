const CHAVE_PREFS = "boardgame7-minigame-penetracao-ost";
const VOLUME_PADRAO = 0.42;

function carregarPrefs() {
  try {
    const bruto = localStorage.getItem(CHAVE_PREFS);
    if (!bruto) return null;
    return JSON.parse(bruto);
  } catch {
    return null;
  }
}

function salvarPrefs(estado) {
  try {
    localStorage.setItem(
      CHAVE_PREFS,
      JSON.stringify({ mudo: estado.mudo, volume: estado.volume })
    );
  } catch {
    // ignore
  }
}

/**
 * OST em loop do minigame (ex.: Beco Quente.mp3) com mute persistente.
 */
export function criarOstLoop({
  caminho,
  volume = VOLUME_PADRAO,
  aoMudar = null,
} = {}) {
  const prefs = carregarPrefs();
  const estado = {
    mudo: Boolean(prefs?.mudo),
    volume: Number.isFinite(prefs?.volume)
      ? Math.min(1, Math.max(0, Number(prefs.volume)))
      : volume,
    desbloqueado: false,
    tentandoTocar: false,
  };

  const audio = new Audio();
  audio.preload = "auto";
  audio.loop = true;
  audio.src = new URL(caminho, window.location.href).href;

  function aplicarVolume() {
    audio.volume = estado.mudo ? 0 : estado.volume;
    audio.muted = estado.mudo;
  }

  function notificar() {
    salvarPrefs(estado);
    aoMudar?.({
      mudo: estado.mudo,
      volume: estado.volume,
      tocando: !audio.paused,
    });
  }

  async function tentarTocar() {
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
    if (estado.desbloqueado) return;
    tentarTocar();
  }

  function alternarMudo() {
    estado.mudo = !estado.mudo;
    aplicarVolume();
    if (!estado.mudo) tentarTocar();
    notificar();
    return estado.mudo;
  }

  function definirMudo(mudo) {
    estado.mudo = Boolean(mudo);
    aplicarVolume();
    if (!estado.mudo) tentarTocar();
    notificar();
  }

  aplicarVolume();
  // Tenta cedo; se o browser bloquear, o primeiro gesto libera.
  tentarTocar();

  return {
    audio,
    tentarTocar,
    desbloquearComGesto,
    alternarMudo,
    definirMudo,
    get mudo() {
      return estado.mudo;
    },
    get volume() {
      return estado.volume;
    },
    estado() {
      return {
        mudo: estado.mudo,
        volume: estado.volume,
        tocando: !audio.paused,
      };
    },
  };
}
