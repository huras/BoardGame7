import * as THREE from "three";
import { CAMADA, PARAMS_RELOGIO } from "./params.js";
import { distanciaXZ, clampar } from "./utilitarios.js";
import { criarMalhaPeca, CATALOGO } from "./catalogo-pecas.js";

/**
 * Snap magnético, ghost e validação de folga/diâmetro.
 */
export function criarMotorEncaixe({ cena, materiais, params = PARAMS_RELOGIO }) {
  /** @type {Map<string, { def: object, mesh: THREE.Group, pecas: THREE.Object3D[] }>} */
  const eixos = new Map();
  let fantasma = null;
  let fantasmaDefId = null;
  let pulse = 0;

  function limparEixos() {
    for (const e of eixos.values()) {
      cena.grupoPlaca.remove(e.mesh);
    }
    eixos.clear();
    limparFantasma();
  }

  /**
   * @param {import('./niveis.js').DefEixo[]} defs
   */
  function montarEixos(defs) {
    limparEixos();
    for (const def of defs) {
      const grupo = new THREE.Group();
      grupo.position.set(def.x, def.y, def.z);
      grupo.name = def.id;

      const haste = new THREE.Mesh(
        new THREE.CylinderGeometry(def.diametro * 0.42, def.diametro * 0.42, def.altura, 16),
        materiais.aco
      );
      haste.position.y = def.altura / 2;
      haste.castShadow = true;
      haste.receiveShadow = true;
      grupo.add(haste);

      const base = new THREE.Mesh(
        new THREE.CylinderGeometry(def.diametro * 0.7, def.diametro * 0.85, 0.03, 16),
        materiais.lataoEscuro
      );
      base.position.y = 0.015;
      base.receiveShadow = true;
      grupo.add(base);

      const anel = new THREE.Mesh(
        new THREE.TorusGeometry(def.diametro * 0.55, 0.008, 8, 24),
        materiais.destaque
      );
      anel.rotation.x = Math.PI / 2;
      anel.position.y = def.altura * 0.55;
      anel.layers.set(CAMADA.destaque);
      anel.visible = false;
      anel.name = "anelDestaque";
      grupo.add(anel);

      cena.grupoPlaca.add(grupo);
      eixos.set(def.id, { def, mesh: grupo, pecas: [] });
    }
  }

  function limparFantasma() {
    if (!fantasma) return;
    cena.grupoFantasma.remove(fantasma);
    fantasma = null;
    fantasmaDefId = null;
  }

  /**
   * @param {string} defId
   * @param {boolean} ok
   */
  function garantirFantasma(defId, ok) {
    if (fantasma && fantasmaDefId === defId) {
      const mat = ok ? materiais.fantasma : materiais.fantasmaRuim;
      fantasma.traverse((o) => {
        if (o.isMesh) o.material = mat;
      });
      return fantasma;
    }
    limparFantasma();
    const def = CATALOGO[defId];
    if (!def) return null;
    fantasma = criarMalhaPeca(def, materiais);
    fantasma.userData.arrastavel = false;
    fantasma.traverse((o) => {
      o.layers.set(CAMADA.fantasma);
      if (o.isMesh) {
        o.castShadow = false;
        o.material = ok ? materiais.fantasma : materiais.fantasmaRuim;
      }
    });
    fantasmaDefId = defId;
    cena.grupoFantasma.add(fantasma);
    return fantasma;
  }

  /**
   * @param {THREE.Object3D} peca
   * @param {THREE.Vector3} posMundo
   */
  function avaliarSnap(peca, posMundo) {
    const def = peca.userData.def;
    let melhor = null;
    let melhorDist = params.distanciaSnap;

    for (const { def: eixoDef, mesh } of eixos.values()) {
      const dist = distanciaXZ(posMundo.x, posMundo.z, mesh.position.x, mesh.position.z);
      if (dist > melhorDist) continue;

      const aceita = eixoDef.aceita.includes(def.id);
      const folga = Math.abs(eixoDef.diametro * 0.5 - def.furo);
      const folgaOk =
        folga >= params.folgaMin * 0.25 && folga <= params.folgaMax * 1.6;
      const ok = aceita && folgaOk;

      const alturaSnap =
        mesh.position.y +
        (peca.userData.ehPonteiroHora || peca.userData.ehPonteiroMinuto
          ? eixoDef.altura * 0.85
          : eixoDef.altura * 0.35);

      melhor = {
        eixoId: eixoDef.id,
        ok,
        aceita,
        folga,
        dist,
        posicao: new THREE.Vector3(mesh.position.x, alturaSnap, mesh.position.z),
        precisao: clampar(1 - dist / params.distanciaSnap, 0, 1) *
          (folgaOk ? clampar(1 - folga / params.folgaMax, 0.2, 1) : 0.15),
      };
      melhorDist = dist;
    }

    return melhor;
  }

  /**
   * @param {THREE.Object3D} peca
   * @param {THREE.Vector3} posMundo
   */
  function atualizarGhost(peca, posMundo) {
    const snap = avaliarSnap(peca, posMundo);
    for (const { mesh } of eixos.values()) {
      const anel = mesh.getObjectByName("anelDestaque");
      if (anel) anel.visible = false;
    }

    if (!snap) {
      limparFantasma();
      return null;
    }

    const g = garantirFantasma(peca.userData.defId, snap.ok);
    if (g) {
      g.position.copy(snap.posicao);
      g.rotation.y = peca.rotation.y;
    }

    const eixo = eixos.get(snap.eixoId);
    const anel = eixo?.mesh.getObjectByName("anelDestaque");
    if (anel) {
      anel.visible = true;
      anel.material = snap.ok ? materiais.destaque : materiais.fantasmaRuim;
    }

    return snap;
  }

  /**
   * @param {THREE.Object3D} peca
   * @param {object} snap
   */
  function encaixar(peca, snap) {
    if (!snap?.ok) return false;

    // remove de outro eixo se houver
    if (peca.userData.eixoId) {
      removerDoEixo(peca);
    }

    const eixo = eixos.get(snap.eixoId);
    if (!eixo) return false;

    // ponteiros empilham; engrenagens: até 2 por eixo (trem composto)
    const ocupantes = eixo.pecas.filter(
      (p) =>
        !p.userData.ehPonteiroHora &&
        !p.userData.ehPonteiroMinuto &&
        p !== peca
    );
    const ehPonteiro =
      peca.userData.ehPonteiroHora || peca.userData.ehPonteiroMinuto;
    if (!ehPonteiro && ocupantes.length >= 2) {
      const removida = ocupantes[0];
      desencaixarParaBandeja(
        removida,
        new THREE.Vector3(removida.position.x, 0.55, 1.15)
      );
    }

    cena.grupoBandeja.remove(peca);
    cena.grupoPecas.add(peca);

    const empilhadas = eixo.pecas.filter(
      (p) =>
        p !== peca &&
        !p.userData.ehPonteiroHora &&
        !p.userData.ehPonteiroMinuto
    );
    const pos = snap.posicao.clone();
    if (!ehPonteiro) {
      pos.y = eixo.mesh.position.y + eixo.def.altura * 0.28 + empilhadas.length * 0.07;
    } else {
      const extra = peca.userData.ehPonteiroMinuto ? 0.04 : 0;
      pos.y = eixo.mesh.position.y + eixo.def.altura * 0.82 + extra;
    }
    peca.position.copy(pos);
    peca.userData.encaixada = true;
    peca.userData.eixoId = snap.eixoId;
    if (!eixo.pecas.includes(peca)) eixo.pecas.push(peca);

    limparFantasma();
    for (const { mesh } of eixos.values()) {
      const anel = mesh.getObjectByName("anelDestaque");
      if (anel) anel.visible = false;
    }
    return true;
  }

  function removerDoEixo(peca) {
    const id = peca.userData.eixoId;
    if (!id) return;
    const eixo = eixos.get(id);
    if (eixo) {
      eixo.pecas = eixo.pecas.filter((p) => p !== peca);
    }
    peca.userData.encaixada = false;
    peca.userData.eixoId = null;
  }

  /**
   * @param {THREE.Object3D} peca
   * @param {THREE.Vector3} posBandeja
   */
  function desencaixarParaBandeja(peca, posBandeja) {
    removerDoEixo(peca);
    cena.grupoPecas.remove(peca);
    cena.grupoBandeja.add(peca);
    if (posBandeja) peca.position.copy(posBandeja);
    peca.userData.omega = 0;
  }

  function listarPecasEncaixadas() {
    const lista = [];
    for (const e of eixos.values()) {
      for (const p of e.pecas) lista.push(p);
    }
    return lista;
  }

  function obterEixos() {
    return eixos;
  }

  function atualizarPulse(dt) {
    pulse += dt * 3.2;
    for (const { mesh } of eixos.values()) {
      const anel = mesh.getObjectByName("anelDestaque");
      if (!anel?.visible) continue;
      const s = 1 + Math.sin(pulse) * 0.06;
      anel.scale.set(s, s, s);
    }
  }

  return {
    montarEixos,
    limparEixos,
    avaliarSnap,
    atualizarGhost,
    encaixar,
    removerDoEixo,
    desencaixarParaBandeja,
    limparFantasma,
    listarPecasEncaixadas,
    obterEixos,
    atualizarPulse,
  };
}
