import * as THREE from "three";

const ESTILHACOS = {
  capacidade: 260,
  gravidade: 11,
  /** Quique no chão (y = 0): quanto da velocidade volta e quanto sobra no plano. */
  quique: 0.32,
  atrito: 0.55,
  /** Tempo final em que o caco encolhe até sumir (s). */
  sumir: 0.35,
};
const PONTOS = {
  quantidade: 10,
  vida: 0.95,
  subida: 1.1,
  /** Altura na tela (fração da altura do viewport, sem atenuar com a distância). */
  altura: 0.042,
  proporcao: 2.6,
  /** Acertos no mesmo alvo dentro desta janela (s) somam no mesmo número (rajadas). */
  janelaSoma: 0.45,
  /** Idade em que a placa reaparece ao somar: estoura de leve em vez de recomeçar. */
  idadeSoma: 0.06,
};

/**
 * Efeitos do campo de alvos: estilhaços (InstancedMesh com gravidade e quique no chão) e
 * números de pontos que sobem e somem, sempre do mesmo tamanho na tela.
 * Pools fixos: nada é alocado por quadro.
 * @param {THREE.Object3D} grupo onde os efeitos ficam
 */
export function criarEfeitosAlvos(grupo) {
  const disposaveis = [];

  // Estilhaços
  const cap = ESTILHACOS.capacidade;
  const geoCaco = new THREE.BoxGeometry(1, 1, 1);
  const matCaco = new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0.2 });
  disposaveis.push(geoCaco, matCaco);
  const cacos = new THREE.InstancedMesh(geoCaco, matCaco, cap);
  cacos.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
  cacos.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  cacos.instanceColor.setUsage(THREE.DynamicDrawUsage);
  cacos.frustumCulled = false;
  cacos.castShadow = true;
  cacos.count = 0;
  grupo.add(cacos);
  const pos = new Float32Array(cap * 3);
  const vel = new Float32Array(cap * 3);
  const giro = new Float32Array(cap * 4);
  const velGiro = new Float32Array(cap * 3);
  const vida = new Float32Array(cap);
  const tamanho = new Float32Array(cap * 3);
  const cor = new Float32Array(cap * 3);
  let n = 0;

  const q = new THREE.Quaternion();
  const dq = new THREE.Quaternion();
  const eixo = new THREE.Vector3();
  const p = new THREE.Vector3();
  const s = new THREE.Vector3();
  const m = new THREE.Matrix4();
  const c = new THREE.Color();
  const lateral = new THREE.Vector3();
  const lateral2 = new THREE.Vector3();
  const euler = new THREE.Euler();

  /**
   * Explosão de cacos saindo do ponto, puxada para o lado da normal.
   * @param {THREE.Vector3} ponto
   * @param {THREE.Vector3} normal
   * @param {{ quantidade: number, cor: number | number[], forca?: number, tamanho?: number }} cfg
   */
  function estilhacar(ponto, normal, cfg) {
    const cores = Array.isArray(cfg.cor) ? cfg.cor : [cfg.cor];
    const forca = cfg.forca ?? 3;
    const base = cfg.tamanho ?? 0.06;
    lateral.set(0, 1, 0);
    if (Math.abs(normal.y) > 0.9) lateral.set(1, 0, 0);
    lateral.cross(normal).normalize();
    lateral2.crossVectors(normal, lateral);
    for (let k = 0; k < cfg.quantidade && n < cap; k += 1) {
      const i = n;
      n += 1;
      p.copy(ponto).toArray(pos, i * 3);
      const a = Math.random() * Math.PI * 2;
      const abertura = Math.random() * 0.9;
      eixo
        .copy(normal)
        .addScaledVector(lateral, Math.cos(a) * abertura)
        .addScaledVector(lateral2, Math.sin(a) * abertura)
        .normalize()
        .multiplyScalar(forca * (0.45 + Math.random() * 0.75));
      eixo.y += forca * 0.35 * Math.random();
      eixo.toArray(vel, i * 3);
      q.setFromEuler(euler.set(Math.random() * 6.3, Math.random() * 6.3, 0)).toArray(giro, i * 4);
      for (let j = 0; j < 3; j += 1) velGiro[i * 3 + j] = (Math.random() - 0.5) * 18;
      const t = base * (0.5 + Math.random());
      tamanho[i * 3] = t * (0.8 + Math.random() * 0.8);
      tamanho[i * 3 + 1] = t * (0.3 + Math.random() * 0.4);
      tamanho[i * 3 + 2] = t * (0.8 + Math.random() * 0.8);
      vida[i] = 1.4 + Math.random() * 1.2;
      c.set(cores[k % cores.length]).toArray(cor, i * 3);
    }
  }

  function removerCaco(i) {
    const u = n - 1;
    if (i !== u) {
      pos.copyWithin(i * 3, u * 3, u * 3 + 3);
      vel.copyWithin(i * 3, u * 3, u * 3 + 3);
      giro.copyWithin(i * 4, u * 4, u * 4 + 4);
      velGiro.copyWithin(i * 3, u * 3, u * 3 + 3);
      tamanho.copyWithin(i * 3, u * 3, u * 3 + 3);
      cor.copyWithin(i * 3, u * 3, u * 3 + 3);
      vida[i] = vida[u];
    }
    n = u;
  }

  function atualizarCacos(dt) {
    for (let i = n - 1; i >= 0; i -= 1) {
      vida[i] -= dt;
      if (vida[i] <= 0) {
        removerCaco(i);
        continue;
      }
      const k = i * 3;
      vel[k + 1] -= ESTILHACOS.gravidade * dt;
      for (let j = 0; j < 3; j += 1) pos[k + j] += vel[k + j] * dt;
      const meio = tamanho[k + 1] * 0.5;
      if (pos[k + 1] < meio) {
        pos[k + 1] = meio;
        if (vel[k + 1] < 0) vel[k + 1] *= -ESTILHACOS.quique;
        vel[k] *= ESTILHACOS.atrito;
        vel[k + 2] *= ESTILHACOS.atrito;
        for (let j = 0; j < 3; j += 1) velGiro[k + j] *= ESTILHACOS.atrito;
      }
      eixo.fromArray(velGiro, k);
      const w = eixo.length();
      q.fromArray(giro, i * 4);
      if (w > 1e-4) q.premultiply(dq.setFromAxisAngle(eixo.divideScalar(w), w * dt));
      q.toArray(giro, i * 4);
    }
    for (let i = 0; i < n; i += 1) {
      const k = i * 3;
      const encolher = Math.min(1, vida[i] / ESTILHACOS.sumir);
      s.fromArray(tamanho, k).multiplyScalar(encolher);
      m.compose(p.fromArray(pos, k), q.fromArray(giro, i * 4), s);
      cacos.setMatrixAt(i, m);
      cacos.setColorAt(i, c.fromArray(cor, k));
    }
    cacos.count = n;
    cacos.instanceMatrix.needsUpdate = true;
    if (cacos.instanceColor) cacos.instanceColor.needsUpdate = true;
  }

  // Números de pontos
  const placas = Array.from({ length: PONTOS.quantidade }, () => {
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 96;
    const textura = new THREE.CanvasTexture(canvas);
    textura.colorSpace = THREE.SRGBColorSpace;
    const material = new THREE.SpriteMaterial({
      map: textura,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      sizeAttenuation: false,
      toneMapped: false,
    });
    const sprite = new THREE.Sprite(material);
    sprite.visible = false;
    sprite.renderOrder = 10;
    grupo.add(sprite);
    disposaveis.push(textura, material);
    return { canvas, ctx: canvas.getContext("2d"), textura, sprite, idade: Infinity, chave: null, soma: 0 };
  });

  /**
   * @param {THREE.Vector3} ponto
   * @param {string} texto
   * @param {string} corTexto CSS
   * @param {{ chave: object, valor: number, prefixo: string, sufixo: string } | null} [soma]
   *   acertos seguidos com a mesma chave viram um único número que vai somando
   */
  function pontuar(ponto, texto, corTexto, soma = null) {
    let somando = null;
    if (soma) {
      for (const p of placas) if (p.chave === soma.chave && p.sprite.visible && p.idade < PONTOS.janelaSoma) somando = p;
    }
    if (somando) {
      somando.soma += soma.valor;
      desenhar(somando, `${soma.prefixo}+${somando.soma}${soma.sufixo}`, corTexto);
      somando.idade = PONTOS.idadeSoma;
      return;
    }
    const placa = placas.reduce((velha, atual) => (atual.idade > velha.idade ? atual : velha));
    placa.chave = soma?.chave ?? null;
    placa.soma = soma?.valor ?? 0;
    desenhar(placa, texto, corTexto);
    placa.sprite.position.copy(ponto);
    placa.sprite.visible = true;
    placa.idade = 0;
  }

  function desenhar(placa, texto, corTexto) {
    const { ctx, canvas } = placa;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.font = "800 54px 'Nunito Sans', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    ctx.lineWidth = 10;
    ctx.strokeStyle = "rgba(12, 14, 18, 0.85)";
    ctx.strokeText(texto, canvas.width / 2, canvas.height / 2, canvas.width - 16);
    ctx.fillStyle = corTexto;
    ctx.fillText(texto, canvas.width / 2, canvas.height / 2, canvas.width - 16);
    placa.textura.needsUpdate = true;
  }

  function atualizarPontos(dt) {
    for (const placa of placas) {
      if (!placa.sprite.visible) continue;
      placa.idade += dt;
      const t = placa.idade / PONTOS.vida;
      if (t >= 1) {
        placa.sprite.visible = false;
        placa.idade = Infinity;
        placa.chave = null;
        continue;
      }
      placa.sprite.position.y += PONTOS.subida * (1 - t) * dt;
      // Estoura um pouco maior e assenta; some no último terço.
      const estouro = 1 + 0.45 * Math.max(0, 1 - placa.idade / 0.12);
      const h = PONTOS.altura * estouro;
      placa.sprite.scale.set(h * PONTOS.proporcao, h, 1);
      placa.sprite.material.opacity = Math.min(1, (1 - t) * 3);
    }
  }

  return {
    estilhacar,
    pontuar,
    atualizar(dt) {
      atualizarCacos(dt);
      atualizarPontos(dt);
    },
    liberar() {
      cacos.dispose();
      for (const d of disposaveis) d.dispose();
    },
  };
}
