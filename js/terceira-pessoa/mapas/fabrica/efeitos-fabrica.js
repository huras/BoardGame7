import * as THREE from "three";
import { criarFumaca } from "../../combate/efeitos/fumaca.js";
import { LINHA, SALAS } from "./layout-fabrica.js";

/**
 * Efeitos vivos da fábrica: telas com status da linha, poças de luz falsa no chão, giroflex,
 * fornos com luz tremulando, metal fundido animado (canal, cadinho, lingoteira), cadinho que
 * viaja e despeja, vapor dos respiros, faíscas de solda e um pool de luzes de solda.
 */

const SOLDA = { luzes: 4, cor: 0xa9cfff, distancia: 7, intensidade: [5, 14] };
const FORNO = { cor: 0xff6a1f, intensidade: 26, distancia: 13 };
const POCA_INTENSIDADE = 0.2;

const FAISCAS = { capacidade: 2400, gravidade: -9.8, quique: 0.35, arrasto: 0.6 };

/** Cadinho: ciclo de ida e volta pelo monotrilho com parada para despejar no meio. */
const CADINHO = { viagem: 5, inclinar: 1.4, despejo: 3.6, voltar: 1.4, parado: 1.2, angulo: 0.95 };

/* ---------------- metal fundido ---------------- */

function criarMaterialFundido() {
  return new THREE.ShaderMaterial({
    fog: true,
    uniforms: THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      { uTempo: { value: 0 }, uFluxo: { value: new THREE.Vector2(0.35, 0.05) }, uIntensidade: { value: 1 } },
    ]),
    vertexShader: /* glsl */ `
      #include <fog_pars_vertex>
      varying vec3 vPosMundo;
      void main() {
        vec4 mundo = modelMatrix * vec4(position, 1.0);
        vPosMundo = mundo.xyz;
        vec4 mvPosition = viewMatrix * mundo;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      #include <fog_pars_fragment>
      uniform float uTempo;
      uniform vec2 uFluxo;
      uniform float uIntensidade;
      varying vec3 vPosMundo;

      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float ruido(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
      }
      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int k = 0; k < 4; k++) {
          v += a * ruido(p);
          p = p * 2.03 + 11.7;
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec2 p = vPosMundo.xz * 1.6 + vPosMundo.y * 0.8;
        float n = fbm(p - uFluxo * uTempo * 3.0 + fbm(p * 0.7 + uTempo * 0.15) * 1.5);
        // Crosta escura nas cristas, veios brancos de calor no meio.
        float crosta = smoothstep(0.5, 0.72, n);
        vec3 quente = mix(vec3(2.2, 0.42, 0.05), vec3(4.2, 1.5, 0.3), smoothstep(0.2, 0.45, 0.6 - n));
        vec3 cor = mix(quente, vec3(0.35, 0.06, 0.01), crosta) * uIntensidade;
        gl_FragColor = vec4(cor, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }
    `,
  });
}

/* ---------------- faíscas ---------------- */

function criarFaiscas(pai, disposaveis) {
  const { capacidade } = FAISCAS;
  const pos = new Float32Array(capacidade * 3);
  const vel = new Float32Array(capacidade * 3);
  const vida = new Float32Array(capacidade);
  const vidaMax = new Float32Array(capacidade);
  const tamanho = new Float32Array(capacidade);
  const fracao = new Float32Array(capacidade);
  let n = 0;

  const geo = new THREE.BufferGeometry();
  const atributoPos = new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage);
  const atributoFracao = new THREE.BufferAttribute(fracao, 1).setUsage(THREE.DynamicDrawUsage);
  const atributoTamanho = new THREE.BufferAttribute(tamanho, 1).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute("position", atributoPos);
  geo.setAttribute("aVida", atributoFracao);
  geo.setAttribute("aTamanho", atributoTamanho);
  geo.setDrawRange(0, 0);
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uEscala: { value: 600 } },
    vertexShader: /* glsl */ `
      attribute float aVida;
      attribute float aTamanho;
      uniform float uEscala;
      varying float vVida;
      void main() {
        vVida = aVida;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = max(1.5, aTamanho * uEscala / -mv.z);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vVida;
      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float a = smoothstep(0.5, 0.0, length(c));
        vec3 cor = mix(vec3(2.2, 0.45, 0.06), vec3(7.0, 5.5, 3.2), vVida * vVida);
        gl_FragColor = vec4(cor * a * (0.25 + vVida), 1.0);
      }
    `,
  });
  const pontos = new THREE.Points(geo, material);
  pontos.frustumCulled = false;
  pontos.renderOrder = 6;
  pai.add(pontos);
  disposaveis.push(geo, material);

  /**
   * @param {THREE.Vector3} origem
   * @param {THREE.Vector3} direcao preferencial (unitária)
   * @param {number} quantidade
   * @param {{ forca?: number, abertura?: number, vida?: number, tamanho?: number }} [opcoes]
   */
  function emitir(origem, direcao, quantidade, { forca = 3.2, abertura = 0.9, vida: v = 0.7, tamanho: t = 0.035 } = {}) {
    for (let q = 0; q < quantidade && n < capacidade; q += 1) {
      const i = n;
      n += 1;
      const k = i * 3;
      pos[k] = origem.x;
      pos[k + 1] = origem.y;
      pos[k + 2] = origem.z;
      const f = forca * (0.4 + Math.random() * 0.8);
      vel[k] = (direcao.x + (Math.random() - 0.5) * 2 * abertura) * f;
      vel[k + 1] = (direcao.y + (Math.random() - 0.3) * 2 * abertura) * f;
      vel[k + 2] = (direcao.z + (Math.random() - 0.5) * 2 * abertura) * f;
      vidaMax[i] = v * (0.5 + Math.random() * 0.8);
      vida[i] = vidaMax[i];
      tamanho[i] = t * (0.6 + Math.random() * 0.8);
      fracao[i] = 1;
    }
  }

  function remover(i) {
    const u = n - 1;
    if (i !== u) {
      pos.copyWithin(i * 3, u * 3, u * 3 + 3);
      vel.copyWithin(i * 3, u * 3, u * 3 + 3);
      vida[i] = vida[u];
      vidaMax[i] = vidaMax[u];
      tamanho[i] = tamanho[u];
      fracao[i] = fracao[u];
    }
    n = u;
  }

  function atualizar(dt) {
    const arrasto = Math.exp(-FAISCAS.arrasto * dt);
    for (let i = n - 1; i >= 0; i -= 1) {
      vida[i] -= dt;
      if (vida[i] <= 0) {
        remover(i);
        continue;
      }
      const k = i * 3;
      vel[k] *= arrasto;
      vel[k + 1] = vel[k + 1] * arrasto + FAISCAS.gravidade * dt;
      vel[k + 2] *= arrasto;
      pos[k] += vel[k] * dt;
      pos[k + 1] += vel[k + 1] * dt;
      pos[k + 2] += vel[k + 2] * dt;
      if (pos[k + 1] < 0.01 && vel[k + 1] < 0) {
        pos[k + 1] = 0.01;
        vel[k + 1] *= -FAISCAS.quique;
        vel[k] *= 0.7;
        vel[k + 2] *= 0.7;
      }
      fracao[i] = vida[i] / vidaMax[i];
    }
    geo.setDrawRange(0, n);
    atributoPos.needsUpdate = true;
    atributoFracao.needsUpdate = true;
    atributoTamanho.needsUpdate = true;
  }

  return { emitir, atualizar };
}

/* ---------------- telas ---------------- */

function criarTela(largura, altura) {
  const canvas = document.createElement("canvas");
  canvas.width = largura;
  canvas.height = altura;
  const textura = new THREE.CanvasTexture(canvas);
  textura.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.MeshStandardMaterial({
    color: 0x000000,
    emissive: 0xffffff,
    emissiveMap: textura,
    emissiveIntensity: 1.6,
    roughness: 0.25,
    metalness: 0.2,
  });
  return { canvas, ctx: canvas.getContext("2d"), textura, material };
}

const NOMES_ESTACOES = ["ENTRADA", "PERNAS", "SOLDA", "BRAÇOS", "PARAFUSOS", "CABEÇA", "SOLDA", "ACABAMENTO", "INSPEÇÃO", "SAÍDA"];

function desenharStatus(tela, estado, tempo) {
  const { ctx, canvas } = tela;
  const w = canvas.width;
  const h = canvas.height;
  ctx.fillStyle = "#04101c";
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = "#49a6ff";
  ctx.font = "700 28px Arial, sans-serif";
  ctx.fillText("LINHA 07 · SÉRIE P", 18, 38);
  ctx.fillStyle = "#e7b416";
  ctx.font = "700 22px Arial, sans-serif";
  ctx.fillText(`PRODUZIDAS ${String(estado.produzidas).padStart(5, "0")}`, w - 250, 38);
  const largura = (w - 36) / NOMES_ESTACOES.length;
  NOMES_ESTACOES.forEach((nome, k) => {
    const x = 18 + k * largura;
    const ativa = estado.trabalhando && k > 0 && k < NOMES_ESTACOES.length - 1;
    const pulso = ativa ? 0.55 + 0.45 * Math.sin(tempo * 6 + k) : 0.25;
    ctx.fillStyle = `rgba(73,166,255,${pulso})`;
    ctx.fillRect(x + 3, 70, largura - 6, 90);
    ctx.fillStyle = "#cfe6ff";
    ctx.font = "700 12px Arial, sans-serif";
    ctx.save();
    ctx.translate(x + largura / 2, 150);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText(nome, 0, 4);
    ctx.restore();
  });
  ctx.fillStyle = "#13304f";
  ctx.fillRect(18, 186, w - 36, 22);
  ctx.fillStyle = estado.trabalhando ? "#3dff7a" : "#e7b416";
  ctx.fillRect(18, 186, (w - 36) * estado.fracaoCiclo, 22);
  ctx.fillStyle = "#cfe6ff";
  ctx.font = "700 18px Arial, sans-serif";
  ctx.fillText(estado.trabalhando ? "TRABALHANDO" : "AVANÇANDO", 18, 236);
  ctx.fillText(`TAKT ${(LINHA.takt.avanco + LINHA.takt.trabalho).toFixed(1)} s`, w - 140, 236);
  tela.textura.needsUpdate = true;
}

function desenharControle(tela, tempo) {
  const { ctx, canvas } = tela;
  const w = canvas.width;
  const h = canvas.height;
  ctx.fillStyle = "#020a12";
  ctx.fillRect(0, 0, w, h);
  // Planta da fábrica com pontos piscando (câmeras de segurança).
  const escala = Math.min((w * 0.55) / 94, (h - 30) / 74);
  ctx.save();
  ctx.translate(14, 18);
  ctx.strokeStyle = "#49a6ff";
  ctx.lineWidth = 1.5;
  for (const s of SALAS) {
    ctx.fillStyle = "rgba(73,166,255,0.12)";
    const x = (s.x[0] + 47) * escala;
    const y = (s.z[0] + 37) * escala;
    ctx.fillRect(x, y, (s.x[1] - s.x[0]) * escala, (s.z[1] - s.z[0]) * escala);
    ctx.strokeRect(x, y, (s.x[1] - s.x[0]) * escala, (s.z[1] - s.z[0]) * escala);
  }
  for (let k = 0; k < 7; k += 1) {
    const a = tempo * 0.4 + k * 1.7;
    ctx.fillStyle = k % 3 ? "#3dff7a" : "#ff4a3d";
    ctx.globalAlpha = 0.5 + 0.5 * Math.sin(tempo * 4 + k);
    ctx.fillRect((47 + Math.sin(a) * 30) * escala, (37 + Math.cos(a * 1.3) * 22) * escala, 4, 4);
  }
  ctx.globalAlpha = 1;
  ctx.restore();
  // Gráficos de energia.
  const gx = w * 0.62;
  for (let g = 0; g < 3; g += 1) {
    const gy = 20 + g * (h / 3);
    ctx.strokeStyle = ["#49a6ff", "#3dff7a", "#e7b416"][g];
    ctx.beginPath();
    for (let x = 0; x < w - gx - 10; x += 4) {
      const v = Math.sin((x + tempo * 60) * 0.05 * (g + 1)) * 0.5 + Math.sin((x - tempo * 40) * 0.13) * 0.3;
      const y = gy + h / 6 - v * (h / 10);
      if (x === 0) ctx.moveTo(gx + x, y);
      else ctx.lineTo(gx + x, y);
    }
    ctx.stroke();
  }
  tela.textura.needsUpdate = true;
}

/* ---------------- módulo ---------------- */

/**
 * @param {{ grupo: THREE.Group, materiais: Record<string, THREE.Material> }} opcoes
 */
export function criarEfeitosFabrica({ grupo, materiais: m }) {
  const disposaveis = [];
  const raiz = new THREE.Group();
  raiz.name = "efeitos-fabrica";
  grupo.add(raiz);

  const telaStatus = criarTela(512, 256);
  const telaControle = criarTela(512, 256);
  disposaveis.push(telaStatus.textura, telaStatus.material, telaControle.textura, telaControle.material);

  const faiscas = criarFaiscas(raiz, disposaveis);
  const fumaca = criarFumaca(raiz, 700);

  const materialFundido = criarMaterialFundido();
  disposaveis.push(materialFundido);

  // Pool de luzes de solda: sempre na cena (só a intensidade muda) para não recompilar shaders.
  const luzesSolda = [];
  for (let i = 0; i < SOLDA.luzes; i += 1) {
    const luz = new THREE.PointLight(SOLDA.cor, 0, SOLDA.distancia, 2);
    raiz.add(luz);
    luzesSolda.push(luz);
  }
  /** Pontos de solda acesos neste quadro (preenchido pela linha a cada quadro). */
  const soldas = [];
  let totalSoldas = 0;
  for (let i = 0; i < 32; i += 1) soldas.push(new THREE.Vector3());

  const fornos = [];
  const giroflex = [];
  const respiros = [];
  const aneisBancada = [];
  let cadinho = null;
  /** Poças de luz falsa (cor cheia de cada uma, para apagar/reacender quando a lâmpada quebra). */
  let malhaPocas = null;
  const coresPoca = [];
  const corPoca = new THREE.Color();
  let materialCupulaViva = null;
  let materialCupulaMorta = null;
  let tempo = 0;
  let proximaTela = 0;
  const tmp = new THREE.Vector3();
  const tmp2 = new THREE.Vector3();
  const cima = new THREE.Vector3(0, 1, 0);

  /** Textura radial suave para poças de luz e cones. */
  function texturaRadial() {
    const lado = 128;
    const canvas = document.createElement("canvas");
    canvas.width = lado;
    canvas.height = lado;
    const ctx = canvas.getContext("2d");
    const g = ctx.createRadialGradient(lado / 2, lado / 2, 0, lado / 2, lado / 2, lado / 2);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.35, "rgba(255,255,255,0.55)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, lado, lado);
    const t = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }
  const radial = texturaRadial();
  disposaveis.push(radial);

  /**
   * Monta os efeitos a partir das âncoras da decoração.
   * @param {import("./zonas-fabrica.js").AncorasFabrica} ancoras
   */
  function configurar(ancoras) {
    // Poças de luz: uma única malha instanciada com cor por instância.
    {
      const geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
      const material = new THREE.MeshBasicMaterial({
        map: radial,
        color: new THREE.Color(POCA_INTENSIDADE, POCA_INTENSIDADE, POCA_INTENSIDADE),
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      });
      const pocas = new THREE.InstancedMesh(geo, material, ancoras.pocas.length);
      const matriz = new THREE.Matrix4();
      ancoras.pocas.forEach(([x, z, r, c], i) => {
        matriz.makeScale(r * 2, 1, r * 2).setPosition(x, 0.02, z);
        pocas.setMatrixAt(i, matriz);
        const cor = new THREE.Color(c);
        coresPoca.push(cor);
        pocas.setColorAt(i, cor);
      });
      pocas.renderOrder = 1;
      raiz.add(pocas);
      malhaPocas = pocas;
      disposaveis.push(geo, material);
    }

    // Giroflex: carcaça, cúpula âmbar e dois fachos que giram.
    {
      const geoCupula = new THREE.CylinderGeometry(0.12, 0.14, 0.2, 14);
      const geoBase = new THREE.CylinderGeometry(0.16, 0.16, 0.08, 14);
      const geoFacho = new THREE.ConeGeometry(1.4, 4.5, 16, 1, true).translate(0, -2.25, 0).rotateZ(Math.PI / 2);
      const materialFacho = new THREE.MeshBasicMaterial({
        map: radial,
        color: new THREE.Color(0.5, 0.22, 0.02),
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      });
      const materialCupula = new THREE.MeshStandardMaterial({ color: 0x331a00, emissive: 0xff8a10, emissiveIntensity: 5 });
      materialCupulaMorta = new THREE.MeshStandardMaterial({ color: 0x2a1704, roughness: 0.3, metalness: 0.1 });
      materialCupulaViva = materialCupula;
      disposaveis.push(geoCupula, geoBase, geoFacho, materialFacho, materialCupula, materialCupulaMorta);
      for (const [x, y, z] of ancoras.giroflex) {
        const base = new THREE.Mesh(geoBase, m.aco);
        base.position.set(x, y - 0.12, z);
        const cupula = new THREE.Mesh(geoCupula, materialCupula);
        cupula.position.set(x, y, z);
        const giro = new THREE.Group();
        giro.position.set(x, y, z);
        for (const lado of [0, Math.PI]) {
          const facho = new THREE.Mesh(geoFacho, materialFacho);
          facho.rotation.y = lado;
          facho.scale.set(1, 0.25, 0.25);
          giro.add(facho);
        }
        raiz.add(base, cupula, giro);
        giroflex.push({ giro, cupula });
      }
    }

    // Fornos: luz laranja tremulando na boca.
    for (const f of ancoras.fornos) {
      const luz = new THREE.PointLight(FORNO.cor, FORNO.intensidade, FORNO.distancia, 2);
      luz.position.fromArray(f.boca);
      luz.position.y += 0.6;
      raiz.add(luz);
      fornos.push({ luz, fase: Math.random() * 10, boca: new THREE.Vector3().fromArray(f.boca) });
    }

    // Canal de metal fundido (sob a grade) e lingoteira.
    {
      const c = ancoras.canal;
      const geo = new THREE.PlaneGeometry(c.x[1] - c.x[0], c.largura).rotateX(-Math.PI / 2);
      const canal = new THREE.Mesh(geo, materialFundido);
      canal.position.set((c.x[0] + c.x[1]) / 2, 0.061, c.z);
      raiz.add(canal);
      disposaveis.push(geo);
    }

    // Cadinho no monotrilho.
    {
      const cd = ancoras.cadinho;
      const carro = new THREE.Group();
      const geoCarro = new THREE.BoxGeometry(1.4, 0.5, 0.6);
      const geoCabo = new THREE.CylinderGeometry(0.02, 0.02, 1, 6).translate(0, -0.5, 0);
      const perfil = [
        new THREE.Vector2(0.0, -0.7),
        new THREE.Vector2(0.62, -0.7),
        new THREE.Vector2(0.78, -0.4),
        new THREE.Vector2(0.86, 0.5),
        new THREE.Vector2(0.92, 0.62),
        new THREE.Vector2(0.8, 0.62),
        new THREE.Vector2(0.74, 0.5),
      ];
      const geoBalde = new THREE.LatheGeometry(perfil, 24);
      const geoTopo = new THREE.CircleGeometry(0.75, 24).rotateX(-Math.PI / 2);
      const geoBico = new THREE.BoxGeometry(0.26, 0.12, 0.4);
      const geoAlca = new THREE.TorusGeometry(0.95, 0.05, 6, 24, Math.PI);
      const geoJorro = new THREE.CylinderGeometry(0.06, 0.09, 1, 10, 1, true).translate(0, -0.5, 0);
      disposaveis.push(geoCarro, geoCabo, geoBalde, geoTopo, geoBico, geoAlca, geoJorro);
      const malhaCarro = new THREE.Mesh(geoCarro, m.amarelo);
      malhaCarro.castShadow = true;
      carro.add(malhaCarro);
      carro.position.set(cd.x[0] + 2, cd.y + 0.75, cd.z);
      const cabos = [];
      for (const dx of [-0.5, 0.5]) {
        const cabo = new THREE.Mesh(geoCabo, m.aco);
        cabo.position.set(dx, -0.25, 0);
        cabo.scale.y = 1.6;
        carro.add(cabo);
        cabos.push(cabo);
      }
      // A alça gira no eixo X (inclina para +Z, onde fica o bico).
      const pivo = new THREE.Group();
      pivo.position.set(0, -1.85, 0);
      carro.add(pivo);
      const alca = new THREE.Mesh(geoAlca, m.aco);
      alca.rotation.y = Math.PI / 2;
      alca.position.y = -0.35;
      pivo.add(alca);
      const balde = new THREE.Mesh(geoBalde, m.grafite);
      balde.position.y = -1.0;
      balde.castShadow = true;
      pivo.add(balde);
      const topo = new THREE.Mesh(geoTopo, materialFundido);
      topo.position.y = -1.0 + 0.5;
      pivo.add(topo);
      const bico = new THREE.Mesh(geoBico, m.grafite);
      bico.position.set(0, -1.0 + 0.6, 0.9);
      pivo.add(bico);
      const ponta = new THREE.Object3D();
      ponta.position.set(0, -1.0 + 0.6, 1.08);
      pivo.add(ponta);
      const jorro = new THREE.Mesh(geoJorro, materialFundido);
      jorro.visible = false;
      raiz.add(carro, jorro);
      const luz = new THREE.PointLight(FORNO.cor, 0, 10, 2);
      raiz.add(luz);
      cadinho = { carro, pivo, ponta, jorro, luz, definicao: cd, tempo: 0, sentido: 1 };
    }

    // Respiros: vapor em rajadas.
    for (const p of ancoras.respiros) respiros.push({ pos: new THREE.Vector3().fromArray(p), proxima: Math.random() * 3, rajada: 0 });

    // Bancadas de teste: anel de varredura sobe e desce.
    {
      const geo = new THREE.TorusGeometry(0.55, 0.018, 6, 40).rotateX(Math.PI / 2);
      const material = new THREE.MeshStandardMaterial({ color: 0x001020, emissive: 0x49a6ff, emissiveIntensity: 7 });
      disposaveis.push(geo, material);
      ancoras.bancadas.forEach(([x, y, z], i) => {
        const anel = new THREE.Mesh(geo, material);
        anel.position.set(x, y, z);
        raiz.add(anel);
        aneisBancada.push({ anel, base: y, fase: i * 1.3 });
      });
    }
  }

  /** A linha chama a cada quadro para cada tocha de solda acesa. */
  function registrarSolda(posicao) {
    if (totalSoldas >= soldas.length) return;
    soldas[totalSoldas].copy(posicao);
    totalSoldas += 1;
  }

  function atualizarSoldas(foco) {
    // Escolhe as tochas mais perto do foco para as luzes reais (ordenação parcial simples).
    for (let i = 0; i < luzesSolda.length; i += 1) {
      let melhor = -1;
      let menor = Infinity;
      for (let k = i; k < totalSoldas; k += 1) {
        const d = soldas[k].distanceToSquared(foco);
        if (d < menor) {
          menor = d;
          melhor = k;
        }
      }
      const luz = luzesSolda[i];
      if (melhor < 0) {
        luz.intensity = 0;
        continue;
      }
      if (melhor !== i) {
        tmp.copy(soldas[i]);
        soldas[i].copy(soldas[melhor]);
        soldas[melhor].copy(tmp);
      }
      luz.position.copy(soldas[i]);
      const [a, b] = SOLDA.intensidade;
      luz.intensity = a + Math.random() * (b - a);
    }
    totalSoldas = 0;
  }

  function atualizarCadinho(dt) {
    if (!cadinho) return;
    const c = cadinho;
    const cd = c.definicao;
    c.tempo += dt;
    const { viagem, inclinar, despejo, voltar, parado, angulo } = CADINHO;
    const xIda = c.sentido > 0 ? cd.x[0] + 2 : cd.x[1] - 2;
    const xVolta = c.sentido > 0 ? cd.x[1] - 2 : cd.x[0] + 2;
    const fases = [viagem, inclinar, despejo, voltar, viagem, parado];
    let t = c.tempo;
    let fase = 0;
    while (fase < fases.length && t > fases[fase]) {
      t -= fases[fase];
      fase += 1;
    }
    if (fase >= fases.length) {
      c.tempo = 0;
      c.sentido *= -1;
      return;
    }
    const e = THREE.MathUtils.smoothstep(t / fases[fase], 0, 1);
    let x = cd.despejo;
    let inclinacao = 0;
    if (fase === 0) x = THREE.MathUtils.lerp(xIda, cd.despejo, e);
    else if (fase === 1) inclinacao = angulo * e;
    else if (fase === 2) inclinacao = angulo + Math.sin(t * 3) * 0.03;
    else if (fase === 3) inclinacao = angulo * (1 - e);
    else if (fase === 4) x = THREE.MathUtils.lerp(cd.despejo, xVolta, e);
    else x = xVolta;
    c.carro.position.x = x;
    c.pivo.rotation.x = inclinacao;
    // Balanço leve ao andar.
    c.carro.rotation.z = fase === 0 || fase === 4 ? Math.sin(c.tempo * 2.4) * 0.015 : 0;

    const despejando = fase === 2 || (fase === 1 && e > 0.7) || (fase === 3 && e < 0.3);
    c.jorro.visible = despejando;
    if (despejando) {
      c.carro.updateMatrixWorld(true);
      c.ponta.getWorldPosition(tmp);
      const chao = 0.92;
      c.jorro.position.copy(tmp);
      c.jorro.scale.set(1, Math.max(0.1, tmp.y - chao), 1);
      c.luz.position.set(tmp.x, chao + 0.8, tmp.z);
      c.luz.intensity = 18 + Math.random() * 8;
      tmp2.set(tmp.x, chao + 0.02, tmp.z);
      if (Math.random() < 0.6) faiscas.emitir(tmp2, cima, 3, { forca: 2.6, abertura: 1.1, vida: 0.8, tamanho: 0.05 });
      if (Math.random() < 0.08) fumaca.emitir(tmp2, { tamanho: [0.3, 1.6], vida: 2.4, cor: 0x3a3430, alfa: 0.35, subida: 0.9 });
    } else {
      c.luz.intensity = 0;
    }
  }

  const estadoTela = { produzidas: 0, trabalhando: false, fracaoCiclo: 0 };

  /**
   * @param {number} dt
   * @param {{ camera: THREE.Camera, foco: THREE.Vector3 }} quadro
   * @param {{ produzidas: number, trabalhando: boolean, fracaoCiclo: number }} estadoLinha
   */
  function atualizar(dt, quadro, estadoLinha) {
    tempo += dt;
    materialFundido.uniforms.uTempo.value = tempo;

    for (const f of fornos) {
      const tremor = Math.sin(tempo * 7.3 + f.fase) * 0.5 + Math.sin(tempo * 17.1 + f.fase * 2) * 0.3 + Math.random() * 0.4;
      f.luz.intensity = FORNO.intensidade * (0.75 + 0.18 * tremor);
      if (Math.random() < dt * 6) {
        tmp.copy(f.boca);
        tmp2.set((Math.random() - 0.5) * 0.4, 0.6, 1);
        faiscas.emitir(tmp, tmp2.normalize(), 2, { forca: 1.8, abertura: 0.5, vida: 1.2, tamanho: 0.03 });
      }
    }
    m.laranjaQuente.emissiveIntensity = 6 + Math.sin(tempo * 5.1) * 0.8 + Math.sin(tempo * 13.7) * 0.5;

    for (const g of giroflex) if (g.giro.visible) g.giro.rotation.y = tempo * 5;

    for (const r of respiros) {
      r.proxima -= dt;
      if (r.proxima <= 0) {
        r.rajada = 0.8 + Math.random() * 0.8;
        r.proxima = 3 + Math.random() * 4;
      }
      if (r.rajada > 0) {
        r.rajada -= dt;
        if (Math.random() < 0.7) {
          tmp2.set((Math.random() - 0.5) * 0.4, 1.4 + Math.random(), (Math.random() - 0.5) * 0.4);
          fumaca.emitir(r.pos, { velocidade: tmp2, tamanho: [0.15, 1.3], vida: 2.2, cor: 0xc8ced6, alfa: 0.28, subida: 0.5 });
        }
      }
    }

    for (const a of aneisBancada) {
      const t = (tempo * 0.45 + a.fase) % 1;
      a.anel.position.y = a.base + 0.05 + (t < 0.5 ? t * 2 : 2 - t * 2) * 1.75;
    }

    atualizarCadinho(dt);
    atualizarSoldas(quadro.foco);
    faiscas.atualizar(dt);
    fumaca.atualizar(dt);

    proximaTela -= dt;
    if (proximaTela <= 0) {
      proximaTela = 0.2;
      Object.assign(estadoTela, estadoLinha);
      desenharStatus(telaStatus, estadoTela, tempo);
      desenharControle(telaControle, tempo);
    }
  }

  /**
   * Brilho da poça de luz `indice` (0 apagada, 1 cheia): as lâmpadas que a alimentam quebraram.
   * @param {number} indice
   * @param {number} fator
   */
  function definirPoca(indice, fator) {
    if (!malhaPocas || !coresPoca[indice]) return;
    malhaPocas.setColorAt(indice, corPoca.copy(coresPoca[indice]).multiplyScalar(fator));
    malhaPocas.instanceColor.needsUpdate = true;
  }

  /** Giroflex quebrado: cúpula apagada e fachos parados/escondidos. */
  function definirGiroflex(indice, ligado) {
    const g = giroflex[indice];
    if (!g) return;
    g.giro.visible = ligado;
    g.cupula.material = ligado ? materialCupulaViva : materialCupulaMorta;
  }

  /** Todas as poças e giroflex acesos (começo da rodada). */
  function reiniciarLuzes() {
    if (malhaPocas) {
      for (let i = 0; i < coresPoca.length; i += 1) malhaPocas.setColorAt(i, coresPoca[i]);
      malhaPocas.instanceColor.needsUpdate = true;
    }
    for (let i = 0; i < giroflex.length; i += 1) definirGiroflex(i, true);
  }

  return {
    telas: { status: telaStatus.material, controle: telaControle.material },
    materialFundido,
    faiscas,
    fumaca,
    configurar,
    registrarSolda,
    atualizar,
    definirPoca,
    definirGiroflex,
    reiniciarLuzes,
    liberar() {
      fumaca.liberar();
      raiz.removeFromParent();
      for (const d of disposaveis) d.dispose();
    },
  };
}
