import * as THREE from "three";

const CORES = { solido: 0x40c0ff, parede: 0x3070c0, piso: 0x50e0a0, rampa: 0xffd040, grade: 0xff6040, porta: 0xff40c0, movel: 0xa0a0ff };
const ARESTAS = [[0, 1], [1, 3], [3, 2], [2, 0], [4, 5], [5, 7], [7, 6], [6, 4], [0, 4], [1, 5], [2, 6], [3, 7]];

/**
 * Sobreposição de depuração de um prédio, em coordenadas locais: colisores por tipo, volume
 * interno, conexões e rotas.
 * @param {{ grupo: THREE.Group, marcas: object[], interior: object, conexoes?: {posicao:number[], rumo:number, largura:number, altura:number}[], rotas?: number[][][] }} o
 */
export function criarDepuracaoPredio({ grupo, marcas, interior, conexoes = [], rotas = [] }) {
  const raiz = new THREE.Group();
  raiz.name = `${grupo.name}:depuracao`;
  raiz.visible = false;
  grupo.add(raiz);
  const disposaveis = [];
  let montada = false;

  function linhas(pts, cor, opacidade = 0.8) {
    if (!pts.length) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
    const m = new THREE.LineBasicMaterial({ color: cor, depthTest: false, transparent: true, opacity: opacidade, fog: false });
    disposaveis.push(g, m);
    const l = new THREE.LineSegments(g, m);
    l.renderOrder = 1000;
    l.frustumCulled = false;
    raiz.add(l);
  }
  const arestas = (saida, v) => {
    for (const [i, j] of ARESTAS) saida.push(...v[i], ...v[j]);
  };
  const caixa = (saida, c, h, giro = 0) => {
    const co = Math.cos(giro), si = Math.sin(giro);
    const v = [];
    for (let i = 0; i < 8; i += 1) {
      const x = (i & 4 ? 1 : -1) * h[0], y = (i & 2 ? 1 : -1) * h[1], z = (i & 1 ? 1 : -1) * h[2];
      v.push([c[0] + x * co + z * si, c[1] + y, c[2] - x * si + z * co]);
    }
    arestas(saida, v);
  };

  function montar() {
    montada = true;
    const porTipo = new Map();
    for (const m of marcas) {
      if (!porTipo.has(m.tipo)) porTipo.set(m.tipo, []);
      const s = porTipo.get(m.tipo);
      if (m.forma === "caixa") caixa(s, m.centro, m.meias, m.giro);
      else if (m.pontos.length === 8) arestas(s, m.pontos);
    }
    for (const [tipo, pts] of porTipo) linhas(pts, CORES[tipo] ?? 0xffffff, tipo === "parede" ? 0.35 : 0.8);

    const vol = [];
    caixa(vol, interior.min.map((v, i) => (v + interior.max[i]) / 2), interior.min.map((v, i) => (interior.max[i] - v) / 2));
    linhas(vol, 0xffffff, 0.5);

    const con = [];
    for (const { posicao: [x, y, z], rumo, largura, altura } of conexoes) {
      const fx = Math.sin(rumo), fz = Math.cos(rumo);
      const lx = fz * largura * 0.5, lz = -fx * largura * 0.5;
      const q = [[x - lx, y, z - lz], [x + lx, y, z + lz], [x + lx, y + altura, z + lz], [x - lx, y + altura, z - lz]];
      for (let i = 0; i < 4; i += 1) con.push(...q[i], ...q[(i + 1) % 4]);
      const h = y + 0.3;
      const px = x + fx * 2, pz = z + fz * 2;
      con.push(x, h, z, px, h, pz, px, h, pz, px - fx * 0.5 + lx * 0.4, h, pz - fz * 0.5 + lz * 0.4, px, h, pz, px - fx * 0.5 - lx * 0.4, h, pz - fz * 0.5 - lz * 0.4);
      con.push(x, y, z, x, y + altura + 1.5, z);
    }
    linhas(con, 0xff30ff, 1);

    const r = [];
    for (const rota of rotas) for (let i = 0; i < rota.length - 1; i += 1) r.push(rota[i][0], rota[i][1] + 0.15, rota[i][2], rota[i + 1][0], rota[i + 1][1] + 0.15, rota[i + 1][2]);
    linhas(r, 0x60ff60, 1);
  }

  return {
    grupo: raiz,
    definir(ligada) {
      if (ligada && !montada) montar();
      raiz.visible = !!ligada;
    },
    liberar() {
      raiz.removeFromParent();
      for (const d of disposaveis) d.dispose();
    },
  };
}
