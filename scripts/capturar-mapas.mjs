/**
 * Gera as capas mostradas em "Demos e Protótipos": mapas (assets/demos/mapas/<mapa>.webp),
 * menus 3D (assets/demos/menus/<menu>.webp) e páginas avulsas (assets/demos/paginas/<pagina>.webp).
 * Uso: npm run capturar-mapas                  (todas)
 *      npm run capturar-mapas -- prisao        (só as capas pedidas)
 *      npm run capturar-mapas -- torre-babel
 * Precisa do Chrome ou do Edge; CHROME_PATH aponta outro executável.
 */
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";
import { demos } from "../js/demos/catalogo.js";

const RAIZ = fileURLToPath(new URL("../", import.meta.url));
const LARGURA = 1280;
const ALTURA = 720;
const ESCALA = 0.75;
const NORTE = Math.PI;

/**
 * Enquadramento de cada mapa.
 * camera / alvo: posição da câmera e ponto para onde ela olha.
 * jogador: [x, y, z, rumo]; sem ele o personagem fica escondido e a câmera voa livre.
 * corpo: personagem usado só na foto. vitrine: quantos corpos da vitrine esperar.
 * espera: tempo (ms) para o cenário assentar.
 */
const VISTAS = {
  "fuga-palacio": { jogador: [1.7, 10.8, -50.6, NORTE], camera: [7.7, 16.8, -41.6], alvo: [1.7, 13.8, -70.6] },
  "ponte-selva": { camera: [9, 5, 15], alvo: [0, -2, -2], fov: 60 },
  "vila-selva": { camera: [1, 4.54, 17], alvo: [2, 4.15, -20], fov: 60 },
  "aldeia-savana": { camera: [-10, 4.5, 14], alvo: [2, 2.79, -10], fov: 60 },
  ginasio: { camera: [16.5, 5.6, 16], alvo: [-4, 4.2, -14], fov: 62 },
  "palacio-egipcio": { camera: [-8, 28, 118], alvo: [0, 14, 16], fov: 40, espera: 4000 },
  "savana-cacada": { camera: [-40, 2.65, -100], alvo: [-44, 3.85, -120], fov: 45, espera: 3000 },
  fabrica: { corpo: "androide", jogador: [-4, 0, 3, 3.64], camera: [-1.03, 2, 5.94], alvo: [-7.92, 2.2, -6.26] },
  caverna: { corpo: "foguete", camera: [24, 4, 8], alvo: [46, 1, -6], fov: 65, espera: 6000 },
  prisao: { camera: [0, 2.2, -2], alvo: [0, 1.6, -25], fov: 70, espera: 3000 },
  espaco: { vitrine: 9, camera: [4.5, 1.7, 6], alvo: [-0.8, 2.3, -2], fov: 58 },
  "aldeia-goblin": { vitrine: 7, camera: [3, 2.2, 8], alvo: [-0.5, 1.8, -2], fov: 58 },
  parque: { corpo: "androide", jogador: [0, 0, 5, NORTE], camera: [1, 2, 8.5], alvo: [1, 1.5, -10] },
  patio: { corpo: "androide", jogador: [-1, 0, -1, NORTE], camera: [0.2, 2.2, 3], alvo: [-1, 1.5, -11] },
  arena: { corpo: "escarlate", jogador: [0, 0, 0, 0.6], camera: [5, 3.5, 7], alvo: [-1, 0.8, -1] },
};

/**
 * Enquadramento das páginas avulsas, pelo nome do arquivo HTML.
 * pronto: expressão que fica verdadeira quando a cena carregou.
 * camera / alvo: movem a órbita da página; sem eles vale a vista inicial.
 * esconder: seletor da interface que sai da foto (padrão: tudo menos o canvas).
 * preparar: função que roda antes de abrir a página.
 */
const TORRE_PRONTA = `!!window.__controlesCaptura`;

/** Grava uma olaria já em andamento, com operários, máquinas e alguns andares erguidos. */
async function prepararOlaria() {
  const { criarEstadoInicial, salvar } = await import("/js/olaria-torre/estado.js");
  const { tijolosDoAndar } = await import("/js/olaria-torre/economia.js");
  const estado = criarEstadoInicial();
  estado.moedas = 25000;
  estado.andar = 6;
  estado.progressoAndar = tijolosDoAndar(6) * 0.5;
  for (const k of Object.keys(estado.estoques)) estado.estoques[k] = 400;
  for (const etapa of Object.values(estado.etapas)) Object.assign(etapa, { funcionarios: 5, maquina: 2 });
  salvar(estado);
}

const PAGINAS = {
  "torre-babel": { pronto: TORRE_PRONTA, camera: [-60, 25, 420], alvo: [0, 110, 0], espera: 6000 },
  "torre-infinita": { pronto: TORRE_PRONTA, camera: [-8, 9, 55], alvo: [0, 17, 0] },
  "torre-templo": { pronto: TORRE_PRONTA, camera: [-40, 15, 160], alvo: [0, 50, 0] },
  "olaria-torre": { pronto: TORRE_PRONTA, preparar: prepararOlaria, camera: [-14, 14, 34], alvo: [1, 4, 2], espera: 4000 },
};

/** Todos os menus 3D usam a mesma vista: a inicial, mantendo o painel do menu. */
const vistaMenu = (menu) => ({
  pronto: `document.querySelector('[data-menu-pagina].esta-pronto[data-menu="${menu}"]')`,
  esconder: "[data-menu-dica], [data-menu-seletor-caixa]",
  espera: 5000,
});

/** Só no servidor das capturas: expõe a órbita das torres e da olaria. */
const exporControles = {
  name: "expor-controles-captura",
  transform(codigo, id) {
    if (!/\/js\/(torre-[\w-]+|olaria-torre)\/main\.js$/.test(id.split("?")[0])) return null;
    return `${codigo}\nwindow.__controlesCaptura = controles;\n`;
  },
};

const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

function acharNavegador() {
  const bases = [process.env.PROGRAMFILES, process.env["PROGRAMFILES(X86)"], process.env.LOCALAPPDATA].filter(Boolean);
  const candidatos = [
    process.env.CHROME_PATH,
    ...bases.map((b) => path.join(b, "Google/Chrome/Application/chrome.exe")),
    ...bases.map((b) => path.join(b, "Microsoft/Edge/Application/msedge.exe")),
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
  ];
  const achado = candidatos.find((c) => c && fs.existsSync(c));
  if (!achado) throw new Error("Chrome ou Edge não encontrado. Defina CHROME_PATH.");
  return achado;
}

async function ate(condicao, limite, descricao) {
  const fim = Date.now() + limite;
  while (Date.now() < fim) {
    try {
      const valor = await condicao();
      if (valor) return valor;
    } catch {
      /* página ainda carregando */
    }
    await esperar(300);
  }
  throw new Error(`Tempo esgotado esperando ${descricao}.`);
}

async function abrirNavegador(perfil) {
  const processo = spawn(
    acharNavegador(),
    [
      "--headless=new",
      "--remote-debugging-port=0",
      `--user-data-dir=${perfil}`,
      `--window-size=${LARGURA},${ALTURA}`,
      "--enable-gpu",
      "--ignore-gpu-blocklist",
      "--mute-audio",
      "--hide-scrollbars",
      "--autoplay-policy=no-user-gesture-required",
      "about:blank",
    ],
    { stdio: "ignore" },
  );
  const alvo = await ate(async () => {
    const porta = fs.readFileSync(path.join(perfil, "DevToolsActivePort"), "utf8").split("\n")[0];
    const alvos = await (await fetch(`http://127.0.0.1:${porta}/json`)).json();
    return alvos.find((a) => a.type === "page");
  }, 20000, "o navegador");

  const socket = new WebSocket(alvo.webSocketDebuggerUrl);
  await new Promise((ok, falha) => {
    socket.onopen = ok;
    socket.onerror = falha;
  });
  let sequencia = 0;
  const pendentes = new Map();
  socket.onmessage = ({ data }) => {
    const msg = JSON.parse(data);
    const pendente = pendentes.get(msg.id);
    if (!pendente) return;
    pendentes.delete(msg.id);
    if (msg.error) pendente.falha(new Error(msg.error.message));
    else pendente.ok(msg.result);
  };
  const enviar = (method, params = {}) =>
    new Promise((ok, falha) => {
      const id = ++sequencia;
      pendentes.set(id, { ok, falha });
      socket.send(JSON.stringify({ id, method, params }));
    });
  const avaliar = async (expressao) => {
    const r = await enviar("Runtime.evaluate", { expression: expressao, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result.value;
  };

  await enviar("Page.enable");
  await enviar("Emulation.setDeviceMetricsOverride", { width: LARGURA, height: ALTURA, deviceScaleFactor: 1, mobile: false });
  return {
    enviar,
    avaliar,
    async fechar() {
      await Promise.race([enviar("Browser.close").catch(() => {}), esperar(3000)]);
      processo.kill();
    },
  };
}

/** Roda dentro da página: esconde a interface e prende a câmera no enquadramento. */
async function enquadrar({ camera: posicao, alvo, fov = 55, jogador, vitrine, espera = 2500 }) {
  const jogo = window.__terceiraPessoa;
  const pausa = (ms) => new Promise((r) => setTimeout(r, ms));
  const estilo = document.createElement("style");
  estilo.textContent = "body * { visibility: hidden !important; } [data-canvas-jogo] { visibility: visible !important; }";
  document.head.append(estilo);

  const aplicar = () => {
    jogo.camera.position.set(...posicao);
    jogo.camera.lookAt(...alvo);
    jogo.camera.fov = fov;
    jogo.camera.updateProjectionMatrix();
    jogo.camera.updateMatrixWorld();
  };
  for (const controle of [jogo.cameraOrbital, jogo.espectador]) {
    const atualizar = controle.atualizar;
    controle.atualizar = (dt, estado) => {
      atualizar(dt, estado);
      aplicar();
    };
  }

  const fila = jogo.cenario().grupo.getObjectByName("vitrine-corpos");
  if (fila && !vitrine) fila.visible = false;
  if (jogador) {
    const [x, y, z, rumo] = jogador;
    jogo.levarPara({ x, y, z }, rumo);
  } else {
    jogo.personagem.grupo.visible = false;
    aplicar();
    jogo.espectador.alternar();
  }

  if (fila && vitrine) {
    // Cada corpo exposto vem com a sua etiqueta.
    const limite = Date.now() + 90000;
    while (fila.children.length < vitrine * 2 && Date.now() < limite) await pausa(300);
    for (const filho of fila.children) if (filho.isSprite) filho.visible = false;
  }
  await pausa(espera);
}

/** Roda dentro de uma página avulsa. */
async function enquadrarPagina({ camera: posicao, alvo, esconder, espera = 3000 }) {
  const estilo = document.createElement("style");
  estilo.textContent = esconder
    ? `${esconder} { visibility: hidden !important; }`
    : "body * { visibility: hidden !important; } canvas { visibility: visible !important; }";
  document.head.append(estilo);
  const controles = window.__controlesCaptura;
  if (controles && posicao) {
    const camera = controles.object;
    controles.target.set(...alvo);
    camera.position.set(...posicao);
    camera.clearViewOffset();
    controles.update();
  }
  await new Promise((r) => setTimeout(r, espera));
}

const nomeDaCapa = (demo) => demo.mapa ?? demo.menu ?? demo.arquivo.split(".")[0];
const vistaDa = (demo) => {
  if (demo.mapa) return VISTAS[demo.mapa];
  if (demo.menu) return vistaMenu(demo.menu);
  return PAGINAS[nomeDaCapa(demo)];
};
// Páginas que reaproveitam a capa de um mapa ficam de fora.
const comCapa = demos.filter((d) => d.capa && (d.mapa || d.menu || d.capa.startsWith("assets/demos/paginas/")));

const pedidos = process.argv.slice(2);
const desconhecidos = pedidos.filter((p) => !comCapa.some((d) => nomeDaCapa(d) === p && vistaDa(d)));
if (desconhecidos.length) {
  console.error(`Capa sem enquadramento: ${desconhecidos.join(", ")}`);
  process.exit(1);
}
const fila = comCapa.filter((d) => !pedidos.length || pedidos.includes(nomeDaCapa(d)));

const servidor = await createServer({
  root: RAIZ,
  plugins: [exporControles],
  logLevel: "error",
  // Cache próprio para não atrapalhar um `npm run dev` aberto.
  cacheDir: path.join(RAIZ, "node_modules/.vite-capturas"),
  server: { port: 5199, hmr: false, watch: { ignored: ["**/assets/demos/**"] } },
});
await servidor.listen();
const base = servidor.resolvedUrls.local[0];
const perfil = fs.mkdtempSync(path.join(os.tmpdir(), "capturar-mapas-"));
let navegador;
try {
  navegador = await abrirNavegador(perfil);
  for (const demo of fila) {
    const { mapa, arquivo, capa } = demo;
    const nome = nomeDaCapa(demo);
    const vista = vistaDa(demo);
    if (!vista) {
      console.warn(`${nome}: sem enquadramento em scripts/capturar-mapas.mjs, pulado.`);
      continue;
    }
    const url = new URL(arquivo, base);
    if (vista.corpo) url.searchParams.set("corpo", vista.corpo);
    await navegador.enviar("Page.navigate", { url: "about:blank" });
    if (vista.preparar) {
      // Um módulo solto dá acesso ao localStorage da mesma origem.
      await navegador.enviar("Page.navigate", { url: new URL("js/demos/catalogo-mapas.js", base).href });
      await ate(() => navegador.avaliar(`location.origin === ${JSON.stringify(url.origin)} && document.readyState === "complete"`), 20000, "a preparação");
      await navegador.avaliar(`(${vista.preparar})()`);
    }
    await navegador.enviar("Page.navigate", { url: url.href });
    const pronto = mapa
      ? `window.__terceiraPessoa?.cenario().id === ${JSON.stringify(mapa)} && document.querySelector("[data-status]").textContent === ""`
      : `!!(${vista.pronto})`;
    await ate(() => navegador.avaliar(pronto), 180000, nome);
    await navegador.avaliar(`(${mapa ? enquadrar : enquadrarPagina})(${JSON.stringify(vista)})`);
    const { data } = await navegador.enviar("Page.captureScreenshot", {
      format: "webp",
      quality: 82,
      clip: { x: 0, y: 0, width: LARGURA, height: ALTURA, scale: ESCALA },
    });
    const destino = path.join(RAIZ, capa);
    fs.mkdirSync(path.dirname(destino), { recursive: true });
    fs.writeFileSync(destino, Buffer.from(data, "base64"));
    console.log(`${capa} gerada`);
  }
} finally {
  await navegador?.fechar();
  await servidor.close();
  try {
    fs.rmSync(perfil, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
  } catch {
    /* o sistema limpa a pasta temporária depois */
  }
}
