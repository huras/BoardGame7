import * as THREE from "three";
import { TAMANHO_TILE } from "../coordenadas.js";
import {
  subtrairTiles,
  unirTiles,
} from "../../util-perimetro-tiles.js";
import { criarCamadaTiles } from "./camadas-tiles.js";
import { criarPerimetro } from "./perimetro.js";
import { criarSelecaoCantos } from "./selecao-cantos.js";

/**
 * Overlays de alcance FE (fills instanced + perímetro + cantos L).
 * @param {THREE.Scene} cena
 */
export function criarDestaques(cena) {
  const grupo = new THREE.Group();
  grupo.name = "destaques";
  cena.add(grupo);

  const camadaMov = criarCamadaTiles(grupo, {
    nome: "mov-jogador",
    cor: 0x5eb8e8,
    opacidade: 0.3,
    modo: 0,
  });
  const camadaAtk = criarCamadaTiles(grupo, {
    nome: "atk-jogador",
    cor: 0xe87878,
    opacidade: 0.32,
    modo: 1,
  });
  const camadaPerigo = criarCamadaTiles(grupo, {
    nome: "perigo-inimigo",
    cor: 0xc42858,
    opacidade: 0.28,
    modo: 2,
  });
  const camadaSeparar = criarCamadaTiles(grupo, {
    nome: "separar",
    cor: 0x64f0c0,
    opacidade: 0.28,
    modo: 3,
  });

  const periJogador = criarPerimetro(grupo, {
    nome: "peri-jogador",
    cor: 0xff6a8a,
    opacidade: 0.85,
  });
  const periInimigo = criarPerimetro(grupo, {
    nome: "peri-inimigo",
    cor: 0xff3a6e,
    opacidade: 0.9,
  });

  const cantos = criarSelecaoCantos(grupo);

  /** @type {THREE.Mesh | null} */
  let circuloPe = null;

  const camadas = [
    camadaMov,
    camadaAtk,
    camadaPerigo,
    camadaSeparar,
    periJogador,
    periInimigo,
  ];

  /**
   * Monta pesos combinados para o perigo (max mov/atk).
   * @param {Set<string>} tiles
   * @param {Map<string, number> | null | undefined} pesoMov
   * @param {Map<string, number> | null | undefined} pesoAtk
   */
  function pesosPerigo(tiles, pesoMov, pesoAtk) {
    /** @type {Map<string, number>} */
    const out = new Map();
    for (const k of tiles) {
      const a = pesoMov?.get(k) || 0;
      const b = pesoAtk?.get(k) || 0;
      out.set(k, Math.max(1, a, b));
    }
    return out;
  }

  /**
   * API principal — um frame de overlays a partir da vista.
   * @param {object} vista
   * @param {(x:number,y:number)=>number} alturaEm
   * @param {number} agora
   * @param {{ x: number, y: number } | null} [tileSelecao]
   */
  function pintarVista(vista, alturaEm, agora, tileSelecao = null) {
    const t = agora * 0.001;
    for (const c of camadas) c.definirTempo?.(t);
    if (!vista?.idsDestaqueSeparar?.size) {
      camadaSeparar.ocultar();
    }

    const mov = vista?.tilesMovimento || null;
    const atk = vista?.tilesAtaque || null;
    const atkRim = subtrairTiles(atk, mov);

    camadaMov.atualizar(mov, alturaEm);
    camadaAtk.atualizar(atkRim, alturaEm);

    const uniaoJog = unirTiles(mov, atk);
    periJogador.atualizar(uniaoJog.size ? uniaoJog : null, alturaEm);

    // Perigo inimigo: união move∪ataque, sem tiles de movimento do jogador
    const movIni = vista?.tilesMovimentoInimigo || null;
    const atkIni = vista?.tilesAtaqueInimigo || null;
    let perigo = unirTiles(movIni, atkIni);
    if (mov?.size) {
      const limpo = new Set();
      for (const k of perigo) {
        if (!mov.has(k)) limpo.add(k);
      }
      perigo = limpo;
    }
    const pesos = pesosPerigo(
      perigo,
      vista?.pesoMovimentoInimigo,
      vista?.pesoAtaqueInimigo,
    );
    camadaPerigo.atualizar(perigo, alturaEm, pesos, String(pesos.size));
    const uniaoIni = unirTiles(movIni, atkIni);
    periInimigo.atualizar(uniaoIni.size ? uniaoIni : null, alturaEm);

    const pulso = 0.5 + Math.sin(agora * 0.008) * 0.5;
    if (tileSelecao) {
      cantos.atualizar(tileSelecao.x, tileSelecao.y, alturaEm, pulso);
    } else {
      cantos.ocultar();
    }
  }

  /**
   * Destaque verde sob membros do Separar (compat).
   * @param {Iterable<{x:number,y:number}> | Set | null | undefined} tiles
   * @param {number} _cor
   * @param {number} _op
   * @param {(x:number,y:number)=>number} alturaEm
   */
  function pintarTiles(tiles, _cor, _op, alturaEm) {
    if (!tiles) {
      camadaSeparar.ocultar();
      return;
    }
    const set =
      tiles instanceof Set
        ? tiles
        : new Set(
            [...tiles].map((t) =>
              typeof t === "string" ? t : `${t.x},${t.y}`,
            ),
          );
    camadaSeparar.atualizar(set, alturaEm);
  }

  function reset() {
    // Mantido por compat: caminho/círculo limpos abaixo; fills atualizam via assinatura
    if (circuloPe) circuloPe.visible = false;
    for (const c of [...grupo.children]) {
      if (c.name !== "path") continue;
      grupo.remove(c);
      c.geometry?.dispose?.();
      c.material?.dispose?.();
    }
  }

  /**
   * @param {Array<{x:number,y:number}> | null} caminho
   * @param {(x:number,y:number)=>number} alturaEm
   */
  function pintarCaminho(caminho, alturaEm) {
    if (!caminho?.length) return;
    const pts = [];
    for (const p of caminho) {
      if (p == null || !Number.isFinite(p.x) || !Number.isFinite(p.y)) continue;
      const h = alturaEm(p.x, p.y);
      pts.push(
        new THREE.Vector3(
          (p.x + 0.5) * TAMANHO_TILE,
          h + 0.05,
          (p.y + 0.5) * TAMANHO_TILE,
        ),
      );
    }
    if (pts.length < 2) return;
    const curve = new THREE.CatmullRomCurve3(pts);
    const tube = new THREE.Mesh(
      new THREE.TubeGeometry(curve, Math.max(4, pts.length * 4), 0.04, 5, false),
      new THREE.MeshBasicMaterial({
        color: 0xa8e0ff,
        transparent: true,
        opacity: 0.85,
      }),
    );
    tube.name = "path";
    tube.renderOrder = 2;
    grupo.add(tube);
  }

  /**
   * @param {number} x
   * @param {number} y
   * @param {number} cor
   * @param {number} opacidade
   * @param {(x:number,y:number)=>number} alturaEm
   * @param {number} [pulso]
   */
  function pintarCirculoPe(x, y, cor, opacidade, alturaEm, pulso = 0.5) {
    if (!circuloPe) {
      const geoCirculo = new THREE.CircleGeometry(TAMANHO_TILE * 0.28, 32);
      geoCirculo.rotateX(-Math.PI / 2);
      circuloPe = new THREE.Mesh(
        geoCirculo,
        new THREE.MeshBasicMaterial({
          color: cor,
          transparent: true,
          opacity: 0.45,
          depthWrite: false,
        }),
      );
      circuloPe.name = "circulo-pe";
      circuloPe.renderOrder = 1;
      grupo.add(circuloPe);
    }
    circuloPe.visible = true;
    circuloPe.material.color.setHex(cor);
    circuloPe.material.opacity = opacidade;
    const escala = 0.92 + pulso * 0.14;
    circuloPe.scale.set(escala, 1, escala);
    const h = alturaEm(x, y);
    circuloPe.position.set(
      (x + 0.5) * TAMANHO_TILE,
      h + 0.025,
      (y + 0.5) * TAMANHO_TILE,
    );
  }

  /**
   * Compila shaders dos overlays fora do clique do jogador (evita hitch/frame preto).
   * @param {THREE.WebGLRenderer} renderer
   * @param {THREE.Camera} camera
   */
  function aquecer(renderer, camera) {
    camadaMov.prepararAquecimento();
    camadaAtk.prepararAquecimento();
    camadaPerigo.prepararAquecimento();
    camadaSeparar.prepararAquecimento();
    periJogador.prepararAquecimento();
    periInimigo.prepararAquecimento();
    cantos.prepararAquecimento();
    try {
      renderer.compile(cena, camera);
    } catch {
      /* ignore — alguns drivers falham no compile offscreen */
    }
    camadaMov.ocultar();
    camadaAtk.ocultar();
    camadaPerigo.ocultar();
    camadaSeparar.ocultar();
    periJogador.ocultar();
    periInimigo.ocultar();
    cantos.ocultar();
  }

  function limpar() {
    reset();
    camadaMov.limpar();
    camadaAtk.limpar();
    camadaPerigo.limpar();
    camadaSeparar.limpar();
    periJogador.limpar();
    periInimigo.limpar();
    cantos.limpar();
    if (circuloPe) {
      grupo.remove(circuloPe);
      circuloPe.geometry?.dispose?.();
      circuloPe.material?.dispose?.();
      circuloPe = null;
    }
    cena.remove(grupo);
  }

  return {
    reset,
    pintarVista,
    pintarTiles,
    pintarCaminho,
    pintarCirculoPe,
    aquecer,
    limpar,
  };
}
