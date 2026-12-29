import * as THREE from "three";

/**
 * Bocais para quem ganhou as botas e não nasceu com os da Foguete.
 * O jato sai pelo −Y local de cada âncora, no mesmo contrato de `propulsores`.
 * O da cintura fica atrás da barriga, não no alto das costas.
 * @param {import("../personagem-jogavel.js").PersonagemJogavel} personagem
 */
export function equiparPropulsoresBotas(personagem) {
  if (personagem.propulsores) return personagem.propulsores;
  const matBocal = new THREE.MeshStandardMaterial({
    color: 0x3a3f4a,
    metalness: 0.7,
    roughness: 0.35,
    side: THREE.DoubleSide,
  });
  const matLuva = new THREE.MeshStandardMaterial({ color: 0xf07a1e, metalness: 0.35, roughness: 0.4 });
  const matFundo = new THREE.MeshStandardMaterial({
    color: 0x0a1a20,
    emissive: 0x3fe0e8,
    emissiveIntensity: 2.2,
    roughness: 0.35,
    metalness: 0,
    side: THREE.DoubleSide,
  });
  personagem.disposaveis.push(matBocal, matLuva, matFundo);

  const botas = [];
  for (const lado of ["Left", "Right"]) {
    const pe = personagem.articulacoes[`${lado}Foot`];
    if (!pe) continue;
    const calcanhar = new THREE.Group();
    calcanhar.name = `bocal-bota-${lado}`;
    calcanhar.position.set(0, 0.04, -0.1);
    calcanhar.rotation.x = 0.42;
    const luva = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.05, 0.04), matLuva);
    luva.position.set(0, 0.01, 0.01);
    luva.castShadow = true;
    const bocal = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.024, 0.028, 12, 1, true), matBocal);
    bocal.position.set(0, -0.02, 0);
    const parede = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.02, 0.026, 12, 1, true), matBocal);
    parede.position.set(0, -0.02, 0);
    const fundo = new THREE.Mesh(new THREE.CircleGeometry(0.015, 12), matFundo);
    fundo.position.set(0, -0.008, 0);
    fundo.rotation.x = Math.PI / 2;
    const ancora = new THREE.Object3D();
    ancora.name = `propulsor-${lado}`;
    ancora.position.set(0, -0.036, 0);
    calcanhar.add(luva, bocal, parede, fundo, ancora);
    pe.add(calcanhar);
    personagem.disposaveis.push(luva.geometry, bocal.geometry, parede.geometry, fundo.geometry);
    botas.push(ancora);
  }

  const cintura = personagem.articulacoes.Spine1 ?? personagem.articulacoes.Spine ?? personagem.articulacoes.Spine2;
  const costas = [];
  if (cintura) {
    const bloco = new THREE.Group();
    bloco.name = "bocal-costas";
    // Spine1 nasce em y 1,085: este recuo assenta o bocal atrás da barriga.
    bloco.position.set(0, cintura.name === "Spine1" ? -0.04 : 0.02, -0.078);
    bloco.rotation.x = 1.27;
    const caixa = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.03, 0.062), matLuva);
    caixa.position.set(0, 0.004, 0);
    caixa.castShadow = true;
    const colar = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.027, 0.012, 16), matBocal);
    colar.position.set(0, -0.014, 0);
    const sino = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.027, 0.03, 16, 1, true), matBocal);
    sino.position.set(0, -0.033, 0);
    const parede = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.023, 0.028, 16, 1, true), matBocal);
    parede.position.set(0, -0.033, 0);
    const aro = new THREE.Mesh(new THREE.TorusGeometry(0.027, 0.0035, 6, 18), matBocal);
    aro.position.set(0, -0.048, 0);
    aro.rotation.x = Math.PI / 2;
    const fundo = new THREE.Mesh(new THREE.CircleGeometry(0.016, 16), matFundo);
    fundo.position.set(0, -0.021, 0);
    fundo.rotation.x = Math.PI / 2;
    const ancora = new THREE.Object3D();
    ancora.name = "propulsor-costas";
    ancora.position.set(0, -0.048, 0);
    bloco.add(caixa, colar, sino, parede, aro, fundo, ancora);
    cintura.add(bloco);
    personagem.disposaveis.push(
      caixa.geometry,
      colar.geometry,
      sino.geometry,
      parede.geometry,
      aro.geometry,
      fundo.geometry,
    );
    costas.push(ancora);
  }

  personagem.propulsores = { botas, costas };
  return personagem.propulsores;
}
