import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { criarSorteio } from "../../../menus/comum/ruido.js";
import { geometriaPedra } from "../canion/canion.js";
import { MOEDAS, PEDAGIO, alturaTerreno } from "../layout/layout-ponte.js";

const ALCANCE = 1.3;
const RAIO = 0.11;

/** Moeda de prata com borda saliente e relevo no meio. */
function geometriaMoeda() {
  const perfil = [
    [0, -0.012], [RAIO * 0.8, -0.012], [RAIO * 0.86, -0.018], [RAIO, -0.016],
    [RAIO, 0.016], [RAIO * 0.86, 0.018], [RAIO * 0.8, 0.012], [0, 0.012],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const disco = new THREE.LatheGeometry(perfil, 24);
  const relevo = new THREE.CylinderGeometry(RAIO * 0.45, RAIO * 0.45, 0.034, 6);
  const geo = mergeGeometries([disco, relevo]);
  disco.dispose();
  relevo.dispose();
  return geo.rotateX(Math.PI / 2);
}

function texturaBrilho() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const ctx = c.getContext("2d");
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.2, "rgba(220,235,255,0.45)");
  g.addColorStop(1, "rgba(200,220,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Moedas de prata escondidas na margem de cá, recolhidas ao passar por cima. */
export function criarMoedas({ grupo, recursos, aoColetar }) {
  const raiz = new THREE.Group();
  raiz.name = "ponte-selva:moedas";
  grupo.add(raiz);
  const geo = geometriaMoeda();
  const prata = new THREE.MeshStandardMaterial({ color: 0xd8dde4, metalness: 1, roughness: 0.22, emissive: 0x6a7480, emissiveIntensity: 0.6 });
  const brilho = texturaBrilho();
  const halo = new THREE.SpriteMaterial({ map: brilho, color: 0xcfe0ff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  const pedra = geometriaPedra(23, 1);
  const vaso = new THREE.LatheGeometry([[0, 0], [0.12, 0.02], [0.18, 0.12], [0.15, 0.24], [0.1, 0.28], [0.12, 0.3]].map(([x, y]) => new THREE.Vector2(x, y)), 12);
  const barro = recursos.atmosfera.aplicar(new THREE.MeshStandardMaterial({ color: 0x7a4a30, roughness: 0.9, side: THREE.DoubleSide }), { chave: "barro" });
  const s = criarSorteio(4040);

  const moedas = MOEDAS.map((def) => {
    const [x, y, z] = def.posicao;
    const chao = alturaTerreno(x, z);
    const malha = new THREE.Mesh(geo, prata);
    malha.castShadow = true;
    const luz = new THREE.Sprite(halo.clone());
    luz.scale.setScalar(0.7);
    raiz.add(malha, luz);
    /* Esconderijos: um vaso de barro cercado de pedras. */
    if (def.tipo === "esconderijo") {
      const v = new THREE.Mesh(vaso, barro);
      v.position.set(x, chao - 0.02, z);
      v.rotation.set(0.15, s() * 6, 0.1);
      v.castShadow = v.receiveShadow = true;
      raiz.add(v);
    }
    if (def.tipo !== "trilha") {
      for (let i = 0; i < 4; i += 1) {
        const a = (i / 4) * Math.PI * 2 + s();
        const p = new THREE.Mesh(pedra, recursos.materiais.rocha);
        const px = x + Math.cos(a) * 0.45;
        const pz = z + Math.sin(a) * 0.45;
        p.position.set(px, alturaTerreno(px, pz), pz);
        p.scale.setScalar(0.12 + s() * 0.1);
        p.rotation.y = s() * 6;
        p.castShadow = p.receiveShadow = true;
        raiz.add(p);
      }
    }
    return { def, malha, luz, x, y, z, fase: s() * 6.28, coletada: false, sumindo: 0 };
  });

  let tempo = 0;
  return {
    grupo: raiz,
    moedas,
    atualizar(dt, foco) {
      tempo += dt;
      for (const m of moedas) {
        if (m.coletada) {
          if (m.sumindo <= 0) continue;
          m.sumindo = Math.max(0, m.sumindo - dt * 2.5);
          m.malha.position.y += dt * 1.6;
          m.malha.rotation.y += dt * 18;
          m.malha.scale.setScalar(Math.max(0.001, m.sumindo));
          m.luz.position.copy(m.malha.position);
          m.luz.scale.setScalar(0.7 + (1 - m.sumindo) * 0.8);
          m.luz.material.opacity = m.sumindo;
          if (m.sumindo === 0) m.malha.visible = m.luz.visible = false;
          continue;
        }
        const t = tempo + m.fase;
        m.malha.position.set(m.x, m.y + Math.sin(t * 2) * 0.05, m.z);
        m.malha.rotation.y = t * 2.2;
        m.luz.position.copy(m.malha.position);
        m.luz.material.opacity = 0.35 + 0.35 * Math.max(0, Math.sin(t * 3)) ** 4;
        if (Math.hypot(foco.x - m.x, foco.z - m.z) < ALCANCE && Math.abs(foco.y - m.y) < 1.6) {
          m.coletada = true;
          m.sumindo = 1;
          aoColetar(m.def);
        }
      }
    },
    reiniciar() {
      for (const m of moedas) {
        m.coletada = false;
        m.sumindo = 0;
        m.malha.visible = m.luz.visible = true;
        m.malha.scale.setScalar(1);
        m.luz.scale.setScalar(0.7);
      }
    },
    liberar() {
      raiz.removeFromParent();
      for (const m of moedas) m.luz.material.dispose();
      for (const d of [geo, prata, brilho, halo, pedra, vaso, barro]) d.dispose();
    },
  };
}

/** Contador de moedas no HUD. */
export function criarContadorMoedas(pai) {
  const raiz = document.createElement("div");
  raiz.className = "ponte-moedas";
  raiz.innerHTML = `<span class="ponte-moedas__icone"></span><span class="ponte-moedas__valor"></span><span class="ponte-moedas__rotulo">Pedágio</span>`;
  pai.appendChild(raiz);
  const valor = raiz.querySelector(".ponte-moedas__valor");
  let anterior = -1;
  return {
    definir(quantas, visivel = true) {
      raiz.hidden = !visivel;
      if (quantas === anterior) return;
      const ganhou = anterior >= 0 && quantas > anterior;
      anterior = quantas;
      valor.textContent = `${quantas}/${PEDAGIO}`;
      raiz.classList.toggle("ponte-moedas--completo", quantas >= PEDAGIO);
      if (ganhou) {
        raiz.classList.remove("ponte-moedas--pulso");
        void raiz.offsetWidth;
        raiz.classList.add("ponte-moedas--pulso");
      }
    },
    liberar() {
      raiz.remove();
    },
  };
}
