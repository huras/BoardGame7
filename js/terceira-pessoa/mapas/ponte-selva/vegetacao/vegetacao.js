import * as THREE from "three";
import { foraDaArea } from "../layout/layout-ponte.js";
import { espalharVegetacao, pendurarCipos } from "./espalhamento.js";
import {
  geometriaArvoreSelva, geometriaCapim, geometriaCipo, geometriaFolhaLarga, geometriaImpostor, geometriaMoita,
  geometriaPalmeira, geometriaSamambaia,
} from "./geometrias.js";

const CELULA = 24;

/**
 * Espécie instanciada dividida em células. Cada célula mostra o nível de detalhe da sua distância.
 * `niveis`: [{ ate, partes: [{ geo, mat, prof, sombra }] }]
 */
export function criarEspecie(raiz, nome, itens, niveis, disposaveis, tingir, celula = CELULA) {
  const celulas = new Map();
  for (const it of itens) {
    const chave = `${Math.floor(it.x / celula)},${Math.floor(it.z / celula)}`;
    if (!celulas.has(chave)) celulas.set(chave, []);
    celulas.get(chave).push(it);
  }
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const p = new THREE.Vector3();
  const e = new THREE.Vector3();
  const cima = new THREE.Vector3(0, 1, 0);
  const cor = new THREE.Color();
  const lista = [];
  for (const grupo of celulas.values()) {
    const centro = new THREE.Vector3();
    for (const it of grupo) centro.add(p.set(it.x, it.y, it.z));
    centro.divideScalar(grupo.length);
    const malhas = niveis.map((nivel) => nivel.partes.map((parte) => {
      const inst = new THREE.InstancedMesh(parte.geo, parte.mat, grupo.length);
      grupo.forEach((it, i) => {
        q.setFromAxisAngle(cima, it.giro);
        inst.setMatrixAt(i, m.compose(p.set(it.x, it.y, it.z), q, e.setScalar(it.escala)));
        inst.setColorAt(i, tingir(cor, it.tom, parte));
      });
      inst.name = nome;
      inst.castShadow = !!parte.sombra;
      inst.receiveShadow = !!parte.recebe;
      if (parte.prof) inst.customDepthMaterial = parte.prof;
      inst.computeBoundingSphere();
      inst.visible = false;
      inst.matrixAutoUpdate = false;
      raiz.add(inst);
      disposaveis.push(inst);
      return inst;
    }));
    lista.push({ centro, malhas, atual: -2 });
  }
  return {
    atualizar(olho) {
      for (const c of lista) {
        const d = Math.max(0, Math.hypot(c.centro.x - olho.x, c.centro.z - olho.z) - celula * 0.5);
        const n = niveis.findIndex((nv) => d < nv.ate);
        if (n === c.atual) continue;
        if (c.atual >= 0) for (const o of c.malhas[c.atual]) o.visible = false;
        if (n >= 0) for (const o of c.malhas[n]) o.visible = true;
        c.atual = n;
      }
    },
  };
}

/** Vegetação instanciada da selva com níveis de detalhe. */
export function criarVegetacao({ grupo, fisica, recursos }) {
  const raiz = new THREE.Group();
  raiz.name = "ponte-selva:vegetacao";
  grupo.add(raiz);
  const disposaveis = [];
  const colisores = [];
  const { materiais: m, profundidades: prof } = recursos;
  const g = (geo) => { disposaveis.push(geo); return geo; };
  const folha = (geo, tipo, sombra = true) => ({ geo: g(geo), mat: m.folhas[tipo], prof: prof[tipo], sombra, recebe: sombra, folha: true });
  const casca = (geo, sombra = true) => ({ geo: g(geo), mat: m.casca, prof: prof.casca, sombra, recebe: true });

  const d = espalharVegetacao();
  const tingir = (cor, tom, parte) => (parte.folha ? cor.setRGB(0.8 + tom * 0.4, 0.85 + ((tom * 7) % 1) * 0.3, 0.75 + tom * 0.3) : cor.setScalar(0.8 + tom * 0.35));

  const arv0 = geometriaArvoreSelva({ semente: 11, nivel: 0 });
  const arv1 = geometriaArvoreSelva({ semente: 11, nivel: 1 });
  const pal0 = geometriaPalmeira({ semente: 21, nivel: 0 });
  const pal1 = geometriaPalmeira({ semente: 21, nivel: 1 });
  const cip0 = geometriaCipo({ semente: 31, nivel: 0 });
  const cip1 = geometriaCipo({ semente: 31, nivel: 1 });
  d.cipos.push(...pendurarCipos(d.arvores, arv0.galhos));

  const especies = [
    criarEspecie(raiz, "arvores", d.arvores, [
      { ate: 45, partes: [casca(arv0.tronco), folha(arv0.folhas, "copa")] },
      { ate: 260, partes: [casca(arv1.tronco, false), folha(arv1.folhas, "densa", false)] },
    ], disposaveis, tingir),
    criarEspecie(raiz, "palmeiras", d.palmeiras, [
      { ate: 35, partes: [casca(pal0.tronco), folha(pal0.folhas, "palmeira")] },
      { ate: 180, partes: [casca(pal1.tronco, false), folha(pal1.folhas, "palmeira", false)] },
    ], disposaveis, tingir),
    criarEspecie(raiz, "samambaias", d.samambaias, [
      { ate: 22, partes: [folha(geometriaSamambaia({ semente: 41 }), "samambaia")] },
      { ate: 60, partes: [folha(geometriaSamambaia({ semente: 41, nivel: 1 }), "samambaia", false)] },
    ], disposaveis, tingir),
    criarEspecie(raiz, "folhas-largas", d.largas, [
      { ate: 22, partes: [folha(geometriaFolhaLarga({ semente: 51 }), "larga")] },
      { ate: 60, partes: [folha(geometriaFolhaLarga({ semente: 51, nivel: 1 }), "larga", false)] },
    ], disposaveis, tingir),
    criarEspecie(raiz, "cipos", d.cipos, [
      { ate: 28, partes: [casca(cip0.caule, false), folha(cip0.folhas, "larga", false)] },
      { ate: 110, partes: [casca(cip1.caule, false), folha(cip1.folhas, "larga", false)] },
    ], disposaveis, tingir),
    criarEspecie(raiz, "moitas", d.moitas, [
      { ate: 35, partes: [folha(geometriaMoita({ semente: 61 }), "copa")] },
      { ate: 240, partes: [folha(geometriaMoita({ semente: 61, nivel: 1 }), "densa", false)] },
    ], disposaveis, tingir),
    criarEspecie(raiz, "capim", d.capim, [
      { ate: 20, partes: [{ ...folha(geometriaCapim({ semente: 71 }), "larga", false), recebe: true }] },
    ], disposaveis, tingir),
    criarEspecie(raiz, "mata-distante", d.distantes, [
      { ate: 600, partes: [folha(geometriaImpostor({}), "impostor", false)] },
    ], disposaveis, tingir, 120),
  ];

  for (const [lista, raio] of [[d.arvores, 0.45], [d.palmeiras, 0.2]]) {
    for (const a of lista) {
      if (foraDaArea(a.x, a.z) > 0) continue;
      const r = raio * a.escala;
      colisores.push(fisica.adicionarCaixa({ x: a.x, y: a.y + 2, z: a.z }, { x: r, y: 2.5, z: r }));
    }
  }

  const ultimo = new THREE.Vector3(Infinity, 0, 0);
  return {
    grupo: raiz,
    contagem: Object.fromEntries(Object.entries(d).map(([k, v]) => [k, v.length])),
    atualizar(olho) {
      if (olho.distanceToSquared(ultimo) < 1) return;
      ultimo.copy(olho);
      for (const e of especies) e.atualizar(olho);
    },
    liberar() {
      for (const c of colisores) fisica.removerColisor(c);
      for (const x of disposaveis) x.dispose();
      raiz.removeFromParent();
    },
  };
}
