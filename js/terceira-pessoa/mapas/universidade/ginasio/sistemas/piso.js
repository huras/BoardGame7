import * as THREE from "three";
import { GLSL_REFLEXO_PLANAR, criarReflexoPlanar } from "../../comum/luz/reflexo-planar.js";
import { criarMaterialPbr } from "../../comum/materiais/materiais.js";
import { PISO } from "../layout/layout-ginasio.js";
import { QUADRA, QUADRAS_TREINO, lateralTres } from "../layout/quadra.js";

/** Assoalho envernizado com as linhas das quadras desenhadas analiticamente e reflexo planar. */

const f = (v) => v.toFixed(4);

/** Função GLSL com a distância às linhas de uma quadra. p = (ao longo, através). */
function glslQuadra(nome, q) {
  const A = q.comprimento / 2, L = q.largura / 2;
  const aro = A - q.aro, lt = lateralTres(q);
  const encontro = aro - Math.sqrt(q.tresPontos ** 2 - lt ** 2);
  const lance = A - q.garrafaoFundo;
  return /* glsl */ `
float ${nome}(vec2 p) {
  vec2 a = abs(p);
  float d = abs(sdRet(a, vec2(${f(A)}, ${f(L)})));
  d = min(d, sdSeg(a, vec2(0.0), vec2(0.0, ${f(L)})));
  d = min(d, abs(length(a) - ${f(q.circulo)}));
  d = min(d, abs(sdRet(a - vec2(${f((A + lance) / 2)}, 0.0), vec2(${f(q.garrafaoFundo / 2)}, ${f(q.garrafaoLargura / 2)}))));
  vec2 c = a - vec2(${f(lance)}, 0.0);
  if (c.x < 0.0) d = min(d, abs(length(c) - ${f(q.circulo)}));
  vec2 r = a - vec2(${f(aro)}, 0.0);
  d = min(d, sdSeg(a, vec2(${f(encontro)}, ${f(lt)}), vec2(${f(A)}, ${f(lt)})));
  if (a.x < ${f(encontro)}) d = min(d, abs(length(r) - ${f(q.tresPontos)}));
  if (r.x < 0.0) d = min(d, abs(length(r) - ${f(q.semicirculo)}));
  return d;
}
float ${nome}Garrafao(vec2 p) {
  return sdRet(abs(p) - vec2(${f((A + lance) / 2)}, 0.0), vec2(${f(q.garrafaoFundo / 2)}, ${f(q.garrafaoLargura / 2)}));
}`;
}

const T = QUADRAS_TREINO[0];

const PARS = /* glsl */ `
${GLSL_REFLEXO_PLANAR}
uniform vec3 uCorLinha, uCorTreino, uCorGarrafao, uCorEscape;
float sdRet(vec2 p, vec2 b) { vec2 d = abs(p) - b; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0); }
float sdSeg(vec2 p, vec2 a, vec2 b) { vec2 pa = p - a, ba = b - a; return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0)); }
${glslQuadra("quadra", QUADRA)}
${glslQuadra("treino", T)}
/* Cobertura de um traço com filtragem pela pegada do pixel, preservando energia ao longe. */
float traco(float d, float meia, float px) {
  float w = max(meia, px * 0.5);
  return (1.0 - smoothstep(w - px * 0.5, w + px * 0.5, d)) * (meia / w);
}
float pisoTinta;
`;

const COR = /* glsl */ `
{
  vec2 p = vec2(vUniLocal.z, vUniLocal.x);
  vec2 fw = fwidth(p);
  float px = max(max(fw.x, fw.y) * 0.75, 0.0005);
  float madeira = dot(diffuseColor.rgb, vec3(0.3333)) / 0.42;
  float fora = smoothstep(-px, px, sdRet(p, vec2(${f(QUADRA.comprimento / 2)}, ${f(QUADRA.largura / 2)})));
  diffuseColor.rgb *= mix(vec3(1.0), uCorEscape, fora);
  float gar = 1.0 - smoothstep(-px, px, quadraGarrafao(p));
  diffuseColor.rgb = mix(diffuseColor.rgb, uCorGarrafao * madeira, gar * 0.55);
  vec2 t = vec2(vUniLocal.x - (${f(T.centro[0])}), abs(vUniLocal.z) - ${f(Math.abs(T.centro[1]))});
  float lt = traco(treino(t), ${f(T.linha / 2)}, px) * 0.5;
  float lp = traco(quadra(p), ${f(QUADRA.linha / 2)}, px);
  diffuseColor.rgb = mix(diffuseColor.rgb, uCorTreino * mix(1.0, madeira, 0.4), lt);
  diffuseColor.rgb = mix(diffuseColor.rgb, uCorLinha * mix(1.0, madeira, 0.3), lp);
  pisoTinta = max(lt, lp);
  /* Oclusão de contato junto às paredes. */
  vec2 borda = vec2(${f(PISO.x)}, ${f(PISO.z)}) - abs(vUniLocal.xz);
  diffuseColor.rgb *= mix(0.6, 1.0, smoothstep(0.0, 1.2, min(borda.x, borda.y)));
}
`;

const LUZ = /* glsl */ `
if (uRefAjuste.x > 0.5) {
  vec3 nL = mat3(uUniParaLocal) * transformDirectionByInverseViewMatrix(geometryNormal, viewMatrix);
  float rug = mix(material.roughness, 0.22, pisoTinta);
  vec3 r = reflexoPlanar(vUniLocal, nL.xz * 0.025, rug);
  /* Verniz: reforça o reflexo além do dielétrico simples. */
  float nv = saturate(dot(geometryNormal, geometryViewDir));
  radiance = r * (1.5 + 2.5 * nv);
  reflectedLight.directSpecular *= 0.5;
}
`;

export function criarPisoGinasio({ grupo, recursos, mats, posicionamento, ocultar }) {
  const geo = new THREE.PlaneGeometry(PISO.x * 2, PISO.z * 2).rotateX(-Math.PI / 2);
  const pos = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i += 1) uv.setXY(i, pos.getZ(i) / 2.4, pos.getX(i) / 2.4);
  const mat = criarMaterialPbr(recursos, "assoalho", { vertexColors: false });
  const malha = new THREE.Mesh(geo, mat);
  malha.name = "ginasio:piso";
  malha.receiveShadow = true;
  grupo.add(malha);
  const paraMundo = new THREE.Matrix4().makeRotationY(posicionamento.giro).setPosition(...posicionamento.origem);
  const reflexo = criarReflexoPlanar({ malha, altura: posicionamento.origem[1], paraMundo, ocultar });
  mats.adicionar("piso", mat, {
    variacao: 0.07,
    extra: {
      chave: "piso-ginasio",
      pars: PARS,
      cor: COR,
      luz: LUZ,
      uniformes: {
        ...reflexo.uniformes,
        uCorLinha: { value: new THREE.Color(0xf6f2e8) },
        uCorTreino: { value: new THREE.Color(0x3d5f8f) },
        uCorGarrafao: { value: new THREE.Color(0x9a5a34) },
        uCorEscape: { value: new THREE.Color(0.86, 0.78, 0.72) },
      },
    },
  });
  return {
    malha,
    reflexo,
    liberar() {
      reflexo.liberar();
      geo.dispose();
    },
  };
}
