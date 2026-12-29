import * as THREE from "three";
import { obterEscalaTempo } from "../../tempo-escala.js";
import { tileParaMundo } from "./coordenadas.js";

/**
 * Números de dano / flash / XP flutuantes.
 */
export function criarEfeitos3d(cena) {
  /** @type {object[]} */
  let efeitos = [];
  const grupo = new THREE.Group();
  grupo.name = "efeitos";
  cena.add(grupo);

  function adicionar(efeito) {
    efeitos.push({
      ...efeito,
      nascido: performance.now(),
      decorrido: 0,
      ultimoTick: performance.now(),
    });
  }

  function limpar() {
    efeitos = [];
    while (grupo.children.length) {
      const c = grupo.children.pop();
      c.material?.map?.dispose?.();
      c.material?.dispose?.();
      c.geometry?.dispose?.();
    }
  }

  function textoSprite(texto, cor) {
    const fonte = "bold 36px Nunito Sans, sans-serif";
    const padX = 24;
    const medir = document.createElement("canvas").getContext("2d");
    medir.font = fonte;
    const textoW = Math.ceil(medir.measureText(String(texto)).width);
    const c = document.createElement("canvas");
    c.width = Math.max(64, textoW + padX * 2);
    c.height = 64;
    const ctx = c.getContext("2d");
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.font = fonte;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.strokeStyle = "rgba(0,0,0,0.75)";
    ctx.lineWidth = 6;
    const cx = c.width / 2;
    const cy = c.height / 2;
    ctx.strokeText(String(texto), cx, cy);
    ctx.fillStyle = cor;
    ctx.fillText(String(texto), cx, cy);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({
      map: tex,
      transparent: true,
      depthWrite: false,
    });
    const sp = new THREE.Sprite(mat);
    // Altura fixa no mundo; largura proporcional ao canvas (não corta mais).
    const mundoH = 0.55;
    const mundoW = mundoH * (c.width / c.height);
    sp.scale.set(mundoW, mundoH, 1);
    return sp;
  }

  /**
   * @param {number} agora
   * @param {(x:number,y:number)=>number} alturaEm
   */
  function tick(agora, alturaEm) {
    const vivos = [];
    // limpa meshes órfãos
    for (const c of [...grupo.children]) {
      if (!c.userData.efeitoId) continue;
    }
    for (const ef of efeitos) {
      ef.decorrido =
        (ef.decorrido || 0) +
        (agora - (ef.ultimoTick || agora)) * obterEscalaTempo();
      ef.ultimoTick = agora;
      const idade = ef.decorrido;
      const dur = ef.duracao || 700;
      if (idade > dur) {
        if (ef._mesh) {
          grupo.remove(ef._mesh);
          ef._mesh.material?.map?.dispose?.();
          ef._mesh.material?.dispose?.();
          ef._mesh = null;
        }
        continue;
      }
      const t = idade / dur;
      const x = ef.x ?? 0;
      const y = ef.y ?? 0;
      const h = alturaEm(x, y);
      const m = tileParaMundo(x, y, h);

      if (
        ef.tipo === "dano" ||
        ef.tipo === "texto" ||
        ef.tipo === "xp" ||
        ef.tipo === "numero"
      ) {
        if (!ef._mesh) {
          const cor = ef.cor || (ef.tipo === "xp" ? "#a8e0ff" : "#ffe8e8");
          ef._mesh = textoSprite(String(ef.texto ?? ef.valor ?? ""), cor);
          ef._mesh.userData.efeitoId = true;
          grupo.add(ef._mesh);
        }
        ef._mesh.position.set(m.x, m.y + 0.9 + t * 0.8, m.z);
        ef._mesh.material.opacity = 1 - t * t;
      } else if (ef.tipo === "flash" || ef.tipo === "anel") {
        if (!ef._mesh) {
          const corHex =
            typeof ef.cor === "string" && ef.cor.startsWith("#")
              ? parseInt(ef.cor.slice(1, 7), 16)
              : 0xffffff;
          ef._mesh = new THREE.Mesh(
            new THREE.RingGeometry(0.15, 0.5, 20),
            new THREE.MeshBasicMaterial({
              color: corHex,
              transparent: true,
              opacity: 0.55,
              depthWrite: false,
              side: THREE.DoubleSide,
            }),
          );
          ef._mesh.rotation.x = -Math.PI / 2;
          grupo.add(ef._mesh);
        }
        ef._mesh.position.set(m.x, h + 0.08, m.z);
        ef._mesh.material.opacity = (1 - t) * 0.55;
        ef._mesh.scale.setScalar(0.8 + t * 1.4);
      }
      vivos.push(ef);
    }
    efeitos = vivos;
  }

  return { adicionar, limpar, tick };
}
