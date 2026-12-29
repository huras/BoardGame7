import { criarRng } from "../../utilitarios.js";
import { PARAMS_LABIRINTO } from "./params.js";

/**
 * Labirinto circular “funil”: em cada fronteira de anel há ao menos uma
 * abertura; paredes radiais formam corredores sem exigir subir (gravidade
 * só para dentro + steering angular permanece solucionável).
 */
export function gerarLabirintoCircular(seed, params = PARAMS_LABIRINTO) {
  const aleatorio = criarRng(seed);
  const aneis = params.aneis;
  const setores = Math.max(6, params.setoresBase | 0);
  const setoresPorAnel = Array.from({ length: aneis }, () => setores);
  const raioMapa = params.raioMapa;
  const esp = params.espessuraParede;
  const setorEntrada = 0;

  // Cada fronteira tem um vão de 2 setores (mais jogável com hitbox).
  const gapsInternos = [];
  for (let i = 0; i < aneis - 1; i += 1) {
    const base = Math.floor(aleatorio() * setores);
    const offset = 2 + Math.floor(aleatorio() * Math.max(1, Math.floor(setores / 4)));
    gapsInternos.push((base + offset * (i + 1)) % setores);
  }

  const paredes = [];

  function setorEhGap(anelFronteira, setor) {
    const g = gapsInternos[anelFronteira];
    return setor === g || setor === (g + 1) % setores;
  }

  // Arcos entre anéis (exceto vãos de 2 setores)
  for (let anel = 0; anel < aneis - 1; anel += 1) {
    const r = ((anel + 1) / aneis) * raioMapa;
    for (let setor = 0; setor < setores; setor += 1) {
      if (setorEhGap(anel, setor)) continue;
      paredes.push({
        tipo: "arco",
        r,
        theta0: (setor / setores) * Math.PI * 2,
        theta1: ((setor + 1) / setores) * Math.PI * 2,
        espessura: esp,
      });
    }
  }

  // Paredes radiais parciais (não vedam o corredor interno do anel).
  // Canal deslizante perto da fronteira interna garante percurso até o vão.
  for (let anel = 0; anel < aneis; anel += 1) {
    const r0 = (anel / aneis) * raioMapa;
    const r1 = ((anel + 1) / aneis) * raioMapa;
    const altura = r1 - r0;
    const canal = Math.max(esp * 3.5, altura * 0.38);
    const rParede0 = r0 + canal;
    if (rParede0 >= r1 - esp) continue;

    const entradaAnel =
      anel === aneis - 1 ? setorEntrada : gapsInternos[anel];
    const saidaAnel = anel === 0 ? entradaAnel : gapsInternos[anel - 1];
    const noArcoLongo = setoresNoArcoLongo(entradaAnel, saidaAnel, setores);
    if (noArcoLongo.length < 1) continue;

    const qtd = 1 + (noArcoLongo.length > 3 && aleatorio() > 0.4 ? 1 : 0);
    const usados = new Set();
    for (let k = 0; k < qtd; k += 1) {
      const idx =
        noArcoLongo[Math.floor(((k + 0.5) / qtd) * noArcoLongo.length) % noArcoLongo.length];
      if (usados.has(idx)) continue;
      usados.add(idx);
      paredes.push({
        tipo: "radial",
        theta: ((idx + 1) / setores) * Math.PI * 2,
        r0: rParede0,
        r1,
        espessura: esp,
      });
    }
  }

  // Borda externa com vão de 2 setores na entrada
  for (let setor = 0; setor < setores; setor += 1) {
    if (
      setor === setorEntrada ||
      setor === (setorEntrada + 1) % setores
    ) {
      continue;
    }
    paredes.push({
      tipo: "arco",
      r: raioMapa,
      theta0: (setor / setores) * Math.PI * 2,
      theta1: ((setor + 1) / setores) * Math.PI * 2,
      espessura: esp * 1.1,
      borda: true,
    });
  }

  return {
    seed,
    aneis,
    setoresPorAnel,
    paredes,
    gapsInternos,
    setorEntrada,
    raioMapa,
    raioCentroMeta: params.raioCentroMeta,
  };
}

/** Setores cujo limite radial idx|idx+1 fica no arco longo (não no caminho curto). */
function setoresNoArcoLongo(entrada, saida, setores) {
  if (entrada === saida) {
    // caminho nulo: qualquer parede serve como obstáculo cosmético num lado
    return Array.from({ length: Math.max(1, setores - 1) }, (_, i) => i).filter(
      (i) => i !== entrada
    );
  }

  let distHorario = (saida - entrada + setores) % setores;
  if (distHorario === 0) distHorario = setores;
  const distAnti = setores - distHorario;

  // arco curto é o menor; se empate, horário é o curto
  const curtoHorario = distHorario <= distAnti;
  const lista = [];
  if (curtoHorario) {
    // longo = anti-horário de entrada até saida
    for (let step = 0; step < distAnti; step += 1) {
      const s = (entrada - step - 1 + setores) % setores;
      lista.push(s);
    }
  } else {
    for (let step = 0; step < distHorario; step += 1) {
      const s = (entrada + step) % setores;
      lista.push(s);
    }
  }
  return lista;
}

export function obterPontoEntrada(labirinto, params = PARAMS_LABIRINTO) {
  const n = labirinto.setoresPorAnel[labirinto.aneis - 1];
  const setor = labirinto.setorEntrada ?? 0;
  return {
    r: params.raioMapa + params.raioInicioExtra,
    theta: ((setor + 0.5) / n) * Math.PI * 2,
  };
}
