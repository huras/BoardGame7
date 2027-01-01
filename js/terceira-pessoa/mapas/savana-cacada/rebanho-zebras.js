import { criarSorteio, limitar } from "../../menus/comum/ruido.js";
import { AREA, BANDOS, TRONCOS, alturaTerreno, chaoLivre, dentroDaArea, limiteLeste } from "./layout-cacada.js";

export const ZEBRA = {
  porBando: 4,
  passo: 1.1,
  galope: 7.5,
  /** Distância em que percebem a caçadora (m). */
  percepcao: { agachada: 7, parada: 14, andando: 22, correndo: 42 },
  velocidadeCorrida: 3.2,
  /** Quanto tempo no alerta até disparar (s). */
  paciencia: 1.6,
  tempoFuga: 5,
  raioAlarme: 22,
  raioImpacto: 16,
  tempoCaida: 5,
  distanciaRenascer: 75,
  raioPasto: 9,
  folga: 1.6,
};

/**
 * Distância em que uma zebra percebe a caçadora.
 * @param {{ velocidade: number, agachado: number }} c agachado 0..1
 */
export function alcancePercepcao({ velocidade, agachado }) {
  const p = ZEBRA.percepcao;
  const emPe = p.parada + (p.andando - p.parada) * limitar(velocidade / 1.5, 0, 1) + (p.correndo - p.andando) * limitar((velocidade - 1.5) / (ZEBRA.velocidadeCorrida - 1.5), 0, 1);
  const a = limitar(agachado, 0, 1);
  return emPe + (p.agachada + velocidade * 1.2 - emPe) * a;
}

const angulo = (de, para) => Math.atan2(Math.sin(para - de), Math.cos(para - de));

/** Ponto livre perto de (cx, cz). */
export function sortearPerto(cx, cz, raio, s, folga = ZEBRA.folga) {
  for (let i = 0; i < 40; i += 1) {
    const a = s() * Math.PI * 2;
    const r = Math.sqrt(s()) * raio;
    const x = cx + Math.cos(a) * r;
    const z = cz + Math.sin(a) * r;
    if (chaoLivre(x, z, folga)) return { x, z };
  }
  return null;
}

/** Ponto livre longe da caçadora. */
export function sortearLonge(de, s, minimo = ZEBRA.distanciaRenascer) {
  let melhor = null;
  let maior = -1;
  for (let i = 0; i < 120; i += 1) {
    const z = AREA.z0 + 10 + s() * (AREA.z1 - AREA.z0 - 40);
    const x = AREA.x0 + 10 + s() * (limiteLeste(z) - AREA.x0 - 20);
    if (!chaoLivre(x, z, 3)) continue;
    const d = Math.hypot(x - de.x, z - de.z);
    if (d >= minimo) return { x, z };
    if (d > maior) {
      maior = d;
      melhor = { x, z };
    }
  }
  return melhor ?? { ...BANDOS[BANDOS.length - 1] };
}

/** Comportamento dos bandos de zebras e contagem da caçada. */
export function criarRebanho({ semente = 77, licao = false, pontoLicao = BANDOS[0] } = {}) {
  let s = criarSorteio(semente);
  const bandos = (licao ? [pontoLicao] : BANDOS).map((b) => ({ x: b.x, z: b.z, membros: [] }));
  const zebras = [];
  let cacadas = 0;
  let ignorarCacadora = false;
  const porBando = licao ? 1 : ZEBRA.porBando;

  for (const bando of bandos) {
    for (let i = 0; i < porBando; i += 1) {
      const z = { bando, estado: "pastar", posicao: { x: 0, y: 0, z: 0 }, rumo: 0, velocidade: 0, tempo: 0, pasto: { x: 0, z: 0 }, destino: null, ameaca: { x: 0, z: 0 }, espera: 0, atraso: 0, lado: 1, geracao: 0 };
      bando.membros.push(z);
      zebras.push(z);
    }
  }

  function colocar(z, p) {
    z.posicao.x = p.x;
    z.posicao.z = p.z;
    z.posicao.y = alturaTerreno(p.x, p.z);
    z.pasto.x = p.x;
    z.pasto.z = p.z;
    z.rumo = s() * Math.PI * 2;
    z.velocidade = 0;
    z.destino = null;
    z.espera = 1 + s() * 6;
    z.atraso = 0;
    z.lado = s() < 0.5 ? -1 : 1;
    z.geracao += 1;
    z.desvio = false;
    z.tempoDesvio = 0;
    mudar(z, "pastar");
  }

  function mudar(z, estado) {
    z.estado = estado;
    z.tempo = 0;
    if (estado !== "pastar") z.destino = null;
  }

  function reiniciar() {
    s = criarSorteio(semente);
    cacadas = 0;
    bandos.forEach((b, i) => {
      const origem = licao ? pontoLicao : BANDOS[i];
      b.x = origem.x;
      b.z = origem.z;
      const posto = licao ? (chaoLivre(origem.x, origem.z, 1.2) ? origem : sortearPerto(origem.x, origem.z, ZEBRA.raioPasto, s) ?? origem) : (sortearPerto(b.x, b.z, ZEBRA.raioPasto, s) ?? b);
      for (const z of b.membros) colocar(z, posto);
    });
  }
  reiniciar();

  function fugir(z, origem, atraso = 0) {
    if (z.estado === "caida") return;
    z.ameaca.x = origem.x;
    z.ameaca.z = origem.z;
    if (z.estado === "fugir") {
      z.tempo = Math.min(z.tempo, ZEBRA.tempoFuga * 0.5);
      return;
    }
    mudar(z, "fugir");
    z.atraso = atraso;
  }

  /** Assusta a zebra e as companheiras de bando por perto. */
  function assustar(z, origem) {
    fugir(z, origem);
    for (const o of z.bando.membros) {
      if (o === z || o.estado === "caida") continue;
      const d = Math.hypot(o.posicao.x - z.posicao.x, o.posicao.z - z.posicao.z);
      if (d < ZEBRA.raioAlarme) fugir(o, origem, o.estado === "fugir" ? 0 : 0.15 + d * 0.03);
    }
  }

  /** Ruído no chão: lança que errou, explosão. */
  function assustarEm(ponto, raio = ZEBRA.raioImpacto) {
    for (const z of zebras) {
      if (z.estado === "caida") continue;
      if (Math.hypot(z.posicao.x - ponto.x, z.posicao.z - ponto.z) < raio) assustar(z, ponto);
    }
  }

  function abater(z, direcao = null) {
    if (z.estado === "caida") return false;
    const origem = direcao ? { x: z.posicao.x - direcao.x * 10, z: z.posicao.z - direcao.z * 10 } : z.posicao;
    assustar(z, origem);
    mudar(z, "caida");
    if (direcao) {
      /* Tomba para o lado oposto ao golpe. */
      const ladoX = Math.cos(z.rumo);
      const ladoZ = -Math.sin(z.rumo);
      z.lado = direcao.x * ladoX + direcao.z * ladoZ > 0 ? 1 : -1;
    }
    cacadas += 1;
    return true;
  }

  function renascer(z, cacadora) {
    const vivos = z.bando.membros.filter((o) => o !== z && o.estado !== "caida");
    const longe = vivos.find((o) => Math.hypot(o.posicao.x - cacadora.x, o.posicao.z - cacadora.z) > ZEBRA.distanciaRenascer);
    const p = (longe && sortearPerto(longe.posicao.x, longe.posicao.z, ZEBRA.raioPasto, s)) || sortearLonge(cacadora, s);
    colocar(z, p);
  }

  /** Mantém a zebra dentro da área, fora da água e longe dos troncos. */
  function restringir(z, ax, az) {
    const p = z.posicao;
    for (const t of TRONCOS) {
      const dx = p.x - t.x;
      const dz = p.z - t.z;
      const min = t.raio + 1.2;
      const d2 = dx * dx + dz * dz;
      if (d2 < min * min) {
        const d = Math.sqrt(d2) || 1;
        p.x = t.x + (dx / d) * min;
        p.z = t.z + (dz / d) * min;
      }
    }
    if (!dentroDaArea(p.x, p.z, 1.2)) {
      p.x = ax;
      p.z = az;
      return false;
    }
    return true;
  }

  /** Escolhe um rumo livre o mais perto possível do desejado. */
  function rumoLivre(z, desejado, olhar = 5) {
    const p = z.posicao;
    if (z.desvio && z.tempoDesvio > 0) return z.desvioRumo;
    for (const desvio of [0, 0.6, -0.6, 1.2, -1.2, 1.9, -1.9, 2.6, -2.6]) {
      const r = desejado + desvio * z.lado;
      const x = p.x + Math.sin(r) * olhar;
      const zz = p.z + Math.cos(r) * olhar;
      if (chaoLivre(x, zz, 1.4) && dentroDaArea(x, zz, 4)) {
        if (desvio) {
          z.desvio = true;
          z.desvioRumo = r;
          z.tempoDesvio = 0.8;
        }
        return r;
      }
    }
    return Math.atan2(AREA.x0 + 80 - p.x, (AREA.z0 + AREA.z1) / 2 - p.z);
  }

  function andar(z, dt, rumoAlvo, velAlvo, giro) {
    const falta = angulo(z.rumo, rumoAlvo);
    z.rumo += limitar(falta, -giro * dt, giro * dt);
    const alvo = velAlvo * (Math.abs(falta) > 1.6 ? 0.4 : 1);
    z.velocidade += limitar(alvo - z.velocidade, -12 * dt, 10 * dt);
    if (z.velocidade < 1e-3) {
      z.velocidade = 0;
      return true;
    }
    const ax = z.posicao.x;
    const az = z.posicao.z;
    z.posicao.x += Math.sin(z.rumo) * z.velocidade * dt;
    z.posicao.z += Math.cos(z.rumo) * z.velocidade * dt;
    const livre = restringir(z, ax, az);
    if (!livre) z.velocidade *= 0.5;
    z.posicao.y = alturaTerreno(z.posicao.x, z.posicao.z);
    return livre;
  }

  /** @param {{ x: number, z: number, velocidade: number, agachado: number }} c */
  function atualizar(dt, c) {
    const cacadora = ignorarCacadora ? { x: 1e4, z: 1e4, velocidade: 0, agachado: 0 } : c;
    const alcance = alcancePercepcao(cacadora);
    c = cacadora;
    for (const z of zebras) {
      z.tempo += dt;
      const d = Math.hypot(c.x - z.posicao.x, c.z - z.posicao.z);
      if (z.estado === "caida") {
        z.velocidade = Math.max(0, z.velocidade - 14 * dt);
        if (z.velocidade > 0) andar(z, dt, z.rumo, z.velocidade, 0);
        if (z.tempo >= ZEBRA.tempoCaida) renascer(z, c);
        continue;
      }
      if (z.estado !== "fugir" && d < alcance * 0.55) {
        /* Pega de surpresa pela caçadora agachada, hesita um instante antes de disparar. */
        if (c.agachado > 0.5) {
          assustar(z, c);
          z.atraso = 0.7;
          continue;
        }
        assustar(z, c);
      }
      else if (z.estado === "pastar" && d < alcance) mudar(z, "alerta");

      if (z.estado === "alerta") {
        const para = Math.atan2(c.x - z.posicao.x, c.z - z.posicao.z);
        andar(z, dt, para, 0, 2.5);
        if (d > alcance * 1.15) mudar(z, "pastar");
        else if (z.tempo > ZEBRA.paciencia || (c.velocidade > ZEBRA.velocidadeCorrida * 0.6 && c.agachado < 0.5)) assustar(z, c);
      }

      if (z.estado === "fugir") {
        if (z.atraso > 0) {
          z.atraso -= dt;
          andar(z, dt, z.rumo, 0, 0);
          continue;
        }
        if (d < alcance * 1.3) {
          z.ameaca.x = c.x;
          z.ameaca.z = c.z;
          z.tempo = 0;
        }
        if (z.tempoDesvio > 0) z.tempoDesvio -= dt;
        const fuga = Math.atan2(z.posicao.x - z.ameaca.x, z.posicao.z - z.ameaca.z);
        andar(z, dt, rumoLivre(z, fuga, 6), ZEBRA.galope, 3.2);
        if (z.tempo > ZEBRA.tempoFuga) {
          if (licao && !ignorarCacadora) {
            colocar(z, sortearLonge(c, s));
            continue;
          }
          z.pasto.x = z.posicao.x;
          z.pasto.z = z.posicao.z;
          z.espera = 2;
          mudar(z, "pastar");
        }
        continue;
      }

      if (z.estado === "pastar") {
        if (z.destino) {
          const dx = z.destino.x - z.posicao.x;
          const dz = z.destino.z - z.posicao.z;
          const r = Math.atan2(dx, dz);
          const ok = andar(z, dt, r, ZEBRA.passo, 1.6);
          if (!ok || dx * dx + dz * dz < 0.3 || z.tempo > 14) {
            z.destino = null;
            z.espera = 3 + s() * 7;
          }
        } else {
          andar(z, dt, z.rumo, 0, 0);
          z.espera -= dt;
          if (z.espera <= 0) {
            z.destino = sortearPerto(z.pasto.x, z.pasto.z, ZEBRA.raioPasto, s);
            z.tempo = 0;
            if (!z.destino) z.espera = 2;
          }
        }
      }
    }

    /* Afasta zebras grudadas umas nas outras. */
    for (const b of bandos) {
      for (let i = 0; i < b.membros.length; i += 1) {
        const a = b.membros[i];
        if (a.estado === "caida") continue;
        for (let j = i + 1; j < b.membros.length; j += 1) {
          const o = b.membros[j];
          if (o.estado === "caida") continue;
          const dx = o.posicao.x - a.posicao.x;
          const dz = o.posicao.z - a.posicao.z;
          const dist = Math.hypot(dx, dz);
          if (dist >= 2 || dist < 1e-4) continue;
          const e = ((2 - dist) / 2) * Math.min(1, dt * 4);
          for (const [z, k] of [[a, -1], [o, 1]]) {
            const nx = z.posicao.x + (dx / dist) * e * k;
            const nz = z.posicao.z + (dz / dist) * e * k;
            if (chaoLivre(nx, nz, 1.2)) {
              z.posicao.x = nx;
              z.posicao.z = nz;
            }
          }
        }
      }
    }
  }

  return {
    zebras,
    bandos,
    atualizar,
    abater,
    assustar,
    assustarEm,
    reiniciar,
    get cacadas() {
      return cacadas;
    },
    definirIgnorarCacadora(valor) {
      ignorarCacadora = !!valor;
    },
    get ignorandoCacadora() {
      return ignorarCacadora;
    },
  };
}
