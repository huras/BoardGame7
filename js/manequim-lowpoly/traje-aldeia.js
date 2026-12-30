/**
 * Traje de pele da aldeia: faixa de pelo no peito, tanga de pelo com painéis laterais,
 * colar de contas escuras e braceletes de couro empilhados.
 */
import * as THREE from "three";
import { pesosDoTronco } from "./corpo-princesa.js";
import { criarSorteio } from "./geometria.js";
import { misturarPesos } from "./peca-vestida.js";
import {
  bojos, braceletes, centroEnv, coberturaDaPele, colar, criarContextoRoupa, ehBraco, painel, vestirItens,
} from "./roupas-planetas.js";
import { gradeDaTanga, montarTanga } from "./tanga-continua.js";

const { lerp, smoothstep } = THREE.MathUtils;
const VOLTA = Math.PI * 2;

const material = (cor, extras = {}) => new THREE.MeshStandardMaterial({
  color: cor, roughness: 0.92, metalness: 0, vertexColors: true, side: THREE.DoubleSide, ...extras,
});

/**
 * Veste o traje da aldeia.
 * @param {ReturnType<typeof import("./malha-manequim.js").criarManequimLowPoly>} base
 * @param {THREE.SkinnedMesh} malhaCorpo
 */
export function criarTrajeAldeia(base, malhaCorpo) {
  const ctx = criarContextoRoupa(base, malhaCorpo);
  const sorteio = criarSorteio(41);
  const materiais = {
    pelo: material(0x3a2a22),
    peloClaro: material(0x5a4638),
    couro: material(0x6a4428, { roughness: 0.7 }),
    conta: material(0x2a221c, { roughness: 0.45 }),
  };
  const cobertura = {};
  const seio = ctx.seio;
  const pesarTronco = (p) => ctx.corpo.porNome(pesosDoTronco(p));

  const atras = (a) => smoothstep(-Math.cos(a), -0.55, 0.25);
  const topoFaixa = (a) => lerp(seio.y + 0.05, seio.y - 0.01, atras(a));
  const baseFaixa = (a) => lerp(seio.y - 0.07, seio.y - 0.1, atras(a));

  const malhas = vestirItens(ctx, materiais, [
    ["top-aldeia", (it) => {
      bojos(ctx, it.pelo, { altura: 0.078, largura: 1.05, redondo: 0.55 });
      const faixaSup = ctx.emVolta(ctx.solta(0.01, seio.y), (a, y, p) => misturarPesos(ctx.pesosEnv(y, a), pesarTronco(p), 0.45));
      painel(it.peloClaro, faixaSup, (v) => {
        const y = lerp(baseFaixa(0), topoFaixa(0), 1 - v);
        return [-Math.PI * 0.92, Math.PI * 0.92, y];
      }, { colunas: 28, linhas: 8, folga: 0.008, dobra: 0.003 });
      for (let i = 0; i < 18; i += 1) {
        const a = lerp(-2.4, 2.4, i / 17);
        const c = faixaSup(a, baseFaixa(a) - 0.004, 0.012);
        const ponta = c.p.clone().addScaledVector(c.normal, 0.006);
        ponta.y -= 0.012 + sorteio() * 0.01;
        it.pelo.juntar(new THREE.ConeGeometry(0.006, 0.018, 4).translate(ponta.x, ponta.y, ponta.z), c.pesos);
      }
      cobertura["top-aldeia"] = coberturaDaPele(ctx, (p, w, i) => {
        if (ctx.corpo.pesoDe(w, ehBraco) > 0.05) return false;
        /* A faixa cobre a frente do peito; a parte de baixo do seio fica visível. */
        if (ctx.corpo.normais[i].y < -0.08) return false;
        const a = Math.atan2(p.x, p.z - centroEnv(p.y));
        if (!(p.y < topoFaixa(a) - 0.03 && p.y > baseFaixa(a) + 0.04 && Math.abs(a) < 1.05)) return false;
        /* O vão do decote e a curva interna do seio ficam à mostra entre os bojos. */
        if (p.z > 0.07 && Math.abs(p.x) < 0.048) return false;
        return true;
      });
    }],
    ["tanga-aldeia", (it) => {
      const cintoY = (a) => {
        const c = Math.cos(a);
        return 0.96 - 0.05 * Math.max(0, c) ** 1.4 - 0.02 * Math.max(0, -c);
      };
      const forro = gradeDaTanga(ctx.corpo, {
        topoFrente: () => cintoY(0) + 0.006, topoCostas: () => cintoY(Math.PI) + 0.006,
        frente: 0.078, costas: 0.095, gancho: 0.026, folga: 0.004, linhas: 40, colunas: 14, curvaFrente: 1.15, curvaCostas: 0.9,
      });
      montarTanga(it.pelo, forro, 0.003);
      const sup = ctx.emVolta(ctx.justo, (a, y) => misturarPesos(ctx.pesosEnv(y, a), ctx.quadril, 0.4));
      const coxaEsq = ctx.corpo.porNome([["LeftUpLeg", 1]]);
      const coxaDir = ctx.corpo.porNome([["RightUpLeg", 1]]);
      /* O cinto fica no quadril; cada aba desce presa só à coxa daquele lado. */
      const pesarAba = (coxa) => (a, y) => {
        const desce = smoothstep(cintoY(a) - y, 0.015, 0.14);
        return misturarPesos(ctx.quadril, coxa, lerp(0.2, 1, desce));
      };
      const pesarFrente = (a, y) => {
        const coxa = misturarPesos(coxaDir, coxaEsq, smoothstep(Math.sin(a), -0.25, 0.25));
        const desce = smoothstep(cintoY(a) - y, 0.015, 0.16);
        return misturarPesos(ctx.quadril, coxa, lerp(0.25, 0.9, desce));
      };
      const supEsq = ctx.emVolta(ctx.justo, pesarAba(coxaEsq));
      const supDir = ctx.emVolta(ctx.justo, pesarAba(coxaDir));
      const supFrente = ctx.emVolta(ctx.justo, pesarFrente);
      painel(it.couro, sup, (v) => [ -Math.PI, Math.PI, lerp(cintoY(0) + 0.012, cintoY(0) - 0.018, v) ], {
        colunas: 36, linhas: 3, folga: 0.01, dobra: 0.001,
      });
      for (const s of [1, -1]) {
        painel(it.peloClaro, s > 0 ? supEsq : supDir, (v) => {
          const a0 = s * lerp(0.55, 0.42, v);
          const a1 = s * lerp(1.15, 1.28, v);
          const y = lerp(cintoY(s * 0.9), 0.62 - v * 0.04, v);
          return s > 0 ? [a0, a1, y] : [a1, a0, y];
        }, { colunas: 8, linhas: 16, folga: 0.014, dobra: 0.006 });
      }
      painel(it.pelo, supFrente, (v) => [-0.22, 0.22, lerp(cintoY(0), 0.58, v)], { colunas: 8, linhas: 18, folga: 0.012, dobra: 0.004 });
      painel(it.pelo, supFrente, (v) => [Math.PI - 0.28, Math.PI + 0.28, lerp(cintoY(Math.PI), 0.64, v)], { colunas: 8, linhas: 16, folga: 0.012, dobra: 0.004 });
      cobertura["tanga-aldeia"] = coberturaDaPele(ctx, (p, w) => {
        if (ctx.corpo.pesoDe(w, ehBraco) > 0.05) return false;
        const cz = centroEnv(p.y);
        const a = Math.atan2(p.x, p.z - cz);
        const r = Math.hypot(p.x, p.z - cz);
        const raio = ctx.raio(p.y, a);
        if (r > raio + 0.014) return false;
        const altoCinto = cintoY(0) + 0.01;
        const baixoCinto = cintoY(0) - 0.016;
        return p.y <= altoCinto && p.y >= baixoCinto;
      });
    }],
    ["colar-aldeia", (it) => {
      colar(ctx, it.conta, null, { altura: 1.392, queda: 0.055, raio: 0.0034, voltas: 2, pingente: 0.016, folga: 0.006 });
    }],
    ["braceletes-aldeia", (it) => {
      braceletes(ctx, it.couro, { de: 0.145, ate: 0.205, folga: 0.006, aneis: 4 });
    }],
  ]);

  return { malhas, cobertura };
}
