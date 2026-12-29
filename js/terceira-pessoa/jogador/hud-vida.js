/** Setas de direção do dano ao mesmo tempo e quanto cada uma dura (s). */
const SETAS = 4;
const DURACAO_SETA = 1.4;
/** Vida (fração) abaixo da qual a vinheta fica pulsando. */
const VIDA_CRITICA = 0.35;
/** Clarão vermelho do golpe: sobe na hora e cai com esta taxa (1/s). */
const QUEDA_GOLPE = 3.2;

/**
 * HUD da vida do jogador: escudo e vida embaixo à esquerda, setas que apontam de onde veio o tiro
 * (relativas à câmera), vinheta vermelha no golpe e na vida baixa, e a tela de abatido com a
 * contagem para renascer. Escreve no DOM só quando algum valor muda.
 * @param {HTMLElement | null} pai
 */
export function criarHudVida(pai) {
  const raiz = document.createElement("div");
  raiz.className = "terceira-pessoa__vida";
  raiz.hidden = true;
  raiz.innerHTML = `
    <div class="terceira-pessoa__vida-barras" role="group" aria-label="Vida">
      <div class="terceira-pessoa__vida-barra terceira-pessoa__vida-barra--escudo" role="meter" aria-label="Escudo"
        aria-valuemin="0" aria-valuemax="100"><div class="terceira-pessoa__vida-nivel"></div></div>
      <div class="terceira-pessoa__vida-barra terceira-pessoa__vida-barra--vida" role="meter" aria-label="Vida"
        aria-valuemin="0" aria-valuemax="100"><div class="terceira-pessoa__vida-rastro"></div><div class="terceira-pessoa__vida-nivel"></div></div>
    </div>
    <div class="terceira-pessoa__vida-vinheta" aria-hidden="true"></div>
    <div class="terceira-pessoa__vida-setas" aria-hidden="true"></div>
    <div class="terceira-pessoa__vida-abatido" hidden role="alert">
      <p class="terceira-pessoa__vida-abatido-titulo">Abatida</p>
      <p class="terceira-pessoa__vida-abatido-texto">Reiniciando no portão de carga…</p>
      <div class="terceira-pessoa__vida-abatido-progresso"><div></div></div>
    </div>`;
  // A cortina fica fora da raiz: aparece mesmo sem combate (a raiz some com o HUD).
  const cortina = document.createElement("div");
  cortina.className = "terceira-pessoa__transicao";
  cortina.setAttribute("aria-hidden", "true");
  pai?.append(raiz, cortina);
  const textoAbatido = raiz.querySelector(".terceira-pessoa__vida-abatido-texto");
  const TEXTO_RENASCER_PADRAO = textoAbatido.textContent;
  const escudo = raiz.querySelector(".terceira-pessoa__vida-barra--escudo");
  const vida = raiz.querySelector(".terceira-pessoa__vida-barra--vida");
  const vinheta = raiz.querySelector(".terceira-pessoa__vida-vinheta");
  const caixaSetas = raiz.querySelector(".terceira-pessoa__vida-setas");
  const abatido = raiz.querySelector(".terceira-pessoa__vida-abatido");
  const progresso = abatido.querySelector(".terceira-pessoa__vida-abatido-progresso");

  const setas = Array.from({ length: SETAS }, () => {
    const el = document.createElement("div");
    el.className = "terceira-pessoa__vida-seta";
    caixaSetas.append(el);
    return { el, x: 0, z: 0, tempo: 0, forca: 0, angulo: null, opacidade: -1 };
  });
  let proximaSeta = 0;
  let golpe = 0;
  /** Rastro: a parte da vida perdida some devagar atrás da barra. */
  let rastro = 1;
  const escrito = new Map();

  function escrever(chave, valor, aplicar) {
    if (escrito.get(chave) === valor) return;
    escrito.set(chave, valor);
    aplicar(valor);
  }

  /**
   * Golpe vindo de (x, z) no mundo; `forca` 0..1 escala a seta e o clarão.
   * Sem origem (explosão sem dono), só o clarão.
   */
  function registrarDano(origemX, origemZ, forca) {
    golpe = Math.min(1, golpe + 0.35 + forca * 0.5);
    if (origemX === null) return;
    // Uma seta por direção: golpe vindo de perto da mesma origem reaproveita a seta.
    let s = setas.find((q) => q.tempo > 0 && Math.hypot(q.x - origemX, q.z - origemZ) < 2);
    if (!s) {
      s = setas[proximaSeta];
      proximaSeta = (proximaSeta + 1) % SETAS;
    }
    s.x = origemX;
    s.z = origemZ;
    s.tempo = DURACAO_SETA;
    s.forca = Math.min(1, Math.max(s.forca, 0.4 + forca));
  }

  /**
   * @param {number} dt
   * @param {{ vida: ReturnType<typeof import("./vida-jogador.js").criarVidaJogador>, camera: import("three").Camera,
   *   posicao: { x: number, z: number }, ativo: boolean }} quadro
   */
  function atualizar(dt, { vida: estado, camera, posicao, ativo }) {
    escrever("ativo", ativo, (v) => (raiz.hidden = !v));
    if (!ativo) return;
    const fv = estado.fracaoVida;
    const fe = estado.fracaoEscudo;
    rastro = rastro > fv ? Math.max(fv, rastro - dt * 0.6) : fv;
    escrever("escudo", Math.round(fe * 200) / 200, (v) => {
      escudo.style.setProperty("--nivel", String(v));
      escudo.setAttribute("aria-valuenow", String(Math.round(v * 100)));
    });
    escrever("vida", Math.round(fv * 200) / 200, (v) => {
      vida.style.setProperty("--nivel", String(v));
      vida.setAttribute("aria-valuenow", String(Math.round(v * 100)));
    });
    escrever("rastro", Math.round(rastro * 200) / 200, (v) => vida.style.setProperty("--rastro", String(v)));
    escrever("semEscudo", fe <= 0, (v) => raiz.toggleAttribute("data-sem-escudo", v));
    escrever("critica", fv < VIDA_CRITICA && estado.vivo, (v) => raiz.toggleAttribute("data-critica", v));
    escrever("invulneravel", estado.invulneravel, (v) => raiz.toggleAttribute("data-invulneravel", v));

    golpe = Math.max(0, golpe - QUEDA_GOLPE * dt);
    const baixa = estado.vivo ? Math.max(0, (VIDA_CRITICA - fv) / VIDA_CRITICA) * 0.55 : 0.85;
    escrever("vinheta", Math.round(Math.max(golpe, baixa) * 50) / 50, (v) => vinheta.style.setProperty("--forca", String(v)));

    // Ângulo da origem em relação à frente da câmera, no plano do chão (horário a partir do topo).
    const e = camera.matrixWorld.elements;
    const fx = -e[8];
    const fz = -e[10];
    const n = Math.hypot(fx, fz) || 1;
    for (const s of setas) {
      if (s.tempo <= 0) {
        escrever(s, 0, () => (s.el.style.opacity = "0"));
        continue;
      }
      s.tempo -= dt;
      const dx = s.x - posicao.x;
      const dz = s.z - posicao.z;
      const frente = (dx * fx + dz * fz) / n;
      const lado = (dx * -fz + dz * fx) / n;
      const angulo = Math.round(Math.atan2(lado, frente) * 100) / 100;
      const opacidade = Math.round(Math.min(1, s.tempo / 0.5) * s.forca * 20) / 20;
      if (angulo !== s.angulo) {
        s.angulo = angulo;
        s.el.style.setProperty("--angulo", `${angulo}rad`);
      }
      if (opacidade !== s.opacidade) {
        s.opacidade = opacidade;
        s.el.style.opacity = String(opacidade);
      }
      escrito.delete(s);
    }

    escrever("abatido", !estado.vivo, (v) => (abatido.hidden = !v));
    if (!estado.vivo) {
      escrever("progresso", Math.round(estado.progressoAbatido * 100) / 100, (v) => progresso.style.setProperty("--progresso", String(v)));
    }
  }

  /** Some com setas e clarão (renascer, troca de mapa). */
  function limpar() {
    golpe = 0;
    rastro = 1;
    for (const s of setas) s.tempo = 0;
  }

  /** Escurece e clareia a tela (o renascer acontece com ela fechada). */
  function transicao() {
    cortina.removeAttribute("data-ativa");
    // Força o reflow para a animação recomeçar mesmo se ainda estiver rodando.
    void cortina.offsetWidth;
    cortina.setAttribute("data-ativa", "");
  }

  /** Texto da tela de abatido (cada mapa diz para onde volta); null volta ao padrão. */
  function definirTextoRenascer(texto) {
    textoAbatido.textContent = texto ?? TEXTO_RENASCER_PADRAO;
  }

  return {
    registrarDano,
    atualizar,
    limpar,
    transicao,
    definirTextoRenascer,
    liberar() {
      raiz.remove();
      cortina.remove();
    },
  };
}
