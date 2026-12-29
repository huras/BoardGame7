import * as THREE from "three";
import { criarTexturaRuido } from "../../../../menus/comum/texturas.js";
import * as T from "./texturas.js";

/**
 * Recursos compartilhados entre prédios: as texturas são geradas uma vez, sob demanda.
 * Cada prédio cria seus próprios materiais sobre elas, ligados à sua luz interna.
 */
const RECEITAS = {
  assoalho: { criar: T.criarTexturaAssoalho, metros: 2.4, normal: 0.5, variacao: 0.14 },
  lambri: { criar: T.criarTexturaLambri, metros: 2.4, normal: 0.8, variacao: 0.16 },
  concreto: { criar: T.criarTexturaConcreto, metros: 3, normal: 0.5, variacao: 0.12 },
  aco: { criar: T.criarTexturaAco, metros: 1.5, normal: 0.4, variacao: 0.08, metal: 0.15 },
  metal: { criar: T.criarTexturaMetal, metros: 1, normal: 0.3, variacao: 0.04, metal: 1 },
  estofado: { criar: T.criarTexturaEstofado, metros: 0.6, normal: 0.6, variacao: 0.08 },
  telha: { criar: T.criarTexturaTelha, metros: 2, normal: 0.6, variacao: 0.08, metal: 0.1 },
};

export function criarRecursosUniversidade({ qualidade = 1 } = {}) {
  const conjuntos = new Map();
  let ruido = null;
  return {
    conjunto(nome) {
      let c = conjuntos.get(nome);
      if (!c) {
        const r = RECEITAS[nome];
        c = qualidade < 1 ? r.criar(128) : r.criar();
        conjuntos.set(nome, c);
      }
      return c;
    },
    get ruido() {
      return (ruido ??= criarTexturaRuido(qualidade < 1 ? 64 : 256));
    },
    liberar() {
      for (const c of conjuntos.values()) for (const t of Object.values(c)) t.dispose();
      conjuntos.clear();
      ruido?.dispose();
      ruido = null;
    },
  };
}

/** Material PBR de uma receita, pronto para cor por vértice. */
export function criarMaterialPbr(recursos, nome, opcoes = {}) {
  const r = RECEITAS[nome];
  const c = recursos.conjunto(nome);
  const m = new THREE.MeshStandardMaterial({
    map: c.cor,
    normalMap: c.normal,
    normalScale: new THREE.Vector2(r.normal, r.normal),
    roughnessMap: c.dados,
    aoMap: c.dados,
    roughness: 1,
    metalness: r.metal ?? 0,
    vertexColors: true,
    ...opcoes,
  });
  m.name = nome;
  m.userData.metrosUv = r.metros;
  m.userData.variacao = r.variacao;
  return m;
}

/** Vidro: reflexo aditivo com Fresnel, sem escurecer o que está atrás. */
function criarVidro(luz) {
  const extra = {
    chave: "vidro",
    luz: /* glsl */ `
      float uniF = 0.06 + 0.94 * pow(1.0 - saturate(dot(geometryNormal, geometryViewDir)), 5.0);
      reflectedLight.indirectSpecular = radiance * (0.12 + uniF * 0.8);
      reflectedLight.directSpecular = min(reflectedLight.directSpecular, vec3(4.0));
      reflectedLight.directDiffuse = vec3(0.0);
      reflectedLight.indirectDiffuse = vec3(0.012, 0.016, 0.02);
    `,
  };
  const m = new THREE.MeshStandardMaterial({ color: 0x000000, roughness: 0.06, metalness: 0, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true });
  m.name = "vidro";
  m.userData.semSombra = true;
  m.userData.semReceber = true;
  return luz.aplicar(m, { variacao: 0, extra });
}

/** Conjunto de materiais de um prédio. */
export function criarMateriaisPredio(recursos, luz) {
  const m = {};
  for (const nome of Object.keys(RECEITAS)) {
    const mat = criarMaterialPbr(recursos, nome);
    m[nome] = luz.aplicar(mat, { variacao: mat.userData.variacao });
  }
  m.vidro = criarVidro(luz);
  /* Superfícies que emitem luz: a cor do vértice define o tom. */
  const brilho = new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(3, 3, 3) });
  brilho.name = "brilho";
  brilho.userData.semSombra = true;
  brilho.userData.semReceber = true;
  m.brilho = brilho;
  const fosco = new THREE.MeshStandardMaterial({ roughness: 0.6, vertexColors: true });
  fosco.name = "fosco";
  m.fosco = luz.aplicar(fosco, { variacao: 0 });

  return {
    m,
    /** Acrescenta um material próprio do prédio. */
    adicionar(nome, mat, opcoes) {
      mat.name = nome;
      m[nome] = opcoes === false ? mat : luz.aplicar(mat, opcoes);
      return mat;
    },
    liberar() {
      for (const mat of Object.values(m)) {
        mat.userData.texturaPropria?.dispose();
        mat.dispose();
      }
    },
  };
}
