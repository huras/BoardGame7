import * as THREE from "three";

const GRAUS = 180 / Math.PI;

function linhasCombate(combate) {
  if (!combate) return [];
  const c = combate.depuracao;
  const desvio = c.alinhamento > 0 ? (Math.acos(Math.min(1, c.alinhamento)) * GRAUS).toFixed(1) : "—";
  return [
    `${c.arma} (montada ${c.montada}) ${c.fase} ${(c.progresso * 100).toFixed(0)}% · mira ${(c.peso * 100).toFixed(0)}% · desvio ${desvio}°`,
    `${c.detalhe} · fumaça ${c.fumaca}`,
    `camada ${c.slots.length ? `${c.slots.join(", ")} (${(c.cobertura * 100).toFixed(0)}%)` : "só procedural"}`,
    c.autoMira,
  ];
}

function linhasEscalada(escalada) {
  if (!escalada?.ativa) return [];
  const s = escalada.saida;
  return [`escada ${escalada.escada?.id ?? "—"} · ${s.estado} · u ${s.u.toFixed(2)} · fase ${s.fase.toFixed(2)} · ${s.clipe} ${s.tempoClipe.toFixed(2)} s`];
}

function linhasBorda(borda) {
  if (!borda?.ativa) return [];
  const s = borda.saida;
  const labio = borda.borda?.labio;
  const onde = labio ? ` · lábio ${labio.y.toFixed(2)}` : "";
  const lado = s.estado === "deslocando" ? ` · lado ${s.lado}` : "";
  return [`borda ${s.estado} · ${s.clipe} ${s.tempoClipe.toFixed(2)} s${lado}${onde}`];
}

/**
 * HUD de depuração (F1): estado do grafo, pesos dos clipes, velocidades e o desenho da cápsula.
 * @param {HTMLElement | null} elemento
 * @param {THREE.Scene} cena
 * @param {{ posicao: {x,y,z}, raio: number, altura: number }} capsula
 */
export function criarHudDepuracao(elemento, cena, capsula) {
  const geo = new THREE.CapsuleGeometry(capsula.raio, capsula.altura - capsula.raio * 2, 4, 12);
  const mat = new THREE.MeshBasicMaterial({ color: 0x2f7dd1, wireframe: true, transparent: true, opacity: 0.45 });
  const desenho = new THREE.Mesh(geo, mat);
  desenho.visible = false;
  cena.add(desenho);
  let visivel = false;
  let acumulado = 0;
  let quadros = 0;
  let fps = 0;
  /** Altura do último pulo: base na decolagem e maior altura alcançada acima dela. */
  const salto = { base: 0, topo: 0 };

  function alternar() {
    visivel = !visivel;
    desenho.visible = visivel;
    if (elemento) elemento.hidden = !visivel;
  }

  function atualizar(dt, { mov, anim, grafo, ik, inclinacao, entrada, camera, combate = null, agachar = null, escalada = null, borda = null }) {
    acumulado += dt;
    quadros += 1;
    if (mov.pulou) {
      salto.base = capsula.posicao.y;
      salto.topo = 0;
    } else if (!mov.apoiado) {
      salto.topo = Math.max(salto.topo, capsula.posicao.y - salto.base);
    }
    if (acumulado >= 0.5) {
      fps = quadros / acumulado;
      acumulado = 0;
      quadros = 0;
    }
    if (!visivel) return;
    desenho.position.set(capsula.posicao.x, capsula.posicao.y + capsula.altura / 2, capsula.posicao.z);
    desenho.scale.y = capsula.altura / (capsula.alturaEmPe ?? capsula.altura);
    if (!elemento) return;

    const horizontal = Math.hypot(mov.velocidade.x, mov.velocidade.z);
    const pesos = grafo
      .pesos()
      .sort((a, b) => b.peso - a.peso)
      .map((p) => `${p.nome.padEnd(20)} ${(p.peso * 100).toFixed(0).padStart(3)}%`)
      .join("\n");
    elemento.textContent = [
      `fps ${fps.toFixed(0)} · ${entrada.dispositivo}`,
      `estado ${anim.estado}${anim.fasePulo ? ` (${anim.fasePulo})` : ""} · ${mov.modoMira ? "mira" : "livre"}`,
      `vel ${horizontal.toFixed(2)} m/s · vy ${mov.velocidade.y.toFixed(2)} · ${mov.apoiado ? "no chão" : "no ar"}`,
      `pulo ${mov.pulo.fase} · empuxo ${(mov.pulo.empuxo * 100).toFixed(0)}%${mov.flutua ? ` · combustível ${(mov.pulo.combustivel * 100).toFixed(0)}%` : ""} · último ${salto.topo.toFixed(2)} m`,
      `local x ${mov.velocidadeLocal.x.toFixed(2)} z ${mov.velocidadeLocal.z.toFixed(2)} · fase ${grafo.fase().toFixed(2)}`,
      `rumo ${(mov.rumo * GRAUS).toFixed(0)}° · câmera ${(camera.guinada * GRAUS).toFixed(0)}° braço ${camera.braco.toFixed(2)}`,
      `pelve ${ik.pelve.toFixed(3)} · inclina ${(inclinacao.rolagem * GRAUS).toFixed(1)}° / ${(inclinacao.arfagem * GRAUS).toFixed(1)}°`,
      `andar ${grafo.velocidades.andar.toFixed(2)} · correr ${grafo.velocidades.correr.toFixed(2)} m/s`,
      `agachado ${((anim.fracaoAgachado ?? 0) * 100).toFixed(0)}% · cápsula ${capsula.altura.toFixed(2)} m`,
      `pos ${capsula.posicao.x.toFixed(2)} ${capsula.posicao.y.toFixed(2)} ${capsula.posicao.z.toFixed(2)}${agachar ? ` · tecla ${agachar.pedido ? "agachar" : "em pé"} · ${agachar.agachado ? "agachada" : "de pé"}${agachar.travado ? " (teto)" : ""} · cabe ${capsula.cabeEmPe() ? "sim" : "não"}` : ""}`,
      ...linhasCombate(combate),
      ...linhasEscalada(escalada),
      ...linhasBorda(borda),
      "",
      pesos,
    ].join("\n");
  }

  return {
    alternar,
    get ligada() {
      return visivel;
    },
    atualizar,
    liberar() {
      cena.remove(desenho);
      geo.dispose();
      mat.dispose();
    },
  };
}
