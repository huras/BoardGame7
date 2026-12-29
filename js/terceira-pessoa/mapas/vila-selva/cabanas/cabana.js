import * as THREE from "three";
import { criarSorteio, misturar, suave } from "../../../menus/comum/ruido.js";
import { montarInterior } from "./interior.js";
import { criarLote } from "./pecas.js";
import { ACESSO, alturaTelhado, caixasDaCabana, guardaCorpos, paraMundo } from "./planta-cabana.js";
import { montarTelhado } from "./telhado.js";

/** Escurecimento pré-calculado: sob o beiral, sob o deque e nos cantos do cômodo. */
function criarSombra(p) {
  const { casa, pisoY, topoParede, telhado: T } = p;
  return ([x, y, z]) => {
    let o = 1;
    const ax = Math.abs(x);
    const az = Math.abs(z);
    if (y < pisoY - 0.04 && ax < p.plataforma.x && z > p.plataforma.z0 && z < p.plataforma.z1) {
      const borda = Math.min(p.plataforma.x - ax, z - p.plataforma.z0, p.plataforma.z1 - z);
      o *= misturar(0.8, 0.32, suave(0, 1.2, borda));
      o *= misturar(1, 0.75, suave(0, pisoY, y));
    }
    if (y >= pisoY - 0.05 && ax < T.x && az < T.z) {
      const abaixo = alturaTelhado(p, x, z) - y;
      if (abaixo > 0.05) {
        const sobBeiral = Math.min(T.x - ax, T.z - az);
        o *= misturar(1, 0.72, suave(0, 1.2, sobBeiral) * (1 - suave(0.2, 2.2, abaixo)));
      }
    }
    if (ax <= casa.x + 0.02 && az <= casa.z + 0.02 && y >= pisoY - 0.05 && y <= topoParede + 0.4) {
      const cx = casa.x - ax;
      const cz = casa.z - az;
      const canto = 1 - suave(0, 1.1, Math.max(cx, cz));
      const chao = 1 - suave(0, 0.5, y - pisoY);
      o *= 0.85 * (1 - canto * 0.35) * (1 - chao * (1 - suave(0, 0.8, Math.min(cx, cz))) * 0.3);
      o *= misturar(1, 0.7, suave(topoParede - 0.8, topoParede + 0.2, y));
    }
    return o;
  };
}

function plataforma(l, p) {
  const pl = p.plataforma;
  const y = p.pisoY;
  const s = l.s;
  const fundo = pl.z1 - pl.z0;
  /* Pilares. */
  const nx = 4;
  const nz = 3;
  for (let i = 0; i < nx; i += 1) {
    for (let j = 0; j < nz; j += 1) {
      const x = misturar(-pl.x + 0.15, pl.x - 0.15, i / (nx - 1));
      const z = misturar(pl.z0 + 0.15, pl.z1 - 0.15, j / (nz - 1));
      l.poste(x, z, -0.3, y - 0.05, 0.13);
      if (i === 0 || i === nx - 1 || j === nz - 1) l.amarra([x, y - 0.25, z], [0, 1, 0], 0.14, 3);
    }
  }
  /* Vigas e travessas. */
  for (const z of [pl.z0 + 0.1, pl.z1 - 0.1]) l.tora([-pl.x - 0.15, y - 0.17, z], [pl.x + 0.15, y - 0.17, z], 0.1);
  for (const x of [-pl.x + 0.1, pl.x - 0.1]) l.tora([x, y - 0.3, pl.z0 - 0.15], [x, y - 0.3, pl.z1 + 0.15], 0.1);
  if (!l.simples) {
    for (let i = 1; i < 6; i += 1) {
      const x = misturar(-pl.x, pl.x, i / 6);
      l.viga([x, y - 0.12, pl.z0], [x, y - 0.12, pl.z1], 0.14, 0.1);
    }
    for (let i = 0; i < nx - 1; i += 1) {
      const x0 = misturar(-pl.x + 0.15, pl.x - 0.15, i / (nx - 1));
      const x1 = misturar(-pl.x + 0.15, pl.x - 0.15, (i + 1) / (nx - 1));
      const z = pl.z1 - 0.2;
      if (x0 < p.escada.x + p.escada.largura / 2 && x1 > p.escada.x - p.escada.largura / 2) continue;
      l.tora([x0, 0.1, z], [x1, y - 0.25, z], 0.045, { lados: 5 });
    }
  }
  /* Assoalho de tábuas. */
  if (l.simples) {
    l.tabua([0, y - 0.04, (pl.z0 + pl.z1) / 2], [pl.x * 2, 0.08, fundo]);
  } else {
    const w = 0.26;
    const n = Math.ceil(fundo / w);
    const ww = fundo / n;
    for (let i = 0; i < n; i += 1) {
      const z = pl.z0 + ww * (i + 0.5);
      const corte = misturar(-pl.x * 0.5, pl.x * 0.5, s());
      for (const [a, b] of [[-pl.x - s() * 0.06, corte], [corte + 0.01, pl.x + s() * 0.06]]) {
        l.tabua([(a + b) / 2, y - 0.03 + (s() - 0.5) * 0.008, z], [b - a, 0.06, ww - 0.012], { segmentos: 2, empeno: 0.004, chanfro: 0.01 });
      }
    }
  }
}

function escada(l, p) {
  const e = p.escada;
  const h = e.largura / 2;
  for (let i = 1; i < ACESSO.degraus; i += 1) {
    const k = ACESSO.degraus - i;
    const z = e.z0 + (k - 0.5) * ACESSO.piso;
    const y = i * ACESSO.degrau;
    if (l.simples) l.tabua([e.x, y / 2, z], [e.largura, y, ACESSO.piso]);
    else {
      l.tabua([e.x, y - 0.03, z - 0.07], [e.largura + 0.06, 0.06, 0.16], { chanfro: 0.015 });
      l.tabua([e.x + 0.01, y - 0.03, z + 0.09], [e.largura + 0.02, 0.06, 0.15], { chanfro: 0.015 });
    }
  }
  if (l.simples) return;
  for (const sx of [-1, 1]) {
    const x = e.x + sx * (h - 0.12);
    l.viga([x, p.pisoY - 0.15, e.z0], [x, 0.02, e.z1 + 0.05], 0.18, 0.08);
    l.poste(e.x + sx * (h + 0.03), e.z1 - 0.1, -0.2, 0.95, 0.06);
    const grade = e.x + sx * (h + 0.06);
    l.tora([e.x + sx * (h + 0.03), 0.88, e.z1 - 0.1], [grade, p.pisoY + 0.95, e.z0 - 0.08], 0.04, { lados: 6 });
  }
}

function gradil(l, p) {
  const y = p.pisoY;
  for (const g of guardaCorpos(p)) {
    const [ax, az] = g.a;
    const [bx, bz] = g.b;
    const L = Math.hypot(bx - ax, bz - az);
    const n = Math.max(1, Math.round(L / 1.5));
    for (let i = 0; i <= n; i += 1) {
      const t = i / n;
      const x = misturar(ax, bx, t);
      const z = misturar(az, bz, t);
      l.poste(x, z, y - 0.1, y + 1.12, 0.065);
      l.amarra([x, y + 0.95, z], [0, 1, 0], 0.075, 3);
    }
    for (const h of l.simples ? [0.95] : [0.95, 0.5]) {
      const dx = (bx - ax) / L * 0.08;
      const dz = (bz - az) / L * 0.08;
      l.tora([ax - dx, y + h, az - dz], [bx + dx, y + h + (l.s() - 0.5) * 0.04, bz + dz], 0.045, { lados: 6 });
    }
  }
}

function paredes(l, p) {
  const { casa, pisoY, topoParede } = p;
  const s = l.s;
  const t = ACESSO.parede;
  for (const pd of p.paredes) {
    const fixo = pd.sinal * (pd.eixo === "z" ? casa.z : casa.x);
    const pt = (a, y, d = 0) => (pd.eixo === "z" ? [a, y, fixo + pd.sinal * d] : [fixo + pd.sinal * d, y, a]);
    const tabuaParede = (a, larg, y0, y1, esp = 0.05, d = 0, o = {}) => {
      if (y1 - y0 < 0.03) return;
      const c = pt(a, (y0 + y1) / 2, d);
      const dim = pd.eixo === "z" ? [larg, y1 - y0, esp] : [esp, y1 - y0, larg];
      if (l.simples) {
        l.tabua(c, dim, o);
        return;
      }
      const M = new THREE.Matrix4();
      /* Veio na vertical. */
      if (pd.eixo === "z") M.makeRotationZ(Math.PI / 2 + (s() - 0.5) * 0.01);
      else M.makeRotationY(Math.PI / 2).multiply(new THREE.Matrix4().makeRotationZ(Math.PI / 2 + (s() - 0.5) * 0.01));
      M.setPosition(...c);
      l.bloco("madeiraSeca", M, y1 - y0, larg, esp, { segmentos: 2, empeno: 0.005, chanfro: 0.01, ...o });
    };
    const vaos = [...pd.vaos].sort((a, b) => a.c - b.c);
    const trecho = (a0, a1, y0, y1) => {
      if (a1 - a0 < 0.02 || y1 - y0 < 0.03) return;
      if (l.simples) {
        tabuaParede((a0 + a1) / 2, a1 - a0, y0, y1, t);
        return;
      }
      const n = Math.max(1, Math.round((a1 - a0) / 0.22));
      const w = (a1 - a0) / n;
      for (let i = 0; i < n; i += 1) {
        const falta = p.desgaste > 0.5 && s() < 0.04 ? 0.05 : 0;
        tabuaParede(a0 + w * (i + 0.5), w - 0.012 - falta * 0.2, y0, y1, t * (0.55 + s() * 0.25), (s() - 0.5) * 0.025);
      }
    };
    let cursor = -pd.meia;
    for (const v of vaos) {
      trecho(cursor, v.c - v.l / 2, pisoY, topoParede);
      trecho(v.c - v.l / 2, v.c + v.l / 2, pisoY, v.y0);
      trecho(v.c - v.l / 2, v.c + v.l / 2, v.y1, topoParede);
      cursor = v.c + v.l / 2;
      if (l.simples) continue;
      /* Batentes mostram a espessura da parede. */
      const h = v.l / 2;
      for (const lado of [-1, 1]) {
        const a = v.c + lado * (h + 0.04);
        const [alt, larg] = pd.eixo === "z" ? [t + 0.06, 0.1] : [0.1, t + 0.06];
        l.viga(pt(a, v.y0 - (v.tipo === "porta" ? 0 : 0.06)), pt(a, v.y1 + 0.08), alt, larg, { segmentos: 1, empeno: 0 });
      }
      l.viga(pt(v.c - h - 0.18, v.y1 + 0.07), pt(v.c + h + 0.18, v.y1 + 0.07), 0.13, t + 0.08);
      if (v.tipo === "janela") {
        l.viga(pt(v.c - h - 0.14, v.y0 - 0.04, 0.03), pt(v.c + h + 0.14, v.y0 - 0.04, 0.03), 0.07, t + 0.12);
        /* Folhas da janela abertas para fora. */
        for (const lado of [-1, 1]) {
          const dob = pt(v.c + lado * (h + 0.1), (v.y0 + v.y1) / 2, 0.09);
          const abre = 2.6 + s() * 0.4;
          const dirLocal = -lado;
          const da = dirLocal * Math.cos(abre) * h * 0.95;
          const dd = Math.sin(abre) * h * 0.95;
          const fim = pt(v.c + lado * (h + 0.1) + da, (v.y0 + v.y1) / 2, 0.09 + dd);
          l.viga(dob, fim, v.y1 - v.y0, 0.035, { chanfro: 0.008, empeno: 0 });
        }
        for (const k of [-0.25, 0.25]) l.tora(pt(v.c + k * v.l, v.y0), pt(v.c + k * v.l, v.y1), 0.015, { mat: "bambu", lados: 4 });
      } else {
        /* Porta entreaberta encostada por dentro. */
        const lado = p.porta.x > 0 ? -1 : 1;
        const dob = pt(v.c + lado * (h + 0.1), (v.y0 + v.y1) / 2, -0.12);
        const fim = pt(v.c + lado * (h + 0.1 + 0.9), dob[1], -0.3);
        l.viga(dob, fim, v.y1 - v.y0 - 0.1, 0.05, { empeno: 0 });
      }
    }
    trecho(cursor, pd.meia, pisoY, topoParede);
    /* Frechais de cima e de baixo. */
    if (!l.simples) {
      l.viga(pt(-pd.meia - 0.15, topoParede - 0.02), pt(pd.meia + 0.15, topoParede - 0.02), 0.18, t + 0.08);
      const porta = pd.vaos.find((v) => v.tipo === "porta");
      const faixas = porta ? [[-pd.meia, porta.c - porta.l / 2 - 0.08], [porta.c + porta.l / 2 + 0.08, pd.meia]] : [[-pd.meia, pd.meia]];
      for (const [a0, a1] of faixas) l.viga(pt(a0, pisoY + 0.08, 0.02), pt(a1, pisoY + 0.08, 0.02), 0.14, t + 0.04);
    }
  }
  /* Esteios dos cantos e do meio. */
  const esteio = (x, z) => {
    l.poste(x, z, pisoY, topoParede + 0.05, 0.12, { torto: 0.02 });
    l.amarra([x, topoParede - 0.25, z], [0, 1, 0], 0.12, 3);
  };
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) esteio(sx * casa.x, sz * casa.z);
}

function caibros(l, p) {
  const T = p.telhado;
  const n = 6;
  for (let i = 0; i <= n; i += 1) {
    const f = (i / n) * 2 - 1;
    for (const sz of [-1, 1]) {
      const x0 = f * T.meiaCumeeira * 0.9;
      const x1 = f * (p.casa.x);
      const z1 = sz * (T.z - 0.15);
      const y1 = alturaTelhado(p, x1, z1) - 0.2;
      l.tora([x0, T.cume - 0.25, 0], [x1, y1, z1], 0.05, { lados: 6, r1: 0.045 });
    }
  }
  for (const sx of [-1, 1]) {
    for (const f of [-0.5, 0, 0.5]) {
      const x1 = sx * (T.x - 0.15);
      const z1 = f * p.casa.z;
      l.tora([sx * T.meiaCumeeira, T.cume - 0.25, 0], [x1, alturaTelhado(p, x1, z1) - 0.2, z1], 0.05, { lados: 6 });
    }
  }
  /* Terças sobre as paredes e linha da cumeeira. */
  for (const sz of [-1, 1]) {
    const z = sz * p.casa.z * 0.55;
    const y = alturaTelhado(p, 0, z) - 0.25;
    l.tora([-p.casa.x * 0.8, y, z], [p.casa.x * 0.8, y, z], 0.06, { lados: 6 });
  }
  l.tora([-T.meiaCumeeira, T.cume - 0.25, 0], [T.meiaCumeeira, T.cume - 0.25, 0], 0.08);
  for (const x of [-p.casa.x * 0.45, p.casa.x * 0.45]) {
    l.tora([x, p.topoParede + 0.1, -p.casa.z - 0.3], [x, p.topoParede + 0.1, p.casa.z + 0.3], 0.08);
  }
}

function detalhesVaranda(l, p) {
  const s = l.s;
  const lado = p.porta.x > 0 ? -1 : 1;
  const x = lado * (p.casa.x - 0.5);
  const z = p.casa.z + 0.4;
  l.torno("barro", [x, p.pisoY, z], [[0, 0], [0.12, 0], [0.22, 0.2], [0.2, 0.35], [0.1, 0.45], [0.12, 0.5], [0.08, 0.5], [0, 0.42]], { lados: 12 });
  if (s() < 0.7) {
    for (let i = 0; i < 6; i += 1) {
      const lx = lado * (p.casa.x + 0.38);
      const y = p.pisoY + 0.07 + Math.floor(i / 3) * 0.12;
      const zz = -1.2 + (i % 3) * 0.14 + Math.floor(i / 3) * 0.07;
      l.tora([lx - 0.2, y, zz], [lx + 0.2, y, zz], 0.065, { lados: 6 });
    }
  }
}

function construir(p, simples, materiais, profundidades) {
  const s = criarSorteio(p.semente + 1);
  const lote = criarLote(s, { sombra: criarSombra(p), simples });
  plataforma(lote, p);
  escada(lote, p);
  gradil(lote, p);
  paredes(lote, p);
  if (!simples) {
    caibros(lote, p);
    detalhesVaranda(lote, p);
  }
  const telhado = criarLote(criarSorteio(p.semente + 2), { simples });
  montarTelhado(telhado, p);
  const g = lote.montar(materiais, { profundidades, nome: simples ? "simples" : "detalhado" });
  const gt = telhado.montar(materiais, { profundidades, nome: "telhado" });
  for (const o of [...gt.children]) g.add(o);
  if (simples) {
    /* Fundo escuro no lugar do cômodo. */
    const { casa, pisoY, topoParede } = p;
    const geo = new THREE.BoxGeometry(casa.x * 2 - 0.3, topoParede - pisoY, casa.z * 2 - 0.3).translate(0, (pisoY + topoParede) / 2, 0);
    geo.setAttribute("color", new THREE.Float32BufferAttribute(new Float32Array(geo.attributes.position.count * 3).fill(0.12), 3));
    const o = new THREE.Mesh(geo, materiais.madeiraSeca);
    o.name = "fundo";
    g.add(o);
  }
  return g;
}

/** Uma cabana com os dois níveis de detalhe e a colisão. */
export function criarCabana(c, { fisica, materiais, profundidades }) {
  const p = c.planta;
  const raiz = new THREE.Group();
  raiz.name = `cabana-${c.id}`;
  raiz.position.set(c.x, c.y, c.z);
  raiz.rotation.y = c.giro;
  raiz.updateMatrix();
  raiz.matrixAutoUpdate = false;

  const detalhado = construir(p, false, materiais, profundidades);
  const simples = construir(p, true, materiais, profundidades);
  const loteInt = criarLote(criarSorteio(p.semente + 3), { sombra: criarSombra(p) });
  montarInterior(loteInt, p);
  const interior = loteInt.montar({ ...materiais, folhas: materiais.ervas }, {
    profundidades: { ...profundidades, folhas: profundidades.copa },
    nome: "interior",
  });
  raiz.add(detalhado, simples, interior);
  simples.visible = false;

  const colisores = [];
  const marcas = [];
  const rot = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), c.giro);
  for (const b of caixasDaCabana(p)) {
    const [x, z] = paraMundo(c, b.c[0], b.c[2]);
    const centro = { x, y: c.y + b.c[1], z };
    const meias = { x: b.m[0], y: b.m[1], z: b.m[2] };
    colisores.push(fisica.adicionarCaixa(centro, meias, rot));
    marcas.push({ c: centro, h: meias, giro: c.giro });
  }
  /* O telhado inteiro num envoltório convexo. */
  const T = p.telhado;
  const casco = [];
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      casco.push(sx * (T.x + 0.12), T.beiralY - 0.22, sz * (T.z + 0.12), sx * (T.x + 0.12), T.beiralY + 0.12, sz * (T.z + 0.12));
    }
    casco.push(sx * T.meiaCumeeira, T.cume + 0.1, 0);
    for (const sz of [-1, 1]) casco.push(sx * p.casa.x, p.topoParede + 0.15, sz * p.casa.z);
  }
  const conv = fisica.adicionarConvexo(new Float32Array(casco), { x: c.x, y: c.y, z: c.z }, rot);
  if (conv) colisores.push(conv);
  marcas.push({ c: { x: c.x, y: c.y + (T.cume + T.beiralY) / 2, z: c.z }, h: { x: T.x, y: (T.cume - T.beiralY) / 2, z: T.z }, giro: c.giro });

  let nivel = 0;
  return {
    cabana: c,
    grupo: raiz,
    colisores,
    marcas,
    /** Troca o nível de detalhe conforme a distância. */
    atualizar(dist) {
      if (nivel === 0 && dist > 48) nivel = 1;
      else if (nivel === 1 && dist < 42) nivel = 0;
      detalhado.visible = nivel === 0;
      simples.visible = nivel === 1;
      interior.visible = nivel === 0 && dist < 24;
    },
    liberar() {
      for (const col of colisores) fisica.removerColisor(col);
      raiz.traverse((o) => o.geometry?.dispose());
      raiz.removeFromParent();
    },
  };
}
