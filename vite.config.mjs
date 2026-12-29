import { EventEmitter } from "node:events";
import fs from "node:fs";
import path from "node:path";
import { defineConfig } from "vite";

const VIGIA_TOLERANTE = Symbol.for("vigia-tolerante");
const ESPERA_INICIAL = 100;
const ESPERA_MAXIMA = 500;

// No Windows, vigiar um arquivo que outro processo está gravando falha com EBUSY e derruba o Vite.
class VigiaAdiado extends EventEmitter {
  constructor(vigiar, caminho, opcoes, ouvinte) {
    super();
    this.vigiar = vigiar;
    this.caminho = caminho;
    this.opcoes = opcoes;
    this.ouvinte = ouvinte;
    this.real = null;
    this.espera = ESPERA_INICIAL;
    this.agendar();
  }

  agendar() {
    this.temporizador = setTimeout(() => this.tentar(), this.espera);
    this.temporizador.unref();
    this.espera = Math.min(this.espera * 2, ESPERA_MAXIMA);
  }

  tentar() {
    try {
      this.real = this.vigiar(this.caminho, this.opcoes, this.ouvinte);
    } catch (erro) {
      if (erro.code === "EBUSY") this.agendar();
      else if (erro.code !== "ENOENT" && this.listenerCount("error")) this.emit("error", erro);
      return;
    }
    this.real.on("error", (erro) => this.emit("error", erro));
    this.ouvinte?.("change", path.basename(String(this.caminho)));
  }

  close() {
    clearTimeout(this.temporizador);
    this.real?.close();
  }

  ref() {
    this.real?.ref();
    return this;
  }

  unref() {
    this.real?.unref();
    return this;
  }
}

function tolerarArquivoOcupado() {
  const vigiar = fs.watch;
  if (vigiar[VIGIA_TOLERANTE]) return;
  fs.watch = function (caminho, opcoes, ouvinte) {
    if (typeof opcoes === "function") {
      ouvinte = opcoes;
      opcoes = undefined;
    }
    try {
      return vigiar.call(fs, caminho, opcoes, ouvinte);
    } catch (erro) {
      if (erro?.code !== "EBUSY") throw erro;
      return new VigiaAdiado(vigiar, caminho, opcoes, ouvinte);
    }
  };
  fs.watch[VIGIA_TOLERANTE] = true;
}

export default defineConfig({
  plugins: [
    {
      name: "vigia-tolerante",
      apply: "serve",
      config: tolerarArquivoOcupado,
    },
  ],
  server: {
    watch: {
      // Downloads incompletos do Chrome travam o FSWatcher (EBUSY)
      ignored: ["**/*.crdownload", "**/Não confirmado *"],
    },
  },
});
