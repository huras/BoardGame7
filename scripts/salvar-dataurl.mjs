import fs from "fs";

const entrada = process.argv[2] || "C:/Users/huras/AppData/Local/Temp/cursor/screenshots/rosto-dataurl.txt";
const saida = process.argv[3] || "C:/Users/huras/AppData/Local/Temp/cursor/screenshots/rosto-canvas.jpg";
const bruto = fs.readFileSync(entrada, "utf8").trim();
const b64 = bruto.replace(/^data:image\/\w+;base64,/, "");
fs.writeFileSync(saida, Buffer.from(b64, "base64"));
console.log("salvo", saida, Buffer.from(b64, "base64").length);
