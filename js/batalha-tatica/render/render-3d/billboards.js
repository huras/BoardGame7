import * as THREE from "three";
import { carregarTextura, carregarTexturaCinza } from "./materiais.js";
import { tileParaMundo } from "./coordenadas.js";
import { coresBarraHp } from "../cores-barra-hp.js";

/**
 * Pool de sprites para unidades, itens e props de cena.
 */
export function criarBillboards(cena) {
  const grupo = new THREE.Group();
  grupo.name = "billboards";
  cena.add(grupo);

  /** @type {Map<string, THREE.Sprite>} */
  const unidades = new Map();
  /** @type {Map<string, THREE.Sprite>} */
  const itens = new Map();
  /** @type {Map<string, THREE.Sprite>} */
  const props = new Map();
  /** @type {Map<string, THREE.Sprite>} */
  const barrasHp = new Map();
  /** Sombras elípticas no chão (unidade / item). */
  /** @type {Map<string, THREE.Mesh>} */
  const sombras = new Map();

  const geoSombra = new THREE.CircleGeometry(1, 28);

  const canvasHp = document.createElement("canvas");
  canvasHp.width = 64;
  canvasHp.height = 10;

  /**
   * Disco achatado sob a peça (evita z-fight com o terreno).
   * @param {string} chave
   */
  function garantirSombra(chave) {
    let mesh = sombras.get(chave);
    if (!mesh) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0x081018,
        transparent: true,
        opacity: 0.4,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      });
      mesh = new THREE.Mesh(geoSombra, mat);
      // YXZ: yaw no chão, depois deita o disco. -45° = eixo longo SW↔NE (iso).
      mesh.rotation.order = "YXZ";
      mesh.rotation.set(-Math.PI / 2, -Math.PI / 4, 0);
      mesh.renderOrder = 2;
      mesh.name = `sombra:${chave}`;
      grupo.add(mesh);
      sombras.set(chave, mesh);
    }
    return mesh;
  }

  /**
   * @param {string} chave
   * @param {number} tileX
   * @param {number} tileY
   * @param {number} alturaChao
   * @param {{ raioX?: number, raioZ?: number, alpha?: number, visivel?: boolean }} [op]
   */
  function atualizarSombra(chave, tileX, tileY, alturaChao, op = {}) {
    const mesh = garantirSombra(chave);
    const m = tileParaMundo(tileX, tileY, alturaChao);
    const raioX = op.raioX ?? 0.3;
    const raioZ = op.raioZ ?? 0.2;
    const alpha = op.alpha ?? 0.4;
    const visivel = op.visivel !== false && alpha > 0.02;
    mesh.position.set(m.x, m.y + 0.018, m.z);
    // Com YXZ + pitch -90°, scale.x/y ficam no chão (longo SW–NE / curto SE–NW)
    mesh.scale.set(raioX, raioZ, 1);
    mesh.material.opacity = Math.max(0, Math.min(0.55, alpha));
    mesh.visible = visivel;
  }

  /**
   * @param {string} chave
   */
  function removerSombra(chave) {
    const mesh = sombras.get(chave);
    if (!mesh) return;
    grupo.remove(mesh);
    mesh.material.dispose();
    sombras.delete(chave);
  }

  /**
   * @param {string} id
   * @param {string | null} url
   * @param {Map<string, THREE.Sprite>} mapa
   */
  function garantirSprite(id, url, mapa) {
    let sp = mapa.get(id);
    if (!sp) {
      const mat = new THREE.SpriteMaterial({
        transparent: true,
        depthWrite: false,
        depthTest: true,
        opacity: 1,
      });
      sp = new THREE.Sprite(mat);
      sp.center.set(0.5, 0);
      sp.name = id;
      // Acima de overlays de chão (destaques renderOrder ≤ 4)
      sp.renderOrder = mapa === unidades ? 10 : 8;
      grupo.add(sp);
      mapa.set(id, sp);
    }
    if (url) {
      carregarTextura(url).then((tex) => {
        if (!mapa.has(id)) return;
        if (sp.material.map !== tex) {
          sp.material.map = tex;
          sp.material.needsUpdate = true;
          const img = tex.image;
          if (img?.width && img?.height) {
            const aspect = img.width / img.height;
            sp.userData.aspect = aspect;
          }
        }
      });
    }
    return sp;
  }

  /**
   * @param {string} id
   * @param {number} tileX
   * @param {number} tileY
   * @param {number} alturaChao
   * @param {{ escala?: number, alpha?: number, offsetY?: number, rotacao?: number, sprite?: string | null, visivel?: boolean }} visu
   * @param {string} [spritePadrao]
   */
  /**
   * Espelha medirSprite do 2D: altura-alvo com teto de largura (~1 tile).
   * Fallen / joelhos são PNGs largos — sem o teto o billboard explode.
   */
  function medirBillboard(aspect, escala = 1) {
    const alturaAlvo = 1.15 * escala;
    const larguraMax = 0.92 * escala;
    let h = alturaAlvo;
    let w = h * Math.max(0.05, aspect || 0.7);
    if (w > larguraMax) {
      w = larguraMax;
      h = w / Math.max(0.05, aspect || 0.7);
    }
    return { w, h };
  }

  function atualizarUnidade(id, tileX, tileY, alturaChao, visu, spritePadrao) {
    const url = visu.sprite || spritePadrao || null;
    // Cria o sprite sem carregar mapa aqui — evita corrida colorido vs cinza
    const sp = garantirSprite(id, null, unidades);
    const querCinza = Boolean(visu.jaAgida);
    const flipX = Boolean(visu.flipX);
    // Inclui flip na chave: Sprite não espelha de forma confiável só com scale.x < 0.
    const chaveMapa = querCinza
      ? `${url || ""}|cinza|${flipX ? "fx" : "n"}`
      : `${url || ""}|${flipX ? "fx" : "n"}`;
    if (url && sp.userData.chaveMapa !== chaveMapa) {
      sp.userData.chaveMapa = chaveMapa;
      const carregador = querCinza ? carregarTexturaCinza : carregarTextura;
      carregador(url).then((tex) => {
        if (!unidades.has(id)) return;
        if (sp.userData.chaveMapa !== chaveMapa) return;
        if (tex) {
          // Clone ao espelhar — o cache compartilha a textura base.
          let map = tex;
          if (flipX) {
            map = tex.clone();
            map.wrapS = THREE.RepeatWrapping;
            map.repeat.x = -1;
            map.offset.x = 1;
            map.needsUpdate = true;
            const ant = sp.userData.mapEspelhado;
            if (ant && ant !== map) ant.dispose();
            sp.userData.mapEspelhado = map;
          } else if (sp.userData.mapEspelhado) {
            sp.userData.mapEspelhado.dispose();
            sp.userData.mapEspelhado = null;
          }
          sp.material.map = map;
          sp.material.needsUpdate = true;
          const img = tex.image;
          if (img?.width && img?.height) {
            sp.userData.aspect = img.width / img.height;
          }
        }
      });
    }
    const m = tileParaMundo(tileX, tileY, alturaChao);
    const escala = visu.escala ?? 1;
    const aspect = sp.userData.aspect || 0.7;
    const { w, h } = medirBillboard(aspect, escala);
    // Espelho já está na textura (repeat.x = -1); scale fica positivo.
    sp.scale.set(Math.abs(w), h, 1);
    const rot = visu.rotacao || 0;
    // Com rotação (cuspe do portal), pivô no centro da imagem — não nos pés.
    const pivoCentro = Math.abs(rot) > 0.001 || Boolean(visu.pivoCentro);
    if (pivoCentro) {
      sp.center.set(0.5, 0.5);
      sp.position.set(
        m.x,
        m.y + h * 0.5 + (visu.offsetY || 0) * 0.01,
        m.z,
      );
    } else {
      sp.center.set(0.5, 0);
      sp.position.set(m.x, m.y + (visu.offsetY || 0) * 0.01, m.z);
    }
    const alpha = visu.alpha ?? 1;
    sp.material.opacity = alpha;
    sp.material.rotation = rot;
    sp.visible = visu.visivel !== false && alpha > 0.01;
    sp.renderOrder = 10;
    sp.castShadow = false;
    const sombraVisivel = sp.visible && !pivoCentro;
    atualizarSombra(`u:${id}`, tileX, tileY, alturaChao, {
      raioX: 0.3 * escala,
      raioZ: 0.2 * escala,
      alpha: 0.42 * alpha,
      visivel: sombraVisivel,
    });
  }

  /**
   * @param {string} id
   * @param {number} hp
   * @param {number} hpMax
   * @param {number} tileX
   * @param {number} tileY
   * @param {number} alturaChao
   * @param {boolean} visivel
   */
  function atualizarBarraHp(id, hp, hpMax, tileX, tileY, alturaChao, visivel, equipe = "inimigo") {
    let sp = barrasHp.get(id);
    if (!sp) {
      const tex = new THREE.CanvasTexture(canvasHp);
      tex.colorSpace = THREE.SRGBColorSpace;
      const mat = new THREE.SpriteMaterial({
        map: tex,
        transparent: true,
        depthWrite: false,
      });
      sp = new THREE.Sprite(mat);
      sp.center.set(0.5, 0);
      sp.scale.set(0.7, 0.1, 1);
      sp.renderOrder = 11;
      grupo.add(sp);
      barrasHp.set(id, sp);
      sp.userData.tex = tex;
      sp.userData.canvas = document.createElement("canvas");
      sp.userData.canvas.width = 64;
      sp.userData.canvas.height = 10;
      tex.image = sp.userData.canvas;
    }
    const c = sp.userData.canvas;
    const ctx = c.getContext("2d");
    const pct = Math.max(0, Math.min(1, hp / Math.max(1, hpMax)));
    ctx.clearRect(0, 0, 64, 10);
    ctx.fillStyle = "rgba(0,0,0,0.55)";
    ctx.fillRect(0, 0, 64, 10);
    const fillW = Math.round(60 * pct);
    if (fillW > 0) {
      const cores = coresBarraHp(equipe, pct);
      const grad = ctx.createLinearGradient(2, 0, 2 + fillW, 0);
      grad.addColorStop(0, cores.de);
      grad.addColorStop(1, cores.para);
      ctx.fillStyle = grad;
      ctx.fillRect(2, 2, fillW, 6);
    }
    sp.userData.tex.needsUpdate = true;
    const m = tileParaMundo(tileX, tileY, alturaChao);
    // Nos pés (antes estava em +1.25 e cobria o rosto).
    sp.position.set(m.x, m.y + 0.04, m.z);
    sp.visible = visivel;
  }

  /**
   * @param {string} id
   * @param {string} url
   * @param {number} tileX
   * @param {number} tileY
   * @param {number} alturaChao
   * @param {{ escala?: number, alpha?: number, rotacao?: number, offsetY?: number }} visu
   */
  function atualizarItem(id, url, tileX, tileY, alturaChao, visu = {}) {
    const sp = garantirSprite(id, url, itens);
    const m = tileParaMundo(tileX, tileY, alturaChao);
    const escala = visu.escala ?? 0.85;
    const aspect = sp.userData.aspect || 0.55;
    // Plantas / ícones de chão: um pouco mais altos, pivô nos pés
    const h = (visu.altura ?? 0.78) * escala;
    const w = Math.min(h * aspect, 0.72 * escala);
    sp.center.set(0.5, 0);
    sp.scale.set(w, h, 1);
    sp.position.set(m.x, m.y + 0.02 + (visu.offsetY || 0) * 0.01, m.z);
    const alpha = visu.alpha ?? 1;
    sp.material.opacity = alpha;
    sp.material.rotation = visu.rotacao || 0;
    sp.visible = visu.visivel !== false && alpha > 0.01;
    sp.renderOrder = 8;
    atualizarSombra(`i:${id}`, tileX, tileY, alturaChao, {
      raioX: 0.24 * escala,
      raioZ: 0.16 * escala,
      alpha: 0.36 * alpha,
      visivel: sp.visible,
    });
  }

  /**
   * @param {string} id
   * @param {null | { sprite: string, x: number, y: number, escala?: number, alpha?: number, rotacao?: number, offsetY?: number }} estado
   * @param {(x:number,y:number)=>number} alturaEm
   */
  function definirProp(id, estado, alturaEm) {
    if (!estado) {
      const sp = props.get(id);
      if (sp) {
        grupo.remove(sp);
        sp.material.map = null;
        sp.material.dispose();
        props.delete(id);
      }
      return;
    }
    const sp = garantirSprite(id, estado.sprite, props);
    const hChao = alturaEm(estado.x, estado.y);
    const m = tileParaMundo(estado.x, estado.y, hChao);
    const escala = estado.escala ?? 1;
    const aspect = sp.userData.aspect || 0.5;
    const h = 0.75 * escala;
    sp.scale.set(h * aspect, h, 1);
    sp.position.set(
      m.x,
      m.y + 0.08 + (estado.offsetY || 0) * 0.01,
      m.z,
    );
    sp.material.opacity = estado.alpha ?? 1;
    sp.material.rotation = estado.rotacao || 0;
    sp.visible = (estado.alpha ?? 1) > 0.01;
  }

  function removerUnidade(id) {
    const sp = unidades.get(id);
    if (sp) {
      grupo.remove(sp);
      sp.material.dispose();
      unidades.delete(id);
    }
    const hp = barrasHp.get(id);
    if (hp) {
      grupo.remove(hp);
      hp.material.map?.dispose();
      hp.material.dispose();
      barrasHp.delete(id);
    }
    removerSombra(`u:${id}`);
  }

  function sincronizarPresenca(idsVivos) {
    for (const id of [...unidades.keys()]) {
      if (!idsVivos.has(id)) removerUnidade(id);
    }
    for (const id of [...itens.keys()]) {
      if (!idsVivos.has(`item:${id}`)) {
        const sp = itens.get(id);
        if (sp) {
          grupo.remove(sp);
          sp.material.dispose();
          itens.delete(id);
        }
        removerSombra(`i:${id}`);
      }
    }
  }

  function limpar() {
    for (const id of [...unidades.keys()]) removerUnidade(id);
    for (const [id, sp] of itens) {
      grupo.remove(sp);
      sp.material.dispose();
    }
    itens.clear();
    for (const [id, sp] of props) {
      grupo.remove(sp);
      sp.material.dispose();
    }
    props.clear();
    for (const chave of [...sombras.keys()]) removerSombra(chave);
  }

  return {
    atualizarUnidade,
    atualizarBarraHp,
    atualizarItem,
    definirProp,
    sincronizarPresenca,
    limpar,
    grupo,
  };
}
