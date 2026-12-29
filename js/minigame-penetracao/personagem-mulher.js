import { criarMotorDeformacao } from "./motor-deformacao.js";
import { criarMotorPoseMulher } from "./motor-pose-mulher.js";
import { resolverPoseCompleta } from "./motor-ik.js";
import {
  aplicarProfundidadePct,
  completarBuceta,
  completarPivoProfundidade,
  sincronizarEntradaDoPivoProfundidade,
} from "./motor-entrada-buceta.js";
import {
  completarPontosTronco,
  clonarEsqueleto,
  normalizarEscalaMulher,
} from "./dados-cenarios.js";

/** `layer-woman.png` → `layer-woman_idle.png` */
export function derivarCaminhoLayerIdle(caminho) {
  if (!caminho || typeof caminho !== "string") return "";
  const m = caminho.match(/^(.*)(\.[^.]+)$/);
  if (!m) return `${caminho}_idle`;
  if (m[1].endsWith("_idle")) return caminho;
  return `${m[1]}_idle${m[2]}`;
}

/**
 * Personagem mulher: layer + esqueleto + pose + malha próprios.
 * Sexo (buceta/profundidade) vive no mesmo bind; IK/deform usam só o esqueleto.
 */
export function criarPersonagemMulher(def, comprimentoPenis = 160) {
  const dados = clonarEsqueleto(def);
  dados.id = def.id || "mulher";
  dados.nome = def.nome || dados.id;
  dados.caminhoLayer = def.caminhoLayer || def.caminhoMulher || "";
  dados.caminhoLayerIdle =
    def.caminhoLayerIdle || derivarCaminhoLayerIdle(dados.caminhoLayer);
  dados.z = Number.isFinite(def.z) ? def.z : 0;
  dados.alvoPenetracao = Boolean(def.alvoPenetracao);
  dados.modoPoseId = def.modoPoseId || "idle";
  dados.escala = normalizarEscalaMulher(def.escala ?? dados.escala, 1);

  completarPontosTronco(dados);
  completarBuceta(dados);
  completarPivoProfundidade(dados);
  if (def.profundidadePct != null) {
    dados.entradaGraus = def.entradaGraus ?? dados.entradaGraus ?? -90;
    aplicarProfundidadePct(dados, def.profundidadePct, comprimentoPenis);
  } else {
    sincronizarEntradaDoPivoProfundidade(dados, comprimentoPenis);
  }

  const motorDeformacao = criarMotorDeformacao();
  const motorPose = criarMotorPoseMulher();
  motorPose.sincronizarBind(dados);
  motorPose.definirModo(dados.modoPoseId);

  const personagem = {
    id: dados.id,
    nome: dados.nome,
    caminhoLayer: dados.caminhoLayer,
    caminhoLayerIdle: dados.caminhoLayerIdle,
    z: dados.z,
    alvoPenetracao: dados.alvoPenetracao,
    dados,
    motorDeformacao,
    motorPose,
    img: null,
    imgAtiva: null,
    imgIdle: null,
    /** true = layer molhada (penetração com splash); false = *_idle */
    layerMolhada: false,
    imgPronta: false,
    malhaSuja: true,
    poseAnim: null,
  };

  function aplicarImagemAtual() {
    const preferida = personagem.layerMolhada
      ? personagem.imgAtiva || personagem.imgIdle
      : personagem.imgIdle || personagem.imgAtiva;
    if (personagem.img === preferida) return;
    personagem.img = preferida || null;
    personagem.imgPronta = Boolean(preferida);
    personagem.malhaSuja = true;
  }

  function marcarMalhaSuja() {
    personagem.malhaSuja = true;
  }

  /** @deprecated use definirImagensLayers */
  function definirImagem(img) {
    personagem.imgAtiva = img || null;
    if (!personagem.imgIdle) personagem.imgIdle = img || null;
    aplicarImagemAtual();
  }

  function definirImagensLayers({ ativa = null, idle = null } = {}) {
    personagem.imgAtiva = ativa || null;
    personagem.imgIdle = idle || ativa || null;
    aplicarImagemAtual();
  }

  /**
   * Troca idle ↔ ativa.
   * @param {boolean} desejaMolhada
   */
  function definirLayerMolhada(desejaMolhada) {
    const quer = Boolean(desejaMolhada);
    if (quer === personagem.layerMolhada) return personagem.layerMolhada;
    personagem.layerMolhada = quer;
    aplicarImagemAtual();
    return personagem.layerMolhada;
  }

  function sincronizarPoseBind() {
    motorPose.sincronizarBind(dados);
  }

  function definirModoPose(id) {
    dados.modoPoseId = id || "idle";
    motorPose.definirModo(dados.modoPoseId);
  }

  function atualizarPose(dt, ctxPose, editandoOsso) {
    let tronco;
    let pose;
    if (editandoOsso) {
      motorPose.sincronizarBind(dados);
      tronco = {
        cintura: { ...dados.cintura },
        coluna: { ...dados.coluna },
        pescoco: { ...dados.pescoco },
        tiltRad: 0,
        engajado: false,
      };
      pose = {
        pivo: { ...dados.pivo },
        coluna: { ...dados.coluna },
        pescoco: { ...dados.pescoco },
        cintura: { ...dados.cintura },
        peEsquerdo: { ...dados.peEsquerdo },
        peDireito: { ...dados.peDireito },
        joelhoEsquerdo: { ...dados.joelhoEsquerdo },
        joelhoDireito: { ...dados.joelhoDireito },
      };
    } else {
      tronco = motorPose.atualizar(dt, {
        mulher: dados,
        penis: ctxPose.penis,
        faseEstocada: ctxPose.faseEstocada,
        paramsEstocada: ctxPose.paramsEstocada,
        engajado: ctxPose.engajado,
      });
      pose = resolverPoseCompleta(dados, tronco);
    }
    personagem.poseAnim = pose;
    return { tronco, pose };
  }

  function reconstruirMalhaSePreciso() {
    if (!personagem.img || !personagem.imgPronta) return;
    if (!personagem.malhaSuja && motorDeformacao.estaPronto()) return;
    const escala = normalizarEscalaMulher(dados.escala, 1);
    motorDeformacao.reconstruir(personagem.img, dados.x, dados.y, escala, {
      pivo: { ...dados.pivo },
      coluna: { ...dados.coluna },
      pescoco: { ...dados.pescoco },
      peEsquerdo: { ...dados.peEsquerdo },
      peDireito: { ...dados.peDireito },
      joelhoEsquerdo: { ...dados.joelhoEsquerdo },
      joelhoDireito: { ...dados.joelhoDireito },
      cintura: { ...dados.cintura },
    });
    personagem.malhaSuja = false;
  }

  function atualizarVertices(pose, tiltRad, editandoOsso) {
    const eixoTilt = pose.coluna || dados.pivo;
    motorDeformacao.atualizarVertices(
      pose,
      editandoOsso ? 0 : tiltRad || 0,
      eixoTilt
    );
  }

  function desenhar(ctx, designLargura, designAltura, dpr, camera = null) {
    if (!personagem.imgPronta) return;
    const vis = camera?.visivel;
    if (vis) {
      const m = 96;
      motorDeformacao.desenhar(
        ctx,
        personagem.img,
        vis.largura + m * 2,
        vis.altura + m * 2,
        dpr,
        { x: vis.x - m, y: vis.y - m }
      );
      return;
    }
    motorDeformacao.desenhar(
      ctx,
      personagem.img,
      designLargura,
      designAltura,
      dpr
    );
  }

  function exportarDef() {
    return {
      id: dados.id,
      nome: dados.nome,
      caminhoLayer: dados.caminhoLayer,
      caminhoLayerIdle: dados.caminhoLayerIdle,
      z: dados.z,
      alvoPenetracao: dados.alvoPenetracao,
      modoPoseId: motorPose.obterModoId(),
      escala: normalizarEscalaMulher(dados.escala, 1),
      ...clonarEsqueleto(dados),
      buceta: dados.buceta ? { ...dados.buceta } : undefined,
      pivoProfundidade: dados.pivoProfundidade
        ? { ...dados.pivoProfundidade }
        : undefined,
      profundidadePct: dados.profundidadePct,
      raioBuceta: dados.raioBuceta,
      deslizeLivre: dados.deslizeLivre,
      entradaGraus: dados.entradaGraus,
      aceitacaoGraus: dados.aceitacaoGraus,
    };
  }

  return {
    personagem,
    dados,
    motorDeformacao,
    motorPose,
    marcarMalhaSuja,
    definirImagem,
    definirImagensLayers,
    definirLayerMolhada,
    sincronizarPoseBind,
    definirModoPose,
    atualizarPose,
    reconstruirMalhaSePreciso,
    atualizarVertices,
    desenhar,
    exportarDef,
  };
}

export function ordenarPersonagensPorZ(lista) {
  return [...lista].sort(
    (a, b) => (a.z ?? a.dados?.z ?? 0) - (b.z ?? b.dados?.z ?? 0)
  );
}
