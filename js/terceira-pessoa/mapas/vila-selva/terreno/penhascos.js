import * as THREE from "three";
import { criarRuido, misturar, suave } from "../../../menus/comum/ruido.js";
import { malhaDeGrade } from "./grade.js";

const ruido = criarRuido(3391);

function sombraPorAvanco(geo, avanco) {
  const pos = geo.attributes.position;
  const cor = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i += 1) {
    const a = avanco[i];
    cor[i * 3] = cor[i * 3 + 1] = cor[i * 3 + 2] = a;
  }
  geo.setAttribute("color", new THREE.BufferAttribute(cor, 3));
  return geo;
}

/** Perfil em degraus: patamares de estrato com recuos entre eles. */
function estrato(u, y, semente) {
  const camada = y * 0.16 + ruido(u * 0.03 + semente, 2.1) * 0.7;
  const f = camada - Math.floor(camada);
  const degrau = suave(0.0, 0.2, f) * (1 - suave(0.8, 1, f));
  const blocos = ruido.fbm(u * 0.08 + semente, y * 0.06, 3);
  const pilares = ruido(u * 0.05 + semente, 7.3);
  const fendas = Math.pow(1 - Math.abs(ruido(u * 0.12 + semente * 3, y * 0.015)), 5);
  return degrau * 1.8 + blocos * 4 + pilares * 4 - fendas * 2.6;
}

/**
 * Paredão em camadas ao longo de uma linha XZ. A face olha para a esquerda do sentido da linha
 * quando `lado` = 1.
 */
export function geometriaPenhasco({ pontos, base, topo, lado = 1, semente = 1, recuo = 0, celula = 1.6, abertura = null }) {
  const trechos = [];
  let total = 0;
  for (let i = 0; i < pontos.length - 1; i += 1) {
    const a = pontos[i];
    const b = pontos[i + 1];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    trechos.push({ a, b, l, ini: total });
    total += l;
  }
  const nx = Math.ceil(total / celula) + 1;
  const ny = Math.ceil(((topo(0.5, 0, 0) - base) / celula) * 1.3) + 2;
  const tons = [];
  const amostra = (u) => {
    const t = trechos.find((q) => u <= q.ini + q.l) ?? trechos[trechos.length - 1];
    const k = (u - t.ini) / t.l;
    const dx = (t.b[0] - t.a[0]) / t.l;
    const dz = (t.b[1] - t.a[1]) / t.l;
    return { x: misturar(t.a[0], t.b[0], k), z: misturar(t.a[1], t.b[1], k), nx: -dz * lado, nz: dx * lado };
  };
  const geo = malhaDeGrade(nx, ny + 3, (i, j, p) => {
    const u = (i / (nx - 1)) * total;
    const s = amostra(u);
    const alto = topo(u / total, s.x, s.z);
    if (j >= ny) {
      /* Tampo que recua para trás do paredão. */
      const k = j - ny + 1;
      p[0] = s.x - s.nx * (k * 8);
      p[1] = alto + 0.5 + k * 1.5;
      p[2] = s.z - s.nz * (k * 8);
      tons.push(0.85);
      return;
    }
    const t = j / (ny - 1);
    const y = misturar(base, alto, t);
    const e = estrato(u, y, semente);
    let d = e + (1 - t) * 4 - recuo;
    if (abertura) d = abertura(d, s.x, s.z, y);
    d *= misturar(1, 0.4, suave(0.85, 1, t));
    p[0] = s.x + s.nx * d;
    p[1] = y;
    p[2] = s.z + s.nz * d;
    const media = (estrato(u - 3, y, semente) + estrato(u + 3, y, semente) + estrato(u, y + 3, semente) + estrato(u, y - 3, semente)) / 4;
    tons.push(THREE.MathUtils.clamp(0.9 + (e - media) * 0.25, 0.5, 1.1));
  }, lado < 0);
  return sombraPorAvanco(geo, tons);
}

/** Afloramento isolado de rocha em camadas. */
export function geometriaAfloramento({ raio, altura, semente = 5 }) {
  const lados = 40;
  const faixas = 36;
  const tons = [];
  const geo = malhaDeGrade(lados + 1, faixas + 1, (i, j, p) => {
    const a = ((i % lados) / lados) * Math.PI * 2;
    const t = j / faixas;
    const y = misturar(altura, -4, t);
    const u = (Math.cos(a) + Math.sin(a) * 0.5) * raio;
    const e = estrato(u, y, semente);
    const forma = 1 + ruido(Math.cos(a) * 1.2 + semente, Math.sin(a) * 1.2) * 0.25;
    let r = raio * forma * misturar(0.72, 1.25, t) + e * 0.45;
    if (j === 0) r *= 0.05;
    else if (j === 1) r *= 0.65;
    p[0] = Math.cos(a) * r + (1 - t) * 1.2;
    p[1] = y + (j < 3 ? ruido(a * 2, semente) : 0);
    p[2] = Math.sin(a) * r;
    const media = (estrato(u + 2.5, y, semente) + estrato(u - 2.5, y, semente)) / 2;
    tons.push(THREE.MathUtils.clamp(0.9 + (e - media) * 0.2, 0.5, 1.1) * misturar(1, 0.75, suave(0.7, 1, t)));
  }, false);
  return sombraPorAvanco(geo, tons);
}
