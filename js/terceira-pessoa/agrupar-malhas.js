import * as THREE from "three";

const ATRIBUTOS = new Set(["position", "normal", "uv", "color", "fio", "tangenteFio"]);
const CAMADA_OCULTA = 31;

const ehCircuito = (material) => material.customProgramCacheKey().startsWith("circuito:");

function agrupavel(malha) {
  if (!malha.isMesh || malha.isSkinnedMesh || malha.isInstancedMesh || malha.isBatchedMesh) return false;
  const { material, geometry } = malha;
  if (Array.isArray(material) || material.transparent || material.isShaderMaterial) return false;
  const chave = material.customProgramCacheKey();
  const personalizado = Object.hasOwn(material, "onBeforeCompile");
  if (personalizado && chave !== "cabelo-pintado" && !ehCircuito(material)) return false;
  if (malha.customDepthMaterial || malha.morphTargetInfluences || malha.renderOrder) return false;
  if (geometry.drawRange.start || geometry.drawRange.count !== Infinity) return false;
  if (!geometry.attributes.position || !geometry.attributes.normal) return false;
  if (malha.matrixWorld.determinant() <= 0) return false;
  return Object.entries(geometry.attributes).every(
    ([nome, a]) => ATRIBUTOS.has(nome) && !a.isInterleavedBufferAttribute && !a.normalized,
  );
}

/** O circuito da armadura lê a posição no espaço da peça: o lote guarda essa posição à parte. */
function materialCircuito(material, disposaveis) {
  const copia = material.clone();
  copia.onBeforeCompile = (shader, renderer) => {
    material.onBeforeCompile(shader, renderer);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec3 posLocal;\nattribute vec3 normalLocal;")
      .replace("vPosCircuito = position;", "vPosCircuito = posLocal;")
      .replace("vNormalCircuito = objectNormal;", "vNormalCircuito = normalLocal;");
  };
  copia.customProgramCacheKey = () => `lote:${material.customProgramCacheKey()}`;
  disposaveis.push(copia);
  return copia;
}

function montarLote(grupo, malhas, disposaveis) {
  const original = malhas[0].material;
  const circuito = ehCircuito(original);
  const modelo = malhas[0].geometry.attributes;
  const total = malhas.reduce((s, m) => s + m.geometry.attributes.position.count, 0);
  const saidas = {};
  for (const [nome, a] of Object.entries(modelo)) saidas[nome] = new Float32Array(total * a.itemSize);
  if (circuito) {
    saidas.posLocal = new Float32Array(total * 3);
    saidas.normalLocal = new Float32Array(total * 3);
  }
  const indices = new Uint16Array(total * 4);
  const pesos = new Float32Array(total * 4);
  const triangulos = [];
  const inversaGrupo = grupo.matrixWorld.clone().invert();
  const local = new THREE.Matrix4();
  const normal = new THREE.Matrix3();
  const v = new THREE.Vector3();

  let base = 0;
  malhas.forEach((malha, osso) => {
    const geo = malha.geometry;
    const attrs = geo.attributes;
    const n = attrs.position.count;
    local.multiplyMatrices(inversaGrupo, malha.matrixWorld);
    normal.getNormalMatrix(local);
    for (const [nome, a] of Object.entries(attrs)) {
      const destino = saidas[nome];
      const inicio = base * a.itemSize;
      if (nome === "position" || nome === "normal" || nome === "tangenteFio") {
        for (let i = 0; i < n; i += 1) {
          v.fromBufferAttribute(a, i);
          if (nome === "position") v.applyMatrix4(local);
          else if (nome === "normal") v.applyNormalMatrix(normal);
          else v.transformDirection(local);
          v.toArray(destino, inicio + i * 3);
        }
      } else {
        destino.set(a.array.subarray(0, n * a.itemSize), inicio);
      }
    }
    if (circuito) {
      saidas.posLocal.set(attrs.position.array.subarray(0, n * 3), base * 3);
      saidas.normalLocal.set(attrs.normal.array.subarray(0, n * 3), base * 3);
    }
    for (let i = 0; i < n; i += 1) {
      indices[(base + i) * 4] = osso;
      pesos[(base + i) * 4] = 1;
    }
    if (geo.index) for (let i = 0; i < geo.index.count; i += 1) triangulos.push(base + geo.index.getX(i));
    else for (let i = 0; i < n; i += 1) triangulos.push(base + i);
    base += n;
  });

  const geo = new THREE.BufferGeometry();
  for (const [nome, dados] of Object.entries(saidas)) {
    geo.setAttribute(nome, new THREE.BufferAttribute(dados, modelo[nome]?.itemSize ?? 3));
  }
  geo.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(indices, 4));
  geo.setAttribute("skinWeight", new THREE.Float32BufferAttribute(pesos, 4));
  geo.setIndex(triangulos);

  const esqueleto = new THREE.Skeleton(malhas);
  const lote = new THREE.SkinnedMesh(geo, circuito ? materialCircuito(original, disposaveis) : original);
  lote.name = "lote-malhas";
  lote.castShadow = malhas[0].castShadow;
  lote.receiveShadow = malhas[0].receiveShadow;
  lote.frustumCulled = false;
  grupo.add(lote);
  lote.updateMatrixWorld(true);
  lote.bind(esqueleto, lote.matrixWorld.clone());
  for (const m of malhas) m.layers.set(CAMADA_OCULTA);
  disposaveis.push(geo, esqueleto);
}

/**
 * Junta as malhas rígidas de mesmo material de um corpo numa única malha com esqueleto, em que
 * cada peça original vira um osso. A animação continua igual com bem menos chamadas de desenho.
 * Peças que mudam de visibilidade depois disso não aparecem no lote.
 * @param {THREE.Object3D} grupo
 * @param {{ dispose: () => void }[]} disposaveis
 */
export function agruparMalhas(grupo, disposaveis) {
  grupo.updateMatrixWorld(true);
  const lotes = new Map();
  grupo.traverseVisible((obj) => {
    if (!agrupavel(obj)) return;
    const formato = Object.entries(obj.geometry.attributes)
      .map(([nome, a]) => `${nome}${a.itemSize}`)
      .sort()
      .join(",");
    const chave = `${obj.material.uuid}|${formato}|${obj.castShadow}|${obj.receiveShadow}`;
    if (!lotes.has(chave)) lotes.set(chave, []);
    lotes.get(chave).push(obj);
  });
  for (const malhas of lotes.values()) if (malhas.length > 1) montarLote(grupo, malhas, disposaveis);
}
