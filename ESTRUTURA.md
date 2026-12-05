# Agente Publicidade — Estrutura do Aplicativo

> Documento de planejamento. Nada foi implementado ainda.

## 1. A ideia

**Você envia as fotos do produto e uma descrição. O aplicativo cuida de todo o resto.**

Ele funciona como uma agência de publicidade no piloto automático: analisa o produto, cria a estratégia, escreve os textos, monta as imagens e os vídeos e entrega um **pacote de anúncios pronto** para Facebook, Instagram e TikTok. Você só baixa e posta.

```
   VOCÊ                                O APLICATIVO (automático)                          VOCÊ
┌─────────────┐   ┌──────────┐  ┌───────────┐  ┌───────┐  ┌─────────┐  ┌─────────┐   ┌──────────────┐
│ Fotos do    │──►│ Analisa  │─►│ Estratégia│─►│ Textos│─►│ Imagens │─►│ Revisão │──►│ Pacote pronto│
│ produto +   │   │ produto  │  │ e ângulos │  │       │  │ e vídeos│  │ automát.│   │ baixar/postar│
│ descrição   │   └──────────┘  └───────────┘  └───────┘  └─────────┘  └─────────┘   └──────────────┘
└─────────────┘                                                                       (notificação
                                                                                        no celular)
```

### Decisões tomadas

| # | Decisão | Consequência |
|---|---|---|
| 1 | **Uso pessoal** (não é SaaS) | Um usuário, login simples, sem planos/cobrança. "Clientes" = marcas que você atende |
| 2 | **Nuvem: GitHub → Vercel + Supabase** (trocado em 2026-12-05; antes era o ZimaCube) | Sem manutenção de servidor; custo mensal fixo — ver seção 7 |
| 3 | **IAs com equilíbrio custo/qualidade** | Claude, fal.ai, ElevenLabs — ver seção 6 |
| 4 | **Acesso pelo celular fora de casa** | Endereço https da Vercel; tela feita primeiro para celular — ver seção 8 |
| 5 | **Envia fotos + descrição → app faz tudo** | Fluxo automático, sem etapas de aprovação no meio |
| 6 | **Entrega o pacote pronto** (não publica sozinho) | Você baixa ou compartilha direto do celular para o app da rede social |
| 7 | **Foco inicial: Facebook, Instagram e TikTok** | Panfletos e vídeo para TV entram em fases posteriores, usando o mesmo envio de produto |

## 2. O que você envia

Uma única tela, pensada para o celular:

| Campo | Obrigatório | Exemplo |
|---|---|---|
| **Fotos do produto** (1 ou mais, direto da câmera ou galeria) | Sim | Foto do tênis de frente, de lado, na mão |
| **Descrição** (texto livre ou áudio gravado, que o app transcreve) | Sim | "Tênis de corrida leve, solado que amortece, tamanhos 34 a 44" |
| **Marca** (escolhe uma já cadastrada) | Sim | Loja do João |
| Preço / oferta | Não | "De R$ 299 por R$ 199 até domingo" |
| Contato / chamada | Não | WhatsApp, link da loja, endereço |
| Observação | Não | "Público jovem, clima de academia" |

> A **marca** é cadastrada uma vez só (logo, cores, fontes, tom de voz, contato). Todo pacote usa essas informações automaticamente.

## 3. O que o app faz sozinho (linha de produção)

| Etapa | Agente | O que acontece |
|---|---|---|
| 1. **Análise** | Analista | Olha as fotos e lê a descrição: identifica o produto, benefícios, público provável, categoria. Avisa se uma foto estiver ruim (escura, borrada) |
| 2. **Tratamento das fotos** | Diretor de Arte | Remove o fundo, melhora luz e nitidez, aumenta a resolução |
| 3. **Estratégia** | Estrategista | Define o conceito e **3 ângulos de venda** (ex.: benefício, oferta, emoção/estilo de vida) |
| 4. **Textos** | Redator | Títulos, legendas, hashtags, chamadas e roteiros de vídeo — adaptados a cada rede |
| 5. **Imagens** | Diretor de Arte | Coloca o **produto real** em cenários gerados por IA e monta as peças nos templates da marca (logo, preço, chamada) |
| 6. **Vídeos** | Produtor de Vídeo | Anima as fotos reais, cria cenas, legendas na tela, locução e trilha; monta o vídeo final |
| 7. **Revisão** | Revisor | Confere ortografia, fidelidade ao produto, identidade da marca, tamanhos e regras de anúncio das plataformas. **Refaz sozinho** o que não passar |
| 8. **Entrega** | — | Organiza o pacote e manda notificação no celular |

### Regra de ouro: o produto nunca é inventado

A IA cria **o cenário, a luz e o movimento** — mas o produto que aparece é sempre o da **sua foto**. Assim o anúncio não mostra algo diferente do que o cliente vai receber. Texto, preço e logo são colocados pelos templates (nunca desenhados pela IA), então saem sempre corretos e nítidos.

## 4. O pacote entregue

Padrão por produto (quantidades configuráveis):

| Rede | Peça | Formato | Quantidade |
|---|---|---|---|
| Instagram / Facebook | Post no feed | 4:5 (1080×1350) | 3 (um por ângulo de venda) |
| Instagram / Facebook | Stories | 9:16 (1080×1920) | 3 |
| Instagram / Facebook | Carrossel | 4:5, 5 cartões | 1 |
| Instagram Reels / TikTok / Facebook Reels | Vídeo vertical 15–30 s | 9:16 | 2 (um com locução, outro só com texto e música) |
| Todas | Legenda + hashtags | Texto por rede | 1 por peça |
| Todas | Sugestão de dia/horário para postar | Texto | 1 |

**Na tela do pacote (celular):**
- Galeria com todas as peças
- **Compartilhar direto** de cada peça para o app do Instagram, TikTok ou Facebook (pelo menu de compartilhar do celular), com a legenda já copiada
- Baixar tudo (ZIP) ou peça por peça
- **Refazer** uma peça com um comentário ("mais alegre", "fundo de praia", "destaca o preço") ou refazer o pacote inteiro

## 5. Módulos do aplicativo

| Módulo | Função |
|---|---|
| **Marcas** | Cadastro único: logo, cores, fontes, tom de voz, contato, o que evitar |
| **Novo produto** | A tela de envio (fotos + descrição) |
| **Produção** | Acompanha o andamento do pacote (etapa atual, tempo estimado) |
| **Pacotes** | Histórico de todos os pacotes por marca e produto, com as peças finais |
| **Biblioteca** | Fotos originais, fotos tratadas, cenários e vídeos, para reaproveitar |
| **Gastos** | Custo de cada pacote, total do mês e limite mensal |
| **Configurações** | Quantidades do pacote padrão, chaves das IAs, preferências |

## 6. Motores de geração (IAs)

Critério escolhido: **equilíbrio entre custo e qualidade**.

| Tipo | Uso | Provedor | Por quê |
|---|---|---|---|
| **Texto e visão** | Analisar as fotos, estratégia, textos, roteiros, revisão | **Claude (API Anthropic)** — Haiku nas tarefas simples, Sonnet na criação e estratégia | Ótimo português; entende imagens (usado na análise e na revisão) |
| **Imagem** | Remover fundo, melhorar foto, gerar cenários com o produto | **fal.ai** (vários modelos numa só conta) | Troca de modelo sem mudar o código |
| **Vídeo** | Animar as fotos do produto (imagem → vídeo), cenas | **fal.ai** | Mesma conta e integração |
| **Voz** | Locução | **ElevenLabs** | Melhor locução em português do Brasil a custo acessível |
| **Transcrição** | Descrição enviada por áudio | Serviço de transcrição via API (a definir) | — |
| **Música** | Trilhas | **Banco de trilhas livres de direitos** | Custo zero, sem risco de direitos autorais |
| **Montagem** | Juntar foto + texto + logo; montar vídeo | Templates renderizados na Vercel → imagem; vídeo: serviço de render a decidir na Fase 3 | Imagem sem custo extra; vídeo cobrado por render ou feito no ZimaCube |

> Os modelos exatos ficam numa configuração, não fixos no código, para trocar quando surgir um melhor ou mais barato. Preços conferidos na implementação.

### Controle de custo (automático)

1. **Rascunho barato**: gera várias opções com modelos baratos
2. **Revisor escolhe**: o próprio app escolhe as melhores opções
3. **Final caprichado**: só as escolhidas são geradas no modelo premium e em resolução cheia
4. **Antes de começar**, mostra o custo estimado do pacote; registra o custo real; respeita o **limite mensal** que você definir

## 7. Arquitetura técnica (nuvem)

Decidido em 2026-12-05: **GitHub → Vercel + Supabase** (substitui o plano de rodar no ZimaCube).

```
 GitHub (código)  ──push──►  Vercel (app + linha de produção)
                                   │
                    ┌──────────────┼───────────────────┐
                    ▼              ▼                   ▼
             Supabase Postgres  Supabase Storage   Supabase Auth
             (dados + fila)     (fotos, vídeos)    (login)
                                   ▲
                    IAs na nuvem: Claude · fal.ai · ElevenLabs
```

| Peça | Serviço | Detalhe |
|---|---|---|
| Código | **GitHub** (repositório privado) | Cada push publica uma nova versão automaticamente |
| App e servidor | **Vercel** (Next.js) | Endereço https, funciona em qualquer lugar |
| Banco de dados | **Supabase Postgres** (projeto "Agente Publicidade", Tóquio) | Acessado só pelo servidor, via Drizzle; RLS ligado sem políticas bloqueia acesso público |
| Arquivos | **Supabase Storage** | Fotos originais, imagens e vídeos gerados |
| Login | **Supabase Auth** | Um usuário (você) |
| Linha de produção | Funções da Vercel em etapas (fila no Postgres) | Cada etapa é curta: as IAs trabalham na nuvem delas e avisam quando terminam |
| Montagem de imagens | Templates renderizados na Vercel | Sem servidor próprio |
| Montagem de vídeos | **A decidir na Fase 3**: serviço na nuvem (Creatomate/Shotstack/Remotion Lambda) ou ZimaCube como "montador" | A Vercel não serve para render longo de vídeo |

**Custos fixos estimados**: Supabase US$ 10/mês (projeto) · Vercel Pro ~US$ 20/mês se for uso comercial · mais o consumo das IAs.

**Tempo estimado de um pacote completo**: ordem de 10 a 30 minutos (os vídeos são a parte mais demorada). Por isso a notificação no celular.

## 8. Acesso pelo celular

- **Endereço https da Vercel**: abre de qualquer lugar, sem VPN
- **PWA**: ícone na tela inicial, sem loja de apps (exige https — a Vercel já fornece)
- **Notificações**: aviso quando o pacote fica pronto
- **Login obrigatório** (Supabase Auth, sessão longa no celular)

## 9. Estrutura de pastas

```
Agente_Publicidade/
├── apps/
│   └── web/                 # interface (Next.js, PWA) + backend + etapas da produção
├── packages/
│   ├── db/                  # schema Postgres (Drizzle) + migrações
│   ├── pipeline/            # orquestra as etapas: análise → ... → entrega
│   ├── agents/              # Analista, Estrategista, Redator, Diretor de Arte, Produtor, Revisor
│   ├── generators/          # conectores: Claude, fal.ai, ElevenLabs, transcrição
│   ├── renderers/
│   │   ├── social/          # templates feed, stories, carrossel
│   │   ├── video/           # templates Reels/TikTok
│   │   ├── print/           # (fase futura) panfletos
│   │   └── tv/              # (fase futura) vídeo para TV
│   ├── specs/               # tamanhos e regras de cada rede
│   └── shared/              # tipos e utilitários
└── ESTRUTURA.md
```

## 10. Modelo de dados

- **Marca** → logo, cores, fontes, tom de voz, contato
- **Produto** → pertence a uma Marca; fotos originais + descrição + oferta
- **Pacote** → uma produção completa de um Produto; status, etapa atual, custo
- **Peça** → pertence a um Pacote; rede, formato, arquivo, legenda, versão
- **Ativo** → qualquer arquivo (foto original, foto tratada, cenário, vídeo, áudio)
- **Tarefa** → cada chamada de IA ou montagem na fila, com status e custo

## 11. Fases de desenvolvimento

| Fase | Entrega | Você já consegue... |
|---|---|---|
| **1 — Base** | Marcas, tela de envio, análise das fotos, estratégia e todos os textos | Enviar um produto e receber legendas, hashtags e roteiros prontos |
| **2 — Imagens** | Tratamento das fotos, cenários, posts, stories e carrossel | Receber o pacote de imagens pronto para postar |
| **3 — Vídeos** | Reels/TikTok com animação, legendas, locução e trilha | Receber o pacote completo das redes sociais |
| **4 — Panfletos** | PDF pronto para gráfica a partir do mesmo produto | Mandar imprimir |
| **5 — TV** | Roteiro, locução e vídeo 16:9 no padrão das emissoras | Entregar comercial para TV |
| **6 — Extras** (opcional) | Publicação automática nas redes, métricas | Postar e acompanhar resultados pelo app |

## 12. Plano da Fase 1 (passo a passo)

Objetivo: enviar um produto pelo celular e receber estratégia, legendas, hashtags e roteiros prontos.

| Passo | O que é feito | Como testar |
|---|---|---|
| **0. Preparação** ✅ | Projeto Next.js + TypeScript, banco Supabase Postgres, git, GitHub, Vercel, arquivo de configuração | App abre no endereço da Vercel |
| **1. Login** ✅ | Supabase Auth, um usuário, sessão longa | Entrar pelo celular |
| **2. Marcas** ✅ | Cadastro: nome, logo, cores, fontes, tom de voz, contato | Cadastrar a primeira marca |
| **3. Envio do produto** ✅ | Tela de fotos (câmera/galeria) + descrição + oferta + contato | Enviar um produto real |
| **4. Linha de produção** | Etapas em segundo plano na Vercel + fila no Postgres + tela de andamento | Ver as etapas avançando |
| **5. Agentes de texto** | Analista (lê as fotos) → Estrategista (3 ângulos) → Redator (textos por rede) → Revisor | Conferir a qualidade dos textos |
| **6. Tela do pacote** | Textos organizados por rede, botão "copiar", refazer com comentário, custo do pacote | Copiar uma legenda e colar no Instagram |
| **7. App no celular** | PWA instalável, notificações de pacote pronto | Usar fora de casa |

**Você precisa providenciar:** uma chave da API da Anthropic (console.anthropic.com), com crédito. As chaves do fal.ai e ElevenLabs só entram nas Fases 2 e 3.
