/**
 * FLA/XFL â†’ SVG + layout JSON
 * Uso: node scripts/fla-para-svg.mjs [caminho.fla]
 *
 * LÃª movie clips vetoriais (edges, fills, gradients) e a cena,
 * gera assets/laboratorio-seios/svg/*.svg + layout-fla.json
 */

import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
  copyFileSync,
  cpSync,
} from "node:fs";
import { dirname, join, basename } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";

const __dir = dirname(fileURLToPath(import.meta.url));
const raiz = join(__dir, "..");
const flaPadrao = join(raiz, "assets/laboratorio-seios/character-body.fla");
const saidaSvg = join(raiz, "assets/laboratorio-seios/svg");
const saidaLayout = join(raiz, "assets/laboratorio-seios/layout-fla.json");

const TWIP = 20;

/** Prefixo de pasta de personagem no LIBRARY (girl-1/â€¦, girl-2/â€¦). */
const RE_PREFIXO_PERSONAGEM = /^girl-\d+\//;

/**
 * Nome estÃ¡vel pra layout/params (sem pasta do personagem).
 * @param {string} nome
 */
function nomeCanonico(nome) {
  return String(nome || "").replace(RE_PREFIXO_PERSONAGEM, "");
}

/**
 * @param {string} token
 */
function parseCoord(token) {
  if (token.startsWith("#")) {
    const [iPart, fPart = "0"] = token.slice(1).split(".");
    const frac = (fPart + "00").slice(0, 2);
    const hex = (iPart + frac).padStart(8, "0");
    let v = Number.parseInt(hex, 16);
    if (v >= 0x80000000) v -= 0x100000000;
    return v / 256 / TWIP;
  }
  return Number.parseFloat(token) / TWIP;
}

/**
 * @typedef {{ tipo: "M"|"L"|"Q", pts: number[] }} CmdPath
 * @typedef {{ cmds: CmdPath[], start: { x: number, y: number }, end: { x: number, y: number } }} SegPath
 */

/**
 * Flash edges â†’ segmentos com start/end (pra encadear fills fechados).
 * @param {string} edges
 * @param {(x: number, y: number) => { x: number, y: number }} [xf]
 * @returns {SegPath[]}
 */
function edgesParaSegmentos(edges, xf = (x, y) => ({ x, y })) {
  if (!edges) return [];
  const limpo = edges.replace(/\s+/g, " ").trim();
  /** @type {SegPath[]} */
  const segs = [];
  /** @type {CmdPath[]} */
  let cmds = [];
  let i = 0;
  const len = limpo.length;
  /** @type {number | null} */
  let curX = null;
  /** @type {number | null} */
  let curY = null;
  /** @type {number | null} */
  let startX = null;
  /** @type {number | null} */
  let startY = null;

  const fecharSeg = () => {
    if (
      cmds.length &&
      startX != null &&
      startY != null &&
      curX != null &&
      curY != null
    ) {
      segs.push({
        cmds: cmds.slice(),
        start: { x: startX, y: startY },
        end: { x: curX, y: curY },
      });
    }
    cmds = [];
    startX = startY = null;
  };

  const lerNumero = () => {
    while (i < len && limpo[i] === " ") i += 1;
    const start = i;
    if (
      limpo[i] === "#" ||
      limpo[i] === "-" ||
      limpo[i] === "+" ||
      (limpo[i] >= "0" && limpo[i] <= "9") ||
      limpo[i] === "."
    ) {
      if (limpo[i] === "#") {
        i += 1;
        while (i < len && /[0-9a-fA-F.]/.test(limpo[i])) i += 1;
      } else {
        if (limpo[i] === "-" || limpo[i] === "+") i += 1;
        while (i < len && /[0-9.]/.test(limpo[i])) i += 1;
      }
      return parseCoord(limpo.slice(start, i));
    }
    return null;
  };

  /** @param {number} x @param {number} y */
  const pt = (x, y) => xf(x, y);

  while (i < len) {
    const ch = limpo[i];
    if (ch === " " || ch === "\n" || ch === "\r" || ch === "\t") {
      i += 1;
      continue;
    }
    if (ch === "S") {
      i += 1;
      while (i < len && limpo[i] >= "0" && limpo[i] <= "9") i += 1;
      continue;
    }
    if (ch === "!") {
      i += 1;
      const x = lerNumero();
      const y = lerNumero();
      if (x == null || y == null) continue;
      const p = pt(x, y);
      if (
        curX == null ||
        curY == null ||
        Math.hypot(p.x - curX, p.y - curY) > 0.05
      ) {
        // Novo subpath dentro do mesmo Edge attribute
        if (cmds.length) fecharSeg();
        cmds.push({ tipo: "M", pts: [p.x, p.y] });
        startX = p.x;
        startY = p.y;
      }
      curX = p.x;
      curY = p.y;
      continue;
    }
    if (ch === "|" || ch === "/") {
      i += 1;
      const x = lerNumero();
      const y = lerNumero();
      if (x == null || y == null) continue;
      const p = pt(x, y);
      cmds.push({ tipo: "L", pts: [p.x, p.y] });
      curX = p.x;
      curY = p.y;
      continue;
    }
    if (ch === "[" || ch === "]") {
      i += 1;
      const cx = lerNumero();
      const cy = lerNumero();
      const x = lerNumero();
      const y = lerNumero();
      if (cx == null || cy == null || x == null || y == null) continue;
      const c = pt(cx, cy);
      const p = pt(x, y);
      cmds.push({ tipo: "Q", pts: [c.x, c.y, p.x, p.y] });
      curX = p.x;
      curY = p.y;
      continue;
    }
    i += 1;
  }
  fecharSeg();
  return segs;
}

/** @param {CmdPath[]} cmds */
function cmdsParaD(cmds) {
  return cmds
    .map((c) => `${c.tipo} ${c.pts.map(fmt).join(" ")}`)
    .join(" ");
}

/**
 * Inverte um segmento (fillStyle1 = fill Ã  direita â†’ precisa do sentido oposto).
 * @param {SegPath} seg
 * @returns {SegPath}
 */
function inverterSeg(seg) {
  /** @type {CmdPath[]} */
  const out = [{ tipo: "M", pts: [seg.end.x, seg.end.y] }];
  const corpo = seg.cmds.filter((c) => c.tipo !== "M");
  /** @type {{ x: number, y: number }[]} */
  const verts = [{ x: seg.start.x, y: seg.start.y }];
  for (const c of corpo) {
    if (c.tipo === "L") verts.push({ x: c.pts[0], y: c.pts[1] });
    else if (c.tipo === "Q") verts.push({ x: c.pts[2], y: c.pts[3] });
  }
  for (let i = corpo.length - 1; i >= 0; i -= 1) {
    const c = corpo[i];
    const dest = verts[i];
    if (c.tipo === "L") {
      out.push({ tipo: "L", pts: [dest.x, dest.y] });
    } else if (c.tipo === "Q") {
      out.push({ tipo: "Q", pts: [c.pts[0], c.pts[1], dest.x, dest.y] });
    }
  }
  return {
    cmds: out,
    start: { x: seg.end.x, y: seg.end.y },
    end: { x: seg.start.x, y: seg.start.y },
  };
}

/**
 * Encadeia segmentos pelos endpoints e fecha loops (Z).
 * @param {SegPath[]} segs
 * @returns {string[]} strings `d` de cada contorno
 */
function encadearContornos(segs) {
  const EPS = 0.08;
  /** @type {{ seg: SegPath, usado: boolean }[]} */
  const pool = segs.map((seg) => ({ seg, usado: false }));
  /** @type {string[]} */
  const ds = [];

  const quase = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) <= EPS;

  while (pool.some((p) => !p.usado)) {
    const primeiro = pool.find((p) => !p.usado);
    if (!primeiro) break;
    primeiro.usado = true;
    /** @type {CmdPath[]} */
    const cadeia = primeiro.seg.cmds.slice();
    let cursor = primeiro.seg.end;
    const origem = primeiro.seg.start;
    let guard = pool.length + 2;
    while (guard-- > 0) {
      if (quase(cursor, origem) && cadeia.length > 1) break;
      let achou = -1;
      let rev = false;
      for (let i = 0; i < pool.length; i += 1) {
        if (pool[i].usado) continue;
        if (quase(pool[i].seg.start, cursor)) {
          achou = i;
          rev = false;
          break;
        }
        if (quase(pool[i].seg.end, cursor)) {
          achou = i;
          rev = true;
          break;
        }
      }
      if (achou < 0) break;
      pool[achou].usado = true;
      const s = rev ? inverterSeg(pool[achou].seg) : pool[achou].seg;
      for (const c of s.cmds) {
        if (c.tipo === "M") continue;
        cadeia.push(c);
      }
      cursor = s.end;
    }
    let d = cmdsParaD(cadeia);
    if (quase(cursor, origem)) d += " Z";
    ds.push(d);
  }
  return ds;
}

/**
 * @param {string} attrs
 * @returns {{ a: number, b: number, c: number, d: number, tx: number, ty: number }}
 */
function lerMatriz(attrs) {
  return {
    a: Number(atr(attrs, "a") || "1"),
    b: Number(atr(attrs, "b") || "0"),
    c: Number(atr(attrs, "c") || "0"),
    d: Number(atr(attrs, "d") || "1"),
    tx: Number(atr(attrs, "tx") || "0"),
    ty: Number(atr(attrs, "ty") || "0"),
  };
}

/** @param {number} n */
function fmt(n) {
  return String(Math.round(n * 1000) / 1000);
}

/** @param {string} xml @param {string} nome */
function atr(xml, nome) {
  const m = xml.match(new RegExp(`(?:^|[\\s])${nome}="([^"]*)"`));
  return m ? m[1] : null;
}

/** @param {string} xml @param {string} tag */
function blocos(xml, tag) {
  const re = new RegExp(
    `<${tag}\\b([^>]*)>([\\s\\S]*?)</${tag}>|<${tag}\\b([^>]*)/>`,
    "g",
  );
  /** @type {{ attrs: string, body: string }[]} */
  const out = [];
  let m;
  while ((m = re.exec(xml))) {
    out.push({ attrs: m[1] || m[3] || "", body: m[2] || "" });
  }
  return out;
}

/**
 * @param {string} body
 * @param {Map<string, string>} defs
 * @param {number} defId
 */
function estiloFill(body, defs, defId) {
  const solid = body.match(/<SolidColor\b([^/]*)\/>/);
  if (solid) {
    const cor = atr(solid[1], "color") || "#000000";
    const alpha = atr(solid[1], "alpha");
    return {
      fill: cor,
      fillOpacity: alpha != null ? alpha : "1",
      nextId: defId,
    };
  }
  const radial = body.match(
    /<RadialGradient\b([^>]*)>([\s\S]*?)<\/RadialGradient>/,
  );
  if (radial) {
    const id = `g${defId}`;
    const mat = radial[2].match(/<Matrix\b([^/]*)\/>/);
    const a = Number(atr(mat?.[1] || "", "a") || "1");
    const d = Number(atr(mat?.[1] || "", "d") || "1");
    const tx = Number(atr(mat?.[1] || "", "tx") || "0");
    const ty = Number(atr(mat?.[1] || "", "ty") || "0");
    const entries = [...radial[2].matchAll(/<GradientEntry\b([^/]*)\/>/g)].map(
      (e) => {
        const cor = atr(e[1], "color") || "#000000";
        const ratio = Number(atr(e[1], "ratio") || "0");
        const alpha = atr(e[1], "alpha");
        const aAttr = alpha != null ? ` stop-opacity="${alpha}"` : "";
        return `<stop offset="${ratio}" stop-color="${cor}"${aAttr}/>`;
      },
    );
    const r = 819.2;
    defs.set(
      id,
      `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="${r}" gradientTransform="matrix(${a} 0 0 ${d} ${tx} ${ty})">${entries.join("")}</radialGradient>`,
    );
    return { fill: `url(#${id})`, fillOpacity: "1", nextId: defId + 1 };
  }
  const linear = body.match(
    /<LinearGradient\b([^>]*)>([\s\S]*?)<\/LinearGradient>/,
  );
  if (linear) {
    const id = `g${defId}`;
    const mat = linear[2].match(/<Matrix\b([^/]*)\/>/);
    const a = Number(atr(mat?.[1] || "", "a") || "1");
    const d = Number(atr(mat?.[1] || "", "d") || "1");
    const tx = Number(atr(mat?.[1] || "", "tx") || "0");
    const ty = Number(atr(mat?.[1] || "", "ty") || "0");
    const entries = [...linear[2].matchAll(/<GradientEntry\b([^/]*)\/>/g)].map(
      (e) => {
        const cor = atr(e[1], "color") || "#000000";
        const ratio = Number(atr(e[1], "ratio") || "0");
        return `<stop offset="${ratio}" stop-color="${cor}"/>`;
      },
    );
    defs.set(
      id,
      `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="-819.2" y1="0" x2="819.2" y2="0" gradientTransform="matrix(${a} 0 0 ${d} ${tx} ${ty})">${entries.join("")}</linearGradient>`,
    );
    return { fill: `url(#${id})`, fillOpacity: "1", nextId: defId + 1 };
  }
  return { fill: "none", fillOpacity: "1", nextId: defId };
}

/**
 * Matrix de transform da DOMShape (irmÃ£ de fills) â€” nunca a de gradient.
 * @param {string} shapeBody
 */
function matrizDaShape(shapeBody) {
  const cabeca = shapeBody.split(/<(?:fills|strokes|edges)\b/)[0] || "";
  const m = cabeca.match(/<matrix>\s*<Matrix\b([^/]*)\/>/i);
  return lerMatriz(m?.[1] || "");
}

/**
 * @param {string} xmlSimbolo
 * @param {string} nomeArquivo
 */
function simboloParaSvg(xmlSimbolo, nomeArquivo) {
  /** @type {Map<string, string>} */
  const defs = new Map();
  /** @type {string[]} */
  const paths = [];
  let defId = 1;
  /** @type {number[]} */
  const xs = [];
  /** @type {number[]} */
  const ys = [];

  // Flash: layer no TOPO do XML = na FRENTE. SVG pinta na ordem â†’ processar de trÃ¡s pra frente.
  const layers = blocos(xmlSimbolo, "DOMLayer").reverse();

  for (const layer of layers) {
    for (const shape of blocos(layer.body, "DOMShape")) {
      const M = matrizDaShape(shape.body);
      // scaleMode normal: traÃ§o escala com a matrix da shape
      const strokeScale = (Math.abs(M.a) + Math.abs(M.d)) * 0.5;
      /** @param {number} x @param {number} y */
      const xf = (x, y) => ({
        x: M.a * x + M.c * y + M.tx,
        y: M.b * x + M.d * y + M.ty,
      });

      /** @type {Map<number, { fill: string, fillOpacity: string }>} */
      const fills = new Map();
      /** @type {Map<number, { stroke: string, width: number }>} */
      const strokes = new Map();

      for (const fs of blocos(shape.body, "FillStyle")) {
        const idx = Number(atr(fs.attrs, "index") || "0");
        const est = estiloFill(fs.body, defs, defId);
        defId = est.nextId;
        fills.set(idx, { fill: est.fill, fillOpacity: est.fillOpacity });
      }
      for (const ss of blocos(shape.body, "StrokeStyle")) {
        const idx = Number(atr(ss.attrs, "index") || "0");
        const solidTag = ss.body.match(/<SolidStroke\b([^>]*)/);
        const weight = Number(
          atr(solidTag?.[1] || "", "weight") ||
            atr(ss.body, "weight") ||
            "1",
        );
        const solid = ss.body.match(/<SolidColor\b([^/]*)\/>/);
        const cor = solid ? atr(solid[1], "color") || "#000000" : "#000000";
        strokes.set(idx, {
          stroke: cor,
          width: weight * strokeScale,
        });
      }

      /** @type {Map<number, SegPath[]>} */
      const segsPorFill = new Map();
      /** @type {Map<string, SegPath[]>} */
      const segsPorStroke = new Map();

      for (const edge of blocos(shape.body, "Edge")) {
        const edgesAttr = atr(edge.attrs, "edges");
        if (!edgesAttr) continue;
        // Ignora Edge sÃ³ de cubics (preview Flash)
        if (!/[!|[\]/]/.test(edgesAttr)) continue;
        const segs = edgesParaSegmentos(edgesAttr, xf);
        if (!segs.length) continue;

        for (const seg of segs) {
          for (const c of seg.cmds) {
            for (let k = 0; k < c.pts.length; k += 2) {
              if (Number.isFinite(c.pts[k])) xs.push(c.pts[k]);
              if (Number.isFinite(c.pts[k + 1])) ys.push(c.pts[k + 1]);
            }
          }
        }

        const f0 = atr(edge.attrs, "fillStyle0");
        const f1 = atr(edge.attrs, "fillStyle1");
        const st = atr(edge.attrs, "strokeStyle");

        // fillStyle0 = fill Ã  esquerda (sentido do edge); fillStyle1 = Ã  direita â†’ inverter
        if (f0) {
          const idx = Number(f0);
          if (!segsPorFill.has(idx)) segsPorFill.set(idx, []);
          segsPorFill.get(idx).push(...segs);
        }
        if (f1) {
          const idx = Number(f1);
          if (!segsPorFill.has(idx)) segsPorFill.set(idx, []);
          segsPorFill.get(idx).push(...segs.map(inverterSeg));
        }
        if (st) {
          const stroke = strokes.get(Number(st));
          if (stroke) {
            const chave = `${stroke.stroke}|${fmt(stroke.width)}`;
            if (!segsPorStroke.has(chave)) segsPorStroke.set(chave, []);
            segsPorStroke.get(chave).push(...segs);
          }
        }
      }

      // Fills primeiro (fechados), strokes por cima
      for (const [idx, segs] of segsPorFill) {
        const fill = fills.get(idx);
        if (!fill || fill.fill === "none") continue;
        for (const d of encadearContornos(segs)) {
          paths.push(
            `<path fill="${fill.fill}" fill-opacity="${fill.fillOpacity}" fill-rule="nonzero" stroke="none" d="${d}"/>`,
          );
        }
      }
      for (const [chave, segs] of segsPorStroke) {
        const [cor, width] = chave.split("|");
        for (const d of encadearContornos(segs)) {
          // Stroke pode ficar aberto; tira Z se nÃ£o for loop visual â€” encadear jÃ¡ sÃ³ pÃµe Z se fechou
          paths.push(
            `<path fill="none" stroke="${cor}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round" d="${d}"/>`,
          );
        }
      }
    }
  }

  if (!paths.length) return null;

  const pad = 2;
  const minX = (xs.length ? Math.min(...xs) : 0) - pad;
  const minY = (ys.length ? Math.min(...ys) : 0) - pad;
  const maxX = (xs.length ? Math.max(...xs) : 1) + pad;
  const maxY = (ys.length ? Math.max(...ys) : 1) + pad;
  const w = Math.max(1, maxX - minX);
  const h = Math.max(1, maxY - minY);

  const defsXml = defs.size
    ? `<defs>\n${[...defs.values()].join("\n")}\n</defs>\n`
    : "";

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="${fmt(minX)} ${fmt(minY)} ${fmt(w)} ${fmt(h)}" width="${fmt(w)}" height="${fmt(h)}" shape-rendering="geometricPrecision" data-simbolo="${nomeArquivo.replace(/"/g, "")}">
${defsXml}${paths.join("\n")}
</svg>
`;

  return { svg, viewBox: { minX, minY, width: w, height: h } };
}

/**
 * @param {string} xml
 */
function extrairInstancias(xml) {
  /** @type {{ libraryItemName: string, tx: number, ty: number, a: number, b: number, c: number, d: number, pivoX: number, pivoY: number, centerX: number, centerY: number }[]} */
  const out = [];
  const re =
    /<DOMSymbolInstance\b([^>]*)>([\s\S]*?)<\/DOMSymbolInstance>/g;
  let m;
  while ((m = re.exec(xml))) {
    const attrs = m[1];
    const body = m[2];
    const name = atr(attrs, "libraryItemName");
    if (!name) continue;
    const mat = body.match(/<Matrix\b([^/]*)\/>/);
    const tp = body.match(/<transformationPoint>\s*<Point\b([^/]*)\/>/);
    const tx = Number(atr(mat?.[1] || "", "tx") || "0");
    const ty = Number(atr(mat?.[1] || "", "ty") || "0");
    const a = Number(atr(mat?.[1] || "", "a") || "1");
    const b = Number(atr(mat?.[1] || "", "b") || "0");
    const c = Number(atr(mat?.[1] || "", "c") || "0");
    const d = Number(atr(mat?.[1] || "", "d") || "1");
    const pivoX = Number(atr(tp?.[1] || "", "x") || "0");
    const pivoY = Number(atr(tp?.[1] || "", "y") || "0");
    const centerX = Number(atr(attrs, "centerPoint3DX") || tx + pivoX);
    const centerY = Number(atr(attrs, "centerPoint3DY") || ty + pivoY);
    out.push({
      libraryItemName: name,
      tx,
      ty,
      a,
      b,
      c,
      d,
      pivoX,
      pivoY,
      centerX,
      centerY,
    });
  }
  return out;
}

/**
 * InstÃ¢ncias do stage com nome da layer (left-lower-leg â‰  libraryItemName).
 * @param {string} domXml
 */
function extrairStageComCamadas(domXml) {
  const tl = domXml.match(/<DOMTimeline name="Scene 1"[\s\S]*?<\/DOMTimeline>/);
  const escopo = tl ? tl[0] : domXml;
  /** @type {{ nome: string, simbolo: string, tx: number, ty: number, a: number, b: number, c: number, d: number, pivoX: number, pivoY: number, centerX: number, centerY: number }[]} */
  const out = [];
  for (const layer of blocos(escopo, "DOMLayer")) {
    const camada = atr(layer.attrs, "name") || "";
    const autoNamed = atr(layer.attrs, "autoNamed") === "true";
    for (const inst of extrairInstancias(layer.body)) {
      const nome =
        camada && !autoNamed && !/^Layer \d+$/i.test(camada)
          ? camada
          : inst.libraryItemName;
      out.push({
        nome,
        simbolo: inst.libraryItemName,
        tx: inst.tx,
        ty: inst.ty,
        a: inst.a,
        b: inst.b,
        c: inst.c,
        d: inst.d,
        pivoX: inst.pivoX,
        pivoY: inst.pivoY,
        centerX: inst.centerX,
        centerY: inst.centerY,
      });
    }
  }
  return out;
}

/**
 * InstÃ¢ncias de um sÃ­mbolo composto, com nome da layer (pra duplicatas).
 * @param {string} xml
 */
function extrairCompostoComCamadas(xml) {
  /** @type {{ libraryItemName: string, camada: string, tx: number, ty: number, a: number, b: number, c: number, d: number, pivoX: number, pivoY: number, centerX: number, centerY: number }[]} */
  const out = [];
  for (const layer of blocos(xml, "DOMLayer")) {
    const camada = atr(layer.attrs, "name") || "";
    for (const inst of extrairInstancias(layer.body)) {
      out.push({ ...inst, camada });
    }
  }
  return out;
}

/**
 * InstÃ¢ncias de um sÃ­mbolo composto no formato de stage (layer = nome).
 * @param {string} xml
 */
function extrairStageDeComposto(xml) {
  /** @type {{ nome: string, simbolo: string, tx: number, ty: number, a: number, b: number, c: number, d: number, pivoX: number, pivoY: number, centerX: number, centerY: number }[]} */
  const out = [];
  for (const layer of blocos(xml, "DOMLayer")) {
    const camada = atr(layer.attrs, "name") || "";
    const autoNamed = atr(layer.attrs, "autoNamed") === "true";
    for (const inst of extrairInstancias(layer.body)) {
      const simbolo = nomeCanonico(inst.libraryItemName);
      const nome =
        camada && !autoNamed && !/^Layer \d+$/i.test(camada)
          ? camada
          : simbolo;
      out.push({
        nome,
        simbolo,
        tx: inst.tx,
        ty: inst.ty,
        a: inst.a,
        b: inst.b,
        c: inst.c,
        d: inst.d,
        pivoX: inst.pivoX,
        pivoY: inst.pivoY,
        centerX: inst.centerX,
        centerY: inst.centerY,
      });
    }
  }
  return out;
}

/**
 * Stage da girl-N: composto se existir; senÃ£o peÃ§as soltas no Scene 1.
 * @param {string} library
 * @param {ReturnType<typeof extrairStageComCamadas>} stageTop
 * @param {string} id  ex.: "girl-1"
 */
function resolverStagePersonagem(library, stageTop, id) {
  const compRel = `${id}/${id}`;
  const compPath = join(library, id, `${id}.xml`);
  if (existsSync(compPath)) {
    const stage = extrairStageDeComposto(readFileSync(compPath, "utf8"));
    console.log(`Stage ${id} â† composto ${compRel} (${stage.length} inst.)`);
    return { stage, raiz: compRel, parcial: false };
  }

  // Girl incompleta: junta camadas soltas girl-N/* + torso-upper (midriff)
  const extras =
    id === "girl-2"
      ? new Set(["torso-upper"])
      : new Set();
  const stage = stageTop
    .filter(
      (s) =>
        s.simbolo.startsWith(`${id}/`) ||
        extras.has(s.simbolo) ||
        extras.has(s.nome),
    )
    .map((s) => ({
      ...s,
      // MantÃ©m girl-2/â€¦ no sÃ­mbolo pra nÃ£o colidir com girl-1
      simbolo: s.simbolo.startsWith(`${id}/`)
        ? s.simbolo
        : s.simbolo,
      nome: s.nome,
    }));
  console.log(
    `Stage ${id} â† peÃ§as soltas (${stage.length} inst.; sem composto)`,
  );
  return { stage, raiz: null, parcial: true };
}

/**
 * Metadados de sÃ­mbolo pro layout (arquivo SVG + viewBox).
 * @param {Record<string, { arquivo: string, viewBox: any, pivo?: any }>} simbolos
 * @param {string} chave
 */
function metaSimbolo(simbolos, chave) {
  return (
    simbolos[chave] ||
    simbolos[nomeCanonico(chave)] ||
    simbolos[`girl-2/${nomeCanonico(chave)}`]
  );
}

/** @param {string} flaPath */
function extrairFla(flaPath) {
  const dir = join(
    tmpdir(),
    `fla-svg-${createHash("md5").update(flaPath).digest("hex").slice(0, 8)}`,
  );
  if (existsSync(dir)) rmSync(dir, { recursive: true, force: true });
  mkdirSync(join(dir, "out"), { recursive: true });
  const zip = join(dir, "c.zip");
  copyFileSync(flaPath, zip);
  execFileSync(
    "powershell",
    [
      "-NoProfile",
      "-Command",
      `Expand-Archive -LiteralPath '${zip.replace(/'/g, "''")}' -DestinationPath '${join(dir, "out").replace(/'/g, "''")}' -Force`,
    ],
    { stdio: "pipe" },
  );
  return join(dir, "out");
}

function main() {
  const args = process.argv.slice(2).filter((a) => a !== "--fla");
  const forcarFla = process.argv.includes("--fla") || args.length > 0;
  const flaPath = args[0] ? join(process.cwd(), args[0]) : flaPadrao;
  if (!existsSync(flaPath)) {
    console.error("FLA nÃ£o encontrado:", flaPath);
    process.exit(1);
  }

  // Sem --fla: usa _fla-extract se existir. Com --fla: extrai o .fla e atualiza o extract.
  const xflLocal = join(raiz, "assets/laboratorio-seios/_fla-extract");
  let xfl;
  if (!forcarFla && existsSync(join(xflLocal, "DOMDocument.xml"))) {
    console.log("Usando XFL local", xflLocal, "(passe --fla pra forÃ§ar o .fla)");
    xfl = xflLocal;
  } else {
    console.log("Extraindo", flaPath);
    xfl = extrairFla(flaPath);
    // Espelha pro extract local pra inspeÃ§Ã£o / prÃ³ximas ediÃ§Ãµes
    try {
      if (existsSync(xflLocal)) rmSync(xflLocal, { recursive: true, force: true });
      cpSync(xfl, xflLocal, { recursive: true });
      console.log("Extract atualizado â†’", xflLocal);
    } catch (e) {
      console.warn("NÃ£o deu pra espelhar extract:", e.message);
    }
  }
  const library = join(xfl, "LIBRARY");
  const dom = readFileSync(join(xfl, "DOMDocument.xml"), "utf8");

  mkdirSync(saidaSvg, { recursive: true });

  /** @type {Record<string, { arquivo: string, viewBox: { minX: number, minY: number, width: number, height: number }, pivo?: { x: number, y: number } }>} */
  const simbolos = {};

  /** @param {string} d */
  const walk = (d) => {
    for (const ent of readdirSync(d)) {
      const p = join(d, ent);
      if (statSync(p).isDirectory()) {
        walk(p);
        continue;
      }
      if (!ent.endsWith(".xml")) continue;
      const xml = readFileSync(p, "utf8");
      if (!xml.includes("<DOMShape")) continue;
      const nomeBruto = atr(xml, "name") || basename(ent, ".xml");
      const canon = nomeCanonico(nomeBruto);
      if (!canon) continue;
      const conv = simboloParaSvg(xml, nomeBruto);
      if (!conv) continue;

      const ehGirl2 = /^girl-2\//.test(nomeBruto);
      // girl-2: sempre prefixo girl-2__ (nÃ£o colide com girl-1)
      // girl-1 / root: nome canÃ´nico
      const slug = ehGirl2
        ? `girl-2__${canon.replace(/\//g, "__")}`
        : canon.replace(/\//g, "__");
      const arquivo = `${slug}.svg`;
      const dest = join(saidaSvg, arquivo);

      if (ehGirl2 || !simbolos[canon]) {
        writeFileSync(dest, conv.svg, "utf8");
        const meta = { arquivo, viewBox: conv.viewBox };
        if (ehGirl2) {
          simbolos[nomeBruto] = meta;
          simbolos[`girl-2/${canon}`] = meta;
        } else {
          simbolos[canon] = meta;
          if (nomeBruto !== canon) simbolos[nomeBruto] = meta;
        }
        console.log("SVG", nomeBruto, "â†’", arquivo);
      } else if (nomeBruto !== canon) {
        simbolos[nomeBruto] = simbolos[canon];
      }
    }
  };
  walk(library);


  const stageTop = extrairStageComCamadas(dom);

  /** @param {{ a?: number, b?: number, c?: number, d?: number, pivoX: number, pivoY: number, tx: number, ty: number }} i */
  function pivoPorMatrix(i) {
    const a = i.a ?? 1;
    const b = i.b ?? 0;
    const c = i.c ?? 0;
    const d = i.d ?? 1;
    return {
      x: a * i.pivoX + c * i.pivoY + i.tx,
      y: b * i.pivoX + d * i.pivoY + i.ty,
    };
  }

  /** @param {ReturnType<typeof extrairCompostoComCamadas>} filhos */
  function mapearComposto(filhos) {
    return filhos.map((i) => ({
      nome: nomeCanonico(i.libraryItemName),
      camada: i.camada,
      tx: i.tx,
      ty: i.ty,
      a: i.a,
      b: i.b,
      c: i.c,
      d: i.d,
      pivoX: i.pivoX,
      pivoY: i.pivoY,
      pivoLocal: pivoPorMatrix(i),
      escala: (Math.abs(i.a) + Math.abs(i.d)) * 0.5,
    }));
  }

  /**
   * @param {string} id
   * @param {ReturnType<typeof resolverStagePersonagem>} resolvido
   * @param {Record<string, unknown>} compostos
   */
  function gravarLayout(id, resolvido, compostos) {
    const { stage, raiz: raizComp, parcial } = resolvido;

    for (const inst of stage) {
      const s = metaSimbolo(simbolos, inst.simbolo);
      if (s) s.pivo = { x: inst.pivoX, y: inst.pivoY };
    }

    for (const inst of stage) {
      const s = metaSimbolo(simbolos, inst.simbolo);
      if (!s?.viewBox) continue;
      const vb = s.viewBox;
      const pad = 2;
      const px = inst.pivoX ?? 0;
      const py = inst.pivoY ?? 0;
      const minX = Math.min(vb.minX, px - pad);
      const minY = Math.min(vb.minY, py - pad);
      const maxX = Math.max(vb.minX + vb.width, px + pad);
      const maxY = Math.max(vb.minY + vb.height, py + pad);
      const width = Math.max(1, maxX - minX);
      const height = Math.max(1, maxY - minY);
      if (
        Math.abs(minX - vb.minX) < 0.01 &&
        Math.abs(minY - vb.minY) < 0.01 &&
        Math.abs(width - vb.width) < 0.01 &&
        Math.abs(height - vb.height) < 0.01
      ) {
        continue;
      }
      s.viewBox = { minX, minY, width, height };
      const arquivo = join(saidaSvg, s.arquivo);
      if (!existsSync(arquivo)) continue;
      let svg = readFileSync(arquivo, "utf8");
      svg = svg.replace(
        /viewBox="[^"]*"\s+width="[^"]*"\s+height="[^"]*"/,
        `viewBox="${fmt(minX)} ${fmt(minY)} ${fmt(width)} ${fmt(height)}" width="${fmt(width)}" height="${fmt(height)}"`,
      );
      writeFileSync(arquivo, svg, "utf8");
    }

    /** @type {Record<string, any>} */
    const simbolosOut = {};
    for (const inst of stage) {
      const chave = inst.simbolo;
      const meta = metaSimbolo(simbolos, chave);
      if (meta) {
        simbolosOut[chave] = meta;
        const can = nomeCanonico(chave);
        if (can !== chave) simbolosOut[can] = meta;
      }
    }
    for (const lista of Object.values(compostos)) {
      for (const kid of /** @type {any[]} */ (lista)) {
        const meta = metaSimbolo(simbolos, kid.nome);
        if (meta) simbolosOut[kid.nome] = meta;
      }
    }

    const layout = {
      geradoEm: new Date().toISOString(),
      fonte: basename(flaPath),
      personagem: id,
      parcial: Boolean(parcial),
      notas: [
        "Coordenadas Flash em px (twips/20).",
        "Pivô mundo = M · pivo + T (a·px + c·py + tx).",
        raizComp
          ? `Stage expandido do composto ${raizComp}.`
          : `Stage = peças soltas (${id}; incompleta).`,
        "Regenerar: npm run fla:svg",
      ],
      simbolos: simbolosOut,
      stage: stage.map((i) => {
        const piv = pivoPorMatrix(i);
        return {
          nome: i.nome,
          simbolo: i.simbolo,
          tx: i.tx,
          ty: i.ty,
          a: i.a,
          b: i.b,
          c: i.c,
          d: i.d,
          pivoX: i.pivoX,
          pivoY: i.pivoY,
          centerX: i.centerX,
          centerY: i.centerY,
          pivoMundo: piv,
        };
      }),
      compostos,
    };

    const outPath = join(
      raiz,
      "assets/laboratorio-seios",
      `layout-fla-${id}.json`,
    );
    writeFileSync(outPath, JSON.stringify(layout, null, 2), "utf8");
    console.log("Layout", id, "→", outPath, `(${stage.length} inst.)`);
    return layout;
  }

  const girl1 = resolverStagePersonagem(library, stageTop, "girl-1");
  const girl2 = resolverStagePersonagem(library, stageTop, "girl-2");

  /** @param {string[]} candidatos */
  function acharXmlOlho(candidatos) {
    for (const rel of candidatos) {
      const p = join(library, ...rel.split("/")) + ".xml";
      if (existsSync(p)) return p;
    }
    return null;
  }

  const leftEyePath = acharXmlOlho(["girl-1/eye/left-eye", "eye/left-eye"]);
  const rightEyePath = acharXmlOlho(["girl-1/eye/right-eye", "eye/right-eye"]);
  const eyeFilhosE = leftEyePath
    ? extrairCompostoComCamadas(readFileSync(leftEyePath, "utf8"))
    : [];
  const eyeFilhosD = rightEyePath
    ? extrairCompostoComCamadas(readFileSync(rightEyePath, "utf8"))
    : [];

  for (const inst of [...eyeFilhosE, ...eyeFilhosD]) {
    const sym = nomeCanonico(inst.libraryItemName);
    const s = simbolos[sym];
    if (!s?.viewBox) continue;
    const vb = s.viewBox;
    const pad = 2;
    const px = inst.pivoX ?? 0;
    const py = inst.pivoY ?? 0;
    const minX = Math.min(vb.minX, px - pad);
    const minY = Math.min(vb.minY, py - pad);
    const maxX = Math.max(vb.minX + vb.width, px + pad);
    const maxY = Math.max(vb.minY + vb.height, py + pad);
    const width = Math.max(1, maxX - minX);
    const height = Math.max(1, maxY - minY);
    if (
      Math.abs(minX - vb.minX) < 0.01 &&
      Math.abs(minY - vb.minY) < 0.01 &&
      Math.abs(width - vb.width) < 0.01 &&
      Math.abs(height - vb.height) < 0.01
    ) {
      continue;
    }
    s.viewBox = { minX, minY, width, height };
    const arquivo = join(saidaSvg, s.arquivo);
    if (!existsSync(arquivo)) continue;
    let svg = readFileSync(arquivo, "utf8");
    svg = svg.replace(
      /viewBox="[^"]*"\s+width="[^"]*"\s+height="[^"]*"/,
      `viewBox="${fmt(minX)} ${fmt(minY)} ${fmt(width)} ${fmt(height)}" width="${fmt(width)}" height="${fmt(height)}"`,
    );
    writeFileSync(arquivo, svg, "utf8");
  }

  const compostosGirl1 = {
    "eye/left-eye": mapearComposto(eyeFilhosE),
    "eye/right-eye": mapearComposto(eyeFilhosD),
  };

  const layout1 = gravarLayout("girl-1", girl1, compostosGirl1);
  gravarLayout("girl-2", girl2, {
    "eye/left-eye": [],
    "eye/right-eye": [],
  });

  writeFileSync(saidaLayout, JSON.stringify(layout1, null, 2), "utf8");
  console.log("Layout (alias) →", saidaLayout);
  console.log("SVGs →", saidaSvg);
  console.log("Pronto.");
}

main();