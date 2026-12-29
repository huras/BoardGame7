# História — Batalha Tática (BoardGame7)

Referência da **narração, diálogos e eventos** jogáveis, alinhada ao código atual.

## Visão geral

**Protagonista:** Chaves — humano cuspido por um portal; vê status no ar; equipa a **Espada Isekai** enferrujada (encaixes de cristal vazios). O protagonista vai ser um trapaceiro muito habilidoso de las vegas que entrou numa enrascada mas acabou escapando e no caminho foi parar nesse outro mundo.

**Companheiras:** Brekka e Brika; caçadoras Vexa, Korba, Rikka, Sarni; **Chefe** da aldeia. Capturas opcionais: Slime / Slime Girl.

**Arco jogável:** Prólogo (clareira) → campo das irmãs → emboscada → rio → paliçada e ataque das rivais → **Estágio 6: hub Aldeia Goblin** (exploração, trabalho, missões, mapa-mundo Civ).

**Exploração / hub:** movimento livre; conversa ao clicar aliados; investigáveis; eventos de tile só com ocupação real da unidade de batalha; party na aldeia; **galpão de madeira** fora do portão (lenhadores cortam árvores em loop AoE; estoque só no Passar o dia); **2 fazendas de nabos** (máx. 2 na comida); quadro de missões.

*Fontes:* `dialogos-intro.js`, `investigaveis.js`, `dialogos-exploracao.js`, `estagios.js`, `aldeia/missoes.js`.

---

## Estágio 1 — Clareira do Slime (Prólogo)

**Eventos:** cena de abertura `portalSpit` → exploração → investigável **Espada enferrujada** → diálogo pós-espada (status UI) → slime entra → tutorial de combate → 1º golpe → nível → aviso 2º slime → desbloqueio Capturar → forçar captura no último → conclusão e saída da clareira.

**Investigáveis no mapa:** altar do portal, pedra inscrita, ruínas/colunas/muros, árvores da clareira, espada.

### Chegada (portal)

*Minutos antes — pátio da universidade. Risadas demais. Um empurrão. Otto no chão, óculos tortos; Chaves na frente dele, já com o ombro marcado.*

**Bullying:** *“Olha o nerdzinho…” / “Cadê o corajoso agora?”*

**Chaves:** Sai de cima dele, porra—

**Otto** *(baixa, ofegante):* Chaves, deixa… não vale a—

*O ar estala. Uma rachadura de luz abre no meio do nada — sem aviso, sem ritual. Só um buraco brilhante, errado, puxando tudo.*

**Otto:** Isso não é… isso não pode ser—

**Chaves:** Otto—!

*O portal engole os dois no mesmo puxão. Gritos. Vácuo. Um túnel de luz — e, por um instante, o brilho de metal enferrujado passando rápido demais pra entender.*

---

*Estalo seco. O portal se fecha.*

*Chaves e Otto caem de costas num chão coberto de folhas úmidas — um do lado do outro.*

*Cheiro de terra molhada. Pássaros ao longe. Nenhum som de cidade, nenhuma buzina, nada.*

**Chaves** *(pensamento):* …Ugh. Minha cabeça…

**Otto** *(pensamento):* ...Uuuugh.. Meu pescoço..

**Chaves** …

**Chaves** *(revira, tosse):* Otto? Otto!

**Chaves** Acorda aí meu filho!

**Otto:** Epa… tô aqui. Acho.

**Otto:** Onde é que viemos parar?

**Chaves** Não faço ideia cara, não consigo ver a universidade mais

*Otto se apoia no cotovelo, procura os óculos no mato, encaixa torto no rosto e olha em volta como quem cataloga evidências.*

**Otto:** Parece um tipo de floresta...

**Otto:** Será que estamos em Minas Gerais ainda? Nunca vi esse tipo de vegetação..

**Chaves** Nós acabamos de ser sugados por um tipo de portal que nos cuspiu aqui.

**Chaves** Provavelmente estamos bem longe de onde estavamos antes..

**Otto:** Um portal! FOi isso mesmo! Que merda foi aquela?

**Chaves** Não sei cara, estavamos na universidade agora mesmo..

*Otto olha em volta*

**Otto:** Pelo menos o Billy não veio junto.

*Chaves faz uma pausa e parece se enfurecer*

**Chaves** Você não pode deixar aquele cara fazer o que quiser com você não mano!

**Otto:** Mas o que que eu posso fazer? Ignorar é a melhor opção, uma hora ele vai se cansar se eu não fizer nada.

**Chaves** Quanto mais você deixa mais ele vai continuar!

**Chaves** Além disso você não fica sem fazer nadad, vc fica sofrendo e servindo de espetáculo pra ele.

**Chaves** O Billy consegue o que vem buscar com você.

**Otto:** É eu sei eu sei..

**Otto:** E o que seria o que ele vem buscar?

**Chaves** Diversão barata.

**Otto:** Diversão barata?

**Chaves** É ele vem até você e faz o que quiser, e não tem gasto nenhum de energia com isso.

**Otto:** ...

**Chaves** A partir do momento que você aumentar o custo de esforço dele pra tirar uma com a sua cara, ele vai começar a pensar duas vezes.

**Otto:** Eu preciso quebrar a cara dele é isso?

**Chaves** Não necessariametne.

**Chaves** Você não precisa ganhar um conflito contra ele, você só precisa deixar o conflito caro o suficiente pra ele não querer fazer isso todo dia com você.

**Otto:** Parece facil com você falando assim...

**Chaves** Você vai dar um jeito man.

**Chaves** Se a gente sair dessa floresta você vai fazer alguma coisa com o Billy a próxima vez que ele vier pra cima!

**Otto:** Tá bem...

**Otto:** E essas ruinas? Parecem o stone henge..

**Chaves:** Parecem mesmo. Será que estamos na inglaterra?

*Entre as raízes, blocos de pedra cobertos de musgo surgem aos poucos. Um pedaço de parede. Depois outro.*

**Chaves** Pedra lavrada. Eu costumava caçar pedras assim com meu pai em viagens.

**Chaves** Essas ruínas parecem bem velhas.

**Otto** *(meio pra si):* Não faço ideia de que cultura é esse tipo de arquitetura.

**Chaves** *(pensamento):* Também não. Mas se tiver sistema de status, eu—

**Chaves:** Espera. O que é isso…?

*Dois painéis translúcidos pairam no ar — um sobre o ombro de Chaves, outro sobre o de Otto — com letras que parecem feitas de luz.*

**Chaves** *(pensamento):* …

**Otto:** …Não. Não. Não me diga.

*Chaves move a cabeça; o painel acompanha, teimoso, como se precisasse ficar sobre ele. O de Otto faz o mesmo.*

**Chaves** *(pensamento):* Nv. 1 · HP…? Isso tá escrito no ar. Em cima de mim.

**Otto** *(voz falhando de empolgação):* Level. HP. Interface flutuante. Chaves… a gente tá *dentro* de um jogo.

**Chaves** *(pensamento):* É como se eu estivesse… dentro de um jogo.

*Chaves balança a mão diante dos números. Eles não saem do lugar. Otto já tenta fechar o próprio painel com o dedo, erra, tenta de novo.*

**Chaves:** Caralho! Isso é muito foda!

**Otto:** Isso é… isso é o tutorial. Ou o HUD permanente. Meu Deus, eu preciso anotar as regras—

*Observando melhor o painel, Chaves percebe um ícone de fechar.*

**Chaves** *(pensamento):* Deve ser aqui que fecha.

**Otto:** Fecha o teu também. Se for igual aos jogos que eu… — enfim. Fecha. Depois a gente testa o resto.

### Após o usuário fechar o status

*Um brilho fraco de metal escapa do meio das folhas, a poucos passos dele.*

**Chaves** *(pensamento):* Espera. O que é aquilo no chão?


### Após pegar a espada (status aparece)

*Chaves estende a mão e fecha os dedos no cabo áspero de ferrugem.*

**Chaves** *(pensamento):* Essa espada...

**Chaves** *(pensamento):* Enferrujada… e quebrada. Mas ainda corta, eu acho.

*A lâmina pesa mais do que parece. Chaves a vira sob a luz que escorre entre as folhas.*

*Na guarda, dois encaixes vazios em forma de cristal olham de volta, como órbitas sem olhos.* *(ilustração: espada isekai enferrujada)*

**Chaves** *(pensamento):* Parece que algo se encaixava nessa espada.
->
**Chaves:** *(pensamento):* Essa espada tem alguma coisa a ver comigo vir parar aqui, tenho quase certeza que foi essa a espada que vi quando estava no tunel do portal.

**Chaves:** *(pensamento):* Mas lá dentro ela estava em bom estado, não completamente arruinada assim...

**Chaves:** *(pensamento):* Será que ela se desgastou assim por causa do portal?

**Chaves** *(pensamento):* Se eu saí daquele portal… será que eu tenho algum papel nesse mundo?

**Chaves** *(pensamento):* Tomara que não seja nada muito difícil. Ia ser um saco…

**Chaves** *(pensamento):* Por enquanto… sobreviver já basta.


### Slime aparece

*Um farfalhar úmido vem da folhagem. Chaves prende a respiração e aperta o cabo da espada.*

**Chaves** *(pensamento):* ...um slime?

*Uma massa azul e gelatinosa se arrasta para fora das folhas, brilhando como se tivesse acabado de sair da chuva.*

**Chaves** *(pensamento):* Tem números flutuando em cima dele também.

*Os números pairam sobre o slime, pulsando no mesmo ritmo do corpo mole.*

**Chaves** *(pensamento):* Devem ser o status dele, parece que posso ver o meu status e o de outras entidades também.

**Chaves** *(pensamento):* Imagino se ele pode ver o meu também. Apesar que parece que ele não seria inteligente o suficiente pra considerar numeros em um status.

**Chaves** *(pensamento):* É possivel que haja entidades que podem ler os status também.

**Chaves** *(pensamento):* Preciso ficar esperto com isso.

**Chaves** Deixa eu ver o que está escrito…

**Chaves** *(pensamento):* Consigo ver o nível e a vida dele… e ele não parece muito forte.

**Chaves:** ...Vish, ele tá vindo pra cima!

*O slime pula e ricocheteia pelo chão, deixando um rastro brilhante a poucos passos dele. Chaves ergue a espada com as duas mãos.*

**Chaves:** Parece que uma luta é inevitável.

**Chaves** *(pensamento):* Se derrotar inimigos der experiência… provavelmente vou ficar mais forte aumentando meu nível.

**Chaves:** Opa, aí vem ele!

### Log antes do primeiro golpe no slime

**Chaves** *(pensamento):* Hmm.. Só agora parei para considerar isso.

**Chaves** *(pensamento):* Pode ser que eu não esteja cumprindo alguma exigência para poder aumentar meu nível.

**Chaves** *(pensamento):* Se for muito dificil upar nesse jogo, minhas chances de ter algum sucesso aqui ou de voltar pra casa diminuirão drasticamente.

**Chaves:** Só há um jeito de descobrir..

### Primeiro golpe no slime

*A lâmina enferrujada afunda na gosma e o slime recua, tremendo, com um pedaço a menos.*

**Chaves** *(pensamento):* Agora mesmo senti uma energia nova fluindo pelo meu corpo.

**Chaves:** Como ainda estou no level 1, deve ser a sensação de obter experiência.

**Chaves** *(pensamento):* O slime ainda está de pé. Mas na próxima eu acho que derroto ele.

**Chaves** *(pensamento):* Faria sentido derrotar criaturas dar mais experiência do que apenas atacá-las.

**Chaves:** Vou analisar todas as regras desse sistema e tirar a maior vantagem dele que eu puder! Hahaha!

### Após o primeiro nível

*O slime se desfaz numa poça brilhante. Um calor estranho sobe pelos braços de Chaves, como se o corpo tivesse acabado de acordar.*

**Chaves:** Uau…

*Uma forte sensação toma o corpo de chaves.*

**Chaves** *(pensamento):* Agora mesmo senti uma energia nova fluindo pelo meu corpo.

*Sobre a cabeça dele, o número do nível troca de valor num brilho rápido.*

**Chaves** *(pensamento):* Pelo meu status posso confirmar. Parece que eu subi de nível…

**Chaves** *(pensamento):* Essa sensação é… intensa. Parece um orgasmo.

**Chaves** *(pensamento):* Curioso…

->

### Aviso: outro slime

*Um chiado molhado vem do outro lado da clareira. As folhas se mexem, uma a uma, em linha reta na direção dele.*

**Chaves:** Vish, parece que vem outro slime aí!


### Desbloqueio do comando Capturar

*Uma luz fria pisca na borda do campo de visão de Chaves. Um ícone novo se acende entre os comandos.*

**Chaves** *(pensamento):* Hm…?

**Chaves** *(pensamento):* Apareceu um comando novo.

**Chaves** *(pensamento):* Capturar.

**Chaves** *(pensamento):* Tipo… prender um inimigo e trazer ele pro meu lado?

*Dois quadradinhos vazios aparecem ao lado do ícone, como lugares reservados esperando alguém.*

**Chaves** *(pensamento):* Só tenho 2 slots por agora.

**Chaves** *(pensamento):* Se estiver bem ferido… deve ser mais fácil.

**Chaves** *(pensamento):* Caramba, essa habilidade vai me ajudar muito quando tiver inimigo demais pra um só.

**Chaves:** Preciso testar essa!


### Forçar captura no slime fraco

*O último slime treme no meio do campo, murcho, com a cor quase desbotada.*

**Chaves** *(pensamento):* Ele está bem fraco…

**Chaves** *(pensamento):* Se eu atacar de novo, talvez mate. Mas… Capturar.

*No canto da visão de Chaves, o comando Capturar pisca, esperando.*

**Chaves** *(pensamento):* Sem mais golpes nesse slime. Só o comando Capturar.


### Fim do estágio 1

*A clareira fica em silêncio. Só o vento mexe nas folhas, e uma poça de gosma seca devagar no chão.*

**Chaves** *(pensamento):* Ok… respira.

*Chaves se apoia na espada e solta o ar devagar. As mãos ainda tremem um pouco.*

**Chaves** *(pensamento):* Caí de um portal. Peguei uma espada enferrujada. Matei os slimes. Subi de nível.

**Chaves** *(pensamento):* Isso… parece demais com um jogo. Tipo, de verdade.

**Chaves** *(pensamento):* Se for… então tem caminho, né? Estrada. Gente. Algum lugar que não seja só floresta.

**Chaves** *(pensamento):* Talvez uma vila. Alguém que explique o que eu tô vendo no ar.

**Chaves** *(pensamento):* E se eu continuar ficando mais forte… quem sabe até onde isso vai.

**Chaves** *(pensamento):* …Só não quero descobrir sozinho demais.

**Chaves** *(pensamento):* Tá, foco. Explorar. Sobreviver. Ficar mais forte.

*Ele endireita os ombros e olha para a trilha que se perde entre as árvores.*

**Chaves:** Não adianta ficar parado nesta clareira. Hora de seguir em frente.


### (Opcional) Cena após capturar um slime

Pode disparar na primeira captura bem-sucedida.

*A luz da captura se apaga. O slime azul pisca, encolhe um pouco e fica parado diante de Chaves, balançando feito gelatina.*

**Chaves:** Então… você é meu agora? Tipo… escravo mágico?

**Slime:** Blub.

*Chaves inclina a cabeça. O slime faz o mesmo, um segundo depois, e quase tomba para o lado.*

**Chaves:** Você… entende o que eu disse?

**Slime:** Blub blub.

**Chaves:** Isso foi um sim? Um não? Um “me joga no rio”?

**Slime:** …Bluuub.

**Chaves** *(pensamento):* Ele não parece ter raiva de mim. Só… confusão. Ou fome. É difícil dizer com um slime.

**Chaves:** Ok. Eu não pedi isso de propósito, mas… vou cuidar de você. Combinado?

**Slime:** Blub!

*O slime estica um pedaço de si até encostar na mão de Chaves. Morno. Meio viscoso.*

**Chaves:** …Vou fingir que isso foi um aperto de mão.


---

## Estágio 2 — Campo Aberto / Irmãs Goblin

**Eventos:** intro no campo → quatro slimes → slime ataca moita → revelar Brekka/Brika após limpar → reforço de slimes do leste → fim com pacto de ir até a vila (obedecem no combate).

**Investigáveis:** moitas das irmãs, árvores/moitas de observação.

### Introdução

*As árvores ficam para trás. À frente, um campo aberto de capim alto balança com o vento, cheirando a sol e poeira.*

**Chaves** *(pensamento):* Campo aberto… mais espaço. Mais perigo também.

*O vento para por um instante. Nenhum pássaro canta.*

**Chaves** *(pensamento):* …Espera. Essa sensação de novo. Alguém está me observando.

*Chaves vira o rosto devagar, varrendo o capim com os olhos. Nada se mexe — nada que ele consiga ver.*

**Chaves** *(pensamento):* Não consigo ver quem… mas o olhar está ali.


### Quatro slimes

*O capim estremece em quatro pontos diferentes. Um a um, slimes azuis se erguem, brilhando como gelatina ao sol.*

**Chaves:** Uh oh… quatro de uma vez?!

**Chaves** *(pensamento):* Da última vez eu enfrentei slime um a um. Dava pra respirar entre os golpes.

*Chaves recua meio passo, medindo a distância entre cada um deles.*

**Chaves** *(pensamento):* Agora, se eu avançar sem pensar… levo um monte de ataque no mesmo turno.

**Chaves** *(pensamento):* Preciso abordar com cuidado — posicionar, isolar, não ficar aberto pra todo mundo.

**Chaves** *(pensamento):* Ok. Planeja o passo. Sem pressa burra.


### Slime ataca a moita

*Do outro lado do campo, um slime investe contra uma moita baixa. O capim treme a cada pancada, mas nada sai de lá.*

**Chaves:** Ei… aquele slime tá batendo em alguma coisa naquela moita!

**Chaves** *(pensamento):* Tem alguém ali...

*Entre as folhas, algo se mexe — pequeno, rápido, como quem tenta não respirar.*

**Chaves:** Primeiro eu limpo esses slimes. Depois eu vou investigar.


### Revelar Brekka e Brika

*O último slime desmancha numa poça brilhante. A moita continua parada. Parada demais.*

**Chaves** *(pensamento):* Pronto. Agora aquela moita… o slime tava atacando alguma coisa lá.

*Chaves se aproxima com cuidado, pisando devagar no capim. Algo pisca entre os galhos.*

**Chaves** *(pensamento):* Espera… tem algo escrito ali no meio da moita.

**Chaves** *(pensamento):* Nome… nível… HP…?

**Chaves** *(pensamento):* Uma goblin… o status dela apareceu sozinho quando olhei, igual ao do slime!

*Os números pairam imóveis sobre a moita, como se a própria goblin prendesse a respiração junto com ele.*

**Chaves** *(pensamento):* Tomara que não sejam mais problemas…

**Chaves:** Ei, você, goblin! Pode sair. Eu sei que você está aí.

*Silêncio. Então a moita se abre num estalo de galhos.*

**Brekka:** …Tch. Como me viu? Eu não fiz barulho!

*Uma risadinha abafada vem de trás de outra moita, bem perto.*

**Brika:** Ele deve ter visto o brilho da sua careca.

**Brekka:** ...

*Brekka fecha os punhos e lança à irmã um olhar capaz de queimar capim. Brika só sorri, nada arrependida.*

**Brika:** Oi, humano. Eu sou Brika. Irmã mais velha dessa aí.

**Brekka:** Tch. Não precisa contar isso.

**Chaves:** Oi...

**Brika:** Que cara é essa? Nunca viu uma goblin?

**Chaves:** Na verdade, não...

**Brika:** Sério? Então de que guilda você é?

**Chaves:** Guilda? Nenhuma, acho…

*Brekka examina Chaves de cima a baixo, como quem avalia uma peça de ferro antes de comprar.*

**Brekka:** Ele não é de guilda nenhuma, Brika. É forte… mas desperdiça energia demais nos movimentos.

*Um tremor leve percorre o chão. Ao leste, o capim se abre em ondas.*

**Brika:** Espera. Mais slime vindo do leste!

**Brekka:** Humano — a gente luta com você. Agora.

**Chaves:** Beleza. Então vamos.


### Fim — pacto com as irmãs

*Os últimos slimes viram poças azuis. O campo volta a cheirar a capim e sol, e as duas goblins se aproximam, ainda ofegantes.*

**Chaves** *(pensamento):* É verdade que não sou um aventureiro profissional. Na verdade eu não sei bem como vim parar aqui. Nem que lugar é este…

**Brika:** Você está perdido? A gente veio da tribo. Ver a infestação.

**Brekka:** Brika. Você não pode contar nossa missão secreta para um estranho no mato!

**Brika:** Ele é um estranho, Brekka. Mas olha o que ele fez com esses bichos!

**Brika:** Imagina ele ajudando a proteger nossa tribo!

*Brekka cruza os braços e fica em silêncio. O queixo trava, mas os olhos vão de Chaves para a espada, e da espada de volta para ele.*

**Brekka:** …

**Brika:** Você é forte. De verdade. A gente ficou te observando a luta inteira.

**Brekka:** Enquanto a gente te observava… eu senti algo. Como se… eu também estivesse ganhando força.

**Brekka:** Sinto que se eu for com você, vou ficar mais forte.

**Chaves** *(pensamento):* Então… quem fica perto de mim também fica mais forte?

**Chaves** *(pensamento):* Tipo uma mecânica de dividir experiência…

**Brika:** Ninguém sobe de nível do nada. Ou você tem a marca da Rainha Demônio…

**Brika:** …ou fica perto de um Isekai Yuusha. Ou de algo pior que isso.

*O sorriso de Brika some de vez. Pela primeira vez desde que apareceu, ela fala sem fazer piada.*

**Brekka:** A gente não tem a marca. Nunca quisemos. Então a tribo só fica forte com equipamento melhor.

**Brekka:** Lança boa, faca boa, peito de metal… não número no ar. Até agora.

**Chaves:** Isekai Yuusha…? Então essa aura… seria eu?

**Brika:** Portal. Espada. Status. Ou você é um Yuusha, ou a lâmina tá fingindo bem.

**Chaves** *(pensamento):* …Será que vem de mim, ou da espada?

**Chaves:** Vocês mencionaram uma tribo. Será que eu poderia ficar lá por um tempo?

**Brekka:** Só se a nossa chefe decidir que sim. Bem… Você limpou alguns slimes. Isso ajuda.

*Brika se inclina para frente, com um brilho travesso no olhar.*

**Brika:** Sabe o que eu acho? A gente devia levar ele pra ver a chefe.

**Brekka:** Brika.

*Brekka suspira, o tipo de suspiro de quem já perdeu essa discussão muitas vezes.*

**Brekka:** Limpa a infestação com a gente. Em troca… te levamos até a vila.

**Brekka:** Vamos te obedecer no combate… Por enquanto.

**Chaves:** Ajuda mútua. Eu topo.

**Brika:** Ei. Se você não é de guilda, por que você está aqui matando slimes?

**Chaves:** Matei os slimes pra ficar mais forte. A tribo de vocês… não faz isso?

**Brekka:** Sem marca e sem Yuusha, matar só cansa. A gente forja, troca, rouba aço — não “sobe de nível”.

*Brekka desvia os olhos para o horizonte. A voz, que era dura, perde um pouco do fio.*

**Brekka:** Temos poucos guerreiros. Eu… não sou uma, de verdade. Tenho medo de morrer tentando.

**Chaves** *(pensamento):* …

**Chaves:** Espera. E se a minha vida chegar a zero… o que acontece comigo?

**Brika:** Vira adubo. Haha.

*Ninguém ri junto com Brika. O vento passa pelo capim, e a palavra “adubo” fica pendurada no ar.*

**Chaves** *(pensamento):* Eu… nunca tinha parado pra pensar nisso de verdade.


---

## Estágio 3 — Emboscada da Slime Girl

**Eventos:** conversa na trilha (lei dos 7 peitos, medo de HP zero, pântano do leste) → emboscada → irmãs limpam blobs / Chaves na rainha → reações da Slime Girl ao perder bebês → captura opcional da Slime Girl.

### Encontro / caminho

*A trilha se estreita entre árvores baixas. Um cheiro doce e azedo de gosma pesa no ar, e cada passo deixa uma marca brilhante no chão.*

**Chaves** *(pensamento):* ...

**Chaves:** A tribo manda caçadoras pra cá com frequência?

**Brekka:** Manda quem consegue.

**Brekka:** Nós duas tínhamos apenas que observar e matar slime que se separavam do grupo principal.

**Chaves:** Sobre a vila — o que eu preciso saber antes de chegar?

**Brekka:** A chefe provavelmente não vai te matar.

**Chaves:** Isso é bom...

**Chaves** *(pensamento):* “Provavelmente” não é a palavra que eu queria ouvir.

**Chaves:** Mas será que vou poder ficar lá por um tempo?

**Brekka:** Só se a nossa chefe decidir que sim. Mas como você é um homem... ela provavelmente vai ter que fazer valer a regra..

*Brika solta uma risadinha baixa e olha para o lado, como se já soubesse de algo que Chaves não sabe.*

**Brika:** Hihi, é mesmo.

**Chaves:** ...a regra?

**Brika:** Apenas guerreiros que alcançaram o peito de 7 goblins têm o respeito da tribo.

**Chaves:** Alcançar o peito de 7 goblins? Tipo o coração?

**Brika:** ...digamos que sim.

**Chaves:** Anotado. Quando a gente limpar isso aqui, vocês me levam.

*A conversa morre. Passos abafados no mato úmido, galhos estalando de vez em quando. Chaves caminha com os olhos baixos.*

**Chaves** *(pensamento):* ...

**Brekka:** …Você tá quieto desde ontem. Ainda no “HP zero”?

**Chaves:** Um pouco. Se for um jogo… morrer pode ser “game over”. Se não for…

**Brika:** Depois de morrer só volta se for fantasma ou zumbi.

**Brekka:** Como assim, “se for um jogo”?

**Brekka:** Deixa pra lá. Então não morre. Simples. Nenhuma de nós quer testar.

*Brekka assente uma única vez, e é o mais perto de um carinho que ela sabe oferecer.*

**Chaves:** …Combinado.

**Brekka:** A infestação está vindo do leste.

**Brekka:** Quanto mais a gente anda, mais slimes aparecem.

*Chaves funga o ar e sente um fedor...*

**Chaves** *(pensamento):* E esse fedor é do que?

**Brekka:** É o pantano do leste.

**Brika:** Achou que era o cheiro do cabelo da Brekka?

**Brekka:** ...

**Chaves** *(pensamento):* Pantano? Não é de lá que os slimes estão vindo?

**Brekka:** É sim, mas é lá também é cheio de slime girls.

*Silêncio comprido. Brika assobia para o céu, fingindo inocência.*


### Emboscada

*O chão à frente ondula. Poças azuis se erguem em silêncio dos dois lados da trilha, fechando o grupo num círculo de gosma.*

**Slime Girl:** Hihi… forasteiro e duas goblins. No meu quintal.

*Brekka puxa Brika para trás de si e crava os pés no chão.*

**Brekka:** Tch—! Chaves, esquece a conversa. Agora é luta!

**Brekka:** A gente limpa os slimes azuis. A rainha… fica pra você.

**Brika:** Eu pego os blobs. Você a mamãe. Não erra o alvo.

*Chaves aperta o cabo da espada. A gosma ao redor borbulha, como se respirasse.*

**Chaves:** Ok… sem tempo pra diplomacia. Vamos!


### Slimes limpos — sobra a rainha

*Os últimos blobs estouram em respingos azuis. No silêncio que sobra, só se ouve a respiração pesada do grupo.*

**Brekka:** Heh. Bom trabalho.

*Mais adiante, a Slime Girl pulsa de raiva, e a gosma ao redor dela borbulha.*

**Brika:** Sobrou a rainha. E ela tá puta.

**Brekka:** Agora derrota a Slime Girl — antes que ela invoque mais slimes!


### (Evento) Slime Girl perde um slime

Dispara a cada slime azul dela derrotado (`DIALOGOS_SLIME_GIRL_PERDE_SLIME`).

**Variação 1**

*Um dos slimes azuis se desmancha em respingos, e a Slime Girl leva a mão ao peito como se o golpe fosse nela.*

**Slime Girl:** Não… meu slime…! Por que você fez isso?!

**Variação 2**

*Outro blob estoura. A Slime Girl estende os braços, como se pudesse segurar a gosma antes que ela se espalhasse.*

**Slime Girl:** Ai… ele era tão macio… eu odeio vocês!

**Variação 3**

*O som úmido de mais um slime caindo ecoa pela clareira. Os olhos da Slime Girl tremem.*

**Slime Girl:** Para! Para de esmagar meus bebês!

**Variação 4**

*Mais um cai. A gosma aos pés da Slime Girl ferve, agitada, e o corpo dela brilha mais forte.*

**Slime Girl:** Cada um que cai… eu fico mais irritada!


### (Opcional) Captura da Slime Girl

*A luz do vínculo se desfaz em fiapos azuis. A Slime Girl encara o próprio pulso, onde o brilho ainda teima em pulsar, e cruza os braços.*

**Slime Girl:** Hmph. Então esse vínculo me amarrou em você. Que indelicado.

**Chaves:** Eu… não sabia que ia ser assim. Desculpa.

*Ela desvia o olhar. Atrás dela, blobs minúsculos se espremem uns contra os outros, curiosos.*

**Slime Girl:** Não faça essa carinha. Meus bebês precisam de mim — eu cuido de cada um.

**Slime Girl:** Claro que, se o trabalho for sujo… eu mando eles. Sem dó. É o papel deles.

**Chaves** *(pensamento):* Ela fala com tanto carinho… e com tanta frieza ao mesmo tempo. Não sei qual das duas assusta mais.

**Chaves:** Você ama eles… e manda eles se esfarelarem por você.

*Os cantos da boca dela se curvam. Não chega a ser um sorriso.*

**Slime Girl:** Hihi. Mãe carinhosa. Chefe cruel. Eu sou as duas.

**Slime Girl:** Agora o vínculo diz que eu obedeço você. Irritante… e um pouco interessante.

*Chaves engole em seco, mas não desvia o olhar.*

**Chaves:** Eu não vou te tratar como ferramenta.

**Slime Girl:** Bonito. Só não espere que eu diga o mesmo dos meus blobs.

*Um dos blobs se esfrega na perna dela, e a postura severa da Slime Girl vacila só por um instante.*

**Slime Girl:** Ah — se sobrar slime bravo por perto… me deixa falar com ele. Eu acalmo. Sem esmagar.


---

## Estágio 4 — Rio das Caçadoras

**Eventos:** chega ao rio (Korba/Vexa em luta; Rikka/Sarni presas) → Slime Girls rosa/verde → resgate → ritual dos peitos das caçadoras → marcha para a aldeia.

### O rio

*O som da água chega antes do rio. Entre as árvores, a correnteza brilha, e na outra margem gritos, metal e chiado de gosma se misturam.*

**Chaves:** Um rio… e do outro lado, luta. Goblins — e um monte de slime.

**Brekka:** Korba! Vexa! E… Rikka e Sarni estão presas no norte!

*Brika estreita os olhos contra o reflexo da água, e a brincadeira some do rosto dela.*

**Brika:** Nossa tribo. As slime girls grudaram duas… e as outras estão abrindo caminho no sangue.

*Do outro lado, uma voz rouca corta o barulho da luta.*

**Korba:** Brekka! Brika! Empurrem com a gente — Rikka e Sarni não aguentam muito!

**Vexa:** Tem slime demais na ponte. A gente não chega sozinha.

*Brekka aperta os dentes. Ela olha para a margem, para Chaves, e depois de novo para a margem.*

**Brekka:** A infestação era o caminho até a vila. Mas isso… é da nossa tribo.

**Chaves:** Então a gente salva. Pontes, flanqueio, sem se separar.

**Brekka:** Você manda. Eu… fico. Com você.

*Brika já está dois passos à frente, com a água batendo nos tornozelos.*

**Brika:** Então anda. Elas não têm o dia todo.


### Slime Girls nas pontes

*Dois montes de gosma se erguem sobre a ponte e se desdobram em silhuetas de mulher, uma rosa, outra verde. Atrás delas, duas caçadoras se debatem presas em cordas de limo.*

**Slime Girl Rosa:** Essas duas goblins já são nossas!

**Rikka:** Solta… a gente…!

*A slime verde dá um passo, e a madeira da ponte chia sob os pés dela.*

**Slime Girl Verde:** Cuidado com o chão. Meu toque dissolve armadura.

**Sarni:** Korba—! Não parem!

**Korba:** Forasteiro. Se luta como Brekka diz… prove. Abra o caminho.

*Brekka e Brika trocam um olhar rápido. Já entenderam o plano sem precisar dizer nada.*

**Brekka:** Flanqueio pelas pontes. Sem ninguém molhado no meio do rio. Brika — agora.

**Chaves:** Vamos. Chegamos nelas.


### Após o resgate

*Os últimos slimes se dissolvem na correnteza. As cordas de limo se soltam, e as duas caçadoras desabam na margem, ofegantes.*

**Rikka:** Livre… ainda acho que tenho slime no cabelo.

**Sarni:** Obrigada. Sem vocês… a gente não saía daqui.

*Korba se endireita diante de Chaves. Com solenidade, ela descobre o peito, num gesto que parece mais cerimônia do que provocação.*

**Korba:** Humano. Na nossa tribo, este gesto é respeito — não vergonha.

**Korba:** Mostramos o peito a quem lutou por nós. Você lutou como um guerreiro.

**Chaves** *(pensamento):* É um ritual. Respeito. Olha pro rosto dela. Só pro rosto. Não olha pra baixo…

**Vexa:** Brekka e Brika escolheram bem quem manda na frente. Hmph.

**Rikka:** Se seguir pra aldeia… a Chefe vai querer ver isso com os próprios olhos.

**Sarni:** A gente acompanha. Dívida de caçadora não some no rio.

*Brika solta uma risada baixa e dá uma cotovelada na irmã.*

**Brika:** Heh. Ritual da tribo. Agora ele sabe que a gente não brinca com respeito.

**Brekka:** Brika—! …Mas ela tem razão. Vamos. A aldeia fica logo à frente.

**Chaves:** Entendi. Vamos à aldeia.


---

## Estágio 5 — Paliçada da Aldeia

**Eventos:** encontro com a Chefe e contagem dos peitos (6 + prova de comando) → ataque de rivais marcadas + lobos → rival foge para avisar a chefe inimiga → vitória → sétimo peito = voto de união / Chaves como chefe da tribo.

**Nota:** no diálogo de chegada, a Chefe já comenta nível/marca/Yuusha *antes* do ataque; o ataque reforça a ameaça da Rainha Demônio.

### Chegada e lei dos sete peitos

*A trilha desemboca numa clareira cercada por paliçadas de madeira. Fumaça sobe de fogueiras baixas, e o cheiro de resina e carne assada vem do portão.*

*No centro da aldeia, as quatro caçadoras já conversam com uma goblin alta, de postura firme, que não precisa levantar a voz para ser ouvida.*

**Brekka:** Chegamos. Aldeia da nossa tribo — aquela é nossa chefe.

**Brekka:** Parece que as outras 4 já estão falando com ela.

**Chefe:** Brekka. Brika. E o forasteiro que limpou a infestação…

**Chefe:** Obrigado por limpar a infestação.

**Chefe:** Quem é você?

**Chaves:** Eu sou o Chaves. Eu não sou desse mundo de video game.

**Chefe:** Mundo de "video game"?

*Brekka cruza os braços e suspira, cansada de uma história que já ouviu vezes demais.*

**Brekka:** Ele tem falado isso de "video game" todos os dias desde que encontramos ele.

**Chefe:** Intrigante...

**Chaves:** Eu vejo esses números sob todos nós. Dizendo o quão forte, resistentes ou rápidos somos.

**Chefe:** Números… Você sobe de nível. Como os marcados da Rainha Demônio.

**Brekka:** A gente não tem a marca, Chefe. Por isso a tribo só engorda músculo com arma melhor.

**Brika:** Mas perto dele… a gente sente. Como se a regra mudasse. Tipo Isekai Yuusha.

*A Chefe fecha os olhos por um instante, como quem confere um livro antigo de cabeça.*

**Chefe:** Sem marca e sem um Yuusha por perto, ninguém sobe. É a lei deste mundo — ou a da Rainha.

**Chefe:** ...e de onde você veio?

**Chaves:** Vim de um portal que se abriu quando peguei essa espada em um museu.

**Chefe:** ...um portal? Como as heróinas lendárias?

*Antes que Chaves responda, as caçadoras dão um passo à frente, uma ao lado da outra.*

**Rikka:** Chefe. Ele nos tirou do rio.

**Rikka:** Eu vou por ele.

**Sarni:** Dívida de caçadora.

**Sarni:** Meu peito conta por ele.

**Vexa:** Lutou na frente.

**Vexa:** Ele também tem os meus.

**Korba:** Quatro peitos.

**Korba:** Ele não é forasteiro pra nós.

**Chaves:** Eu… só queria que vocês voltassem vivas.

**Chefe:** A lei é antiga: só entra na tribo quem alcançou o peito de sete goblins.

**Chefe:** Quatro já se ofereceram. Quatro de sete.

**Brekka:** Então conta o meu. Cinco.

**Brika:** E o meu. Seis. Falta um.

*O silêncio cai sobre a praça. Até as fogueiras parecem estalar mais baixo.*

**Chefe:** Seis…

*A Chefe mantém os olhos em Chaves, calma demais para quem acabou de ouvir uma ameaça de morte.*

**Chefe:** Eu poderia ser o sétimo. Mas primeiro quero ver como você comanda goblins de verdade.

**Chefe:** Eu fico. Observo. Se você vencer… meu peito fecha a conta.

**Brekka:** Chefe… você sabe o que isso significa.

**Chefe:** Sei. Por isso não dou de graça.

**Chaves** *(pensamento):* …?

**Chaves** *(pensamento):* Então… a prova é o comando. Não a minha lâmina sozinha.


### Ataque das rivais

*Galhos estalam além da paliçada. Uivos longos respondem de três lados, e o cheiro de pelo molhado e metal toma a aldeia.*

**Rival:** Aldeia teimosa… A Rainha Demônio ofereceu proteção. Vocês cuspiram nela.

**Rival:** Sem a marca dela, vocês apodrecem no mesmo nível — brincando de forjar aço.

**Rival:** Nós temos a marca. Subimos. A matilha vem pela garganta da Chefe.

*Os lobos arreganham os dentes, impacientes, esperando só a ordem.*

**Rival:** Lobos na frente. Nós atrás. A Chefe cai hoje — o resto ajoelha ou morre.

*A Chefe nem pisca. Apenas ergue o queixo.*

**Chefe:** Eles querem a minha cabeça. Eu não saio deste posto.

**Chefe:** Forasteiro — comande. Interceptem a matilha antes que cheguem em mim. Quero ver se essas seis escolheram certo.

**Korba:** Nós quatro ouvimos. Protege a Chefe. Manda.

**Brekka:** Chaves! Eles vão direto nela — segura o portão!

*Chaves sente o peso da espada na mão e o peso do olhar de todas sobre ele.*

**Chaves:** Entendido. Ninguém passa. A Chefe fica em segurança.


### Uma rival foge

*A goblin rival recua, ofegante, com os olhos presos em Chaves. Ao lado dela, a companheira já não se levanta.*

**Rival:** Um humano macho comandando goblins?

*Ela engole em seco e mede a distância até a mata.*

**Rival:** Preciso avisar a chefe.


### (Evento) Brika se cura no totem

*Um brilho verde-pálido escorre do totem e envolve Brika por um instante. Os arranhões nos braços dela se fecham sozinhos.*

**Brika:** Ih. O totem… respondeu em mim também.

*Ela abre e fecha a mão, testando, como quem experimenta um sapato novo.*

**Brika:** Então agora eu me curo. Sem pedir licença pra ninguém.


### Após a batalha — união

*O último lobo foge ganindo para a mata. A aldeia fica em silêncio, e a fumaça das fogueiras sobe reta, sem vento.*

**Chefe:** Comandou. Defendeu. Não pediu que eu sujasse a lâmina.

**Chefe:** Sete. O meu peito fecha a lei.

*Um silêncio estranho se espalha entre as caçadoras. Todas se entreolham.*

**Brika:** Espera. Se a Chefe conta… isso não é só respeito.

**Rikka:** Na nossa lei… peito da Chefe é voto de união.

**Sarni:** Ela… vai casar com ele?

**Vexa:** Casar com a Chefe. Isso faz dele…

**Korba:** Chefe. Da tribo.

*Todos os olhares voltam para Chaves, que ainda tenta processar a palavra “casar”.*

**Brekka:** Chefe—! Você não avisou isso!

**Chefe:** Avisar estragaria o teste. Ele precisava comandar sem saber o trono no fim.

**Brika:** Hihi… do forasteiro ao marido da Chefe. Em um dia.

**Chaves** *(pensamento):* Casamento. Chefe. Marido. Nada disso estava na minha lista de sobrevivência.

**Chaves:** Eu… só queria um lugar pra ficar.

**Chefe:** Agora tem. A aldeia. E a responsabilidade dela.

*Pela primeira vez, a Chefe sorri de canto. As caçadoras abrem passagem, e a aldeia inteira parece respirar de novo.*


---

## Estágio 6 — Hub: Aldeia Goblin

**Modo:** `somenteHub` — sem batalha de capítulo. Exploração livre na aldeia (paliçada, cabanas, fogueira, galpão de madeira externo, fazendas).

**Eventos / sistemas (não são diálogos lineares de intro):**

- **Party / trabalho:** investigáveis *Galpão de madeira* (fora do portão oeste) e as **2 fazendas de nabos** abrem painel de trabalho (`acaoAldeia: painelTrabalho`) — lenhadores animam ida à floresta → corte → depósito (estoque só no Passar o dia); comida limitada a **2 unidades** (uma por fazenda).
- **Missões:** *Quadro de missões* (`painelMissoes`). Missão atual no catálogo:
  - **Caçada aos Slimes** — ver abaixo.
- **Mapa-mundo (Civ):** sair da aldeia para o mapa estratégico / missões externas.
- **Conversa:** clicar aliados na exploração dispara falas curtas aleatórias.
- **Investigáveis da vila:** portão, cabanas (N/L/S), cabana do Chefe (entrada), fogueira central, paliçada/portão do posto, interior da Cabana (Forte).

### Missão: Caçada aos Slimes

Uma toca próxima da aldeia está cheia de slimes. Leve até 6 do grupo e limpe o ninho.

---

## Investigáveis (textos de interação)

### Espada enferrujada (`inv-espada-isekai`)

*(pensamento):* Sem arma, duvido que socos resolvam… Melhor pegar.

*No meio da folhagem úmida, uma lâmina enferrujada brilha fraca sob a luz filtrada.*


### Moita agitada (`inv-moita-irmas`)

*(pensamento):* Tem alguém escondido aí dentro…

*A touceira ainda treme onde o slime batia. Erva amassada, cheiro de suor alheio.*


### Moita sul (`inv-moita-irmas-sul`)

*Outra touceira densa. O cheiro de erva amassada sobe com o vento do sul.*


### Altar do portal (`inv-ruina-portal`)

*(pensamento):* Se abriu uma vez… pode abrir de novo?

*O anel rachado ainda cheira a ozônio. Foi daqui que o buraco de luz me cuspiu.*

*Pedestais nos cantos, pedras soltas no chão — alguém ergueu isso de propósito.*


### Pedra inscrita (`inv-ruina-escrita`)

*(pensamento):* Nem parece alfabeto humano…

*Está escrito em uma língua que não entendo.*


### Coluna quebrada (`inv-ruina-coluna-ne`)

*Uma coluna rachada no chão. O musgo cresceu por cima das fraturas.*


### Muro desabado (`inv-ruina-muro-o`)

*Pedras empilhadas sem argamassa. Bloqueiam o passo — e ponto.*


### Muro rachado (`inv-ruina-muro-l`)

*Um trecho de muralha baixo. Buraco no meio, como se algo tivesse passado à força.*


### Coluna partida (`inv-ruina-anel`)

*Musgo cobre o que sobrou de um altar. Runas rasas demais para ler.*

*Só o frio na espinha permanece.*


### Laje do anel (`inv-ruina-piso-s`)

*Laje andável do anel. Arranhões circulares no chão apontam para o altar.*


### Entulho de coluna (`inv-ruina-coluna-so`)

*Fragmentos de coluna espalhados no chão. Nada útil — só pedra e musgo.*


### Muro do sudeste (`inv-ruina-muro-se`)

*Pilha densa de pedra. Não dá para passar por cima.*


### Base de coluna (`inv-ruina-coluna-s`)

*Só a base restou. O fuste deve ter tombado há séculos.*


### Coluna caída (`inv-ruina-coluna-se`)

*Uma coluna inteira deitada no chão. Peso demais para mover.*


### Árvore densa (`inv-arvore-clareira-1`)

*Folhas úmidas. Um ninho vazio. Nada de útil… por enquanto.*


### Árvore torta (`inv-arvore-clareira-2`)

*A casca traz cortes recentes — marcas de lâmina pequena, talvez goblin.*


### Moita alta (`inv-arvore-s2-a`)

*Foi daqui que Brekka e Brika observavam os slimes.*

*Ainda se vê o amassado onde elas se esconderam.*


### Árvore da margem (`inv-arvore-s2-b`)

*O vento traz cheiro de rio mais adiante.*


### Árvore da margem sul (`inv-arvore-s4-ponte`)

*Daqui as caçadoras vigiavam as pontes.*

*Pegadas de lobo ainda não — só lama e pressa.*


### Portão da paliçada (`inv-palicada-portao`)

*Estacas afiadas, corda grossa, cheiro de resina.*

*Um único vão — quem controla o portão controla a aldeia.*


### Paliçada norte (`inv-palicada-norte`)

*A madeira ainda está intacta. Do outro lado, a clareira onde os rivais atacaram.*


### Cabana (Forte) (`inv-cabana-forte`)

*Cabana elevada em palafitas, reforçada como posto de defesa.*

*A porta range — dá para entrar.*


### Fogueira (`inv-fogueira-aldeia`)

*(pensamento):* O coração quente da aldeia…

*Pedras enegrecidas cercam o fogo. Cheiro de resina e carne assada.*


### Interior — Cabana (Forte) (`inv-interior-cabana-forte`)

*Esteiras, lanças, um baú com corda ritual no fundo.*

*Abrigo e arsenal — a aldeia não deixa o posto vazio.*


### Portão da aldeia (`inv-vila-portao`)

*Estacas abertas para o caminho do posto. A vila respira protegida por dentro.*


### Cabana norte (`inv-vila-cabana-nw`)

*Fumaça fina sobe do teto de palha. Famílias goblin dividem esteiras e panelas.*


### Cabana leste (`inv-vila-cabana-ne`)

*Redes de caça penduradas na varanda. Cheiro de couro e resina.*


### Cabana sul (`inv-vila-cabana-sw`)

*Goblins correteiam sob as palafitas. Um cesto de raízes tombeia.*


### Cabana do Chefe (`inv-vila-cabana-chefe`)

*Maior que as outras, reforçada com ossos e corda ritual.*

*A porta range — dá para entrar.*


### Fogueira central (`inv-vila-fogueira`)

*(pensamento):* Daqui a tribo se organiza…

*O coração da aldeia. Em volta, pedras enegrecidas e bancos de tronco.*


### Galpão de madeira (`inv-aldeia-madeira`)

*Ação de aldeia:* `painelTrabalho`

*Fora do portão: rack de machados e toros cortados. Lenhadores saem daqui pra floresta. A madeira só entra no estoque da aldeia quando o dia passa.*


### Fazenda de nabos — norte (`inv-aldeia-fazenda-norte`)

*Ação de aldeia:* `painelTrabalho`

*Canteiros de terra escura e nabos roxos — comida de goblin de verdade. Só cabe uma pessoa cuidando desta fazenda.*

### Fazenda de nabos — sul (`inv-aldeia-fazenda-sul`)

*Ação de aldeia:* `painelTrabalho`

*Mais nabos, mais folhas. Uma unidade por fazenda — duas no máximo na aldeia.*


### Quadro de missões (`inv-aldeia-missoes`)

*Ação de aldeia:* `painelMissoes`

*(pensamento):* Daqui posso mandar o grupo pra fora…

*Marcas de carvão na madeira: rotas, ameaças, pedidos da tribo.*


---

## Diálogos de exploração (clicar aliados)

Falas curtas aleatórias ao conversar com unidades na exploração/hub.

### Brekka

- Não fica parado me encarando. Tem chão pra cobrir.
- Se for pra falar, fala andando. Eu não sou poste.
- …Tô ouvindo. Só não espera um sermão fofo.
- Olho no mato. Boca fechada. É assim que a gente sobrevive.

### Brika

- Heh. Quer conversa ou quer erva? Eu tenho as duas.
- Se doer, me chama. Se for só solidão… também me chama.
- Brekka finge que não gosta quando você vem falar. Eu vi o olhar.
- Fala baixo. O mato tem ouvido demais.

### Chefe

- A aldeia respira enquanto você anda por aí. Não estrague isso.
- Humano. As cabanas estão em ordem. As mãos… ainda aprendendo a confiar.
- Se vier pedir conselho de guerra, traga notícias. Se vier só conversar… bem-vindo.
- Guarde força. O mundo fora da paliçada não perdoa moleza.

### Rikka

- Rikka pronta. Aponta o alvo — eu corto o caminho.
- Falar é bom. Lutar é melhor. Mas… pode falar.

### Sarni

- Sarni ouve. Se precisar de flanco, é só dizer.
- Pé leve, boca leve. O que você quer?

### Vexa

- Vexa aqui. Não enrola — manda.
- Conversa curta. Eu fico melhor em movimento.

### Korba

- Korba no posto. Quer bate-papo ou quer um clube na mão?
- Eu escuto. Depois a gente volta pro ritmo.

### Slime

- Blub?
- Bluuub…
- Blub blub!

### Slime Girl

- Hmm. Veio conversar comigo? Que ousado.
- Meus blobs estão quietos… por enquanto. Fala.

### Padrão (outros)

- …Sim?
- Estou ouvindo.
- Pode falar.
- Pronto quando você estiver.

---

## Estado atual da trama

- Após a paliçada, a **Chefe** fecha a lei do sétimo peito: voto de união — Chaves é visto como marido da Chefe e **chefe da aldeia**.
- O grupo inclui Brekka, Brika e as caçadoras; capturas de slime / Slime Girl são opcionais.
- A **Rainha Demônio** já é ameaça aberta: rivais marcadas atacaram; uma fugiu para avisar a chefe inimiga.
- O **Estágio 6** é o hub jogável: gerir aldeia, conversar, investigar, despachar missões e sair ao mapa-mundo.
- A guerra maior contra a Rainha ainda não começou de fato no conteúdo linear.

*Material linear de diálogo de capítulo: estágios 1–5. Hub e sistemas de aldeia: estágio 6.*
