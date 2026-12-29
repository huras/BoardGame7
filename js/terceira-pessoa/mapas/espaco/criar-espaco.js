/** Cenário do espaço: plataforma flutuante entre estrelas, com as personagens dos planetas em fila. */
import * as THREE from "three";
import { criarSorteio } from "../../../manequim-lowpoly/geometria.js";
import { PLANETAS } from "../../../manequim-lowpoly/malha-planetas.js";
import { plantaDeCaixas } from "../../hud/minimapa/geometria-minimapa.js";
import { criarPlanetaEspaco } from "./planetas-espaco.js";

export const PONTO_INICIAL = [0, 0, 7];
export const VITRINE = { centro: [0, 0, -2], espaco: 1.8, rumo: 0, corpos: Object.keys(PLANETAS).map((id) => `planeta-${id}`), alturaEtiqueta: 1.98 };

const LARGURA = 28;
const FUNDO = 30;
const RAIO_CEU = 300;
const ALTURA_ASTRO = 2.85;
const COR_FUNDO = 0x03040a;

/** Céu com nebulosas suaves. */
function criarCeu(disposaveis) {
  const geo = new THREE.SphereGeometry(RAIO_CEU, 48, 24);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: /* glsl */ `
      varying vec3 vD;
      void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }`,
    fragmentShader: /* glsl */ `
      varying vec3 vD;
      float acaso( vec3 p ) { p = fract( p * 0.3183099 + 0.1 ); p *= 17.0; return fract( p.x * p.y * p.z * ( p.x + p.y + p.z ) ); }
      float ruido( vec3 x ) {
        vec3 i = floor( x ); vec3 f = fract( x ); f = f * f * ( 3.0 - 2.0 * f );
        return mix( mix( mix( acaso( i ), acaso( i + vec3( 1, 0, 0 ) ), f.x ), mix( acaso( i + vec3( 0, 1, 0 ) ), acaso( i + vec3( 1, 1, 0 ) ), f.x ), f.y ),
                    mix( mix( acaso( i + vec3( 0, 0, 1 ) ), acaso( i + vec3( 1, 0, 1 ) ), f.x ), mix( acaso( i + vec3( 0, 1, 1 ) ), acaso( i + vec3( 1, 1, 1 ) ), f.x ), f.y ), f.z );
      }
      float fbm( vec3 p ) { float s = 0.0; float a = 0.5; for ( int i = 0; i < 5; i ++ ) { s += a * ruido( p ); p = p * 2.1 + 3.1; a *= 0.5; } return s; }
      void main() {
        vec3 d = normalize( vD );
        float faixa = exp( -pow( dot( d, normalize( vec3( 0.3, 1.0, 0.2 ) ) ) * 3.0, 2.0 ) );
        float n = fbm( d * 2.5 );
        float m = fbm( d * 4.0 + 7.0 );
        vec3 cor = vec3( 0.004, 0.006, 0.014 );
        cor += vec3( 0.05, 0.03, 0.11 ) * smoothstep( 0.45, 0.8, n ) * ( 0.4 + faixa );
        cor += vec3( 0.02, 0.05, 0.1 ) * smoothstep( 0.5, 0.85, m ) * ( 0.3 + faixa );
        cor += vec3( 0.03, 0.03, 0.05 ) * faixa * n;
        gl_FragColor = vec4( cor, 1.0 );
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  disposaveis.push(geo, mat);
  const ceu = new THREE.Mesh(geo, mat);
  ceu.renderOrder = -10;
  ceu.frustumCulled = false;
  return ceu;
}

function criarEstrelas(disposaveis, sorteio) {
  const total = 3500;
  const pos = new Float32Array(total * 3);
  const cor = new Float32Array(total * 3);
  const v = new THREE.Vector3();
  const c = new THREE.Color();
  for (let i = 0; i < total; i += 1) {
    v.set(sorteio() * 2 - 1, sorteio() * 2 - 1, sorteio() * 2 - 1);
    if (v.lengthSq() < 0.01) v.set(1, 0, 0);
    v.normalize().multiplyScalar(RAIO_CEU * 0.95).toArray(pos, i * 3);
    const t = sorteio();
    c.setRGB(0.8 + 0.2 * t, 0.85 + 0.1 * t, 1 - 0.25 * t).multiplyScalar(0.3 + 1.4 * sorteio() ** 4).toArray(cor, i * 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("color", new THREE.BufferAttribute(cor, 3));
  const mat = new THREE.PointsMaterial({ size: 1.6, sizeAttenuation: false, vertexColors: true, fog: false, depthWrite: false, transparent: true });
  disposaveis.push(geo, mat);
  const estrelas = new THREE.Points(geo, mat);
  estrelas.renderOrder = -9;
  estrelas.frustumCulled = false;
  return estrelas;
}

function texturaBrilho(disposaveis) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext("2d");
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.2, "rgba(255,255,255,0.5)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  disposaveis.push(t);
  return t;
}

function criarSol(disposaveis, brilho) {
  const grupo = new THREE.Group();
  const geo = new THREE.SphereGeometry(8, 32, 16);
  const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.0, 0.75, 0.4).multiplyScalar(2.2), fog: false });
  const halo = new THREE.SpriteMaterial({ map: brilho, color: 0xffb060, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, transparent: true, opacity: 0.45 });
  disposaveis.push(geo, mat, halo);
  const s = new THREE.Sprite(halo);
  s.scale.setScalar(50);
  grupo.add(new THREE.Mesh(geo, mat), s);
  grupo.position.set(-150, 60, -120);
  return grupo;
}

/** Piso da plataforma com órbitas desenhadas. */
function texturaPiso(disposaveis) {
  const lado = 1024;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = lado;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#1c1c22";
  ctx.fillRect(0, 0, lado, lado);
  ctx.strokeStyle = "rgba(120,140,200,0.12)";
  ctx.lineWidth = 2;
  for (let i = 0; i <= 16; i += 1) {
    const k = (i / 16) * lado;
    ctx.beginPath(); ctx.moveTo(k, 0); ctx.lineTo(k, lado); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, k); ctx.lineTo(lado, k); ctx.stroke();
  }
  ctx.strokeStyle = "rgba(160,180,255,0.22)";
  ctx.lineWidth = 3;
  for (let r = 80; r < 720; r += 70) {
    ctx.beginPath(); ctx.arc(lado / 2, lado / 2, r, 0, Math.PI * 2); ctx.stroke();
  }
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  disposaveis.push(t);
  return t;
}

function criarReflexo(renderer) {
  const cena = new THREE.Scene();
  const descartar = [];
  const caixa = new THREE.BoxGeometry(1, 1, 1);
  descartar.push(caixa);
  const sala = new THREE.Mesh(caixa, new THREE.MeshBasicMaterial({ color: 0x0c0e18, side: THREE.BackSide }));
  sala.scale.set(40, 30, 40);
  cena.add(sala);
  descartar.push(sala.material);
  const painel = (cor, intensidade, posicao, escala) => {
    const material = new THREE.MeshBasicMaterial({ color: new THREE.Color(cor).multiplyScalar(intensidade) });
    const m = new THREE.Mesh(caixa, material);
    m.position.fromArray(posicao);
    m.scale.fromArray(escala);
    cena.add(m);
    descartar.push(material);
  };
  painel(0xfff0dc, 5, [6, 8, 19], [12, 8, 0.5]);
  painel(0x6a80ff, 2.5, [-19, 4, -4], [0.5, 10, 20]);
  painel(0xa070ff, 2, [19, 2, -6], [0.5, 8, 16]);
  painel(0x8090c0, 1.2, [0, 14, 0], [24, 0.5, 24]);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const alvo = pmrem.fromScene(cena, 0.04);
  pmrem.dispose();
  for (const d of descartar) d.dispose();
  return alvo;
}

/**
 * Plataforma no espaço com as nove personagens dos planetas e o astro de cada uma flutuando acima.
 * @param {Awaited<ReturnType<typeof import("../../fisica-personagem.js").criarFisicaPersonagem>>} fisica
 * @param {import("../../cenario.js").ContextoCenario} contexto
 */
export function criarEspaco(fisica, contexto) {
  const grupo = new THREE.Group();
  grupo.name = "espaco";
  const disposaveis = [];
  const colisores = [];
  const sorteio = criarSorteio(77);
  const guardar = (d) => (disposaveis.push(d), d);
  const malha = (geo, mat, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(guardar(geo), mat);
    m.position.set(x, y, z);
    grupo.add(m);
    return m;
  };
  const colidir = (centro, medidas) => colisores.push(fisica.adicionarCaixa(
    { x: centro[0], y: centro[1], z: centro[2] },
    { x: medidas[0] / 2, y: medidas[1] / 2, z: medidas[2] / 2 },
  ));

  const brilho = texturaBrilho(disposaveis);
  const fundo = new THREE.Group();
  fundo.add(criarCeu(disposaveis), criarEstrelas(disposaveis, sorteio), criarSol(disposaveis, brilho));
  grupo.add(fundo);

  /* Plataforma. */
  const piso = { tipo: "piso", centro: [0, -0.5, 0], medidas: [LARGURA, 1, FUNDO] };
  colidir(piso.centro, piso.medidas);
  const matPiso = guardar(new THREE.MeshStandardMaterial({ map: texturaPiso(disposaveis), roughness: 0.7, metalness: 0.1 }));
  const matBorda = guardar(new THREE.MeshStandardMaterial({ color: 0x2a2e3c, roughness: 0.4, metalness: 0.6 }));
  const chao = malha(new THREE.PlaneGeometry(LARGURA, FUNDO).rotateX(-Math.PI / 2), matPiso);
  chao.receiveShadow = true;
  malha(new THREE.BoxGeometry(LARGURA + 0.2, 0.8, FUNDO + 0.2), matBorda, 0, -0.41, 0);
  const casco = malha(new THREE.CylinderGeometry(1, 0.15, 5, 4, 1).rotateY(Math.PI / 4), matBorda, 0, -3.3, 0);
  casco.scale.set(LARGURA * 0.68, 1, FUNDO * 0.68);

  /* Mureta baixa com faixa de luz e paredes invisíveis para ninguém cair. */
  const matLuz = guardar(new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 0.65, 1.4).multiplyScalar(1.6) }));
  const bordas = [
    [[0, 0.15, -FUNDO / 2], [LARGURA, 0.3, 0.25]],
    [[0, 0.15, FUNDO / 2], [LARGURA, 0.3, 0.25]],
    [[-LARGURA / 2, 0.15, 0], [0.25, 0.3, FUNDO]],
    [[LARGURA / 2, 0.15, 0], [0.25, 0.3, FUNDO]],
  ];
  for (const [c, m] of bordas) {
    malha(new THREE.BoxGeometry(...m), matBorda, ...c).castShadow = true;
    malha(new THREE.BoxGeometry(m[0] * 0.98 + (m[0] < 1 ? -0.15 : 0), 0.03, m[2] * 0.98 + (m[2] < 1 ? -0.15 : 0)), matLuz, c[0], 0.315, c[2]);
    colidir([c[0], 3, c[2]], [m[0], 6, m[2]]);
  }

  /* Um pedestal e um astro para cada planeta. */
  const ids = Object.keys(PLANETAS);
  const [cx, , cz] = VITRINE.centro;
  const astros = ids.map((id, i) => {
    const x = cx + (i - (ids.length - 1) / 2) * VITRINE.espaco;
    const astro = criarPlanetaEspaco(id, i * 3.7 + 1, disposaveis);
    astro.grupo.position.set(x, ALTURA_ASTRO + astro.def.raio * 0.3, cz);
    grupo.add(astro.grupo);
    const cor = new THREE.Color(astro.def.brilho);
    const anel = malha(new THREE.RingGeometry(0.5, 0.56, 48).rotateX(-Math.PI / 2), guardar(new THREE.MeshBasicMaterial({ color: cor.clone().multiplyScalar(1.8) })), x, 0.005, cz);
    anel.renderOrder = 1;
    const halo = new THREE.Sprite(guardar(new THREE.SpriteMaterial({ map: brilho, color: cor, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.35 })));
    halo.scale.setScalar(astro.def.raio * 4);
    halo.position.copy(astro.grupo.position);
    grupo.add(halo);
    return { ...astro, halo, y: astro.grupo.position.y, fase: i * 0.8 };
  });

  /* Luz principal vinda da frente da fila e um contorno frio por trás. */
  const sol = new THREE.DirectionalLight(0xfff4e8, 3.2);
  sol.castShadow = true;
  sol.shadow.mapSize.set(2048, 2048);
  sol.shadow.camera.near = 0.5;
  sol.shadow.camera.far = 50;
  for (const lado of ["left", "bottom"]) sol.shadow.camera[lado] = -14;
  for (const lado of ["right", "top"]) sol.shadow.camera[lado] = 14;
  sol.shadow.bias = -0.0004;
  sol.shadow.normalBias = 0.02;
  const desvioSol = new THREE.Vector3(4, 10, 12);
  const contorno = new THREE.DirectionalLight(0xa8b4ff, 1.6);
  contorno.position.set(-6, 8, -10);
  grupo.add(sol, sol.target, contorno, new THREE.HemisphereLight(0xe0e4ff, 0x403840, 1.3));
  disposaveis.push(sol, contorno);

  const reflexo = contexto?.renderer ? guardar(criarReflexo(contexto.renderer)) : null;
  let tempo = 0;

  return {
    grupo,
    ambiente: {
      fundo: new THREE.Color(COR_FUNDO),
      neblina: { tipo: "linear", cor: COR_FUNDO, perto: 60, longe: 200 },
      exposicao: 1.05,
      reflexo: reflexo?.texture ?? null,
      intensidadeReflexo: 0.6,
      visao: { perto: 0.05, longe: RAIO_CEU * 1.5 },
      posProcesso: {
        bloom: { forca: 0.5, raio: 0.5, limiar: 1.3 },
        grading: { vinheta: 0.3, saturacao: 1.08, contraste: 1.04, sombras: 0x787a90, luzes: 0x9a9080, grao: 0.01 },
      },
    },
    pontoInicial: new THREE.Vector3(...PONTO_INICIAL),
    planta: plantaDeCaixas([piso], "Espaço"),
    atualizar(dt, { camera }) {
      tempo += dt;
      fundo.position.copy(camera.position);
      for (const a of astros) {
        a.esfera.rotation.y += dt * 0.25;
        a.grupo.position.y = a.y + Math.sin(tempo * 0.8 + a.fase) * 0.05;
        a.halo.position.y = a.grupo.position.y;
      }
    },
    seguirSombra(alvo) {
      sol.target.position.copy(alvo);
      sol.position.copy(alvo).add(desvioSol);
    },
    liberar() {
      grupo.removeFromParent();
      for (const c of colisores) fisica.removerColisor(c);
      for (const d of disposaveis) d.dispose();
    },
  };
}
