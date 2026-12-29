import { escada, guardaCorpo, janela, parede } from "../../comum/kit/arquitetura.js";
import { FACES } from "../../comum/kit/formas.js";
import { recortarVaos } from "../../comum/kit/medidas.js";
import { EIXOS_X, EIXOS_Z, ENTRADAS, GALERIA, JANELAS, SALAO, alturaTelhado } from "../layout/layout-ginasio.js";
import { COR, FACHADAS, naFachada } from "./comum.js";

const E = SALAO.parede;

export function vaosDaFachada(id, f) {
  const janelas = JANELAS.filter((j) => j.fachada === id).map((j) => ({ ...j, u: f.faixa(j.c), v: j.y }));
  const portas = ENTRADAS.filter((p) => p.fachada === id).map((p) => {
    const c = f.u(f.eixo === "z" ? p.interna[2] : p.interna[0]);
    return { ...p, centro: c, u: [c - p.largura / 2, c + p.largura / 2], v: [p.interna[1], p.interna[1] + p.altura] };
  });
  return { janelas, portas };
}

/** Paredes externas com vãos, pilares, janelas e acabamento da fachada. */
export function montarCasca(kit) {
  kit.zona("casca");
  /* Laje de fundação sob todo o prédio. */
  kit.colisor(-SALAO.x - E, -1, -SALAO.z - E, SALAO.x + E, 0, SALAO.z + E, "piso");

  for (const id of Object.keys(FACHADAS)) {
    naFachada(kit, id, (f) => {
      const cabeceira = f.eixo === "x";
      const meia = f.meia + (cabeceira ? E : 0);
      const { janelas, portas } = vaosDaFachada(id, f);
      const vaos = [...janelas, ...portas];
      parede(kit, { u: [-meia, meia], v: [0, SALAO.beiral], espessura: E, vaos, dentro: "concreto", fora: "concreto", corDentro: COR.parede, corFora: COR.fachada });

      if (cabeceira) {
        /* Oitão sob o telhado de duas águas. */
        const perfil = [[-meia, SALAO.beiral], [meia, SALAO.beiral], [meia, alturaTelhado(meia) + 0.02], [0, SALAO.cumeeira], [-meia, alturaTelhado(meia) + 0.02]];
        kit.prisma("concreto", perfil, "z", -E / 2, 0, { cor: COR.parede });
        kit.prisma("concreto", perfil, "z", -E, -E / 2, { cor: COR.fachada });
        kit.colisor(-meia, SALAO.beiral, -E, meia, SALAO.cumeeira, 0, "parede");
      }

      for (const j of janelas) janela(kit, { u: j.u, v: j.v, espessura: E, colunas: j.colunas, linhas: j.linhas, cor: COR.caixilho, perfil: j.tipo === "alta" ? 0.09 : 0.07 });

      /* Pilares internos e pilastras externas na malha estrutural. */
      const eixos = (cabeceira ? EIXOS_X : EIXOS_Z).slice(1, -1);
      for (const c of eixos) {
        const u = f.u(c);
        const topo = cabeceira ? alturaTelhado(c) - 0.2 : SALAO.beiral;
        kit.bloco("concreto", u - 0.3, 0, 0, u + 0.3, topo, 0.35, { cor: COR.pilar, chanfro: 0.03 });
        kit.colisor(u - 0.3, 0, 0, u + 0.3, topo, 0.35, "parede");
        if (!portas.some((p) => Math.abs(p.centro - u) < 1.6)) kit.bloco("concreto", u - 0.35, 0, -E - 0.25, u + 0.35, SALAO.beiral, -E, { cor: COR.fachadaBase, ocultas: FACES.pz });
      }
      /* Viga de coroamento interna. */
      kit.bloco("concreto", -f.meia, SALAO.beiral - 0.6, 0, f.meia, SALAO.beiral, 0.25, { cor: COR.pilar, ocultas: FACES.nz });
      /* Juntas horizontais discretas no concreto interno. */
      for (const y of cabeceira ? [10.0] : [6.4]) kit.bloco("concreto", -f.meia, y, 0, f.meia, y + 0.06, 0.015, { cor: 0xa9b0b8, ocultas: FACES.nz });

      /* Embasamento e friso externos. */
      const fora = E;
      const terreas = portas.filter((p) => p.v[0] < 1).map((p) => ({ u: p.u, v: [-0.3, 1.2] }));
      for (const t of recortarVaos([-meia, meia], [-0.3, 1.2], terreas)) {
        kit.bloco("concreto", t.u[0], t.v[0], -fora - 0.06, t.u[1], t.v[1], -fora, { cor: COR.fachadaBase, ocultas: FACES.pz });
      }
      kit.bloco("aco", -meia, SALAO.beiral - 0.5, -fora - 0.3, meia, SALAO.beiral - 0.1, -fora, { cor: COR.time, ocultas: FACES.pz });

      for (const p of portas) {
        const [c, y] = [p.centro, p.v[0]];
        /* Marquise. */
        kit.bloco("aco", c - 1.9, y + 2.9, -E - 1.8, c + 1.9, y + 3.05, -E, { cor: COR.aco, chanfro: 0.02 });
        for (const s of [-1.5, 1.5]) kit.haste("aco", [c + s, y + 3.05, -E - 1.6], [c + s, y + 4.2, -E], 0.025, { cor: COR.aco });
        kit.bloco("brilho", c - 0.6, y + 2.88, -E - 1.0, c + 0.6, y + 2.9, -E - 0.8, { cor: 0x8a7a60 });
        if (p.nivel === "superior") acessoExterno(kit, c);
        else kit.bloco("concreto", c - 2, -0.3, -E - 2.2, c + 2, 0, -E, { cor: COR.concreto, solido: "piso" });
      }
    });
  }
  /* Cantos externos. */
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    kit.bloco("concreto", sx * (SALAO.x - 0.2), 0, sz * (SALAO.z - 0.2), sx * (SALAO.x + E + 0.25), SALAO.beiral, sz * (SALAO.z + E + 0.25), { cor: COR.fachadaBase });
  }
}

/** Patamar e escada externos das entradas superiores; a escada desce rumo ao centro da fachada. */
function acessoExterno(kit, c) {
  const s = c > 0 ? -1 : 1;
  const z0 = -E - 2.0, z1 = -E;
  kit.bloco("concreto", c - 1.6, GALERIA - 0.3, z0, c + 1.6, GALERIA, z1, { cor: COR.concreto, solido: "piso" });
  for (const k of [-1.4, 1.4]) kit.bloco("concreto", c + k - 0.15, -0.3, z0 + 0.05, c + k + 0.15, GALERIA - 0.3, z0 + 0.35, { cor: COR.concreto, solido: true });
  const o = { cor: COR.grade };
  guardaCorpo(kit, [c - 1.55, GALERIA, z0 + 0.06], [c + 1.55, GALERIA, z0 + 0.06], o);
  guardaCorpo(kit, [c - s * 1.55, GALERIA, z0 + 0.06], [c - s * 1.55, GALERIA, z1], o);
  const avanco = 6;
  const pe = c + s * (1.6 + avanco);
  kit.em(pe, 0, (z0 + z1) / 2, -s * (Math.PI / 2), () => {
    escada(kit, { largura: 1.9, desnivel: GALERIA, avanco, cor: COR.concreto, base: -0.3 });
    guardaCorpo(kit, [-s * 0.9, 0, 0], [-s * 0.9, GALERIA, avanco], o);
  });
}
