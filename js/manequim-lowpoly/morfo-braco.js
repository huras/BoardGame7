import * as THREE from "three";
import { anelY, criarSorteio, malhaDeAneis, suavizarGeometria } from "./geometria.js";

const ANGULO_DOBRA = THREE.MathUtils.degToRad(38);

/** Fração 0..1 de `t` dentro da janela [a, b]. */
export function trecho(t, [a, b]) {
  return THREE.MathUtils.clamp((t - a) / (b - a), 0, 1);
}

/** Saída com leve passada do ponto, como peça mecânica travando. */
export function saidaComTrava(x) {
  const c = 1.9;
  const u = x - 1;
  return 1 + (c + 1) * u * u * u + c * u * u;
}

/**
 * Mola amortecida com subpassos fixos (coice de boca, giro de tambor).
 * @param {{ rigidez: number, amortecimento: number }} config
 */
export function criarMola({ rigidez, amortecimento }) {
  let x = 0;
  let v = 0;
  let alvo = 0;
  return {
    /** Soma velocidade (impulso). */
    chutar(impulso) {
      v += impulso;
    },
    definirAlvo(valor) {
      alvo = valor;
    },
    atualizar(dt) {
      const passos = Math.max(1, Math.ceil(dt / (1 / 240)));
      const h = dt / passos;
      for (let i = 0; i < passos; i += 1) {
        v += (-rigidez * (x - alvo) - amortecimento * v) * h;
        x += v * h;
      }
      return x;
    },
    get valor() {
      return x;
    },
    zerar(valor = 0) {
      x = valor;
      v = 0;
      alvo = valor;
    },
  };
}

/**
 * Base comum das formas do braço: grupo preso ao antebraço (que aponta para −Y),
 * fábrica de cascas por anéis e registro do que precisa ser liberado.
 * @param {THREE.Object3D} antebraco
 * @param {string} nome
 * @param {number} semente
 */
export function criarBaseMorfo(antebraco, nome, semente) {
  const disposaveis = [];
  const sorteio = criarSorteio(semente);
  const raiz = new THREE.Group();
  raiz.name = nome;
  raiz.visible = false;
  antebraco.add(raiz);

  /**
   * Casca de revolução a partir de pares [y, raio].
   * @param {Array<[number, number]>} aneis
   * @param {{ tampas?: boolean, lados?: number, expoente?: number }} [opcoes]
   */
  function deAneis(aneis, { tampas = true, lados = 18, expoente = 2 } = {}) {
    const bruta = malhaDeAneis(
      aneis.map(([y, r]) => anelY({ y, rx: r, zf: r }, lados, expoente)),
      { cor: new THREE.Color(1, 1, 1), sorteio, variacao: 0, tampas },
    );
    const lisa = suavizarGeometria(bruta, ANGULO_DOBRA);
    bruta.dispose();
    disposaveis.push(lisa);
    return lisa;
  }

  function malha(geo, material, pai, sombra = true) {
    const m = new THREE.Mesh(geo, material);
    m.castShadow = sombra;
    m.receiveShadow = sombra;
    pai.add(m);
    return m;
  }

  /** Registra geometria/material criado à parte e devolve o próprio objeto. */
  function guardar(recurso) {
    disposaveis.push(recurso);
    return recurso;
  }

  /** Material de brilho próprio da forma (faixas, núcleos), com cor e intensidade dinâmicas. */
  function materialBrilho(corBase = 0x0a1418, rugosidade = 0.4) {
    return guardar(new THREE.MeshStandardMaterial({
      color: corBase,
      emissive: 0xffffff,
      emissiveIntensity: 0,
      roughness: rugosidade,
      toneMapped: false,
    }));
  }

  /**
   * Segmento telescópico: grupo que desliza de dentro da luva durante a janela do progresso.
   * @param {THREE.Object3D} pai
   * @param {number} recolhido quanto sobe para dentro com a forma guardada
   * @param {[number, number]} janela
   */
  function segmento(pai, recolhido, janela) {
    const grupo = new THREE.Group();
    pai.add(grupo);
    return {
      grupo,
      aplicar(progresso) {
        grupo.position.y = recolhido * (1 - saidaComTrava(trecho(progresso, janela)));
      },
    };
  }

  return { raiz, disposaveis, deAneis, malha, guardar, materialBrilho, segmento };
}
