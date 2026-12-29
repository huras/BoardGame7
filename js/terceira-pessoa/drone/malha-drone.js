import * as THREE from "three";

/**
 * Drone companheiro da Androide Hacker (folha de modelo): esfera branca com uma lente azul
 * grande na frente, espinhos cromados no topo e nas laterais, faixa lima nas costas e três
 * perninhas com pontas laranja. A frente é +Z local.
 *
 * Hierarquia: raiz (posição no mundo) → corpo (inclina com a aceleração) → olhar (casca + lente,
 * gira para a mira) e pernas (presas ao corpo, balançam com o embalo).
 */

const MEDIDAS = {
  raio: 0.15,
  lente: { raio: 0.082, bojo: 0.42, aro: 0.016, iris: 0.034 },
  espinho: { raio: 0.02, altura: 0.11, colar: 0.028 },
  perna: { coxa: 0.085, canela: 0.09, raio: 0.011, abertura: 0.55, ponta: 0.017 },
  faixa: { tubo: 0.009 },
};

const CORES = {
  casca: 0xf1f3f5,
  cromo: 0xdfe6ee,
  escuro: 0x16191d,
  lente: 0x1d6bff,
  iris: 0x7fe4ff,
  lima: 0xa6e22e,
  laranja: 0xff7a1a,
  cinza: 0x8a939c,
};

function criarMateriais() {
  return {
    casca: new THREE.MeshPhysicalMaterial({ color: CORES.casca, roughness: 0.32, metalness: 0.05, clearcoat: 0.6, clearcoatRoughness: 0.25 }),
    cromo: new THREE.MeshStandardMaterial({ color: CORES.cromo, roughness: 0.14, metalness: 1 }),
    escuro: new THREE.MeshStandardMaterial({ color: CORES.escuro, roughness: 0.55, metalness: 0.4 }),
    cinza: new THREE.MeshStandardMaterial({ color: CORES.cinza, roughness: 0.4, metalness: 0.7 }),
    lente: new THREE.MeshPhysicalMaterial({
      color: CORES.lente,
      roughness: 0.05,
      metalness: 0.1,
      clearcoat: 1,
      clearcoatRoughness: 0.02,
      emissive: CORES.lente,
      emissiveIntensity: 0.35,
    }),
    iris: new THREE.MeshBasicMaterial({ color: CORES.iris, toneMapped: false }),
    lima: new THREE.MeshStandardMaterial({ color: CORES.lima, roughness: 0.35, metalness: 0.1, emissive: CORES.lima, emissiveIntensity: 0.25 }),
    laranja: new THREE.MeshStandardMaterial({ color: CORES.laranja, roughness: 0.4, metalness: 0.1, emissive: CORES.laranja, emissiveIntensity: 0.15 }),
  };
}

function malha(geo, mat, pai, { pos, rot, escala } = {}) {
  const m = new THREE.Mesh(geo, mat);
  if (pos) m.position.set(...pos);
  if (rot) m.rotation.set(...rot);
  if (escala) m.scale.set(...escala);
  m.castShadow = true;
  pai.add(m);
  return m;
}

/**
 * @param {{ escala?: number }} [opcoes]
 */
export function criarMalhaDrone({ escala = 1 } = {}) {
  const mat = criarMateriais();
  const geos = [];
  const geo = (g) => (geos.push(g), g);
  const { raio } = MEDIDAS;

  const raiz = new THREE.Group();
  raiz.name = "drone";
  raiz.scale.setScalar(escala);
  const corpo = new THREE.Group();
  raiz.add(corpo);
  const olhar = new THREE.Group();
  corpo.add(olhar);

  // Casca e miolo escuro nas juntas (a esfera é feita de duas metades com uma fresta).
  const metade = geo(new THREE.SphereGeometry(raio, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2 - 0.035));
  malha(metade, mat.casca, olhar);
  malha(metade, mat.casca, olhar, { rot: [Math.PI, 0, 0] });
  malha(geo(new THREE.SphereGeometry(raio * 0.975, 28, 14)), mat.escuro, olhar);

  // Lente: aro escuro, bojo azul vidrado e íris acesa no fundo.
  const { lente } = MEDIDAS;
  const frenteZ = Math.sqrt(raio * raio - lente.raio * lente.raio);
  const grupoLente = new THREE.Group();
  grupoLente.position.z = frenteZ;
  olhar.add(grupoLente);
  malha(geo(new THREE.TorusGeometry(lente.raio, lente.aro, 12, 40)), mat.escuro, grupoLente);
  malha(geo(new THREE.CylinderGeometry(lente.raio, lente.raio, 0.02, 40)), mat.escuro, grupoLente, { rot: [Math.PI / 2, 0, 0], pos: [0, 0, -0.008] });
  const bojo = malha(geo(new THREE.SphereGeometry(lente.raio * 0.94, 36, 18, 0, Math.PI * 2, 0, Math.PI / 2)), mat.lente, grupoLente, {
    rot: [Math.PI / 2, 0, 0],
    escala: [1, lente.bojo, 1],
  });
  bojo.castShadow = false;
  const iris = malha(geo(new THREE.CircleGeometry(lente.iris, 24)), mat.iris, grupoLente, { pos: [0, 0, 0.004] });
  iris.castShadow = false;
  malha(geo(new THREE.TorusGeometry(lente.iris * 1.5, 0.004, 6, 24)), mat.iris, grupoLente, { pos: [0, 0, 0.006] }).castShadow = false;
  const pontaLente = new THREE.Object3D();
  pontaLente.position.set(0, 0, frenteZ + lente.raio * lente.bojo + 0.005);
  olhar.add(pontaLente);

  // Faixa lima: meia volta do topo até embaixo, pelas costas.
  malha(geo(new THREE.TorusGeometry(raio * 1.005, MEDIDAS.faixa.tubo, 8, 48, Math.PI)), mat.lima, olhar, { rot: [0, -Math.PI / 2, Math.PI / 2] });
  malha(geo(new THREE.TorusGeometry(raio * 1.005, MEDIDAS.faixa.tubo * 0.6, 6, 48, Math.PI * 0.7)), mat.lima, olhar, {
    rot: [Math.PI / 2, 0, Math.PI * 1.15],
    pos: [0, -0.035, 0],
    escala: [0.97, 0.97, 1],
  });

  // Espinhos cromados: um no topo inclinado para trás e um em cada lateral.
  const { espinho } = MEDIDAS;
  const geoEspinho = geo(new THREE.ConeGeometry(espinho.raio, espinho.altura, 16).translate(0, espinho.altura / 2, 0));
  const geoColar = geo(new THREE.CylinderGeometry(espinho.colar, espinho.colar * 1.15, 0.018, 18));
  const direcoesEspinho = [
    new THREE.Vector3(0, 1, -0.28),
    new THREE.Vector3(1, 0.22, -0.1),
    new THREE.Vector3(-1, 0.22, -0.1),
  ];
  const cima = new THREE.Vector3(0, 1, 0);
  for (const d of direcoesEspinho) {
    d.normalize();
    const base = new THREE.Group();
    base.position.copy(d).multiplyScalar(raio * 0.97);
    base.quaternion.setFromUnitVectors(cima, d);
    olhar.add(base);
    malha(geoColar, mat.cinza, base);
    malha(geoEspinho, mat.cromo, base, { pos: [0, 0.006, 0] });
  }

  // Pernas: coxa sai de baixo abrindo para fora, canela desce, ponta laranja.
  const { perna } = MEDIDAS;
  const geoCoxa = geo(new THREE.CylinderGeometry(perna.raio, perna.raio * 0.85, perna.coxa, 10).translate(0, -perna.coxa / 2, 0));
  const geoCanela = geo(new THREE.CylinderGeometry(perna.raio * 0.85, perna.raio * 0.6, perna.canela, 10).translate(0, -perna.canela / 2, 0));
  const geoJunta = geo(new THREE.SphereGeometry(perna.raio * 1.35, 12, 8));
  const geoPonta = geo(new THREE.SphereGeometry(perna.ponta, 14, 10));
  const pernas = [0, 1, 2].map((k) => {
    const ang = Math.PI + (k * Math.PI * 2) / 3;
    const quadril = new THREE.Group();
    quadril.position.set(Math.sin(ang) * raio * 0.45, -raio * 0.86, Math.cos(ang) * raio * 0.45);
    quadril.rotation.y = ang;
    corpo.add(quadril);
    malha(geoJunta, mat.cinza, quadril);
    const coxa = new THREE.Group();
    coxa.rotation.x = perna.abertura;
    quadril.add(coxa);
    malha(geoCoxa, mat.cromo, coxa);
    const joelho = new THREE.Group();
    joelho.position.y = -perna.coxa;
    joelho.rotation.x = -perna.abertura * 1.3;
    coxa.add(joelho);
    malha(geoJunta, mat.cinza, joelho);
    malha(geoCanela, mat.casca, joelho);
    malha(geoPonta, mat.laranja, joelho, { pos: [0, -perna.canela, 0] });
    return { coxa, joelho, fase: k * 2.1 };
  });

  // Bocais dos jatinhos: um embaixo e dois atrás, soltando para -Y local.
  const geoBocal = geo(new THREE.CylinderGeometry(0.018, 0.024, 0.022, 14, 1, true));
  const ancorasJato = [
    { pos: [0, -raio * 0.98, -0.02], rot: [0, 0, 0] },
    { pos: [0.07, -0.03, -raio * 0.9], rot: [-1.2, 0, 0.35] },
    { pos: [-0.07, -0.03, -raio * 0.9], rot: [-1.2, 0, -0.35] },
  ].map(({ pos, rot }) => {
    const ancora = new THREE.Group();
    ancora.position.set(...pos);
    ancora.rotation.set(...rot);
    corpo.add(ancora);
    malha(geoBocal, mat.escuro, ancora, { pos: [0, 0.006, 0] });
    return ancora;
  });

  let tempo = 0;
  const brilhoBase = mat.lente.emissiveIntensity;

  return {
    raiz,
    corpo,
    olhar,
    pontaLente,
    ancorasJato,
    /** Raio de colisão do drone (m, já com a escala). */
    raio: raio * escala * 1.15,
    /**
     * @param {number} dt
     * @param {{ embalo: number, brilho?: number, corIris?: number }} estado
     *   embalo: 0..1 (velocidade relativa, as pernas recolhem) · brilho: multiplica a lente · corIris: cor da íris
     */
    atualizar(dt, { embalo, brilho = 1, corIris = CORES.iris }) {
      tempo += dt;
      for (const p of pernas) {
        const balanco = Math.sin(tempo * 2.4 + p.fase) * 0.08;
        p.coxa.rotation.x = perna.abertura * (1 - embalo * 0.55) + balanco;
        p.joelho.rotation.x = -perna.abertura * (1.3 + embalo * 0.5) - balanco * 0.5;
      }
      mat.lente.emissiveIntensity = brilhoBase * brilho;
      mat.iris.color.setHex(corIris);
    },
    liberar() {
      raiz.removeFromParent();
      for (const g of geos) g.dispose();
      for (const m of Object.values(mat)) m.dispose();
    },
  };
}

export { CORES as CORES_DRONE };
