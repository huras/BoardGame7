import {
  empurrarLog,
  gastarEnergia,
  podeGastarEnergia,
} from "./estado.js";
import { obterQuest } from "./quests.js";
import {
  aplicarTrabalho,
  formatarCusto,
  inspecionarTrabalho,
  obterEtapaAtual,
} from "./sede.js";

function randInt(min, max) {
  return min + Math.floor(Math.random() * (max - min + 1));
}

/**
 * @returns {{ ok: boolean, mensagem?: string, batalha?: string, estado: object }}
 */
export function executarAcaoTycoon(estado, acaoId, extras = {}) {
  const e = estado;

  if (acaoId === "floresta") {
    if (!podeGastarEnergia(e, 1)) {
      return { ok: false, mensagem: "Sem energia.", estado: e };
    }
    gastarEnergia(e, 1);
    const ganho = randInt(2, 4);
    e.madeira += ganho;
    empurrarLog(e, `Floresta · +${ganho} madeira`);
    return { ok: true, mensagem: `Você corta toras. +${ganho} madeira.`, estado: e };
  }

  if (acaoId === "montanha") {
    if (!podeGastarEnergia(e, 2)) {
      return { ok: false, mensagem: "Sem energia (custa 2).", estado: e };
    }
    gastarEnergia(e, 2);
    const monstro = Math.random() < 0.35;
    if (monstro) {
      empurrarLog(e, "Montanha · uivo na pedreira");
      return {
        ok: true,
        mensagem: "Algo se move entre as pedras.",
        batalha: "lobo-montanha",
        estado: e,
      };
    }
    const pedra = randInt(1, 3);
    const ferro = Math.random() < 0.45 ? randInt(1, 2) : 0;
    e.pedra += pedra;
    e.ferro += ferro;
    const msg =
      ferro > 0
        ? `Pedreira · +${pedra} pedra, +${ferro} ferro`
        : `Pedreira · +${pedra} pedra`;
    empurrarLog(e, msg);
    return { ok: true, mensagem: msg, estado: e };
  }

  if (acaoId === "obra") {
    const info = inspecionarTrabalho(e, "manual");
    if (!info.ok) {
      return { ok: false, mensagem: info.mensagem, estado: e };
    }
    const r = aplicarTrabalho(e, "manual");
    if (!r.ok) return { ok: false, mensagem: r.mensagem, estado: e };
    empurrarLog(
      e,
      `Obra · ${info.etapa.nome} ${r.pct}% (−${formatarCusto(info.custo)})`
    );
    return {
      ok: true,
      mensagem: r.mensagem,
      estado: e,
      etapaAtual: obterEtapaAtual(e)?.id || null,
    };
  }

  if (acaoId === "construtores") {
    const info = inspecionarTrabalho(e, "construtores");
    if (!info.ok) {
      return { ok: false, mensagem: info.mensagem, estado: e };
    }
    const r = aplicarTrabalho(e, "construtores");
    if (!r.ok) return { ok: false, mensagem: r.mensagem, estado: e };
    empurrarLog(
      e,
      `Construtores · ${info.etapa.nome} ${r.pct}% (−${formatarCusto(info.custo)})`
    );
    return { ok: true, mensagem: r.mensagem, estado: e };
  }

  if (acaoId === "mercado-comprar-madeira") {
    if (e.ouro < 8) {
      return { ok: false, mensagem: "Madeira custa 8 ouro.", estado: e };
    }
    e.ouro -= 8;
    e.madeira += 3;
    empurrarLog(e, "Mercado · +3 madeira (−8 ouro)");
    return { ok: true, mensagem: "Você compra madeira.", estado: e };
  }

  if (acaoId === "mercado-comprar-pedra") {
    if (e.ouro < 10) {
      return { ok: false, mensagem: "Pedra custa 10 ouro.", estado: e };
    }
    e.ouro -= 10;
    e.pedra += 2;
    empurrarLog(e, "Mercado · +2 pedra (−10 ouro)");
    return { ok: true, mensagem: "Você compra pedra.", estado: e };
  }

  if (acaoId === "mercado-comprar-ferro") {
    if (e.ouro < 14) {
      return { ok: false, mensagem: "Ferro custa 14 ouro.", estado: e };
    }
    e.ouro -= 14;
    e.ferro += 1;
    empurrarLog(e, "Mercado · +1 ferro (−14 ouro)");
    return { ok: true, mensagem: "Você compra ferro.", estado: e };
  }

  if (acaoId === "mercado-vender-madeira") {
    if (e.madeira < 3) {
      return { ok: false, mensagem: "Precisa de 3 madeira pra vender.", estado: e };
    }
    e.madeira -= 3;
    e.ouro += 4;
    empurrarLog(e, "Mercado · −3 madeira (+4 ouro)");
    return { ok: true, mensagem: "Você vende madeira. +4 ouro.", estado: e };
  }

  if (acaoId === "mercado-vender-pedra") {
    if (e.pedra < 2) {
      return { ok: false, mensagem: "Precisa de 2 pedra pra vender.", estado: e };
    }
    e.pedra -= 2;
    e.ouro += 5;
    empurrarLog(e, "Mercado · −2 pedra (+5 ouro)");
    return { ok: true, mensagem: "Você vende pedra. +5 ouro.", estado: e };
  }

  if (acaoId === "mercado-vender-ferro") {
    if (e.ferro < 1) {
      return { ok: false, mensagem: "Precisa de 1 ferro pra vender.", estado: e };
    }
    e.ferro -= 1;
    e.ouro += 7;
    empurrarLog(e, "Mercado · −1 ferro (+7 ouro)");
    return { ok: true, mensagem: "Você vende ferro. +7 ouro.", estado: e };
  }

  if (acaoId === "quest") {
    const quest = obterQuest(extras.questId);
    if (!quest) {
      return { ok: false, mensagem: "Quest inválida.", estado: e };
    }
    if (!e.flags.sedeAberta) {
      return { ok: false, mensagem: "Sede ainda não abriu.", estado: e };
    }
    if (e.questsFeitas.includes(quest.id)) {
      return { ok: false, mensagem: "Já feita.", estado: e };
    }
    if (!podeGastarEnergia(e, quest.custoEnergia)) {
      return { ok: false, mensagem: "Sem energia.", estado: e };
    }
    gastarEnergia(e, quest.custoEnergia);
    e.ouro += quest.ouro;
    e.notoriedade += quest.notoriedade;
    e.questsFeitas.push(quest.id);
    empurrarLog(e, `Quest · ${quest.titulo} (+${quest.ouro} ouro)`);
    return {
      ok: true,
      mensagem: `${quest.titulo} concluída. +${quest.ouro} ouro.`,
      estado: e,
    };
  }

  if (acaoId === "loot-montanha-pos-batalha") {
    const pedra = randInt(1, 3);
    const ferro = randInt(1, 2);
    e.pedra += pedra;
    e.ferro += ferro;
    e.notoriedade += 1;
    empurrarLog(e, `Após a luta · +${pedra} pedra, +${ferro} ferro`);
    return {
      ok: true,
      mensagem: `Você limpa a pedreira. +${pedra} pedra, +${ferro} ferro.`,
      estado: e,
    };
  }

  return { ok: false, mensagem: "Ação desconhecida.", estado: e };
}
