import * as THREE from "three";
import { criarTexturaChao } from "./chao.js";
import { PALETA } from "./paleta.js";
import {
  criarTexturaAgua,
  criarTexturaCasca,
  criarTexturaCopa,
  criarTexturaFolhagemFina,
  criarTexturaFolhas,
  criarTexturaImpostor,
  criarTexturaRocha,
  criarTexturaRuido,
} from "./texturas.js";

const TRIPLANAR = /* glsl */ `
  uniform sampler2D tDados, tNormal;
  uniform float uEscalaTri;
  vec4 triplanar(sampler2D t, vec3 p, vec3 w) {
    return texture2D(t, p.zy) * w.x + texture2D(t, p.xz) * w.y + texture2D(t, p.xy) * w.z;
  }
`;

function materialTriplanar(atmosfera, superficie, { chave, cor, escala, forca = 1, extraCor = "", nevoa = 1 }) {
  return atmosfera.aplicar(new THREE.MeshStandardMaterial({ color: cor, roughness: 0.9, metalness: 0, vertexColors: true }), {
    chave,
    nevoa,
    uniformes: {
      tDados: { value: superficie.dados },
      tNormal: { value: superficie.normal },
      uEscalaTri: { value: escala },
    },
    verticeCabeca: "varying vec3 vNormalMundo;",
    vertice: "vNormalMundo = normalize(mat3(modelMatrix) * objectNormal);",
    fragmentoCabeca: `${TRIPLANAR}\nvarying vec3 vNormalMundo;`,
    cor: /* glsl */ `
      vec3 nW = normalize(vNormalMundo);
      vec3 wTri = pow(abs(nW), vec3(4.0));
      wTri /= dot(wTri, vec3(1.0));
      vec3 pTri = vMundo / uEscalaTri;
      vec4 dados = triplanar(tDados, pTri, wTri);
      vec4 macro = triplanar(tDados, pTri * 0.23 + 0.5, wTri);
      diffuseColor.rgb *= dados.r * (0.7 + macro.r * 0.6);
      ${extraCor}`,
    rugosidade: "roughnessFactor = clamp(dados.g, 0.4, 1.0);",
    normal: /* glsl */ `
      vec3 tx = texture2D(tNormal, pTri.zy).xyz * 2.0 - 1.0;
      vec3 ty = texture2D(tNormal, pTri.xz).xyz * 2.0 - 1.0;
      vec3 tz = texture2D(tNormal, pTri.xy).xyz * 2.0 - 1.0;
      vec3 desvio = vec3(0.0, tx.y, tx.x) * wTri.x + vec3(ty.x, 0.0, ty.y) * wTri.y + vec3(tz.x, tz.y, 0.0) * wTri.z;
      vec3 nFinal = normalize(nW + desvio * ${forca.toFixed(2)});
      normal = normalize((viewMatrix * vec4(nFinal, 0.0)).xyz);`,
    luz: /* glsl */ `
      // Contraluz quente nas bordas voltadas ao sol.
      vec3 vDir = normalize(vMundo - cameraPosition);
      float borda = pow(1.0 - max(dot(nFinal, -vDir), 0.0), 3.0);
      float contra = max(dot(vDir, uDirSol), 0.0);
      reflectedLight.directDiffuse += uCorSol * diffuseColor.rgb * borda * (0.1 + contra * 1.6);`,
  });
}

/** Biblioteca de texturas e materiais compartilhados da cena. */
export function criarMateriais(atmosfera, qualidade) {
  const lado = qualidade.textura;
  const texturas = {
    ruido: criarTexturaRuido(256),
    rocha: criarTexturaRocha(lado),
    casca: criarTexturaCasca(lado / 2),
    copa: criarTexturaCopa(lado / 2),
    chao: criarTexturaChao(qualidade.nivel === "alta" ? 1024 : 512),
    agua: criarTexturaAgua(256),
    folhas: criarTexturaFolhas(256),
    folhagemFina: criarTexturaFolhagemFina(256),
    impostor: criarTexturaImpostor(256),
  };

  const rocha = materialTriplanar(atmosfera, texturas.rocha, {
    chave: "rocha",
    cor: PALETA.rocha,
    escala: 2.2,
    forca: 1.0,
    extraCor: /* glsl */ `
      float musgo = smoothstep(0.7, 0.95, nW.y) * smoothstep(0.5, 0.7, macro.b);
      diffuseColor.rgb = mix(diffuseColor.rgb, uFolhaPerto * 0.45, musgo * 0.6);`,
  });
  const casca = materialTriplanar(atmosfera, texturas.casca, { chave: "casca", cor: PALETA.casca, escala: 0.9, forca: 1.2 });
  const pico = materialTriplanar(atmosfera, texturas.rocha, { chave: "pico", cor: 0x8a2a18, escala: 60, forca: 1.5, nevoa: 0.3 });

  return {
    texturas,
    rocha,
    casca,
    pico,
    liberar() {
      for (const t of Object.values(texturas)) {
        if (t.isTexture) t.dispose();
        else for (const parte of Object.values(t)) parte.dispose();
      }
      for (const m of [rocha, casca, pico]) m.dispose();
    },
  };
}
