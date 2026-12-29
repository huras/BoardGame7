/** Persistência IndexedDB da batalha tática — slots ilimitados + último usado. */

export const VERSAO_SAVE_BATALHA = 3;
export const NOME_DB_BATALHA = "boardgame7-batalha-tatica";
export const VERSAO_DB_BATALHA = 1;

const STORE_META = "meta";
const STORE_PAYLOADS = "payloads";
const STORE_PREFS = "prefs";
const CHAVE_PREFS = "prefs";

/** @type {Promise<IDBDatabase> | null} */
let promessaDb = null;

function criarIdSlot() {
  return `bt-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function nomeLimpo(nome) {
  return String(nome || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
}

function erroAmigavel(erro, fallback) {
  if (erro?.name === "QuotaExceededError") {
    return new Error("Sem espaço para salvar. Apague um save antigo.");
  }
  if (erro instanceof Error && erro.message) return erro;
  return new Error(fallback || "Falha na persistência da batalha.");
}

/**
 * @returns {Promise<IDBDatabase>}
 */
function abrirDb() {
  if (promessaDb) return promessaDb;
  if (typeof indexedDB === "undefined") {
    return Promise.reject(
      new Error("Este navegador não suporta save local (IndexedDB)."),
    );
  }

  promessaDb = new Promise((resolver, rejeitar) => {
    const req = indexedDB.open(NOME_DB_BATALHA, VERSAO_DB_BATALHA);
    req.onerror = () => {
      promessaDb = null;
      rejeitar(
        erroAmigavel(req.error, "Não deu para abrir o armazenamento de saves."),
      );
    };
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_META)) {
        db.createObjectStore(STORE_META, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(STORE_PAYLOADS)) {
        db.createObjectStore(STORE_PAYLOADS, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(STORE_PREFS)) {
        db.createObjectStore(STORE_PREFS, { keyPath: "id" });
      }
    };
    req.onsuccess = () => resolver(req.result);
  });

  return promessaDb;
}

/**
 * @param {IDBRequest} request
 */
function aguardarReq(request) {
  return new Promise((resolver, rejeitar) => {
    request.onsuccess = () => resolver(request.result);
    request.onerror = () => rejeitar(erroAmigavel(request.error));
  });
}

/**
 * Uma operação de leitura isolada (tx própria).
 * @param {string} store
 * @param {(os: IDBObjectStore) => IDBRequest} factory
 */
async function lerStore(store, factory) {
  const db = await abrirDb();
  const transaction = db.transaction([store], "readonly");
  return aguardarReq(factory(transaction.objectStore(store)));
}

/**
 * Escrita multi-store sem await entre requests.
 * @param {string[]} stores
 * @param {(storesMap: Record<string, IDBObjectStore>) => void} executar
 */
async function escreverStores(stores, executar) {
  const db = await abrirDb();
  return new Promise((resolver, rejeitar) => {
    const transaction = db.transaction(stores, "readwrite");
    transaction.oncomplete = () => resolver();
    transaction.onerror = () =>
      rejeitar(erroAmigavel(transaction.error, "Falha ao gravar save."));
    transaction.onabort = () =>
      rejeitar(erroAmigavel(transaction.error, "Gravação cancelada."));
    try {
      /** @type {Record<string, IDBObjectStore>} */
      const mapa = {};
      for (const nome of stores) mapa[nome] = transaction.objectStore(nome);
      executar(mapa);
    } catch (erro) {
      rejeitar(erroAmigavel(erro));
    }
  });
}

/**
 * @param {object} snapshot
 */
export function migrarSnapshot(snapshot) {
  if (!snapshot || typeof snapshot !== "object") {
    throw new Error("Save inválido.");
  }
  const versao = Number(snapshot.versao) || 1;
  let atual = { ...snapshot };
  if (versao > VERSAO_SAVE_BATALHA) {
    throw new Error("Este save é de uma versão mais nova do jogo.");
  }
  if (versao < 2) {
    const concluidos = [];
    const idx = Math.floor(atual.indiceEstagio ?? 1);
    // Estágios anteriores ao atual já foram vencidos na campanha linear
    for (let i = 1; i < idx; i++) concluidos.push(i);
    if (atual.registro?.estadoInicial?.encerrada && atual.registro?.estadoInicial?.vencedor === "jogador") {
      if (!concluidos.includes(idx)) concluidos.push(idx);
    }
    atual = {
      ...atual,
      camada: atual.camada || "batalha",
      areaAtualId: atual.areaAtualId || null,
      estagiosConcluidos: Array.isArray(atual.estagiosConcluidos)
        ? atual.estagiosConcluidos
        : concluidos,
      investigacoesFeitas: Array.isArray(atual.investigacoesFeitas)
        ? atual.investigacoesFeitas
        : [],
      estadoExploracao: atual.estadoExploracao || null,
    };
  }
  if (versao < 3) {
    atual = {
      ...atual,
      mapaMundo: atual.mapaMundo || null,
    };
  }
  if (versao < VERSAO_SAVE_BATALHA) {
    atual = { ...atual, versao: VERSAO_SAVE_BATALHA };
  }
  return atual;
}

/**
 * @param {{
 *   indiceEstagio: number,
 *   jaFalouPrimeiroNivel: boolean,
 *   jaFalouCaptura: boolean,
 *   jaFalouPrimeiroGolpeSlime?: boolean,
 *   jaFalouAvisoOutroSlime?: boolean,
 *   jaFalouForcarCaptura?: boolean,
 *   forcarCapturaAtivo?: boolean,
 *   jaNotouAtaqueMoita?: boolean,
 *   jaFalouCenaSlimeCapturado?: boolean,
 *   jaFalouCenaSlimeGirlCapturada?: boolean,
 *   registro: { estadoInicial: object, eventos: object[], cursor: number },
 * }} sessao
 */
export function montarSnapshotBatalha(sessao) {
  const reg = sessao.registro;
  if (!reg?.estadoInicial || !Array.isArray(reg.eventos)) {
    throw new Error("Nada para salvar.");
  }
  return {
    versao: VERSAO_SAVE_BATALHA,
    indiceEstagio: sessao.indiceEstagio ?? 1,
    jaFalouPrimeiroNivel: Boolean(sessao.jaFalouPrimeiroNivel),
    jaFalouCaptura: Boolean(sessao.jaFalouCaptura),
    jaFalouPrimeiroGolpeSlime: Boolean(sessao.jaFalouPrimeiroGolpeSlime),
    jaFalouAvisoOutroSlime: Boolean(sessao.jaFalouAvisoOutroSlime),
    jaFalouForcarCaptura: Boolean(sessao.jaFalouForcarCaptura),
    forcarCapturaAtivo: Boolean(sessao.forcarCapturaAtivo),
    jaNotouAtaqueMoita: Boolean(sessao.jaNotouAtaqueMoita),
    jaFalouCenaSlimeCapturado: Boolean(sessao.jaFalouCenaSlimeCapturado),
    jaFalouCenaSlimeGirlCapturada: Boolean(sessao.jaFalouCenaSlimeGirlCapturada),
    camada: sessao.camada || "batalha",
    areaAtualId: sessao.areaAtualId || null,
    estagiosConcluidos: Array.isArray(sessao.estagiosConcluidos)
      ? [...sessao.estagiosConcluidos]
      : [],
    investigacoesFeitas: Array.isArray(sessao.investigacoesFeitas)
      ? [...sessao.investigacoesFeitas]
      : [],
    estadoExploracao: sessao.estadoExploracao
      ? JSON.parse(JSON.stringify(sessao.estadoExploracao))
      : null,
    estadoAldeia: sessao.estadoAldeia
      ? JSON.parse(JSON.stringify(sessao.estadoAldeia))
      : null,
    mapaMundo: sessao.mapaMundo
      ? JSON.parse(JSON.stringify(sessao.mapaMundo))
      : null,
    registro: {
      estadoInicial: JSON.parse(JSON.stringify(reg.estadoInicial)),
      eventos: JSON.parse(JSON.stringify(reg.eventos)),
      cursor: Math.max(
        0,
        Math.min(reg.cursor ?? reg.eventos.length, reg.eventos.length),
      ),
    },
  };
}

/**
 * @param {object} snapshot
 * @param {(s: object) => object} recriarRegistro
 */
export function hidratarRegistroDoSnapshot(snapshot, recriarRegistro) {
  const s = migrarSnapshot(snapshot);
  if (!s.registro?.estadoInicial || !Array.isArray(s.registro.eventos)) {
    throw new Error("Save corrompido: registro ausente.");
  }
  const registro = recriarRegistro({
    estadoInicial: s.registro.estadoInicial,
    eventos: s.registro.eventos,
    cursor: s.registro.cursor,
  });
  return {
    indiceEstagio: s.indiceEstagio ?? 1,
    jaFalouPrimeiroNivel: Boolean(s.jaFalouPrimeiroNivel),
    jaFalouCaptura: Boolean(s.jaFalouCaptura),
    jaFalouPrimeiroGolpeSlime: Boolean(s.jaFalouPrimeiroGolpeSlime),
    jaFalouAvisoOutroSlime: Boolean(s.jaFalouAvisoOutroSlime),
    jaFalouForcarCaptura: Boolean(s.jaFalouForcarCaptura),
    forcarCapturaAtivo: Boolean(s.forcarCapturaAtivo),
    jaNotouAtaqueMoita: Boolean(s.jaNotouAtaqueMoita),
    jaFalouCenaSlimeCapturado: Boolean(s.jaFalouCenaSlimeCapturado),
    jaFalouCenaSlimeGirlCapturada: Boolean(s.jaFalouCenaSlimeGirlCapturada),
    camada: s.camada || "batalha",
    areaAtualId: s.areaAtualId || null,
    estagiosConcluidos: Array.isArray(s.estagiosConcluidos)
      ? [...s.estagiosConcluidos]
      : [],
    investigacoesFeitas: Array.isArray(s.investigacoesFeitas)
      ? [...s.investigacoesFeitas]
      : [],
    estadoExploracao: s.estadoExploracao || null,
    estadoAldeia: s.estadoAldeia || null,
    mapaMundo: s.mapaMundo || null,
    registro,
  };
}

/**
 * @param {object} estado
 * @param {number} indiceEstagio
 */
export function montarResumoBatalha(estado, indiceEstagio) {
  const key = estado?.unidades?.find((u) => u.id === "j1");
  const criaturas = (estado?.unidades || []).filter(
    (u) => u.viva && u.equipe === "jogador" && u.capturada,
  ).length;
  const partes = [`Estágio ${indiceEstagio ?? 1}`, `Turno ${estado?.turno ?? 1}`];
  if (key) partes.push(`Chaves Nv.${key.nivel ?? 1}`);
  if (criaturas > 0) {
    partes.push(`${criaturas} criatura${criaturas > 1 ? "s" : ""}`);
  }
  if (estado?.encerrada) {
    partes.push(estado.vencedor === "jogador" ? "Vitória" : "Derrota");
  }
  return partes.join(" · ");
}

/**
 * @param {{ indiceEstagio?: number, estado?: object }} info
 */
export function sugerirNomeSaveBatalha(info = {}) {
  const est = info.indiceEstagio ?? 1;
  const turno = info.estado?.turno ?? 1;
  return `Estágio ${est} · Turno ${turno}`;
}

export function formatarDataSlot(timestamp) {
  if (!timestamp) return "";
  try {
    return new Date(timestamp).toLocaleString(undefined, {
      dateStyle: "short",
      timeStyle: "short",
    });
  } catch {
    return "";
  }
}

export async function obterUltimoSlotId() {
  const prefs = await lerStore(STORE_PREFS, (os) => os.get(CHAVE_PREFS));
  return prefs?.ultimoSlotId || null;
}

export async function marcarSlotUsado(id) {
  if (!id) return null;
  const meta = await lerStore(STORE_META, (os) => os.get(id));
  const agora = Date.now();
  await escreverStores([STORE_META, STORE_PREFS], (m) => {
    if (meta) {
      m[STORE_META].put({ ...meta, usadoEm: agora });
    }
    m[STORE_PREFS].put({ id: CHAVE_PREFS, ultimoSlotId: id });
  });
  return id;
}

export async function listarSlotsBatalha() {
  const db = await abrirDb();
  const transaction = db.transaction([STORE_META, STORE_PREFS], "readonly");
  const [lista, prefs] = await Promise.all([
    aguardarReq(transaction.objectStore(STORE_META).getAll()),
    aguardarReq(transaction.objectStore(STORE_PREFS).get(CHAVE_PREFS)),
  ]);
  const ultimoSlotId = prefs?.ultimoSlotId || null;
  const slots = (lista || []).slice().sort((a, b) => {
    const ua = a.usadoEm || a.atualizadoEm || 0;
    const ub = b.usadoEm || b.atualizadoEm || 0;
    if (ub !== ua) return ub - ua;
    return (b.atualizadoEm || 0) - (a.atualizadoEm || 0);
  });
  return { slots, ultimoSlotId };
}

export async function obterSlotBatalha(id) {
  if (!id) return null;
  const db = await abrirDb();
  const transaction = db.transaction([STORE_META, STORE_PAYLOADS], "readonly");
  const [meta, payload] = await Promise.all([
    aguardarReq(transaction.objectStore(STORE_META).get(id)),
    aguardarReq(transaction.objectStore(STORE_PAYLOADS).get(id)),
  ]);
  if (!meta || !payload) return null;
  return {
    ...meta,
    versao: payload.versao,
    snapshot: payload.snapshot,
  };
}

/**
 * @param {{ id?: string | null, nome: string, snapshot: object, resumo?: string }} opcoes
 */
export async function gravarSlotBatalha({
  id = null,
  nome,
  snapshot,
  resumo = "",
} = {}) {
  const titulo = nomeLimpo(nome);
  if (!titulo) throw new Error("Dê um nome ao save.");
  if (!snapshot || typeof snapshot !== "object") {
    throw new Error("Nada para salvar.");
  }

  const snap = migrarSnapshot(snapshot);
  const agora = Date.now();
  let metaExistente = null;
  if (id) {
    metaExistente = await lerStore(STORE_META, (os) => os.get(id));
  }

  if (metaExistente) {
    const meta = {
      ...metaExistente,
      nome: titulo,
      resumo: resumo || metaExistente.resumo || "",
      atualizadoEm: agora,
      usadoEm: agora,
    };
    await escreverStores([STORE_META, STORE_PAYLOADS, STORE_PREFS], (m) => {
      m[STORE_META].put(meta);
      m[STORE_PAYLOADS].put({
        id: meta.id,
        versao: VERSAO_SAVE_BATALHA,
        snapshot: snap,
      });
      m[STORE_PREFS].put({ id: CHAVE_PREFS, ultimoSlotId: meta.id });
    });
    return meta;
  }

  const slotId = criarIdSlot();
  const meta = {
    id: slotId,
    nome: titulo,
    resumo: resumo || "",
    criadoEm: agora,
    atualizadoEm: agora,
    usadoEm: agora,
  };
  await escreverStores([STORE_META, STORE_PAYLOADS, STORE_PREFS], (m) => {
    m[STORE_META].put(meta);
    m[STORE_PAYLOADS].put({
      id: slotId,
      versao: VERSAO_SAVE_BATALHA,
      snapshot: snap,
    });
    m[STORE_PREFS].put({ id: CHAVE_PREFS, ultimoSlotId: slotId });
  });
  return meta;
}

export async function apagarSlotBatalha(id) {
  if (!id) return false;
  const meta = await lerStore(STORE_META, (os) => os.get(id));
  if (!meta) return false;
  const prefs = await lerStore(STORE_PREFS, (os) => os.get(CHAVE_PREFS));
  await escreverStores([STORE_META, STORE_PAYLOADS, STORE_PREFS], (m) => {
    m[STORE_META].delete(id);
    m[STORE_PAYLOADS].delete(id);
    if (prefs?.ultimoSlotId === id) {
      m[STORE_PREFS].put({ id: CHAVE_PREFS, ultimoSlotId: null });
    }
  });
  return true;
}
