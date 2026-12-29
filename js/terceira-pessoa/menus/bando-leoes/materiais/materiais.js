import * as THREE from "three";
import { criarTexturaRuido } from "../../comum/texturas.js";
import { criarTexturaAcacia, criarTexturaCapim, criarTexturaSolo } from "../../comum/texturas-savana.js";
import { CORPOS } from "../layout/layout-bando.js";
import { criarMaterialProprio, criarProfundidadePropria } from "./material-proprio.js";
import { PALETA } from "./paleta.js";

const cor = (c) => ({ value: new THREE.Color(c) });

/** Corpos dos leões como cápsulas no chão, para o capim se abrir e o solo escurecer. */
const GLSL_CORPOS = /* glsl */ `
  uniform vec4 uCorpos[${CORPOS.length}];
  uniform float uRaios[${CORPOS.length}];
  // xy = direção para fora, z = distância à borda do corpo mais próximo
  vec3 corpoProximo(vec2 p) {
    vec3 melhor = vec3(0.0, 0.0, 1e3);
    for (int i = 0; i < ${CORPOS.length}; i++) {
      vec2 a = uCorpos[i].xy, ab = uCorpos[i].zw - a;
      vec2 q = a + ab * clamp(dot(p - a, ab) / dot(ab, ab), 0.0, 1.0);
      vec2 d = p - q;
      float l = length(d);
      float borda = l - uRaios[i];
      if (borda < melhor.z) melhor = vec3(d / max(l, 1e-3), borda);
    }
    return melhor;
  }
`;

// aCapim = altura relativa (0..1) e fase. O deslocamento é calculado no mundo e devolvido ao espaço da instância.
const CABECA_CAPIM = /* glsl */ `
  ${GLSL_CORPOS}
  attribute vec2 aCapim;
  uniform float uFlexao;
  varying float vAlturaC;
`;
const VENTO_CAPIM = /* glsl */ `
  vAlturaC = aCapim.x;
  mat4 inst = modelMatrix * instanceMatrix;
  vec3 pw = (inst * vec4(transformed, 1.0)).xyz;
  float alt = length(inst[1].xyz);
  float k = aCapim.x * aCapim.x * alt * uFlexao;
  float g = rajada(pw.xz);
  float fase = aCapim.y * 6.2831 + pw.x * 2.0 + pw.z;
  vec3 desl = vec3(-(0.05 + 0.16 * g) + sin(uTempo * 2.1 + fase) * 0.03, -0.03 * g, sin(uTempo * 1.6 + fase * 1.3) * 0.04) * k;
  vec3 cp = corpoProximo(pw.xz);
  float abre = 1.0 - smoothstep(-0.05, 0.3, cp.z);
  desl.xz += cp.xy * abre * aCapim.x * alt * 0.6;
  desl.y -= abre * aCapim.x * alt * 0.25;
  mat3 mi = mat3(inst);
  vec3 esc2 = vec3(dot(mi[0], mi[0]), dot(mi[1], mi[1]), dot(mi[2], mi[2]));
  transformed += (transpose(mi) * desl) / esc2;
`;

export function criarMateriais(atmosfera, qualidade, luz) {
  const lista = [];
  const g = (x) => (lista.push(x), x);
  const texturas = {
    ruido: g(criarTexturaRuido(256)),
    solo: criarTexturaSolo(qualidade.textura),
    capim: g(criarTexturaCapim(256)),
    folha: g(criarTexturaAcacia(256)),
  };
  g(texturas.solo.dados);
  g(texturas.solo.normal);

  const corpos = {
    uCorpos: { value: CORPOS.map((c) => new THREE.Vector4(c.ax, c.az, c.bx, c.bz)) },
    uRaios: { value: CORPOS.map((c) => c.raio) },
  };
  const tons = { uBase: cor(PALETA.capimBase), uMeio: cor(PALETA.capimMeio), uPonta: cor(PALETA.capimPonta), tRuido: { value: texturas.ruido } };

  const LUZ_CAPIM = /* glsl */ `
    float ao = mix(0.35, 1.0, smoothstep(0.0, 0.8, vAlturaC));
    #ifndef USE_SHADOWMAP
      sombra = mix(0.5, 1.0, vAlturaC);
    #endif
    float contra = clamp(dot(-V, uDirSol) * 0.5 + 0.5, 0.0, 1.0);
    vec3 amb = mix(uAmbChao, uAmbCeu, 0.6) + uCorPreench * 0.55;
    float direto = 0.55 + 0.45 * max(dot(N, uDirSol), 0.0);
    vec3 trans = alb * vec3(1.1, 0.95, 0.75) * uCorSol * (0.15 + contra * 0.8) * smoothstep(0.2, 1.0, vAlturaC);
    saida = alb * (amb * ao + uCorSol * direto * 0.45 * sombra * ao) + trans * mix(0.15, 1.0, sombra);
  `;
  const TOM_CAPIM = /* glsl */ `
    vec3 alb = mix(uBase, uMeio, smoothstep(0.0, 0.5, vAlturaC));
    alb = mix(alb, uPonta, smoothstep(0.45, 1.0, vAlturaC)) * diffuseColor.rgb;
    alb *= 0.6 + texture2D(tRuido, vMundo.xz * vec2(0.07, 0.25)).r * 0.8;
  `;

  function capim(chave, flexao, mapa = null) {
    const u = { ...luz, ...corpos, ...tons, uFlexao: { value: flexao } };
    return g(criarMaterialProprio(atmosfera, {
      chave,
      uniformes: u,
      vertexColors: true,
      side: THREE.DoubleSide,
      map: mapa,
      alphaTest: mapa ? 0.35 : 0,
      alphaToCoverage: !!mapa && qualidade.amostras > 0,
      verticeCabeca: CABECA_CAPIM,
      vertice: VENTO_CAPIM,
      fragmentoCabeca: "uniform vec3 uBase, uMeio, uPonta, uCorPreench; uniform sampler2D tRuido; varying float vAlturaC;",
      cor: TOM_CAPIM,
      luz: LUZ_CAPIM,
    }));
  }

  const solo = g(criarMaterialProprio(atmosfera, {
    chave: "solo",
    uniformes: { ...luz, ...corpos, ...tons, uSolo: cor(PALETA.solo), tSolo: { value: texturas.solo.dados } },
    fragmentoCabeca: `${GLSL_CORPOS} uniform vec3 uSolo, uBase, uMeio, uPonta, uCorPreench; uniform sampler2D tSolo, tRuido;`,
    cor: /* glsl */ `
      float dS = length(vMundo - cameraPosition);
      vec4 mancha = texture2D(tRuido, vMundo.xz * 0.05);
      float grao = texture2D(tSolo, vMundo.xz * 0.6).r;
      // Ao longe o chão assume a cor do capim, com estrias verticais.
      float estria = texture2D(tRuido, vec2(vMundo.x * 0.9, vMundo.z * 0.05)).b;
      float faixa = texture2D(tRuido, vMundo.xz * vec2(0.03, 0.12)).g;
      vec3 perto = mix(uSolo, uBase, 1.0 - smoothstep(2.5, 4.5, dS)) * (0.5 + grao);
      vec3 longe = mix(uBase * 1.2, uPonta * 0.8, clamp(mancha.r * 0.6 + faixa * 0.5 - 0.1 + (estria - 0.5) * 0.8, 0.0, 1.0));
      float k = smoothstep(8.0, 22.0, dS);
      vec3 alb = mix(perto, longe, k);
      float contato = mix(0.35, 1.0, smoothstep(-0.1, 0.5, corpoProximo(vMundo.xz).z));
    `,
    luz: /* glsl */ `
      vec3 amb = mix(uAmbChao, uAmbCeu, 0.6) + uCorPreench * 0.5;
      saida = alb * (amb + uCorSol * mix(max(dot(N, uDirSol), 0.0), 0.6, k) * sombra) * contato;
    `,
  }));

  const arbusto = g(criarMaterialProprio(atmosfera, {
    chave: "arbusto",
    uniformes: { ...luz, uArbusto: cor(PALETA.arbusto) },
    map: texturas.folha,
    alphaTest: 0.4,
    vertexColors: true,
    side: THREE.DoubleSide,
    fragmentoCabeca: "uniform vec3 uArbusto, uCorPreench;",
    luz: "saida = uArbusto * diffuseColor.rgb * (uAmbCeu * 1.2 + uCorSol * (0.3 + 0.7 * max(dot(N, uDirSol), 0.0)));",
  }));

  return {
    texturas,
    solo,
    arbusto,
    laminas: capim("capim-laminas", 1),
    hastes: capim("capim-hastes", 0.6),
    cartoes: capim("capim-cartoes", 0.8, texturas.capim),
    profLaminas: g(criarProfundidadePropria(atmosfera, {
      chave: "capim",
      uniformes: { ...corpos, uFlexao: { value: 1 } },
      verticeCabeca: CABECA_CAPIM,
      vertice: VENTO_CAPIM,
    })),
    liberar() {
      for (const x of lista) x.dispose();
    },
  };
}
