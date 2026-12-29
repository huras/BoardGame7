/** Quanto da tela a área ocupa ao enquadrar. */
const OCUPACAO = 0.82;
const ZOOM = { minimo: 0.8, maximo: 8, aproximar: 1.8 };
/** px por metro a partir dos quais o zoom não aproxima mais. */
const ESCALA_TETO = 60;
const RAPIDEZ = 12;

const limitar = (v, a, b) => (v < a ? a : v > b ? b : v);

/** Metros redondos da régua de escala que cabem em `px`. */
export function reguaDeEscala(escala, px = 120) {
  const maximo = px / escala;
  const base = 10 ** Math.floor(Math.log10(maximo));
  const metros = [5, 2, 1].map((k) => k * base).find((v) => v <= maximo) ?? base;
  return { metros, px: metros * escala };
}

/**
 * Câmera do mapa aberto, com o norte para cima: pan e zoom suavizados, zoom no ponto do cursor
 * e limites. Coordenadas de tela em px CSS.
 */
export function criarVistaMapa() {
  const atual = { x: 0, z: 0, escala: 1 };
  const alvo = { x: 0, z: 0, escala: 1 };
  const ancora = { ativa: false, px: 0, py: 0, x: 0, z: 0 };
  let largura = 1;
  let altura = 1;
  let limites = { x0: -50, x1: 50, z0: -50, z1: 50 };
  let area = limites;
  let base = 1;

  const escalaMin = () => base * ZOOM.minimo;
  const escalaMax = () => Math.max(base * ZOOM.aproximar, Math.min(base * ZOOM.maximo, ESCALA_TETO));

  function medirBase() {
    base = Math.min(largura / Math.max(1, area.x1 - area.x0), altura / Math.max(1, area.z1 - area.z0)) * OCUPACAO;
  }

  function conter(v) {
    v.escala = limitar(v.escala, escalaMin(), escalaMax());
    v.x = limitar(v.x, limites.x0, limites.x1);
    v.z = limitar(v.z, limites.z0, limites.z1);
  }

  function apontar(x, z, escala, imediato = false) {
    ancora.ativa = false;
    alvo.x = x;
    alvo.z = z;
    alvo.escala = escala;
    conter(alvo);
    if (imediato) Object.assign(atual, alvo);
  }

  function paraMundo(px, py, saida, v = atual) {
    saida.x = v.x + (px - largura / 2) / v.escala;
    saida.z = v.z + (py - altura / 2) / v.escala;
    return saida;
  }

  function paraTela(x, z, saida, v = atual) {
    saida.x = largura / 2 + (x - v.x) * v.escala;
    saida.y = altura / 2 + (z - v.z) * v.escala;
    return saida;
  }

  return {
    atual,
    alvo,
    paraMundo,
    paraTela,
    get largura() {
      return largura;
    },
    get altura() {
      return altura;
    },
    /** Fração 0..1 do zoom atual. */
    get nivel() {
      return limitar(Math.log(atual.escala / escalaMin()) / Math.log(escalaMax() / escalaMin()), 0, 1);
    },
    redimensionar(l, a) {
      const relativo = alvo.escala / base;
      largura = Math.max(1, l);
      altura = Math.max(1, a);
      medirBase();
      apontar(alvo.x, alvo.z, base * relativo, true);
    },
    /** `total`: onde a vista pode andar · `enquadrar`: o que o zoom padrão mostra. */
    abrir(total, enquadrar, foco, imediato = false) {
      limites = total;
      area = enquadrar;
      medirBase();
      const cx = (area.x0 + area.x1) / 2;
      const cz = (area.z0 + area.z1) / 2;
      const esticada = Math.max(area.x1 - area.x0, area.z1 - area.z0) / Math.max(1, Math.min(area.x1 - area.x0, area.z1 - area.z0));
      if (esticada > 3) {
        const lado = Math.min(area.x1 - area.x0, area.z1 - area.z0);
        apontar(foco.x, foco.z, Math.min(escalaMax(), (Math.min(largura, altura) / lado) * 0.45), imediato);
      } else apontar(cx, cz, base, imediato);
    },
    enquadrarTudo() {
      apontar((area.x0 + area.x1) / 2, (area.z0 + area.z1) / 2, base);
    },
    centrarEm(x, z) {
      apontar(x, z, Math.max(alvo.escala, Math.min(escalaMax(), base * ZOOM.aproximar)));
    },
    arrastar(dx, dy) {
      ancora.ativa = false;
      atual.x -= dx / atual.escala;
      atual.z -= dy / atual.escala;
      alvo.x -= dx / atual.escala;
      alvo.z -= dy / atual.escala;
      conter(alvo);
      atual.x = limitar(atual.x, limites.x0, limites.x1);
      atual.z = limitar(atual.z, limites.z0, limites.z1);
    },
    /** Aproxima (`fator` > 1) ou afasta mantendo parado o ponto sob (px, py). */
    ampliar(fator, px = largura / 2, py = altura / 2) {
      const nova = limitar(alvo.escala * fator, escalaMin(), escalaMax());
      if (nova === alvo.escala) return;
      if (!ancora.ativa || ancora.px !== px || ancora.py !== py) {
        paraMundo(px, py, ancora);
        ancora.px = px;
        ancora.py = py;
        ancora.ativa = true;
      }
      alvo.escala = nova;
      alvo.x = ancora.x - (px - largura / 2) / nova;
      alvo.z = ancora.z - (py - altura / 2) / nova;
      conter(alvo);
    },
    /** @returns {boolean} se a vista ainda se mexe */
    atualizar(dt) {
      const k = 1 - Math.exp(-RAPIDEZ * dt);
      atual.escala *= (alvo.escala / atual.escala) ** k;
      if (ancora.ativa) {
        atual.x = limitar(ancora.x - (ancora.px - largura / 2) / atual.escala, limites.x0, limites.x1);
        atual.z = limitar(ancora.z - (ancora.py - altura / 2) / atual.escala, limites.z0, limites.z1);
      } else {
        atual.x += (alvo.x - atual.x) * k;
        atual.z += (alvo.z - atual.z) * k;
      }
      const parada =
        Math.abs(alvo.escala - atual.escala) < alvo.escala * 1e-3 &&
        Math.hypot(alvo.x - atual.x, alvo.z - atual.z) * atual.escala < 0.1;
      if (parada) {
        Object.assign(atual, alvo);
        ancora.ativa = false;
      }
      return !parada;
    },
  };
}
