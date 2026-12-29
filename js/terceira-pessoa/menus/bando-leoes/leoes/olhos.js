import * as THREE from "three";
import { criarMaterialProprio } from "../materiais/material-proprio.js";
import { PELAGEM } from "../materiais/paleta.js";
import { ROSTO } from "./escultura/anatomia.js";
import { GLSL_LUZ_PELO } from "./pelagem/sombreamento.js";

/** Globo ocular com íris âmbar procedural e córnea úmida. */
export function criarMaterialOlho(atmosfera, luz) {
  return criarMaterialProprio(atmosfera, {
    chave: "olho",
    uniformes: luz,
    verticeCabeca: "varying vec3 vOlho;",
    vertice: "vOlho = normalize(position);",
    fragmentoCabeca: `${GLSL_LUZ_PELO} varying vec3 vOlho;`,
    cor: /* glsl */ `
      vec3 o = normalize(vOlho);
      float r = length(o.xy) / 0.86;
      float ang = atan(o.y, o.x);
      float fibras = 0.5 + 0.25 * sin(ang * 37.0 + r * 9.0) + 0.25 * sin(ang * 61.0 - r * 14.0);
      vec3 iris = mix(vec3(0.55, 0.42, 0.2), vec3(0.32, 0.22, 0.1), smoothstep(0.35, 0.9, r));
      iris *= 0.8 + fibras * 0.4;
      iris = mix(iris, vec3(0.06, 0.04, 0.025), smoothstep(0.85, 1.05, r));
      float pupila = 1.0 - smoothstep(0.3, 0.35, r);
      vec3 alb = mix(iris, vec3(0.004), pupila);
      // Sombra da pálpebra superior
      float palpebra = mix(1.0, 0.35, smoothstep(0.1, 0.4, o.y));
    `,
    luz: /* glsl */ `
      float preench = clamp(dot(N, uDirPreench) * 0.5 + 0.6, 0.0, 1.0);
      saida = alb * (uCorPreench * preench * 1.3 + ambiente(N) + uCorSol * max(dot(N, uDirSol), 0.0) * sombra) * palpebra;
      // Cáustica no lado oposto da íris
      saida += alb * uCorPreench * (1.0 - smoothstep(-0.6, 0.0, o.y)) * 0.6;
      vec3 R = reflect(-V, N);
      float fres = 0.04 + 0.96 * pow(clamp(1.0 - dot(N, V), 0.0, 1.0), 5.0);
      vec3 ceu = mix(uAmbChao * 0.5, uAmbCeu * 2.2, smoothstep(-0.1, 0.5, R.y));
      saida += ceu * (fres + 0.06) * palpebra;
      vec3 brilhoDir = normalize(vec3(-0.35, 0.45, 1.0));
      saida += vec3(1.0, 0.95, 0.85) * smoothstep(0.985, 0.995, dot(R, brilhoDir)) * 2.5;
      saida += uCorSol * pow(max(dot(R, uDirSol), 0.0), 200.0) * 4.0 * sombra;
    `,
  });
}

export function criarMaterialPalpebra(atmosfera, luz) {
  return criarMaterialProprio(atmosfera, {
    chave: "palpebra",
    uniformes: luz,
    vertexColors: true,
    side: THREE.DoubleSide,
    fragmentoCabeca: GLSL_LUZ_PELO,
    luz: "saida = luzPelo(diffuseColor.rgb, N, V, sombra, 0.8, 0.2);",
  });
}

/**
 * Moldura amendoada em volta do globo, no espaço do olho (raio unitário, olhando +Z).
 * `lado` espelha a inclinação.
 */
function geometriaMoldura(lado) {
  const seg = 48, aneis = 8;
  const pos = [], cor = [], idx = [];
  const escuro = new THREE.Color(PELAGEM.marca), pelo = new THREE.Color(PELAGEM.pelo).multiplyScalar(0.8), claro = new THREE.Color(PELAGEM.peloClaro).multiplyScalar(0.85);
  const c = new THREE.Color();
  const ax = ROSTO.aberturaOlho[0] / ROSTO.raioOlho, ay = ROSTO.aberturaOlho[1] / ROSTO.raioOlho;
  for (let j = 0; j <= aneis; j += 1) {
    const t = j / aneis;
    for (let i = 0; i <= seg; i += 1) {
      const a = (i / seg) * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      // Amêndoa com a pálpebra de cima mais reta
      const forma = Math.sign(sa) * Math.pow(Math.abs(sa), sa > 0 ? 1.1 : 1.3);
      const ex0 = ca * ax, ey0 = forma * ay * (sa > 0 ? 0.72 : 0.95);
      const ex = THREE.MathUtils.lerp(ex0, ca * 1.5, t), ey = THREE.MathUtils.lerp(ey0, sa * 1.2, t);
      const rr = Math.hypot(ex0, ey0);
      const z0 = Math.sqrt(Math.max(0.05, 1.0 - rr * rr)) + 0.01;
      const z = THREE.MathUtils.lerp(z0, -0.3, Math.pow(t, 2.2)) + Math.sin(Math.min(1, t * 1.3) * Math.PI) * 0.14;
      pos.push(ex * lado, ey, z);
      c.copy(escuro).lerp(sa > 0 ? pelo : claro, THREE.MathUtils.smoothstep(t, sa > 0 ? 0.2 : 0.1, sa > 0 ? 0.5 : 0.3));
      cor.push(c.r, c.g, c.b);
    }
  }
  for (let j = 0; j < aneis; j += 1)
    for (let i = 0; i < seg; i += 1) {
      const a = j * (seg + 1) + i, b = a + seg + 1;
      if (lado > 0) idx.push(a, b, a + 1, a + 1, b, b + 1);
      else idx.push(a, a + 1, b, a + 1, b + 1, b);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(cor, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Calota da pálpebra superior; em repouso fica recolhida acima da abertura. */
function geometriaPalpebra() {
  const g = new THREE.SphereGeometry(1.07, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.5);
  g.rotateX(-1.05);
  const p = g.attributes.position;
  const cor = [];
  const escuro = new THREE.Color(PELAGEM.marca), pelo = new THREE.Color(PELAGEM.pelo);
  const eixo = new THREE.Vector3(0, 1, 0).applyAxisAngle(new THREE.Vector3(1, 0, 0), -1.05);
  const v = new THREE.Vector3(), c = new THREE.Color();
  for (let i = 0; i < p.count; i += 1) {
    c.copy(escuro).lerp(pelo, THREE.MathUtils.smoothstep(v.fromBufferAttribute(p, i).normalize().dot(eixo), 0.05, 0.25));
    cor.push(c.r, c.g, c.b);
  }
  g.setAttribute("color", new THREE.Float32BufferAttribute(cor, 3));
  return g;
}

export function criarGeometriasOlho() {
  return { globo: new THREE.SphereGeometry(1, 32, 20), molduras: [geometriaMoldura(1), geometriaMoldura(-1)], palpebra: geometriaPalpebra() };
}

export function montarOlhos({ ossos, escala, geos, matOlho, matPalpebra }) {
  const r = ROSTO.raioOlho * escala;
  [1, -1].forEach((lado, i) => {
    const S = lado > 0 ? "E" : "D";
    const ossoP = ossos[`palpebra${S}`];
    const grupo = new THREE.Group();
    grupo.position.copy(ossoP.userData.repouso);
    grupo.rotation.set(0, ROSTO.giroOlho * lado, ROSTO.inclinacaoOlho * lado, "YXZ");
    grupo.scale.setScalar(r);
    const globo = new THREE.Mesh(geos.globo, matOlho);
    // O olhar converge levemente para a frente.
    globo.rotation.set(0.02, -ROSTO.giroOlho * 0.6 * lado, 0);
    grupo.add(globo, new THREE.Mesh(geos.molduras[i], matPalpebra));
    grupo.position.sub(ossos.cabeca.userData.repouso);
    ossos.cabeca.add(grupo);
    const palpebra = new THREE.Mesh(geos.palpebra, matPalpebra);
    palpebra.scale.setScalar(r);
    palpebra.rotation.y = ROSTO.giroOlho * lado;
    ossoP.add(palpebra);
  });
}
