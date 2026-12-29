import * as THREE from "three";
import {
  geometriaArvoreSelva, geometriaCipo, geometriaFolhaLarga, geometriaImpostor, geometriaMoita,
  geometriaPalmeira, geometriaSamambaia,
} from "../../ponte-selva/vegetacao/geometrias.js";
import { criarEspecie } from "../../ponte-selva/vegetacao/vegetacao.js";
import { foraDaArea } from "../layout/layout-vila.js";
import { criarArvoreMestra } from "./arvore-mestra.js";
import { geometriaTufo } from "./capim.js";
import { espalharVegetacaoVila, pendurarCiposVila } from "./espalhamento.js";

/** Vegetação da vila: árvore-mestra e espécies instanciadas com níveis de detalhe. */
export function criarVegetacaoVila({ grupo, fisica, recursos }) {
  const raiz = new THREE.Group();
  raiz.name = "vila-selva:vegetacao";
  grupo.add(raiz);
  const copas = new THREE.Group();
  copas.name = "copas";
  const chao = new THREE.Group();
  chao.name = "rasteira";
  const grama = new THREE.Group();
  grama.name = "capim";
  raiz.add(copas, chao, grama);

  const mestra = criarArvoreMestra({ grupo: raiz, fisica, recursos });
  const disposaveis = [];
  const colisores = [];
  const marcas = [...mestra.marcas];
  const { materiais: m, profundidades: prof } = recursos;
  const g = (geo) => { disposaveis.push(geo); return geo; };
  const folha = (geo, tipo, sombra = true) => ({ geo: g(geo), mat: m.folhas[tipo], prof: prof[tipo], sombra, recebe: true, folha: true });
  const casca = (geo, sombra = true) => ({ geo: g(geo), mat: m.casca, prof: prof.casca, sombra, recebe: true });
  const tingir = (cor, tom, parte) => {
    if (parte.capim) return cor.setRGB(1.5 + tom * 0.6, 1.15 + tom * 0.25, 1.1 + tom * 0.2);
    return parte.folha ? cor.setRGB(0.95 + tom * 0.35, 0.9 + ((tom * 5) % 1) * 0.2, 0.9 + tom * 0.25) : cor.setScalar(0.8 + tom * 0.35);
  };

  const d = espalharVegetacaoVila();
  const a0 = geometriaArvoreSelva({ semente: 131, altura: 16, largura: 5 });
  const a1 = geometriaArvoreSelva({ semente: 131, altura: 16, largura: 5, nivel: 1 });
  const b0 = geometriaArvoreSelva({ semente: 137, altura: 11, largura: 4 });
  const b1 = geometriaArvoreSelva({ semente: 137, altura: 11, largura: 4, nivel: 1 });
  const m1 = geometriaArvoreSelva({ semente: 139, altura: 18, largura: 5.5, nivel: 1 });
  const metade = d.arvores.filter((_, i) => i % 2 === 0);
  const outra = d.arvores.filter((_, i) => i % 2 === 1);
  const p0 = geometriaPalmeira({ semente: 141, altura: 9 });
  const p1 = geometriaPalmeira({ semente: 141, altura: 9, nivel: 1 });
  const c0 = geometriaCipo({ semente: 151, comprimento: 6 });
  const c1 = geometriaCipo({ semente: 151, comprimento: 6, nivel: 1 });
  const cipos = [...pendurarCiposVila(metade, a0.galhos), ...pendurarCiposVila(outra, b0.galhos, 101)];

  /* Capim cheio perto da câmera e só um terço dos tufos mais longe. */
  const ralo = d.capim.filter((_, i) => i % 3 === 0);

  const especies = [
    criarEspecie(copas, "arvores", metade, [
      { ate: 50, partes: [casca(a0.tronco), folha(a0.folhas, "copa")] },
      { ate: 300, partes: [casca(a1.tronco, false), { ...folha(a1.folhas, "densa", false), recebe: false }] },
    ], disposaveis, tingir),
    criarEspecie(copas, "arvores-baixas", outra, [
      { ate: 50, partes: [casca(b0.tronco), folha(b0.folhas, "copa")] },
      { ate: 300, partes: [casca(b1.tronco, false), { ...folha(b1.folhas, "densa", false), recebe: false }] },
    ], disposaveis, tingir),
    criarEspecie(copas, "mata", d.medias, [
      { ate: 160, partes: [casca(m1.tronco, false), folha(m1.folhas, "densa", false)] },
      { ate: 400, partes: [{ ...folha(geometriaImpostor({ altura: 18, largura: 7 }), "impostor", false), recebe: false }] },
    ], disposaveis, tingir, 40),
    criarEspecie(copas, "palmeiras", d.palmeiras, [
      { ate: 40, partes: [casca(p0.tronco), folha(p0.folhas, "palmeira")] },
      { ate: 200, partes: [casca(p1.tronco, false), folha(p1.folhas, "palmeira", false)] },
    ], disposaveis, tingir),
    criarEspecie(copas, "cipos", cipos, [
      { ate: 30, partes: [casca(c0.caule, false), folha(c0.folhas, "larga", false)] },
      { ate: 100, partes: [casca(c1.caule, false), folha(c1.folhas, "larga", false)] },
    ], disposaveis, tingir),
    criarEspecie(chao, "folhas-largas", d.largas, [
      { ate: 24, partes: [folha(geometriaFolhaLarga({ semente: 161 }), "larga")] },
      { ate: 70, partes: [folha(geometriaFolhaLarga({ semente: 161, nivel: 1 }), "larga", false)] },
    ], disposaveis, tingir, 16),
    criarEspecie(chao, "samambaias", d.samambaias, [
      { ate: 22, partes: [folha(geometriaSamambaia({ semente: 163 }), "samambaia", false)] },
      { ate: 60, partes: [folha(geometriaSamambaia({ semente: 163, nivel: 1 }), "samambaia", false)] },
    ], disposaveis, tingir, 16),
    criarEspecie(chao, "moitas", d.moitas, [
      { ate: 35, partes: [folha(geometriaMoita({ semente: 165, raio: 1.6 }), "copa")] },
      { ate: 200, partes: [folha(geometriaMoita({ semente: 165, raio: 1.6, nivel: 1 }), "densa", false)] },
    ], disposaveis, tingir),
    criarEspecie(grama, "capim", d.capim, [
      { ate: 14, partes: [{ ...folha(geometriaTufo({ semente: 171 }), "larga", false), capim: true }] },
    ], disposaveis, tingir, 10),
    criarEspecie(grama, "capim-ralo", ralo, [
      { ate: 14, partes: [] },
      { ate: 34, partes: [{ ...folha(geometriaTufo({ semente: 173, laminas: 8, raio: 0.4 }), "larga", false), capim: true }] },
    ], disposaveis, tingir, 10),
    criarEspecie(copas, "mata-distante", d.distantes, [
      { ate: 700, partes: [{ ...folha(geometriaImpostor({}), "impostor", false), recebe: false }] },
    ], disposaveis, tingir, 120),
  ];

  for (const [lista, raio] of [[d.arvores, 0.45], [d.palmeiras, 0.2]]) {
    for (const a of lista) {
      if (foraDaArea(a.x, a.z) > 0) continue;
      const r = raio * a.escala;
      const c = { x: a.x, y: a.y + 2, z: a.z };
      const h = { x: r, y: 2.5, z: r };
      colisores.push(fisica.adicionarCaixa(c, h));
      marcas.push({ c, h, giro: 0 });
    }
  }

  const ultimo = new THREE.Vector3(Infinity, 0, 0);
  return {
    grupo: raiz,
    marcas,
    copas: [copas, mestra.copa],
    contagem: Object.fromEntries(Object.entries(d).map(([k, v]) => [k, v.length])),
    semCapim() {
      grama.visible = false;
      return () => { grama.visible = true; };
    },
    atualizar(olho) {
      if (olho.distanceToSquared(ultimo) < 1) return;
      ultimo.copy(olho);
      for (const e of especies) e.atualizar(olho);
    },
    liberar() {
      mestra.liberar();
      for (const c of colisores) fisica.removerColisor(c);
      for (const x of disposaveis) x.dispose();
      raiz.removeFromParent();
    },
  };
}
