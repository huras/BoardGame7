import * as THREE from "three";

const uniformeNevoaTopo = { value: new THREE.Color() };

/**
 * Troca os chunks de névoa para que a cor varie com a direção do olhar:
 * perto do horizonte usa fogColor, olhando para cima tende à cor do zênite.
 * Assim a torre se dissolve no céu sem mostrar onde termina.
 */
export function instalarNevoaCeu() {
  THREE.ShaderChunk.fog_pars_vertex = `
#ifdef USE_FOG
  varying float vFogDepth;
  varying float vFogDirY;
#endif`;
  THREE.ShaderChunk.fog_vertex = `
#ifdef USE_FOG
  vFogDepth = - mvPosition.z;
  vFogDirY = ( vec4( normalize( mvPosition.xyz ), 0.0 ) * viewMatrix ).y;
#endif`;
  THREE.ShaderChunk.fog_pars_fragment = `
#ifdef USE_FOG
  uniform vec3 fogColor;
  uniform vec3 corNevoaTopo;
  varying float vFogDepth;
  varying float vFogDirY;
  #ifdef FOG_EXP2
    uniform float fogDensity;
  #else
    uniform float fogNear;
    uniform float fogFar;
  #endif
#endif`;
  THREE.ShaderChunk.fog_fragment = `
#ifdef USE_FOG
  #ifdef FOG_EXP2
    float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
  #else
    float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
  #endif
  vec3 corNevoa = mix( fogColor, corNevoaTopo, smoothstep( 0.0, 0.55, vFogDirY ) );
  gl_FragColor.rgb = mix( gl_FragColor.rgb, corNevoa, fogFactor );
#endif`;
}

export function registrarNevoaNaCena(cena) {
  const vistos = new Set();
  cena.traverse((obj) => {
    const lista = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of lista) {
      if (!mat || vistos.has(mat) || mat.isShaderMaterial) continue;
      vistos.add(mat);
      const anterior = mat.onBeforeCompile;
      mat.onBeforeCompile = (shader, renderer) => {
        anterior.call(mat, shader, renderer);
        shader.uniforms.corNevoaTopo = uniformeNevoaTopo;
      };
    }
  });
}

function criarTexturaNuvem() {
  const tela = document.createElement("canvas");
  tela.width = 256;
  tela.height = 128;
  const g = tela.getContext("2d");
  for (let i = 0; i < 14; i++) {
    const x = 50 + Math.random() * 156;
    const y = 50 + Math.random() * 30;
    const r = 22 + Math.random() * 30;
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, "rgba(255,255,255,0.55)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 256, 128);
  }
  const tex = new THREE.CanvasTexture(tela);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const COR_HORIZONTE_TERRA = new THREE.Color(0xe6a477);
const COR_HORIZONTE_ALTO = new THREE.Color(0x3a3266);
const COR_ZENITE_TERRA = new THREE.Color(0x3c4f8e);
const COR_ZENITE_ALTO = new THREE.Color(0x070a1e);
const COR_NUVEM_TERRA = new THREE.Color(0xffd2b0);
const COR_NUVEM_ALTO = new THREE.Color(0x8a80b8);

const OPCOES_PADRAO = {
  raioCeu: 1800,
  densidadeTerra: 0.0035,
  densidadeAlto: 0.0085,
  faixaDensidade: [90, 320],
  faixaNoite: [220, 1400],
  totalNuvens: 140,
  alturaNuvens: [165, 235],
  raioNuvens: [22, 542],
  larguraNuvens: [60, 180],
  nevoaNasNuvens: true,
};

export function criarCeu(cena, direcaoSol, opcoesCeu = {}) {
  const op = { ...OPCOES_PADRAO, ...opcoesCeu };
  const disposaveis = [];
  const grupo = new THREE.Group();

  const matCeu = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      corHorizonte: { value: new THREE.Color() },
      corTopo: { value: new THREE.Color() },
      dirSol: { value: direcaoSol.clone().normalize() },
      corSol: { value: new THREE.Color(0xffb070) },
      brilhoSol: { value: 1 },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize( position );
        gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
      }`,
    fragmentShader: `
      uniform vec3 corHorizonte;
      uniform vec3 corTopo;
      uniform vec3 dirSol;
      uniform vec3 corSol;
      uniform float brilhoSol;
      varying vec3 vDir;
      void main() {
        vec3 d = normalize( vDir );
        vec3 cor = mix( corHorizonte, corTopo, smoothstep( 0.0, 0.55, d.y ) );
        float s = max( dot( d, dirSol ), 0.0 );
        cor += corSol * ( pow( s, 900.0 ) * 4.0 + pow( s, 18.0 ) * 0.35 ) * brilhoSol;
        gl_FragColor = vec4( cor, 1.0 );
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const geoCeu = new THREE.SphereGeometry(op.raioCeu, 32, 16);
  const ceu = new THREE.Mesh(geoCeu, matCeu);
  ceu.renderOrder = -10;
  ceu.frustumCulled = false;
  grupo.add(ceu);
  disposaveis.push(matCeu, geoCeu);

  const totalEstrelas = 2500;
  const posEstrelas = new Float32Array(totalEstrelas * 3);
  for (let i = 0; i < totalEstrelas; i++) {
    const v = new THREE.Vector3().randomDirection();
    v.y = Math.abs(v.y) * 0.95 + 0.05;
    v.normalize().multiplyScalar(op.raioCeu * 0.9);
    posEstrelas.set([v.x, v.y, v.z], i * 3);
  }
  const geoEstrelas = new THREE.BufferGeometry();
  geoEstrelas.setAttribute("position", new THREE.BufferAttribute(posEstrelas, 3));
  const matEstrelas = new THREE.PointsMaterial({
    color: 0xfff4e0,
    size: 2.4,
    sizeAttenuation: false,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    fog: false,
  });
  const estrelas = new THREE.Points(geoEstrelas, matEstrelas);
  estrelas.frustumCulled = false;
  grupo.add(estrelas);
  disposaveis.push(geoEstrelas, matEstrelas);

  cena.add(grupo);

  const texNuvem = criarTexturaNuvem();
  const matNuvem = new THREE.SpriteMaterial({
    map: texNuvem,
    transparent: true,
    depthWrite: false,
    opacity: op.nevoaNasNuvens ? 0.9 : 0.6,
    fog: op.nevoaNasNuvens,
    color: COR_NUVEM_TERRA.clone(),
  });
  disposaveis.push(texNuvem, matNuvem);
  const nuvens = new THREE.Group();
  const [nuvemMin, nuvemMax] = op.alturaNuvens;
  const [raioMin, raioMax] = op.raioNuvens;
  const [largMin, largMax] = op.larguraNuvens;
  for (let i = 0; i < op.totalNuvens; i++) {
    const sprite = new THREE.Sprite(matNuvem);
    const ang = Math.random() * Math.PI * 2;
    const raio = raioMin + Math.sqrt(Math.random()) * (raioMax - raioMin);
    const largura = largMin + Math.random() * (largMax - largMin);
    sprite.position.set(Math.sin(ang) * raio, nuvemMin + Math.random() * (nuvemMax - nuvemMin), Math.cos(ang) * raio);
    sprite.scale.set(largura, largura * 0.42, 1);
    nuvens.add(sprite);
  }
  cena.add(nuvens);

  cena.fog = new THREE.FogExp2(COR_HORIZONTE_TERRA.clone(), op.densidadeTerra);

  function atualizar(camera) {
    grupo.position.copy(camera.position);
    const alt = camera.position.y;
    const noite = THREE.MathUtils.smoothstep(alt, op.faixaNoite[0], op.faixaNoite[1]);
    cena.fog.color.copy(COR_HORIZONTE_TERRA).lerp(COR_HORIZONTE_ALTO, noite);
    cena.fog.density = THREE.MathUtils.lerp(
      op.densidadeTerra,
      op.densidadeAlto,
      THREE.MathUtils.smoothstep(alt, op.faixaDensidade[0], op.faixaDensidade[1]),
    );
    uniformeNevoaTopo.value.copy(COR_ZENITE_TERRA).lerp(COR_ZENITE_ALTO, noite);
    matCeu.uniforms.corHorizonte.value.copy(cena.fog.color);
    matCeu.uniforms.corTopo.value.copy(uniformeNevoaTopo.value);
    matCeu.uniforms.brilhoSol.value = 1 - noite * 0.7;
    matEstrelas.opacity = noite;
    matNuvem.color.copy(COR_NUVEM_TERRA).lerp(COR_NUVEM_ALTO, noite);
    return noite;
  }

  return { atualizar, disposaveis };
}
