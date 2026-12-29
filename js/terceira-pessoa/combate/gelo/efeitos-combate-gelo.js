import * as THREE from "three";

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const CIMA = V(0, 1, 0);
const FRENTE = V(0, 0, 1);

function texturaGeada() {
  const n = 128;
  const dados = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y += 1) {
    for (let x = 0; x < n; x += 1) {
      const dx = (x + 0.5) / n - 0.5;
      const dy = (y + 0.5) / n - 0.5;
      const r = Math.hypot(dx, dy) * 2;
      const a = Math.atan2(dy, dx);
      const ruido = 0.5 + 0.25 * Math.sin(x * 0.37 + y * 0.21) + 0.25 * Math.sin(x * 0.13 - y * 0.41);
      const veio = Math.abs(Math.cos(a * 9 + ruido * 0.4)) ** 12;
      const borda = Math.max(0, 1 - r / (0.85 + 0.15 * Math.sin(a * 5)));
      const k = Math.min(1, borda * 1.8) * (0.35 + 0.35 * ruido + 0.3 * veio);
      const i = (y * n + x) * 4;
      dados[i] = 220;
      dados[i + 1] = 245;
      dados[i + 2] = 255;
      dados[i + 3] = Math.round(255 * Math.min(1, k * 1.6));
    }
  }
  const tex = new THREE.DataTexture(dados, n, n);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Cristais, estilhaços, espinhos e geada dos poderes de gelo. */
export function criarEfeitosCombateGelo(cena) {
  const raiz = new THREE.Group();
  raiz.name = "combate-gelo";
  cena.add(raiz);

  const geoCristal = new THREE.OctahedronGeometry(1, 0);
  const geoEspinho = new THREE.LatheGeometry(
    [[0.13, 0], [0.15, 0.45], [0.1, 0.75], [0, 1]].map(([r, y]) => new THREE.Vector2(r, y)),
    6,
  );
  const geoPlano = new THREE.PlaneGeometry(1, 1);
  const tex = texturaGeada();
  const matGelo = new THREE.MeshStandardMaterial({
    color: 0xa8dcff, emissive: 0x2a88e0, emissiveIntensity: 0.8, roughness: 0.08, metalness: 0.15,
    transparent: true, opacity: 0.82, flatShading: true,
  });
  const matBrilho = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0.5, 1.4, 2.4), transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
  });
  const matGeada = new THREE.MeshBasicMaterial({
    map: tex, color: 0xa8d8ff, transparent: true, opacity: 0.55, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
  const matCasca = new THREE.MeshStandardMaterial({
    color: 0xa8dcff, emissive: 0x2a78c0, emissiveIntensity: 0.5, roughness: 0.05, metalness: 0.2,
    transparent: true, opacity: 0.32, depthWrite: false, flatShading: true,
  });

  const malha = (geo, mat, pai = raiz) => {
    const m = new THREE.Mesh(geo, mat);
    pai.add(m);
    return m;
  };

  /** Lança de gelo apontada para +Z. */
  function criarLanca() {
    const g = new THREE.Group();
    malha(geoCristal, matGelo, g).scale.set(0.07, 0.07, 0.4);
    malha(geoCristal, matBrilho, g).scale.set(0.11, 0.11, 0.5);
    const rastro = malha(geoCristal, matBrilho, g);
    rastro.scale.set(0.04, 0.04, 0.8);
    rastro.position.z = -0.7;
    g.visible = false;
    raiz.add(g);
    return g;
  }

  /* Cristais que orbitam as mãos. */
  const orbitas = Array.from({ length: 6 }, () => {
    const m = malha(geoCristal, matGelo);
    m.visible = false;
    return m;
  });
  const nucleo = malha(geoCristal, matBrilho);
  nucleo.visible = false;

  const estilhacos = Array.from({ length: 60 }, () => {
    const m = malha(geoCristal, matGelo);
    m.visible = false;
    return { m, v: V(), giro: V(), t: 0, vida: 0, tamanho: 0 };
  });
  const espinhos = Array.from({ length: 70 }, () => {
    const m = malha(geoEspinho, matGelo);
    m.visible = false;
    return { m, t: 0, vida: 0, escala: V() };
  });
  const manchas = Array.from({ length: 16 }, () => {
    const m = malha(geoPlano, matGeada);
    m.visible = false;
    return { m, t: 0, vida: 0, tamanho: 0 };
  });
  const cascas = Array.from({ length: 6 }, () => {
    const g = new THREE.Group();
    const casca = malha(geoEspinho, matCasca, g);
    casca.scale.set(3.2, 2.1, 3);
    casca.position.y = -1.3;
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 7) * Math.PI * 2;
      const e = malha(geoEspinho, matGelo, g);
      e.position.set(Math.cos(a) * 0.3, -1.3, Math.sin(a) * 0.3);
      e.rotation.set(Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35);
      e.scale.set(0.8, 0.8 + (i % 3) * 0.35, 0.8);
    }
    g.visible = false;
    raiz.add(g);
    return { g, dona: null, parte: null, t: 0 };
  });

  let iEstilhaco = 0;
  let iEspinho = 0;
  let iMancha = 0;
  let tempo = 0;
  const q = new THREE.Quaternion();
  const inclinacao = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const tmp = V();

  function espinho(posicao, normal, altura, largura, atraso = 0, vida = 1.6, abertura = 0.5) {
    const e = espinhos[iEspinho];
    iEspinho = (iEspinho + 1) % espinhos.length;
    e.m.position.copy(posicao);
    q.setFromUnitVectors(CIMA, normal);
    inclinacao.setFromEuler(euler.set((Math.random() - 0.5) * abertura, Math.random() * 6, (Math.random() - 0.5) * abertura));
    e.m.quaternion.copy(q).multiply(inclinacao);
    e.escala.set(largura, altura, largura);
    e.t = -atraso;
    e.vida = vida;
    e.m.visible = false;
  }

  function geada(posicao, normal, tamanho, vida = 2.5, atraso = 0) {
    const g = manchas[iMancha];
    iMancha = (iMancha + 1) % manchas.length;
    g.m.position.copy(posicao).addScaledVector(normal, 0.02);
    g.m.quaternion.setFromUnitVectors(FRENTE, normal);
    g.m.rotateZ(Math.random() * Math.PI * 2);
    g.tamanho = tamanho;
    g.t = -atraso;
    g.vida = vida;
    g.m.visible = false;
  }

  return {
    criarLanca,
    espinho,
    geada,
    estilhacar(posicao, normal, quantidade, forca = 1) {
      for (let i = 0; i < quantidade; i += 1) {
        const e = estilhacos[iEstilhaco];
        iEstilhaco = (iEstilhaco + 1) % estilhacos.length;
        e.m.position.copy(posicao);
        e.v.set(Math.random() - 0.5, Math.random() * 0.8, Math.random() - 0.5).multiplyScalar(4 * forca).addScaledVector(normal, 1.5 * forca);
        e.giro.set(Math.random() * 12, Math.random() * 12, 0);
        e.t = 0;
        e.vida = 0.5 + Math.random() * 0.4;
        e.tamanho = (0.02 + Math.random() * 0.03) * (0.7 + forca * 0.3);
        e.m.visible = true;
      }
    },
    /** Casca de gelo em volta de quem foi congelado. */
    envolver(parte) {
      const dona = parte.dona;
      if (!dona || !(dona.congelada > 0)) return;
      const c = cascas.find((x) => x.dona === dona) ?? cascas.find((x) => !x.dona);
      if (!c) return;
      if (c.dona !== dona) c.t = 0;
      c.dona = dona;
      c.parte = parte;
      c.g.visible = true;
      c.g.position.copy(parte.centro);
    },
    orbitar(palmas, peso, carga, centro) {
      orbitas.forEach((m, i) => {
        m.visible = peso > 0.05;
        if (!m.visible) return;
        const p = i % 2 ? palmas.Left : palmas.Right;
        const a = tempo * (3 + carga * 6) + (i >> 1) * ((Math.PI * 2) / 3);
        const r = 0.09;
        m.position.set(p.x + Math.cos(a) * r, p.y + 0.04 + Math.sin(a * 1.3) * 0.03, p.z + Math.sin(a) * r);
        if (carga > 0) m.position.lerp(tmp.set(centro.x + Math.cos(a + i) * 0.16, centro.y + Math.sin(a * 2 + i) * 0.08, centro.z + Math.sin(a + i) * 0.16), Math.min(1, carga * 2));
        m.rotation.set(a, a * 0.7, 0);
        const s = 0.014 * peso;
        m.scale.set(s, s * 2.4, s);
      });
      nucleo.visible = carga > 0.01;
      if (nucleo.visible) {
        nucleo.position.copy(centro);
        nucleo.rotation.set(tempo * 2, tempo * 3, 0);
        nucleo.scale.setScalar(0.03 + carga * 0.09);
      }
    },
    atualizar(dt) {
      tempo += dt;
      for (const e of estilhacos) {
        if (!e.m.visible) continue;
        e.t += dt;
        if (e.t >= e.vida) {
          e.m.visible = false;
          continue;
        }
        e.v.y -= 9.8 * dt;
        e.m.position.addScaledVector(e.v, dt);
        e.m.rotation.x += e.giro.x * dt;
        e.m.rotation.y += e.giro.y * dt;
        const s = e.tamanho * (1 - e.t / e.vida);
        e.m.scale.set(s, s * 2, s);
      }
      for (const e of espinhos) {
        if (e.vida <= 0) continue;
        e.t += dt;
        if (e.t < 0) continue;
        if (e.t >= e.vida) {
          e.vida = 0;
          e.m.visible = false;
          continue;
        }
        e.m.visible = true;
        const sobe = Math.min(1, e.t / 0.12);
        const desce = Math.min(1, (e.vida - e.t) / 0.4);
        const k = Math.max(0.001, (1 - (1 - sobe) ** 3) * desce);
        e.m.scale.set(e.escala.x * (0.4 + 0.6 * k), e.escala.y * k, e.escala.z * (0.4 + 0.6 * k));
      }
      for (const g of manchas) {
        if (g.vida <= 0) continue;
        g.t += dt;
        if (g.t < 0) continue;
        if (g.t >= g.vida) {
          g.vida = 0;
          g.m.visible = false;
          continue;
        }
        g.m.visible = true;
        const k = Math.min(1, g.t / 0.2) * Math.min(1, (g.vida - g.t) / 0.6);
        g.m.scale.setScalar(Math.max(0.001, g.tamanho * k));
      }
      for (const c of cascas) {
        if (!c.dona) continue;
        if (!(c.dona.congelada > 0) || !c.parte.atingivel) {
          tmp.copy(c.g.position);
          c.dona = null;
          c.parte = null;
          c.g.visible = false;
          this.estilhacar(tmp, CIMA, 10, 0.8);
          continue;
        }
        c.t += dt;
        c.g.position.copy(c.parte.centro);
        c.g.scale.setScalar(Math.max(0.01, Math.min(1, c.t / 0.15)));
      }
    },
    limpar() {
      for (const e of estilhacos) e.m.visible = false;
      for (const e of [...espinhos, ...manchas]) {
        e.vida = 0;
        e.m.visible = false;
      }
      for (const c of cascas) {
        c.dona = null;
        c.parte = null;
        c.g.visible = false;
      }
      for (const m of orbitas) m.visible = false;
      nucleo.visible = false;
    },
    liberar() {
      raiz.removeFromParent();
      for (const d of [geoCristal, geoEspinho, geoPlano, tex, matGelo, matBrilho, matGeada, matCasca]) d.dispose();
    },
  };
}
