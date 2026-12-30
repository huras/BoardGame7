import { pontoNaArea } from "./layout-prisao.js";

const diferencaRumo = (de, para) => Math.atan2(Math.sin(para - de), Math.cos(para - de));

function criarSorteio(semente) {
  let s = semente >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function sortearPonto(area, rnd, origem) {
  const folga = 0.3;
  for (let i = 0; i < 40; i += 1) {
    let x;
    let z;
    if (area.raio != null) {
      const ang = rnd() * Math.PI * 2;
      const rMin = (area.furo ?? 0) + folga;
      const rMax = area.raio - folga;
      const r = rMin + rnd() * Math.max(0.04, rMax - rMin);
      x = area.cx + Math.cos(ang) * r;
      z = area.cz + Math.sin(ang) * r;
    } else {
      x = area.x[0] + folga + rnd() * Math.max(0.04, area.x[1] - area.x[0] - folga * 2);
      z = area.z[0] + folga + rnd() * Math.max(0.04, area.z[1] - area.z[0] - folga * 2);
    }
    if (pontoNaArea(area, x, z) && Math.hypot(x - origem.x, z - origem.z) > 0.7) return { x, z };
  }
  return { x: origem.x, z: origem.z };
}

/** Passeio curto dentro da cela: anda até um ponto livre, para e escolhe outro. */
export function criarPasseioCela(area, origem, semente = 1) {
  const rnd = criarSorteio(semente);
  let x = origem.x;
  let z = origem.z;
  let rumo = origem.rumo ?? 0;
  let vx = 0;
  let vz = 0;
  let alvo = null;
  let espera = 0.4 + rnd() * 1.6;
  const rapidez = 0.92;

  return {
    get x() { return x; },
    get z() { return z; },
    get rumo() { return rumo; },
    get vx() { return vx; },
    get vz() { return vz; },
    get andando() { return Math.hypot(vx, vz) > 0.08; },
    moverPara(nx, nz, nrumo, rapidezSeguir = 0) {
      vx = rapidezSeguir;
      vz = 0;
      x = nx;
      z = nz;
      rumo = nrumo;
    },
    atualizar(dt) {
      if (espera > 0) {
        espera -= dt;
        vx = 0;
        vz = 0;
        return;
      }
      if (!alvo) alvo = sortearPonto(area, rnd, { x, z });
      const dx = alvo.x - x;
      const dz = alvo.z - z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.14) {
        vx = 0;
        vz = 0;
        alvo = null;
        espera = 1.3 + rnd() * 2.8;
        return;
      }
      const desejado = Math.atan2(dx, dz);
      rumo += diferencaRumo(rumo, desejado) * (1 - Math.exp(-7 * dt));
      rumo = Math.atan2(Math.sin(rumo), Math.cos(rumo));
      const passo = Math.min(rapidez, dist * 2.4);
      const nx = x + (dx / dist) * passo * dt;
      const nz = z + (dz / dist) * passo * dt;
      if (!pontoNaArea(area, nx, nz)) {
        alvo = null;
        vx = 0;
        vz = 0;
        espera = 0.35;
        return;
      }
      vx = (nx - x) / Math.max(dt, 1e-4);
      vz = (nz - z) / Math.max(dt, 1e-4);
      x = nx;
      z = nz;
    },
  };
}
