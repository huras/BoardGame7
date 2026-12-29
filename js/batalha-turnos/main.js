import { iniciarBatalhaTurnos } from "./interface-batalha-turnos.js";

const raiz = document.querySelector("[data-app-batalha-turnos]");
if (raiz) {
  iniciarBatalhaTurnos(raiz);
}
