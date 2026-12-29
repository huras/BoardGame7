import * as THREE from "three";

const CONFIG = {
  faiscas: { capacidade: 512, tamanho: 0.05, gravidade: 9, vida: [0.18, 0.45], velocidade: [2.2, 6.5] },
  carga: { particulas: 40, raio: [0.18, 0.36], periodo: [0.35, 0.6], tamanho: 0.035 },
  clarao: { vida: 0.07, tamanho: 0.2 },
  impacto: { vida: 0.14, tamanho: 0.42 },
  explosao: { vida: 0.32, onda: 0.42, faiscas: 46 },
  luz: { alcance: 4.5, disparo: 3, impacto: 4, carga: 1.4, explosao: 14, queda: 18 },
  sprites: 16,
};

function texturaCanvas(desenhar) {
  const tamanho = 64;
  const canvas = document.createElement("canvas");
  canvas.width = tamanho;
  canvas.height = tamanho;
  desenhar(canvas.getContext("2d"), tamanho);
  const textura = new THREE.CanvasTexture(canvas);
  textura.colorSpace = THREE.SRGBColorSpace;
  return textura;
}

const texturaRadial = () => texturaCanvas((ctx, t) => {
  const g = ctx.createRadialGradient(t / 2, t / 2, 0, t / 2, t / 2, t / 2);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.25, "rgba(255,255,255,0.85)");
  g.addColorStop(0.6, "rgba(255,255,255,0.22)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, t, t);
});

/** Anel de onda de choque: borda clara com miolo vazado. */
const texturaAnel = () => texturaCanvas((ctx, t) => {
  const g = ctx.createRadialGradient(t / 2, t / 2, 0, t / 2, t / 2, t / 2);
  g.addColorStop(0, "rgba(255,255,255,0)");
  g.addColorStop(0.62, "rgba(255,255,255,0)");
  g.addColorStop(0.82, "rgba(255,255,255,0.9)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, t, t);
});

const entre = ([a, b], t) => a + (b - a) * t;
const u = new THREE.Vector3();
const v = new THREE.Vector3();

/** Direção aleatória num cone em volta de `eixo` (abertura em rad; π = esfera toda). */
export function direcaoNoCone(eixo, abertura, saida) {
  const theta = Math.random() * Math.PI * 2;
  const cos = 1 - Math.random() * (1 - Math.cos(abertura));
  const sen = Math.sqrt(Math.max(0, 1 - cos * cos));
  u.set(Math.abs(eixo.y) < 0.9 ? 0 : 1, Math.abs(eixo.y) < 0.9 ? 1 : 0, 0);
  u.crossVectors(u, eixo).normalize();
  v.crossVectors(eixo, u);
  return saida
    .copy(eixo)
    .multiplyScalar(cos)
    .addScaledVector(u, Math.cos(theta) * sen)
    .addScaledVector(v, Math.sin(theta) * sen);
}

/**
 * Efeitos compartilhados das armas: clarões de boca, faíscas, energia convergindo na carga,
 * explosões com onda de choque e uma única PointLight que pulsa nos eventos
 * (criada uma vez, sem recompilar shaders). Cada faísca guarda a própria cor.
 * @param {THREE.Scene} cena
 */
export function criarVfxArmas(cena) {
  const grupo = new THREE.Group();
  grupo.name = "vfx-armas";
  cena.add(grupo);
  const radial = texturaRadial();
  const anel = texturaAnel();
  const disposaveis = [radial, anel];
  const tmp = new THREE.Vector3();
  const velocidade = new THREE.Vector3();
  const corTmp = new THREE.Color();
  const BRANCO = new THREE.Color(1, 1, 1);

  /* ---------- sprites (clarões, ondas e brilho da carga) ---------- */
  const sprites = Array.from({ length: CONFIG.sprites }, () => {
    const material = new THREE.SpriteMaterial({
      map: radial,
      depthWrite: false,
      transparent: true,
      toneMapped: false,
    });
    disposaveis.push(material);
    const sprite = new THREE.Sprite(material);
    sprite.visible = false;
    sprite.renderOrder = 3;
    grupo.add(sprite);
    return { sprite, material, vida: 0, vidaMax: 1, tamanho: 1, inicio: 1, onda: false };
  });
  const brilhoCarga = sprites.pop();

  /**
   * @param {{ onda?: boolean, inicio?: number }} [opcoes] onda: anel que cresce do `inicio` até 1
   */
  function acenderSprite(posicao, cor, tamanho, vida, { onda = false, inicio = 1 } = {}) {
    const livre = sprites.reduce((a, b) => (b.vida < a.vida ? b : a));
    livre.sprite.position.copy(posicao);
    livre.material.color.copy(cor);
    if (livre.onda !== onda) {
      livre.material.map = onda ? anel : radial;
      livre.material.needsUpdate = true;
    }
    livre.onda = onda;
    livre.inicio = inicio;
    livre.vida = vida;
    livre.vidaMax = vida;
    livre.tamanho = tamanho;
    livre.sprite.visible = true;
    livre.material.rotation = Math.random() * Math.PI * 2;
  }

  function atualizarSprites(dt) {
    for (const s of sprites) {
      if (s.vida <= 0) continue;
      s.vida -= dt;
      const t = Math.max(0, s.vida / s.vidaMax);
      if (s.onda) {
        const cresce = 1 - (1 - (1 - t)) ** 3;
        s.sprite.scale.setScalar(s.tamanho * (s.inicio + (1 - s.inicio) * cresce));
        s.material.opacity = t * t;
      } else {
        s.sprite.scale.setScalar(s.tamanho * (1.25 - 0.25 * t));
        s.material.opacity = t;
      }
      if (s.vida <= 0) s.sprite.visible = false;
    }
  }

  /* ---------- faíscas ---------- */
  const F = CONFIG.faiscas;
  const posF = new Float32Array(F.capacidade * 3);
  const corF = new Float32Array(F.capacidade * 4);
  const baseF = new Float32Array(F.capacidade * 3);
  const velF = new Float32Array(F.capacidade * 3);
  const vidaF = new Float32Array(F.capacidade);
  const vidaMaxF = new Float32Array(F.capacidade);
  let nF = 0;
  const geoF = new THREE.BufferGeometry();
  geoF.setAttribute("position", new THREE.BufferAttribute(posF, 3).setUsage(THREE.DynamicDrawUsage));
  geoF.setAttribute("color", new THREE.BufferAttribute(corF, 4).setUsage(THREE.DynamicDrawUsage));
  geoF.setDrawRange(0, 0);
  // Mistura normal com alfa por vértice: no cenário claro, a aditiva estoura tudo para branco.
  const matF = new THREE.PointsMaterial({
    size: F.tamanho,
    map: radial,
    vertexColors: true,
    depthWrite: false,
    transparent: true,
    toneMapped: false,
  });
  disposaveis.push(geoF, matF);
  const pontosF = new THREE.Points(geoF, matF);
  pontosF.frustumCulled = false;
  grupo.add(pontosF);

  /**
   * @param {THREE.Vector3} origem
   * @param {THREE.Vector3} eixo unitário
   * @param {number} abertura rad
   * @param {number} quantidade
   * @param {THREE.Color} cor
   * @param {number} [forca] multiplica velocidade e vida
   */
  function soltarFaiscas(origem, eixo, abertura, quantidade, cor, forca = 1) {
    for (let j = 0; j < quantidade; j += 1) {
      if (nF >= F.capacidade) return;
      const i = nF;
      nF += 1;
      direcaoNoCone(eixo, abertura, velocidade).multiplyScalar(entre(F.velocidade, Math.random()) * forca);
      origem.toArray(posF, i * 3);
      velocidade.toArray(velF, i * 3);
      cor.toArray(baseF, i * 3);
      vidaMaxF[i] = entre(F.vida, Math.random()) * (0.7 + forca * 0.3);
      vidaF[i] = vidaMaxF[i];
    }
  }

  function atualizarFaiscas(dt) {
    const arrasto = Math.exp(-3 * dt);
    for (let i = nF - 1; i >= 0; i -= 1) {
      vidaF[i] -= dt;
      if (vidaF[i] <= 0) {
        const ult = nF - 1;
        posF.copyWithin(i * 3, ult * 3, ult * 3 + 3);
        velF.copyWithin(i * 3, ult * 3, ult * 3 + 3);
        baseF.copyWithin(i * 3, ult * 3, ult * 3 + 3);
        vidaF[i] = vidaF[ult];
        vidaMaxF[i] = vidaMaxF[ult];
        nF = ult;
        continue;
      }
      const k = i * 3;
      velF[k + 1] -= F.gravidade * dt;
      velF[k] *= arrasto;
      velF[k + 2] *= arrasto;
      posF[k] += velF[k] * dt;
      posF[k + 1] += velF[k + 1] * dt;
      posF[k + 2] += velF[k + 2] * dt;
    }
    for (let i = 0; i < nF; i += 1) {
      const alfa = vidaF[i] / vidaMaxF[i];
      // Começa quase branca e esfria para a cor dela.
      const quente = alfa * alfa * 0.6;
      const k = i * 3;
      corF[i * 4] = baseF[k] + (1 - baseF[k]) * quente;
      corF[i * 4 + 1] = baseF[k + 1] + (1 - baseF[k + 1]) * quente;
      corF[i * 4 + 2] = baseF[k + 2] + (1 - baseF[k + 2]) * quente;
      corF[i * 4 + 3] = alfa;
    }
    geoF.setDrawRange(0, nF);
    geoF.attributes.position.needsUpdate = true;
    geoF.attributes.color.needsUpdate = true;
  }

  /* ---------- energia da carga ---------- */
  const C = CONFIG.carga;
  const posC = new Float32Array(C.particulas * 3);
  const corC = new Float32Array(C.particulas * 4);
  const particulasC = Array.from({ length: C.particulas }, () => ({
    dir: new THREE.Vector3().randomDirection(),
    raio: entre(C.raio, Math.random()),
    periodo: entre(C.periodo, Math.random()),
    fase: Math.random(),
  }));
  const geoC = new THREE.BufferGeometry();
  geoC.setAttribute("position", new THREE.BufferAttribute(posC, 3).setUsage(THREE.DynamicDrawUsage));
  geoC.setAttribute("color", new THREE.BufferAttribute(corC, 4).setUsage(THREE.DynamicDrawUsage));
  const matC = matF.clone();
  matC.size = C.tamanho;
  disposaveis.push(geoC, matC);
  const pontosC = new THREE.Points(geoC, matC);
  pontosC.frustumCulled = false;
  pontosC.visible = false;
  grupo.add(pontosC);
  const carga = { intensidade: 0, cor: new THREE.Color(), pulsando: false, fracao: 0, tempo: 0 };

  function atualizarCarga(dt, boca) {
    carga.tempo += dt;
    const alvo = carga.fracao > 0 && boca ? 1 : 0;
    carga.intensidade += (alvo - carga.intensidade) * (1 - Math.exp(-(alvo ? 10 : 6) * dt));
    const visivel = carga.intensidade > 0.01 && boca !== null;
    pontosC.visible = visivel;
    brilhoCarga.sprite.visible = visivel;
    if (!visivel) return;

    const c = carga.cor;
    // Quanto mais carga, mais partículas e mais rápido elas chegam.
    const ativas = Math.ceil(C.particulas * (0.35 + 0.65 * carga.fracao));
    const pressa = 1 + carga.fracao * 1.2;
    for (let i = 0; i < C.particulas; i += 1) {
      const p = particulasC[i];
      p.fase += (dt / p.periodo) * pressa;
      if (p.fase >= 1) {
        p.fase -= 1;
        p.dir.randomDirection();
      }
      const t = p.fase;
      const r = p.raio * (1 - t) ** 1.6;
      tmp.copy(boca).addScaledVector(p.dir, r);
      tmp.toArray(posC, i * 3);
      corC[i * 4] = c.r;
      corC[i * 4 + 1] = c.g;
      corC[i * 4 + 2] = c.b;
      corC[i * 4 + 3] = i < ativas ? Math.min(1, t * 4) * carga.intensidade : 0;
    }
    geoC.attributes.position.needsUpdate = true;
    geoC.attributes.color.needsUpdate = true;

    const pulso = carga.pulsando ? 0.8 + 0.2 * Math.sin(carga.tempo * 30) : 1;
    const tamanho = (0.05 + 0.17 * carga.fracao) * pulso * carga.intensidade;
    brilhoCarga.sprite.position.copy(boca);
    brilhoCarga.sprite.scale.setScalar(tamanho);
    brilhoCarga.material.color.copy(c);
    brilhoCarga.material.opacity = carga.intensidade * 0.75;
  }

  /* ---------- luz ---------- */
  const luz = new THREE.PointLight(0xffffff, 0, CONFIG.luz.alcance, 2);
  luz.castShadow = false;
  grupo.add(luz);
  let pulsoLuz = 0;
  let alcanceLuz = CONFIG.luz.alcance;

  function acenderLuz(posicao, cor, intensidade, alcance = CONFIG.luz.alcance) {
    if (intensidade < pulsoLuz) return;
    luz.position.copy(posicao);
    luz.color.copy(cor);
    pulsoLuz = intensidade;
    alcanceLuz = alcance;
  }

  return {
    /**
     * Clarão da boca no disparo, com algumas faíscas para a frente.
     * @param {{ escala?: number, faiscas?: number, luz?: number }} [opcoes]
     */
    clarao(posicao, direcao, cor, { escala = 1, faiscas = 3, luz: forcaLuz = 1 } = {}) {
      corTmp.set(cor);
      tmp.copy(posicao).addScaledVector(direcao, 0.03);
      acenderSprite(tmp, corTmp, CONFIG.clarao.tamanho * escala, CONFIG.clarao.vida * (0.6 + escala * 0.4));
      soltarFaiscas(posicao, direcao, 0.45, faiscas, corTmp, 0.8 + escala * 0.2);
      acenderLuz(posicao, corTmp, CONFIG.luz.disparo * forcaLuz);
    },
    /** @param {{ escala?: number, faiscas?: number, luz?: number }} [opcoes] */
    impacto(ponto, normal, cor, { escala = 1, faiscas = 8, luz: forcaLuz = 1 } = {}) {
      corTmp.set(cor);
      tmp.copy(ponto).addScaledVector(normal, 0.04);
      acenderSprite(tmp, corTmp, CONFIG.impacto.tamanho * escala, CONFIG.impacto.vida * (0.6 + escala * 0.4));
      soltarFaiscas(tmp, normal, 1.2, faiscas, corTmp, 0.8 + escala * 0.25);
      if (forcaLuz > 0) acenderLuz(tmp, corTmp, CONFIG.luz.impacto * forcaLuz);
    },
    /** Faíscas soltas (vapor de energia, reforço do tiro). */
    faiscas(origem, eixo, abertura, quantidade, cor, forca = 1) {
      corTmp.set(cor);
      soltarFaiscas(origem, eixo, abertura, quantidade, corTmp, forca);
    },
    /** Bola de fogo, onda de choque e faíscas em todas as direções. */
    explosao(ponto, raio, cor) {
      corTmp.set(cor);
      const E = CONFIG.explosao;
      acenderSprite(ponto, BRANCO, raio * 1.1, E.vida * 0.5);
      acenderSprite(ponto, corTmp, raio * 2.2, E.vida);
      acenderSprite(ponto, corTmp, raio * 3.2, E.onda, { onda: true, inicio: 0.15 });
      tmp.set(0, 1, 0);
      soltarFaiscas(ponto, tmp, Math.PI, E.faiscas, corTmp, 1.1 + raio * 0.25);
      acenderLuz(ponto, corTmp, CONFIG.luz.explosao, CONFIG.luz.alcance * 2.4);
    },
    /**
     * @param {number} fracao 0..1 (0 apaga)
     * @param {THREE.ColorRepresentation} cor
     * @param {boolean} pulsando
     */
    definirCarga(fracao, cor, pulsando) {
      carga.fracao = fracao;
      carga.cor.set(cor);
      carga.pulsando = pulsando;
    },
    /**
     * @param {number} dt
     * @param {THREE.Vector3 | null} boca onde a carga se junta (null sem arma de carga)
     */
    atualizar(dt, boca) {
      atualizarSprites(dt);
      atualizarFaiscas(dt);
      atualizarCarga(dt, boca);

      pulsoLuz *= Math.exp(-CONFIG.luz.queda * dt);
      const luzCarga = boca ? carga.intensidade * CONFIG.luz.carga * (0.4 + 0.6 * carga.fracao) : 0;
      if (luzCarga > pulsoLuz) {
        luz.position.copy(boca);
        luz.color.copy(carga.cor);
        alcanceLuz = CONFIG.luz.alcance;
      }
      luz.intensity = Math.max(pulsoLuz, luzCarga);
      luz.distance = alcanceLuz;
    },
    limpar() {
      for (const s of sprites) {
        s.vida = 0;
        s.sprite.visible = false;
      }
      nF = 0;
      geoF.setDrawRange(0, 0);
      carga.fracao = 0;
      carga.intensidade = 0;
      pontosC.visible = false;
      brilhoCarga.sprite.visible = false;
      pulsoLuz = 0;
      luz.intensity = 0;
    },
    liberar() {
      cena.remove(grupo);
      for (const d of disposaveis) d.dispose();
    },
  };
}
