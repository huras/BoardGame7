import * as THREE from "three";
import { criarSorteio } from "../../../menus/comum/ruido.js";
import { caixasDaCabana, cascoTelhado, paraMundo } from "./planta-cabana.js";

const EIXO_Y = new THREE.Vector3(0, 1, 0);

function paredes(p, mat) {
  const g = new THREE.Group();
  const n = 24;
  const meia = Math.asin(Math.min(0.92, (p.porta.largura / 2 + 0.12) / p.raio));
  for (let i = 0; i < n; i += 1) {
    const a0 = (i / n) * Math.PI * 2;
    const a1 = ((i + 1) / n) * Math.PI * 2;
    const meio = (a0 + a1) / 2;
    const frente = Math.atan2(Math.sin(meio), Math.cos(meio));
    if (Math.abs(frente) < meia) continue;
    const larg = p.raio * (a1 - a0) * 1.08;
    const tabua = new THREE.Mesh(new THREE.BoxGeometry(larg, p.parede, 0.12), mat);
    tabua.position.set(Math.sin(meio) * p.raio, p.parede / 2, Math.cos(meio) * p.raio);
    tabua.rotation.y = meio;
    tabua.castShadow = true;
    tabua.receiveShadow = true;
    g.add(tabua);
  }
  const folga = Math.max(0.18, p.parede - p.porta.altura);
  const verga = new THREE.Mesh(new THREE.BoxGeometry(p.porta.largura + 0.42, folga, 0.16), mat);
  verga.position.set(0, p.porta.altura + folga / 2, p.raio);
  verga.castShadow = true;
  g.add(verga);
  for (const s of [-1, 1]) {
    const ombreira = new THREE.Mesh(new THREE.BoxGeometry(0.14, p.porta.altura, 0.18), mat);
    ombreira.position.set(s * (p.porta.largura / 2 + 0.05), p.porta.altura / 2, p.raio);
    g.add(ombreira);
  }
  return g;
}

export function telhado(p, matPalha, matMadeira, simples) {
  const g = new THREE.Group();
  const beiralY = p.parede - 0.08;
  const altura = p.cume - beiralY;
  const lados = simples ? 14 : 32;
  // Cone aberto: só o forro fecha a base, sem duas faces no mesmo plano.
  const cone = new THREE.ConeGeometry(p.raioTelhado, altura, lados, simples ? 2 : 5, true);
  const malhaCone = new THREE.Mesh(cone, matPalha);
  malhaCone.name = "cone-telhado";
  malhaCone.position.y = beiralY + altura / 2;
  malhaCone.castShadow = true;
  malhaCone.receiveShadow = true;
  g.add(malhaCone);
  const forro = new THREE.Mesh(new THREE.CircleGeometry(p.raioTelhado, lados).rotateX(Math.PI / 2).rotateY(-Math.PI / 2), matMadeira);
  forro.name = "forro-telhado";
  forro.position.y = beiralY;
  g.add(forro);
  if (!simples) {
    const s = criarSorteio(Math.round(p.raio * 80));
    // Mesma inclinação e mesmos lados do cone, com folga constante por fora.
    const folga = 0.06;
    const alturaCapa = altura * (1 + folga / p.raioTelhado);
    const capa = new THREE.Mesh(new THREE.ConeGeometry(p.raioTelhado + folga, alturaCapa, lados, 3, true), matPalha);
    capa.name = "capa-telhado";
    capa.position.y = beiralY + alturaCapa / 2;
    capa.castShadow = true;
    g.add(capa);
    for (let i = 0; i < 56; i += 1) {
      const a = (i / 56) * Math.PI * 2;
      const fio = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.38 + s() * 0.28, 0.02), matPalha);
      fio.position.set(Math.sin(a) * (p.raioTelhado + 0.02), beiralY - 0.18, Math.cos(a) * (p.raioTelhado + 0.02));
      fio.rotation.y = a;
      fio.rotation.z = (s() - 0.5) * 0.22;
      g.add(fio);
    }
  }
  const caibros = simples ? 8 : 16;
  const saida = p.raioTelhado - p.raio + 0.05;
  for (let i = 0; i < caibros; i += 1) {
    const a = (i / caibros) * Math.PI * 2;
    const viga = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.03, saida + 0.35, 5), matMadeira);
    const r = p.raio + saida * 0.35;
    viga.position.set(Math.sin(a) * r, p.parede - 0.06, Math.cos(a) * r);
    viga.quaternion.setFromUnitVectors(EIXO_Y, new THREE.Vector3(Math.sin(a) * 0.35, -0.18, Math.cos(a) * 0.35).normalize());
    g.add(viga);
  }
  return g;
}

function posteEsculpido(altura, mats, detalhe) {
  const g = new THREE.Group();
  const corpo = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, altura, 10), mats.poste);
  corpo.position.y = altura / 2;
  corpo.castShadow = true;
  g.add(corpo);
  if (!detalhe) return g;
  const tinta = mats.entalhe;
  const face = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), mats.poste);
  face.scale.set(1, 1.25, 0.45);
  face.position.set(0, altura * 0.72, 0.15);
  g.add(face);
  for (const x of [-0.04, 0.04]) {
    const olho = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 5), tinta);
    olho.position.set(x, altura * 0.74, 0.2);
    g.add(olho);
  }
  const boca = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.018, 0.02), tinta);
  boca.position.set(0, altura * 0.66, 0.2);
  g.add(boca);
  for (let i = 0; i < 4; i += 1) {
    const anel = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.012, 5, 12), tinta);
    anel.rotation.x = Math.PI / 2;
    anel.position.y = altura * (0.18 + i * 0.12);
    g.add(anel);
    const risco = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.018, 0.02), tinta);
    risco.position.set(0, altura * (0.28 + i * 0.1), 0.16);
    risco.rotation.z = i % 2 ? 0.5 : -0.5;
    g.add(risco);
  }
  return g;
}

function interior(p, mats) {
  const g = new THREE.Group();
  g.name = "interior";
  for (let i = 0; i < 4; i += 1) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    const poste = posteEsculpido(p.parede - 0.12, mats, true);
    poste.position.set(Math.sin(a) * (p.raio - 0.38), 0, Math.cos(a) * (p.raio - 0.38));
    poste.rotation.y = a + Math.PI;
    g.add(poste);
  }
  for (const m of p.moveis) {
    if (m.tipo === "cama") {
      const cama = new THREE.Mesh(new THREE.BoxGeometry(m.largura, 0.22, m.fundo), mats.madeira);
      cama.position.set(m.x, 0.14, m.z);
      g.add(cama);
      const pele = new THREE.Mesh(new THREE.BoxGeometry(m.largura * 0.92, 0.05, m.fundo * 0.9), mats.pele);
      pele.position.set(m.x, 0.28, m.z);
      g.add(pele);
    } else if (m.tipo === "esteira") {
      const e = new THREE.Mesh(new THREE.BoxGeometry(m.largura, 0.03, m.fundo), mats.pele);
      e.position.set(m.x, 0.02, m.z);
      g.add(e);
    } else if (m.tipo === "cesto" || m.tipo === "pote") {
      const o = new THREE.Mesh(new THREE.CylinderGeometry(m.raio, m.raio * 0.85, m.tipo === "pote" ? 0.38 : 0.28, 10), m.tipo === "pote" ? mats.madeira : mats.palha);
      o.position.set(m.x, 0.16, m.z);
      g.add(o);
    } else if (m.tipo === "fogo") {
      const cinza = new THREE.Mesh(new THREE.CylinderGeometry(m.raio, m.raio, 0.04, 12), mats.pedra);
      cinza.position.set(m.x, 0.02, m.z);
      g.add(cinza);
      const chama = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.38, 7), mats.fogo);
      chama.position.set(m.x, 0.24, m.z);
      chama.name = "chama";
      g.add(chama);
    } else if (m.tipo === "banco") {
      const b = new THREE.Mesh(new THREE.BoxGeometry(m.largura, 0.28, m.fundo), mats.madeira);
      b.position.set(m.x, 0.14, m.z);
      g.add(b);
    }
  }
  for (const s of [-1, 1]) {
    const pele = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 1.15), mats.pele);
    pele.position.set(s * (p.raio - 0.22), 1.35, -0.15);
    pele.rotation.y = s * 0.55;
    g.add(pele);
    const amuleto = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.28, 0.03), mats.entalhe);
    amuleto.position.set(s * (p.raio - 0.28), 1.55, 0.35);
    g.add(amuleto);
  }
  g.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return g;
}

/** Uma cabana redonda, com nível simples de longe e interior escondido de longe. */
export function criarCabana({ c, fisica, materiais }) {
  const p = c.planta;
  const grupo = new THREE.Group();
  grupo.name = `cabana-${c.id}`;
  grupo.position.set(c.x, c.y, c.z);
  grupo.rotation.y = c.giro;

  const detalhe = new THREE.Group();
  detalhe.name = "detalhe";
  grupo.add(detalhe);
  const simples = new THREE.Group();
  simples.name = "simples";
  simples.visible = false;
  grupo.add(simples);

  detalhe.add(paredes(p, materiais.madeira));
  const piso = new THREE.Mesh(new THREE.CircleGeometry(p.raio - 0.04, 28).rotateX(-Math.PI / 2), materiais.madeira);
  piso.position.y = 0.02;
  piso.receiveShadow = true;
  detalhe.add(piso);
  detalhe.add(telhado(p, materiais.palha, materiais.madeira, false));

  const porta = new THREE.Mesh(new THREE.BoxGeometry(p.porta.largura * 0.96, p.porta.altura, 0.07), materiais.madeira);
  porta.position.set(p.porta.largura * 0.62, p.porta.altura / 2, p.raio + 0.28);
  porta.rotation.y = 1.45;
  detalhe.add(porta);

  for (const poste of p.postes) {
    const m = posteEsculpido(poste.altura, materiais, true);
    m.position.set(poste.x, 0, poste.z);
    detalhe.add(m);
  }
  for (const s of [-1, 1]) {
    const pele = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 1.4), materiais.pele);
    pele.position.set(s * 1.62, 1.48, p.raio + 0.04);
    pele.rotation.y = s * 0.12;
    detalhe.add(pele);
    const pote = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.18, 0.42, 10), materiais.madeira);
    pote.position.set(s * 1.78, 0.21, p.raio + 0.48);
    detalhe.add(pote);
    const cesto = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.16, 0.26, 8), materiais.palha);
    cesto.position.set(s * 2.15, 0.13, p.raio + 0.28);
    detalhe.add(cesto);
  }
  const degrau = new THREE.Mesh(new THREE.BoxGeometry(1.85, p.degrau, 0.72), materiais.madeira);
  degrau.position.set(0, p.degrau / 2, p.raio + 0.34);
  detalhe.add(degrau);

  const dentro = interior(p, materiais);
  detalhe.add(dentro);

  simples.add(paredes(p, materiais.madeira));
  simples.add(telhado(p, materiais.palha, materiais.madeira, true));
  for (const poste of p.postes) {
    const m = posteEsculpido(poste.altura, materiais, false);
    m.position.set(poste.x, 0, poste.z);
    simples.add(m);
  }

  const colisores = [];
  const marcas = [];
  const rotCabana = new THREE.Quaternion().setFromAxisAngle(EIXO_Y, c.giro);
  for (const cx of caixasDaCabana(p)) {
    const [wx, wz] = paraMundo(c, cx.c[0], cx.c[2]);
    const giro = c.giro + cx.giro;
    const rot = new THREE.Quaternion().setFromAxisAngle(EIXO_Y, giro);
    const centro = { x: wx, y: c.y + cx.c[1], z: wz };
    const meias = { x: cx.h[0], y: cx.h[1], z: cx.h[2] };
    colisores.push(fisica.adicionarCaixa(centro, meias, rot));
    marcas.push({ c: centro, h: meias, giro });
  }
  const casco = cascoTelhado(p);
  colisores.push(fisica.adicionarConvexo(new Float32Array(casco), { x: c.x, y: c.y, z: c.z }, rotCabana));

  return {
    grupo,
    colisores,
    marcas,
    atualizar(olho) {
      const d = Math.hypot(olho.x - c.x, olho.z - c.z);
      const longe = d > 42;
      detalhe.visible = !longe;
      simples.visible = longe;
      dentro.visible = d < 26;
    },
    liberar() {
      for (const col of colisores) fisica.removerColisor(col);
      grupo.traverse((o) => o.geometry?.dispose());
      grupo.removeFromParent();
    },
  };
}
