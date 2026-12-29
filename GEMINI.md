# GEMINI.md — Documentação Viva e Memória do Projeto **Totem Festou**

> **Versão atual do sistema:** `v1.6.1`  
> **Última atualização:** `2026-12-29`  
> **Arquivo raiz de governança:** `GEMINI.md`

Este arquivo é a **fonte única da verdade** do projeto **Totem Festou**. Toda IA (Gemini, Antigravity ou outro agente) que abrir este repositório **deve ler este arquivo antes de alterar qualquer código** e **deve atualizá-lo ao final de cada tarefa**.

---

## 1. Regras Obrigatórias para a Próxima IA

### 1.1 Antes de codificar
1. Leia este `GEMINI.md` inteiro para entender a arquitetura, as bibliotecas já instaladas, o schema PostgreSQL e o histórico de versões.
2. **Invariantes que NUNCA podem ser quebrados:**
   - **Banco real em PostgreSQL:** proibido usar arrays mocados estáticos no front-end e proibido usar `localStorage` para dados, filtros ou autenticação.
   - **Layout 70/30 do totem (`/`):** 70% esquerda (vitrine visual) e 30% direita (data, busca, categorias dinâmicas, filtro A–Z fixo e Limpar Filtros). A rota `/` é estritamente para o cliente — **sem botão/cadeado visível para o painel admin** (o acesso administrativo ocorre apenas pelas rotas diretas `/login` e `/admin`).
   - **Áreas de toque generosas:** todo elemento interativo deve manter `min-h-[48px]` (48px ou mais).
   - **Ordenação intercalada sem duplicatas:** 1º `rent_rank = 1`, 2º `trend_rank = 1`, 3º `rent_rank = 2`, 4º `trend_rank = 2`, etc. (em `server/src/services/rankInterleave.ts`).
   - **Bloqueio visual de indisponibilidade:** item com `is_reserved = true` **NÃO some** da vitrine; permanece em escala de cinza, com faixa `INDISPONÍVEL NESTA DATA` e botão `disabled`.
   - **Sessão administrativa segura:** JWT em cookie `httpOnly` com expiração máxima de **6 horas** + expulsão por inatividade após **1 hora sem atualizações reais** (`admins.last_activity_at`). Leituras `GET /api/auth/me` **NÃO** podem resetar `last_activity_at`.
   - **Service Worker (`client/public/sw.js`):** **NUNCA** colocar rotas `/api/*` em cache.
   - **Datas sem fuso horário:** manter o parser OID `1082` no `pg` (`server/src/db/pool.ts`) e a função local `getLocalDateString()` no front-end (evitar `new Date().toISOString().slice(0, 10)`).
   - **PowerShell no Windows:** sempre executar `npm.cmd` (nunca `npm` puro, pois `npm.ps1` é bloqueado por ExecutionPolicy nesta máquina).
   - **Não sobrescrever `.env` do usuário** sem solicitação explícita.

### 1.2 Passo a passo obrigatório ao finalizar QUALQUER atualização
Toda vez que você criar, editar, remover ou corrigir algo no projeto, siga esta sequência antes de responder ao usuário:

1. **Identifique o incremento de versão (SemVer `MAJOR.MINOR.PATCH`):**
   - `PATCH` (`1.2.1` → `1.2.2`): correção de bug, ajuste de texto, documentação ou refatoração interna sem mudança de funcionalidade.
   - `MINOR` (`1.2.1` → `1.3.0`): nova funcionalidade, nova rota, nova tela, nova biblioteca ou nova coluna/índice retrocompatível no banco.
   - `MAJOR` (`1.2.1` → `2.0.0`): mudança que quebra contrato de API, remove recurso, troca arquitetura principal ou altera schema de forma incompatível.
2. **Atualize o cabeçalho** no topo deste arquivo (`Versão atual do sistema` e `Última atualização`).
3. **Atualize as seções técnicas afetadas** dentro deste `GEMINI.md`:
   - Adicionou/atualizou/removeu biblioteca? Atualize a **Seção 3 (Stack e Bibliotecas)**.
   - Criou/renomeou/removeu arquivo? Atualize a **Seção 4 (Estrutura de Arquivos)**.
   - Alterou tabela, coluna, índice ou seed? Atualize a **Seção 5 (Banco de Dados PostgreSQL)**.
   - Mudou regra de negócio, UX, PWA ou autenticação? Atualize a **Seção 6 (Regras de Negócio, Segurança e UX)**.
   - Criou/alterou/removeu endpoint? Atualize a **Seção 7 (Mapa da API REST)**.
   - Alterou variável `.env` ou comando? Atualize a **Seção 8 (Configuração e Comandos)**.
4. **Adicione um novo registro no topo da Seção 9 (Histórico de Versões / Changelog)** usando **exatamente** o template abaixo:

```markdown
### vX.Y.Z — AAAA-MM-DD
- **Tipo:** `feat` | `fix` | `refactor` | `chore` | `docs` | `security`
- **Resumo:** Uma frase clara explicando o que mudou e por quê.
- **Alterações realizadas:**
  - Item objetivo 1
  - Item objetivo 2
- **Arquivos afetados:** `caminho/do/arquivo1.ts`, `caminho/do/arquivo2.tsx`
- **Impacto em Banco / .env / Bibliotecas:** `Nenhum` (ou descreva migração SQL, nova env var ou pacote instalado)
- **Validação executada:** ex.: `db:setup` OK, `npm.cmd --prefix server test` (X/X passando), `build` server/client OK, smoke check HTTP OK.
```

5. **Valide antes de encerrar** rodando os comandos aplicáveis (`db:setup` se mudou SQL, `npm.cmd --prefix server test`, `npm.cmd --prefix server run build` e `npm.cmd --prefix client run build`). **Nunca** registre no changelog algo que não foi realmente testado/verificado.

---

## 2. Visão e Ideia do Projeto

O **Totem Festou** é um aplicativo web progressivo (**PWA**), responsivo e otimizado para **telas touch** (no estilo dos totens de autoatendimento do McDonald's/KFC), desenvolvido para uma **loja de artigos de festa, decoração e personalização**.

### Objetivo principal
Permitir que o próprio cliente, em um totem/tablet na loja ou no celular na rede Wi-Fi:
1. Escolha a **Data do Evento** desejada.
2. Navegue por uma vitrine visual rica (70% da tela) ordenada de forma inteligente entre os **mais alugados** e as **maiores tendências**.
3. Filtre em tempo real via **busca instantânea (`ILIKE '%termo%'`)**, **categorias dinâmicas vindas do banco** ou **grade alfabética A–Z fixa**.
4. Visualize imediatamente quais decorações já estão **reservadas/indisponíveis naquela data** (cinza, bloqueadas, com faixa explícita).
5. Selecione uma decoração disponível, leia os detalhes completos e **confirme a reserva** gravando direto no PostgreSQL (atualizando o bloqueio visual na hora).

### Área Administrativa (`/login` → `/admin`)
A equipe da loja gerencia o catálogo real diretamente no PostgreSQL:
- Cadastro, edição, ativação/desativação e exclusão de **Decorações** (incluindo `rent_rank` e `trend_rank`).
- Criação, edição de nome e exclusão de **Categorias** (atualizam os filtros do totem dinamicamente).
- Visualização, inclusão manual (bloqueio de data) e exclusão (liberação de data) de **Reservas/Agenda**.

---

## 3. Stack Tecnológica e Bibliotecas Exatas

### 3.1 Runtime e Infraestrutura
- **Node.js:** `v24.18.0`
- **npm:** `12.0.1` *(usar `npm.cmd` no PowerShell Windows)*
- **Docker:** `29.9.2`
- **Banco de Dados:** **PostgreSQL 16** (`postgres:16-alpine`), container `totem-festou-db`, porta exposta **`5433:5432`**, volume `totemfestou_totem_festou_pgdata`.

### 3.2 Back-end (`server/package.json`)
| Biblioteca | Versão | Papel no projeto |
| --- | --- | --- |
| `express` | `^4.21.2` | Servidor HTTP e roteamento REST (`/api/*`) |
| `pg` | `^8.13.1` | Driver oficial PostgreSQL (`Pool`, queries parametrizadas, parsers de tipo) |
| `zod` | `^3.24.1` | Validação de entrada nas fronteiras (queries, bodies, URLs de imagem, datas) |
| `bcryptjs` | `^2.4.3` | Hash e comparação segura de senhas dos administradores (custo 12) |
| `jsonwebtoken` | `^9.0.2` | Emissão e verificação de JWT de 6 horas |
| `cookie-parser` | `^1.4.7` | Leitura do cookie `httpOnly` `festou_admin_token` |
| `cors` | `^2.8.5` | Liberação controlada de origens com `credentials: true` |
| `helmet` | `^8.0.0` | Cabeçalhos HTTP de segurança (`crossOriginResourcePolicy: cross-origin`) |
| `express-rate-limit` | `^7.5.0` | Rate limiting nas rotas `POST /api/auth/login` (20 / 15 min) e `POST /api/reservations` (30 / 15 min) |
| `sharp` | `^0.35.6` | Processamento de imagens e gravação (carimbo) do selo `COD <código>` nos pixels |
| `dotenv` | `^16.4.7` | Carregamento de variáveis do `.env` na raiz |

**DevDependencies do Back-end:**
- `typescript` (`^5.7.2`), `tsx` (`^4.19.2`), `vitest` (`^2.1.8`), `supertest` (`^7.0.0`), `@types/bcryptjs`, `@types/cookie-parser`, `@types/cors`, `@types/express` (`^5.0.0`), `@types/jsonwebtoken`, `@types/node`, `@types/pg`, `@types/supertest`.

### 3.3 Front-end (`client/package.json`)
| Biblioteca | Versão | Papel no projeto |
| --- | --- | --- |
| `react` | `^19.0.0` | Biblioteca de UI baseada em componentes |
| `react-dom` | `^19.0.0` | Renderização DOM React 19 |
| `react-router-dom` | `^7.18.8` | Roteamento SPA (`/`, `/login`, `/admin`, fallback `*` → `/`) |
| `lucide-react` | `^0.469.0` | Ícones SVG limpos e consistentes |

**DevDependencies do Front-end:**
- `vite` (`^6.0.7`), `@vitejs/plugin-react` (`^4.3.4`), `tailwindcss` (`^4.0.0`), `@tailwindcss/vite` (`^4.0.0`), `typescript` (`^5.7.2`), `@types/react` (`^19.0.0`), `@types/react-dom` (`^19.0.0`).

### 3.4 Fontes Externas
- Google Fonts: **Plus Jakarta Sans** (`400;500;600;700;800`) carregada em `client/index.html`.

---

## 4. Estrutura Completa de Arquivos

```text
totem festou/
├── .env                                 # Variáveis locais (NÃO versionar / NÃO sobrescrever sem pedido)
├── .env.example                         # Modelo documentado (campos DB_* separados + DATABASE_URL opcional)
├── .gitignore
├── docker-compose.yml                   # Container PostgreSQL 16 (totem-festou-db, porta 5433:5432)
├── package.json                         # Scripts utilitários da raiz (dev, build, db:setup, db:up, test)
├── README.md                            # Guia rápido de instalação e uso
├── GEMINI.md                            # Este arquivo (documentação viva + changelog)
├── scripts/
│   └── dev.mjs                          # Sobe server e client simultaneamente
├── database/
│   └── schema_and_seed.sql              # DDL idempotente + índices + migrações + seed inicial
├── n8n/
│   ├── workflow-atendimento-whatsapp.json # Fluxo principal WhatsApp (Evolution API webhook)
│   └── workflow-inatividade-whatsapp.json # Fluxo agendado de inatividade (10 + 5 min)
├── server/
│   ├── package.json
│   ├── tsconfig.json
│   └── src/
│       ├── index.ts                     # Bootstrap HTTP + graceful shutdown
│       ├── app.ts                       # Configuração Express (helmet, cors, cookies, /api/uploads, rotas, errorHandler)
│       ├── api.test.ts                  # Testes de integração (PostgreSQL real, auth 6h/1h, CRUD)
│       ├── config/
│       │   └── env.ts                   # Resolve DATABASE_URL ou DB_*, JWT_TTL_SECONDS=6h, ADMIN_IDLE_TIMEOUT_MS=1h
│       ├── db/
│       │   ├── pool.ts                  # Pool pg + parsers DATE (1082) e NUMERIC (1700)
│       │   └── setup.ts                 # Executa database/schema_and_seed.sql
│       ├── middleware/
│       │   ├── auth.ts                  # requireAdmin (JWT 6h + idle 1h + refresh só em mutações)
│       │   └── errorHandler.ts          # Formato padrão { error: { code, message, details? } } + erros PG
│       ├── routes/
│       │   ├── public.ts                # /api/health, /api/categories, /api/decorations, /api/reservations
│       │   ├── auth.ts                  # /api/auth/login, /api/auth/logout, /api/auth/me
│       │   └── admin.ts                 # CRUD /api/admin/{decorations,categories,reservations}
│       ├── schemas/
│       │   └── validation.ts            # Schemas Zod (datas, URLs seguras, filtros, CRUD)
│       └── services/
│           ├── rankInterleave.ts        # Ordenação intercalada rent_rank × trend_rank
│           ├── rankInterleave.test.ts   # Testes unitários da ordenação intercalada
│           ├── imageStamp.ts            # Carimbo server-side de "COD <código>" via sharp
│           └── imageStamp.test.ts       # Testes unitários de carimbo e segurança de caminhos
│   └── uploads/
│       ├── originals/                   # Imagens originais limpas enviadas pelo admin
│       └── stamped/                     # Imagens finais com selo COD gravado nos pixels (Totem + n8n/WhatsApp)
└── client/
    ├── index.html                       # Metadados PWA, manifest, theme-color e Google Font
    ├── package.json
    ├── tsconfig.json
    ├── vite.config.ts                   # Proxy /api -> http://localhost:3001
    ├── public/
    │   ├── manifest.webmanifest         # Manifest PWA standalone/landscape
    │   ├── sw.js                        # Service Worker (cache assets, /api/* network-only)
    │   ├── icons/
    │   │   ├── icon-192.png             # Ícone PWA 192x192
    │   │   └── icon-512.png             # Ícone PWA 512x512
    │   └── images/themes/               # 10 fotos reais geradas dos temas (.jpg)
    └── src/
        ├── main.tsx                     # Registra /sw.js e envolve App em BrowserRouter
        ├── index.css                    # Tailwind v4 + tokens de cor do design system
        ├── App.tsx                      # Rotas: /, /login, /admin e fallback * -> /
        ├── types.ts                     # Tipos TypeScript compartilhados
        ├── lib/
        │   ├── api.ts                   # Cliente HTTP tipado (credentials: 'include') + ApiError
        │   └── format.ts                # getLocalDateString, formatDateBR, formatCurrencyBRL
        ├── pages/
        │   ├── KioskPage.tsx            # Rota / (Totem 70/30 PWA + botão Instalar App)
        │   ├── LoginPage.tsx            # Rota /login (Login admin + avisos ?reason=idle|expired)
        │   └── AdminPage.tsx            # Rota /admin (Guarda de sessão + expulsão automática)
        └── components/
            ├── DecorationCard.tsx       # Card touch (disponível ou cinza bloqueado)
            ├── FilterSidebar.tsx        # Coluna lateral 30% (data, busca, categorias, A–Z e Limpar Filtros)
            ├── ReservationModal.tsx     # Modal de detalhes + confirmação de reserva
            └── admin/
                ├── AdminPanel.tsx       # Shell do painel admin (abas + contador Inatividade/JWT + toast)
                ├── ConfirmDialog.tsx    # Diálogo de confirmação touch-friendly (substitui window.confirm)
                ├── DecorationsManager.tsx
                ├── CategoriesManager.tsx
                └── ReservationsManager.tsx
```

---

## 5. Banco de Dados PostgreSQL

Script oficial e idempotente: `database/schema_and_seed.sql`.

### 5.1 Tabelas
1. **`admins`**
   - `id SERIAL PRIMARY KEY`
   - `name VARCHAR(120) NOT NULL`
   - `email VARCHAR(180) UNIQUE NOT NULL`
   - `password_hash TEXT NOT NULL`
   - `last_activity_at TIMESTAMPTZ` *(migração idempotente incluída via `ALTER TABLE ... ADD COLUMN IF NOT EXISTS`)*
   - `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`
2. **`categories`**
   - `id SERIAL PRIMARY KEY`
   - `name VARCHAR(100) UNIQUE NOT NULL`
   - `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`
3. **`decorations`**
   - `id SERIAL PRIMARY KEY`
   - `code VARCHAR(40)` *(código único case-insensitive; gerado sequencialmente a partir de `01` ou personalizado)*
   - `name VARCHAR(150) NOT NULL`
   - `description TEXT NOT NULL DEFAULT ''`
   - `price NUMERIC(10, 2) NOT NULL CHECK (price >= 0)`
   - `image_url TEXT NOT NULL` *(aponta para a imagem final carimbada com `COD <código>` em `/api/uploads/stamped/`)*
   - `original_image_url TEXT` *(preserva o caminho da imagem original limpa para recarimbar ao alterar o código)*
   - `category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL`
   - `rent_rank INTEGER CHECK (rent_rank IS NULL OR rent_rank > 0)`
   - `trend_rank INTEGER CHECK (trend_rank IS NULL OR trend_rank > 0)`
   - `is_active BOOLEAN NOT NULL DEFAULT TRUE`
   - `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`
4. **`reservations`**
   - `id SERIAL PRIMARY KEY`
   - `decoration_id INTEGER NOT NULL REFERENCES decorations(id) ON DELETE CASCADE`
   - `event_date DATE NOT NULL`
   - `customer_name VARCHAR(150) NOT NULL`
   - `source VARCHAR(20) NOT NULL DEFAULT 'totem' CHECK (source IN ('totem', 'whatsapp', 'admin'))`
   - `customer_phone VARCHAR(30)`
   - `status VARCHAR(20) NOT NULL DEFAULT 'confirmed' CHECK (status IN ('pending', 'confirmed', 'cancelled'))`
   - `payment_status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (payment_status IN ('pending', 'partial', 'paid', 'refunded'))`
   - `payment_method VARCHAR(30)`
   - `payment_amount NUMERIC(10, 2) CHECK (payment_amount IS NULL OR payment_amount >= 0)`
   - `notes TEXT`
   - `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`
   - Constraint: **`CONSTRAINT uq_reservations_decoration_date UNIQUE (decoration_id, event_date)`**
5. **`whatsapp_sessions`**
   - `phone VARCHAR(30) PRIMARY KEY`
   - `instance_name VARCHAR(100)`
   - `current_step VARCHAR(40) NOT NULL DEFAULT 'MENU_INICIAL'`
   - `event_date DATE`
   - `selected_codes TEXT[]`
   - `customer_name VARCHAR(150)`
   - `payment_method VARCHAR(30)`
   - `last_interaction_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`
   - `status VARCHAR(30) NOT NULL DEFAULT 'ATIVO' CHECK (status IN ('ATIVO', 'HUMANO', 'AGUARDANDO_INATIVIDADE', 'ENCERRADO'))`
   - `closed_at TIMESTAMPTZ`

### 5.2 Índices obrigatórios
- `idx_decorations_name_lower` em `decorations (LOWER(name))`
- `idx_decorations_code_unique` (`UNIQUE`) em `decorations (LOWER(code)) WHERE code IS NOT NULL`
- `idx_decorations_category_id` em `decorations (category_id)`
- `idx_reservations_event_date` em `reservations (event_date)`
- `idx_reservations_source` em `reservations (source)`
- `idx_reservations_status` em `reservations (status)`
- `idx_whatsapp_sessions_inactivity` (parcial) em `whatsapp_sessions (status, last_interaction_at) WHERE status IN ('ATIVO', 'AGUARDANDO_INATIVIDADE')`

### 5.3 Seed inicial
- **Administrador padrão:** `Administrador Festou` (`admin@festou.com.br` / senha `admin123`, hash `bcryptjs` custo 12).
- **6 Categorias:** `Heróis`, `Princesas`, `Chá de Bebê`, `Safari & Natureza`, `Infantil Clássico`, `Adulto & Elegante`.
- **10 Decorações** (com fotos locais em `/images/themes/*.jpg`):
  1. `Homem-Aranha` (`rent_rank=1`, `trend_rank=3`)
  2. `Princesas Disney` (`rent_rank=2`, `trend_rank=2`)
  3. `Chá de Bebê Ursinho` (`rent_rank=3`, `trend_rank=1`)
  4. `Vingadores Épico` (`rent_rank=4`, `trend_rank=5`)
  5. `Frozen Reino de Gelo` (`rent_rank=5`, `trend_rank=4`)
  6. `Safari Aventura` (`rent_rank=6`, `trend_rank=6`)
  7. `Jardim Encantado` (`rent_rank=7`, `trend_rank=8`)
  8. `Neon Balada Glow` (`rent_rank=8`, `trend_rank=7`)
  9. `Dinossauros Jurassic` (`rent_rank=9`, `trend_rank=10`)
  10. `Astronauta & Galáxia` (`rent_rank=10`, `trend_rank=9`)
- **7 Reservas de teste** relativas a `CURRENT_DATE` (`+0`, `+1`, `+3`, `+7` dias).

### 5.4 Parsers do `pg` (`server/src/db/pool.ts`)
- OID `1082` (`DATE`) → retorna string exata `'YYYY-MM-DD'` (evita bug de fuso horário UTC vs BRT).
- OID `1700` (`NUMERIC`) → retorna `number` em JS para `price`.

---

## 6. Regras de Negócio, Segurança e UX

### 6.1 Ordenação Intercalada (`server/src/services/rankInterleave.ts`)
- `rentQueue`: itens com `rent_rank != null`, ordenados por `rent_rank ASC, id ASC`.
- `trendQueue`: itens com `trend_rank != null`, ordenados por `trend_rank ASC, id ASC`.
- Alterna pegando 1 item não visto da fila de aluguel e 1 da fila de tendência, usando `Set<number>` para **garantir zero duplicatas**.
- Itens sem nenhum ranking vão ao final em ordem alfabética (`pt-BR`).
- Resultado inicial esperado com o seed: `Homem-Aranha` → `Chá de Bebê Ursinho` → `Princesas Disney` → `Frozen Reino de Gelo` → ...

### 6.2 Busca, Filtros e Disponibilidade
- Busca instantânea com debounce leve de `80ms` + `AbortController` → pesquisa tanto por nome (`d.name`) quanto por código (`d.code` / `COD <código>`) com `ILIKE` e escape de curingas (`\`, `%`, `_`).
- Código do tema (`decorations.code`): inicia sequencialmente em `01`, `02`, `03`... (com pré-preenchimento automático no painel admin e permissão para código personalizado como `250102`), exibido no canto inferior esquerdo da foto do card (`COD <código>`).
- Upload de imagem no painel admin via arquivo (`PNG`, `JPG` ou `WebP` até `5 MB` com validação de magic bytes), salvo originalmente em `server/uploads/originals/` e referenciado em `decorations.original_image_url`.
- **Carimbo nos pixels (`imageStamp.ts` + `sharp`):** ao criar ou atualizar decoração com `code` (ou ao rodar `db:setup`), o servidor normaliza **todas as imagens** para exatamente **`1280 × 800` (`16:10`)** (`fit: 'cover'`, `position: 'centre'`, EXIF `.rotate()`), grava o selo **`COD <código>`** com dimensões e margem idênticas (`fontSize: 42px`, `badgeH: 76px`, `left: 32px`, `bottom: 28px`) no canto inferior esquerdo e salva em `server/uploads/stamped/cod-<código>-...` (`decorations.image_url`). Todos os containers de imagem no front-end usam `aspect-[16/10]` para evitar qualquer corte desigual. Alterar o código sempre recarimba a partir de `original_image_url` (sem duplicar carimbo) e remove o arquivo carimbado antigo; falhas de `INSERT`/`UPDATE` ou `DELETE` também limpam o arquivo carimbado.
- Assim, tanto o **Totem** quanto o **n8n / WhatsApp** (consumindo `GET /api/decorations` ou direto no PostgreSQL + `/api/uploads/stamped/...`) já recebem a imagem pronta com o código gravado.
- Nos componentes do front-end (`DecorationCard.tsx` e `ReservationModal.tsx`), o selo CSS só aparece como fallback quando `image_url` não está em `/api/uploads/stamped/`; no modal de reserva, os selos de categoria/ranking ficam no topo para nunca cobrir o carimbo `COD`.
- Filtro A–Z fixo (`A`..`Z`) → `d.name ILIKE 'X%'`.
- Categorias carregadas dinamicamente de `GET /api/categories`.
- Barra de **filtros ativos** removíveis em um toque (`min-h-[48px]`) exibida acima da vitrine quando há busca, categoria ou letra selecionada.
- Data do evento (default local `getLocalDateString(0)`, `min={todayStr}` no input do totem) com atalhos **Hoje**, **Amanhã**, **+7 dias**.
- `POST /api/reservations` bloqueia datas anteriores a hoje (`422 PAST_DATE_NOT_ALLOWED`) e possui rate limit (`30 req / 15 min`).
- Disponibilidade retornada por `EXISTS (SELECT 1 FROM reservations r WHERE r.decoration_id = d.id AND r.event_date = $1::date) AS is_reserved`.
- Card indisponível permanece visível em `grayscale`, com faixa `INDISPONÍVEL NESTA DATA` e `disabled`.
- Tela de confirmação exibe o **Código da Reserva (`#ID`)** para apresentação no balcão da loja.
- No painel administrativo (`/admin`), exclusões usam `ConfirmDialog` touch-friendly (sem `window.confirm`), erros `401` em qualquer aba redirecionam imediatamente para `/login`, e há busca/filtros em Decorações e Reservas (incluindo busca por `#ID`).

### 6.3 Autenticação, Expiração JWT (6h) e Inatividade (1h)
- Cookie `festou_admin_token` (`httpOnly: true`, `sameSite: 'lax'`, `secure: NODE_ENV === 'production'`, `maxAge: 6h`).
- `POST /api/auth/login` grava `admins.last_activity_at = NOW()` e emite JWT com `expiresIn: 21600` (6h).
- `requireAdmin` verifica:
  1. Presença e assinatura do JWT → expirado retorna `401` com `code: 'SESSION_EXPIRED'` e limpa cookie.
  2. Existência do admin no banco.
  3. Diferença `Date.now() - last_activity_at > 3600000` (1h) → retorna `401` com `code: 'SESSION_IDLE_TIMEOUT'` e limpa cookie.
  4. **Renovação seletiva:** apenas requisições de mutação (`POST`, `PUT`, `PATCH`, `DELETE`) atualizam `last_activity_at = NOW()`. Consultas `GET` (incluindo o polling de `/api/auth/me`) **NÃO** renovam o prazo.
- Front-end (`/admin` em `AdminPage.tsx`):
  - Valida sessão ao montar, a cada `30s` e via `setTimeout` exato no menor prazo entre `expiresAt` (6h) e `idleExpiresAt` (1h).
  - Exibe pílula de tempo restante no cabeçalho (`Inatividade: XX min • JWT: Xh XXm`).
  - Qualquer `401` redireciona imediatamente para `/login?reason=idle|expired|unauthenticated`.

### 6.4 PWA (`/` Instalável)
- Manifest: `client/public/manifest.webmanifest` (`display: standalone`, `orientation: landscape`, `theme_color: #e63946`).
- Ícones: `client/public/icons/icon-192.png` e `icon-512.png`.
- Service Worker: `client/public/sw.js` (`festou-pwa-v2`; pré-cache de manifest/ícones; cache-first para `/images/themes/` e `/icons/`; network-first para navegação com fallback HTML offline `503` sem servir `/` para rotas `/login` ou `/admin`; **`/api/*` sempre direto na rede**).
- Botão `Instalar App` aparece no cabeçalho de `/` quando o navegador dispara `beforeinstallprompt`.

### 6.5 Design System (Identidade Visual Festou)
- **Canvas:** `#FAF8F5` | **Surface:** `#FFFFFF` | **Bordas:** `#E8E2D9` / `#D4CBC0`
- **Texto principal:** `#1A1A2E` | **Texto secundário:** `#52525B`
- **Marca / CTA:** Coral Festivo `#E63946` (hover `#C82333`, soft `#FDECEF`)
- **Mais Alugado (Ouro):** fundo `#FEF3C7`, texto `#92400E`, destaque `#F59E0B`
- **Em Alta / Disponível (Teal):** fundo `#CCFBF1`, texto `#115E59`, destaque `#0D9488`
- **Alvo de toque mínimo:** `48px`.

### 6.6 Integração WhatsApp (n8n + Evolution API)
- **Workflows em `n8n/`:**
  - `n8n/workflow-atendimento-whatsapp.json` (38 nós): fluxo principal via Webhook `POST /webhook/festou-whatsapp` (`messages.upsert`), ignorando `fromMe: true`, grupos (`@g.us`), `status@broadcast` e mensagens não textuais. Trata `@lid` via `remoteJidAlt`, valida datas (`DD/MM/AA` e `DD/MM/AAAA` → `YYYY-MM-DD`, fuso `America/Sao_Paulo`), envia o catálogo disponível via `sendMedia` com as imagens já carimbadas (`1280×800`, `COD <código>`), aceita múltiplos códigos (`01, 05` ou `COD 250102`), coleta nome e forma de pagamento (`total_a_vista` ou `50_50`) e grava direto em `reservations` (`source = 'whatsapp'`, `status = 'confirmed'`, `payment_status = 'pending'`, `payment_amount`, `customer_phone`), bloqueando o totem (`/`) e aparecendo imediatamente em `/admin`.
  - `n8n/workflow-inatividade-whatsapp.json` (6 nós): `Schedule Trigger` a cada 1 minuto; `10 min` sem resposta (`status = 'ATIVO'`) → envia aviso e muda para `AGUARDANDO_INATIVIDADE`; `15 min` totais (`10 + 5 min`) → envia encerramento e muda para `ENCERRADO` (`closed_at = NOW()`).
- **Regras de handoff e cooldown (`whatsapp_sessions`):**
  - `status = 'HUMANO'`: bot silencia completamente.
  - `status = 'ENCERRADO'`: se `closed_at` tem **menos de 5 minutos**, bot permanece em silêncio; após **5 minutos ou mais**, reinicia no Menu Inicial.
  - `status = 'AGUARDANDO_INATIVIDADE'`: se o cliente responder, volta para `ATIVO` e renova `last_interaction_at = NOW()`.
- **Topologia Docker verificada neste ambiente:**
  - Rede `n8n_default`: containers `n8n` (`:5678`), `evolution_api` (`v2.3.7`, `:8080`), `redis` (`:6379`) e `postgres-sistema` (`:5432`).
  - Rede `totemfestou_default`: container `totem-festou-db` (`postgres:16-alpine`, exposto no host em `:5433`).
  - **Credencial Postgres no n8n:** `Host: host.docker.internal` *(ou IP LAN `192.168.0.170`)*, `Port: 5433` *(nunca `5432`)*, `Database: totem_festou`, `User: festou`, `SSL: Disable`. *(Após importar os JSONs, vincular a credencial real em todos os nós `PG:*`: `12` no fluxo principal + `2` no fluxo de inatividade.)*
  - **Nó `Configuracoes` nos workflows:** `evolutionBaseUrl: http://evolution_api:8080`, `apiBaseUrl: http://host.docker.internal:3001` *(apenas no fluxo principal)*, `evolutionApikey: <apikey da instância>` e `defaultInstanceName: <nome da instância>` *(apenas no fluxo de inatividade)*.
  - **Evolution API (instância `64781322-9c9d-41fc-8cca-c1407454b50a`):** configurar em **`Events → Webhook`** *(NÃO em `Integrations → Chatbot → n8n`)* com `Enabled: ON`, `URL: http://n8n:5678/webhook/festou-whatsapp`, `Webhook by Events: OFF`, `Webhook Base64: OFF` e **somente** o evento `MESSAGES_UPSERT` marcado.

---

## 7. Mapa Completo da API REST

Base: `/api` (em dev, Vite faz proxy de `http://localhost:5173/api` → `http://localhost:3001/api`).

Formato padrão de erro:
```json
{ "error": { "code": "CODIGO", "message": "Mensagem legível em PT-BR" } }
```

| Método | Rota | Auth | Descrição / Códigos |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Pública | Verifica `SELECT 1` no PostgreSQL (`200`) |
| `GET` | `/api/categories` | Pública | Lista categorias dinâmicas em ordem alfabética (`200`) |
| `GET` | `/api/decorations` | Pública | Query: `date`, `search`, `letter`, `categoryId`. Retorna vitrine intercalada + `is_reserved` (`200`, `422`) |
| `POST` | `/api/reservations` | Pública + rate limit | Body: `{ decoration_id, event_date, customer_name }`. Rejeita data passada (`PAST_DATE_NOT_ALLOWED`). Cria reserva (`201`, `404`, `409`, `422`, `429`) |
| `POST` | `/api/auth/login` | Pública + rate limit | Autentica na tabela `admins`, grava `last_activity_at`, emite cookie JWT 6h (`200`, `401`, `422`, `429`) |
| `POST` | `/api/auth/logout` | Pública | Limpa cookie `festou_admin_token` (`200`) |
| `GET` | `/api/auth/me` | `requireAdmin` | Retorna `{ admin, session }` sem resetar `last_activity_at` (`200`, `401`) |
| `GET` | `/api/admin/decorations/next-code` | `requireAdmin` | Retorna o próximo código sequencial sugerido (`01`, `02`, ...) (`200`, `401`) |
| `POST` | `/api/admin/uploads/image` | `requireAdmin` | Recebe arquivo binário PNG/JPG/WebP (até 5 MB), valida magic bytes, salva a original limpa em `server/uploads/originals/` e retorna `{ data: { image_url } }` (`201`, `400`, `401`) |
| `GET` | `/api/admin/decorations` | `requireAdmin` | Lista todas as decorações (ativas e inativas) (`200`, `401`) |
| `POST` | `/api/admin/decorations` | `requireAdmin` | Cria decoração e renova `last_activity_at` (`201`, `401`, `422`) |
| `PUT` | `/api/admin/decorations/:id` | `requireAdmin` | Atualiza decoração e renova `last_activity_at` (`200`, `400`, `401`, `404`, `422`) |
| `DELETE` | `/api/admin/decorations/:id` | `requireAdmin` | Exclui decoração (cascade em reservas) e renova `last_activity_at` (`200`, `401`, `404`) |
| `GET` | `/api/admin/categories` | `requireAdmin` | Lista categorias com `decoration_count` (`200`, `401`) |
| `POST` | `/api/admin/categories` | `requireAdmin` | Cria categoria (`201`, `401`, `409`, `422`) |
| `PUT` | `/api/admin/categories/:id` | `requireAdmin` | Renomeia categoria (`200`, `401`, `404`, `409`, `422`) |
| `DELETE` | `/api/admin/categories/:id` | `requireAdmin` | Exclui categoria (`200`, `401`, `404`) |
| `GET` | `/api/admin/reservations` | `requireAdmin` | Query opcional: `date`, `decorationId` (`200`, `401`) |
| `POST` | `/api/admin/reservations` | `requireAdmin` | Bloqueia data manualmente (`201`, `401`, `404`, `409`, `422`) |
| `DELETE` | `/api/admin/reservations/:id` | `requireAdmin` | Libera data (`200`, `401`, `404`) |

---

## 8. Configuração (`.env`), Comandos e Armadilhas Conhecidas

### 8.1 Variáveis de Ambiente (`.env` na raiz)
O arquivo `server/src/config/env.ts` aceita **tanto `DATABASE_URL` quanto variáveis `DB_*` separadas** (se `DATABASE_URL` estiver preenchida, ela tem prioridade):

- `DB_HOST` (ex.: `localhost`)
- `DB_PORT` (ex.: `5433`)
- `DB_NAME` (ex.: `totem_festou`)
- `DB_USER` (ex.: `festou`)
- `DB_PASSWORD` (ex.: `festou123`)
- `DB_SSL` (`true` ou `false`)
- `DATABASE_URL` *(opcional — sobrescreve `DB_*`)*
- `PORT` (padrão `3001`)
- `JWT_SECRET` *(obrigatória)*
- `CORS_ORIGIN` (lista separada por vírgula, ex.: `http://localhost:5173,http://192.168.0.170:5173`)
- `NODE_ENV` (`development` | `production` | `test`)

### 8.2 Comandos principais (Windows PowerShell)
```powershell
# Subir PostgreSQL via Docker
docker compose up -d

# Aplicar/atualizar schema e seed (idempotente)
npm.cmd --prefix server run db:setup

# Rodar API + Front-end juntos (local)
npm.cmd run dev

# Expor o Front-end na rede Wi-Fi (ex.: tablet/celular)
npm.cmd --prefix server run dev
npm.cmd --prefix client run dev -- --host

# Testes automatizados (PostgreSQL real)
npm.cmd --prefix server test

# Build de produção (server + client)
npm.cmd --prefix server run build
npm.cmd --prefix client run build
```

### 8.3 Armadilhas conhecidas neste ambiente
1. **`npm` bloqueado no PowerShell:** usar sempre `npm.cmd`.
2. **Porta `5432` ocupada:** existe outro container do usuário (`postgres-sistema`) na `5432`. O `totem-festou-db` usa **`5433:5432`** para evitar conflito.
3. **Acesso pela rede Wi-Fi (CORS):** ao acessar via `http://<IP_DO_PC>:5173` de um celular/tablet, é necessário incluir **`http://<IP_DO_PC>:5173`** (o IP do computador, não o do celular) em `CORS_ORIGIN` no `.env`.
4. **Inspeção via Chrome DevTools MCP:** nesta máquina o Chrome pode estar sem depuração remota habilitada (`DevToolsActivePort` ausente); se ocorrer, informe o usuário e complemente com testes automatizados + smoke checks HTTP.
5. **Aviso `esbuild` no `npm install` (npm 12):** o npm 12 avisa sobre `install scripts blocked` do `esbuild`, mas `tsx`, `vitest` e `vite` funcionam normalmente neste ambiente.
6. **Redes Docker separadas (`totemfestou_default` vs `n8n_default`):** o nome de host `totem-festou-db` não resolve dentro do container `n8n` (*"Host not found"*). Use `host.docker.internal` (ou `192.168.0.170`) com a porta **`5433`** na credencial do n8n.
7. **Erro `password authentication failed for user "festou"` no n8n:** ocorre quando a porta da credencial fica no padrão `5432` (apontando para o container `postgres-sistema` em vez do `totem-festou-db` na `5433`) ou por espaço extra/erro na senha.
8. **Evolution API — tela errada e `localhost`:** não usar `Integrations → n8n` ("New n8n chatbot"). Configurar em **`Events → Webhook`** com **`http://n8n:5678/webhook/festou-whatsapp`** (nunca `localhost:5678`), `Webhook by Events: OFF`, `Webhook Base64: OFF` e apenas `MESSAGES_UPSERT` ativo.
9. **Importação dos JSONs no n8n:** os arquivos vêm com placeholder de credencial (`totem-festou-postgres`). Antes de ativar/publicar, é obrigatório selecionar a credencial real do Postgres em cada nó `PG:*` (`12` no fluxo principal e `2` no fluxo de inatividade).

---

## 9. Histórico de Versões (Changelog)

> Novas versões devem ser inseridas sempre **no topo** desta lista.

### v1.6.1 — 2026-12-29
- **Tipo:** `docs`
- **Resumo:** Documentadas no `GEMINI.md` a topologia Docker real, a configuração verificada de n8n + Evolution API (`Events → Webhook`) e as armadilhas de conexão/importação resolvidas na sessão.
- **Alterações realizadas:**
  - Adicionada a **Seção 6.6 (Integração WhatsApp — n8n + Evolution API)** com as regras de handoff/cooldown, topologia das redes Docker (`n8n_default` × `totemfestou_default`), parâmetros exatos da credencial Postgres (`host.docker.internal:5433`), valores do nó `Configuracoes` e configuração correta do webhook na Evolution API.
  - Adicionados os itens 6–9 na **Seção 8.3 (Armadilhas conhecidas neste ambiente)** cobrindo resolução DNS entre containers, conflito da porta `5432` (`postgres-sistema`), diferença entre `Events → Webhook` e `Integrations → n8n`, e vínculo obrigatório da credencial Postgres após importação dos JSONs.
- **Arquivos afetados:** `GEMINI.md`
- **Impacto em Banco / .env / Bibliotecas:** `Nenhum` (nenhuma credencial real ou secret foi gravado no `GEMINI.md`).
- **Validação executada:** Diagnóstico real de conectividade de dentro do container `n8n` (`host.docker.internal:5433 open`, `192.168.0.170:5433 open`, `evolution_api:8080 open`) e teste de autenticação no `totem-festou-db` (`festou` / `totem_festou` OK) executados anteriormente na mesma sessão; conferência textual das seções atualizadas no `GEMINI.md`.

### v1.6.0 — 2026-12-29
- **Tipo:** `feat`
- **Resumo:** Migração PostgreSQL para integração WhatsApp (n8n + Evolution API) com colunas de origem/telefone/pagamento/status em `reservations`, tabela `whatsapp_sessions` e geração dos dois workflows JSON importáveis em `n8n/`.
- **Alterações realizadas:**
  - Adicionadas de forma idempotente em `reservations` as colunas `source`, `customer_phone`, `status`, `payment_status`, `payment_method`, `payment_amount` e `notes`, com CHECK constraints e índices `idx_reservations_source` e `idx_reservations_status`.
  - Criada a tabela `whatsapp_sessions` (`phone`, `instance_name`, `current_step`, `event_date`, `selected_codes`, `customer_name`, `payment_method`, `last_interaction_at`, `status`, `closed_at`) e o índice parcial `idx_whatsapp_sessions_inactivity`.
  - Gerados e validados `n8n/workflow-atendimento-whatsapp.json` (38 nós, 14 nós Code verificados, webhook `messages.upsert`, handoff humano, cooldown de 5 min, catálogo com fotos carimbadas `1280×800`, múltiplos códigos, pagamento e gravação direta em `reservations`) e `n8n/workflow-inatividade-whatsapp.json` (6 nós, Schedule 1 min, timers de 10 + 5 min).
- **Arquivos afetados:** `database/schema_and_seed.sql`, `n8n/workflow-atendimento-whatsapp.json`, `n8n/workflow-inatividade-whatsapp.json`, `GEMINI.md`.
- **Impacto em Banco / .env / Bibliotecas:** Novas colunas/índices em `reservations` e nova tabela `whatsapp_sessions` aplicadas em `totem-festou-db` via `db:setup`; nenhuma alteração em `.env` ou dependências npm.
- **Validação executada:** `npm.cmd --prefix server run db:setup` OK (`exit 0`, idempotente); `docker exec totem-festou-db psql -c "\d reservations" -c "\d whatsapp_sessions"` confirmou todas as colunas, constraints e índices; `npm.cmd --prefix server test` **18/18 passando**; validação programática e `JSON.parse` dos dois workflows (`38` e `6` nós, `14` scripts Code sem erros de sintaxe e queries CTE/`ANY` testadas diretamente via `psql`).

### v1.5.1 — 2026-12-29
- **Tipo:** `fix`
- **Resumo:** Padronização de todas as imagens carimbadas para **`1280 × 800` (`16:10`)** com selo `COD` fixo e alinhamento de todos os containers do front-end em `aspect-[16/10]` para eliminar cortes e deslocamentos desiguais entre cards.
- **Alterações realizadas:**
  - Atualizado `server/src/services/imageStamp.ts` para exportar `STAMP_IMAGE_WIDTH = 1280` e `STAMP_IMAGE_HEIGHT = 800`, redimensionar com `fit: 'cover'` + `position: 'centre'` antes de aplicar o SVG do selo `COD` com tamanho e margens fixas (`fontSize: 42`, `badgeH: 76`, `left: 32`, `bottom: 28`).
  - Atualizado `ensureStampedImagesForExistingDecorations` para verificar as dimensões reais das imagens já carimbadas e recarimbar automaticamente qualquer arquivo fora de `1280 × 800`, removendo o arquivo antigo.
  - Alinhados para `aspect-[16/10]` os containers de imagem em `ReservationModal.tsx`, `DecorationsManager.tsx` (lista e prévia) e `ReservationsManager.tsx` (igualando a `DecorationCard.tsx`).
  - Atualizados `imageStamp.test.ts` (testando imagens com proporções `16:9` e `3:4` virando exatamente `1280 × 800` com selo na mesma região) e `api.test.ts` (validando `1280 × 800` na resposta HTTP).
- **Arquivos afetados:** `server/src/services/imageStamp.ts`, `server/src/services/imageStamp.test.ts`, `server/src/api.test.ts`, `client/src/components/ReservationModal.tsx`, `client/src/components/admin/DecorationsManager.tsx`, `client/src/components/admin/ReservationsManager.tsx`, `GEMINI.md`.
- **Impacto em Banco / .env / Bibliotecas:** `Nenhum` (recarimbo automático das 10 imagens existentes executado via `db:setup`).
- **Validação executada:** `npm.cmd --prefix server run db:setup` OK (**10 imagens recarimbadas em `1280x800`**); `npm.cmd --prefix server test` **18/18 passando** (`rankInterleave.test.ts` 4/4 + `imageStamp.test.ts` 2/2 + `api.test.ts` 12/12); `npm.cmd --prefix server run build` OK (`exit 0`); `npm.cmd --prefix client run build` OK (`exit 0`); checagem via `sharp` confirmou exatamente 10 arquivos em `server/uploads/stamped/` todos `1280x800` (zero órfãos); inspeção visual de `cod-04-*.jpg` e `cod-07-*.jpg` confirmou tamanho e posição idênticos do selo `COD`.

### v1.5.0 — 2026-12-29
- **Tipo:** `feat`
- **Resumo:** Carimbo server-side do selo `COD <código>` diretamente nos pixels do canto inferior esquerdo das imagens via `sharp`, pronto para uso no Totem e envio direto pelo n8n/WhatsApp.
- **Alterações realizadas:**
  - Instalada a biblioteca `sharp` (`^0.35.6`) em `server/package.json`.
  - Adicionada coluna `decorations.original_image_url TEXT` com migração idempotente e backfill no `database/schema_and_seed.sql`.
  - Criado o serviço `server/src/services/imageStamp.ts` (com normalização EXIF `.rotate()`, selo SVG proporcional no canto inferior esquerdo, proteção contra path traversal e SSRF, limpeza de arquivos antigos e `ensureStampedImagesForExistingDecorations` no `db:setup`).
  - Atualizado `POST /api/admin/uploads/image` para salvar arquivos originais limpos em `server/uploads/originals/`.
  - Atualizados `POST /api/admin/decorations`, `PUT /api/admin/decorations/:id` e `DELETE /api/admin/decorations/:id` para gerar a imagem carimbada em `server/uploads/stamped/` sempre a partir de `original_image_url` (sem carimbo duplo), remover arquivos carimbados antigos e fazer cleanup em caso de falha (`409` etc.) ou exclusão.
  - Atualizados `DecorationCard.tsx`, `ReservationModal.tsx` e `DecorationsManager.tsx` para não duplicar selo CSS em imagens já carimbadas e mover as badges do modal para o topo sem cobrir o `COD`.
  - Criado `server/src/services/imageStamp.test.ts` e expandido `server/src/api.test.ts` (testando upload, carimbo, recarimbo ao mudar código `250102` → `250199` e cleanup de arquivos).
- **Arquivos afetados:** `server/package.json`, `server/package-lock.json`, `database/schema_and_seed.sql`, `server/src/services/imageStamp.ts`, `server/src/services/imageStamp.test.ts`, `server/src/db/setup.ts`, `server/src/routes/admin.ts`, `server/src/api.test.ts`, `client/src/types.ts`, `client/src/components/DecorationCard.tsx`, `client/src/components/ReservationModal.tsx`, `client/src/components/admin/DecorationsManager.tsx`, `GEMINI.md`.
- **Impacto em Banco / .env / Bibliotecas:** Nova coluna `decorations.original_image_url TEXT` (migração idempotente aplicada via `db:setup`); nova dependência `sharp` (`^0.35.6`) no `server`.
- **Validação executada:** `npm.cmd --prefix server run db:setup` OK (**10 imagens carimbadas com COD**); `npm.cmd --prefix server test` **18/18 passando** (`rankInterleave.test.ts` 4/4 + `imageStamp.test.ts` 2/2 + `api.test.ts` 12/12); `npm.cmd --prefix server run build` OK (`exit 0`); `npm.cmd --prefix client run build` OK (`exit 0`); inspeção visual confirmou o selo `COD 01` nítido no canto inferior esquerdo em `server/uploads/stamped/cod-01-*.jpg`; diretório `server/uploads/stamped/` verificado com exatamente 10 arquivos (`cod-01`..`cod-10`, zero órfãos).

### v1.4.0 — 2026-12-29
- **Tipo:** `feat`
- **Resumo:** Upload real de arquivo de imagem no painel administrativo e sistema de código único (`COD`) sequencial (`01`, `02`, ...) ou personalizado com exibição no canto inferior esquerdo do card e busca por código no totem.
- **Alterações realizadas:**
  - Adicionada coluna `decorations.code VARCHAR(40)` e índice único `idx_decorations_code_unique` com migração idempotente no `schema_and_seed.sql` populando `01`..`10` nos itens do seed.
  - Criado endpoint `POST /api/admin/uploads/image` com validação de magic bytes (PNG, JPG, WebP até 5 MB), gravação em `server/uploads/themes/` e serviço estático em `/api/uploads`.
  - Criado endpoint `GET /api/admin/decorations/next-code` e geração automática do próximo código sequencial (`01`, `02`, ...) em `POST /api/admin/decorations` quando o código não é informado; conflitos de código retornam `409 CONFLICT`.
  - Atualizada a busca pública `GET /api/decorations?search=` para encontrar também por `code` e `COD <código>`.
  - Atualizado `DecorationsManager.tsx` para upload de arquivo de imagem (substituindo o campo de URL) e campo de código pré-preenchido com o próximo sequencial; adicionada badge `COD <código>` no canto inferior esquerdo de `DecorationCard.tsx` e no `ReservationModal.tsx`.
  - Adicionados testes de integração em `server/src/api.test.ts` cobrindo upload, código sequencial, código personalizado (`250102`), duplicidade (`409`) e busca por código.
- **Arquivos afetados:** `database/schema_and_seed.sql`, `server/src/app.ts`, `server/src/schemas/validation.ts`, `server/src/middleware/errorHandler.ts`, `server/src/routes/public.ts`, `server/src/routes/admin.ts`, `server/src/api.test.ts`, `client/src/types.ts`, `client/src/lib/api.ts`, `client/src/components/DecorationCard.tsx`, `client/src/components/ReservationModal.tsx`, `client/src/components/FilterSidebar.tsx`, `client/src/components/admin/DecorationsManager.tsx`, `GEMINI.md`.
- **Impacto em Banco / .env / Bibliotecas:** Nova coluna `decorations.code VARCHAR(40)` e índice único `idx_decorations_code_unique` aplicados via `db:setup`; nenhuma nova env var e nenhuma nova dependência.
- **Validação executada:** `npm.cmd --prefix server run db:setup` OK; `npm.cmd --prefix server test` **16/16 passando** (`rankInterleave.test.ts` 4/4 + `api.test.ts` 12/12); `npm.cmd --prefix server run build` OK (`exit 0`); `npm.cmd --prefix client run build` OK (`exit 0`).

### v1.3.1 — 2026-12-29
- **Tipo:** `fix`
- **Resumo:** Removido o botão de cadeado que levava ao painel administrativo da tela do cliente (`/`), mantendo o totem estritamente voltado ao público e restringindo o acesso admin às rotas diretas `/login` e `/admin`.
- **Alterações realizadas:**
  - Removidos o ícone `Lock`, a prop `onOpenAdmin` e o botão de acesso administrativo do rodapé de `FilterSidebar.tsx`; o botão **Limpar Filtros** agora ocupa toda a largura do rodapé (`w-full`).
  - Removidos `useNavigate` e a prop `onOpenAdmin` de `KioskPage.tsx`.
  - Atualizados `README.md` e `GEMINI.md` para refletir que `/` não exibe link para o painel administrativo.
- **Arquivos afetados:** `client/src/components/FilterSidebar.tsx`, `client/src/pages/KioskPage.tsx`, `README.md`, `GEMINI.md`
- **Impacto em Banco / .env / Bibliotecas:** `Nenhum`
- **Validação executada:** `npm.cmd --prefix client run build` (`tsc -b && vite build`) OK (`exit 0`, 2.22s); busca estática confirmou ausência de referências a `onOpenAdmin` ou ao botão do cadeado em `client/src/`.

### v1.3.0 — 2026-12-29
- **Tipo:** `feat`
- **Resumo:** Revisão técnica completa com correções de segurança, validação, SSL, Service Worker, testes determinísticos e melhorias de UX touch no totem e no painel administrativo.
- **Alterações realizadas:**
  - **Back-end:** aplicado `DB_SSL` em `server/src/db/pool.ts`; corrigidos `updateDecorationSchema`, `nullableRankSchema` e `nullableCategoryIdSchema` em `validation.ts` para não sobrescrever campos omitidos em `PUT` parcial; adicionado escape de curingas `ILIKE` (`\`, `%`, `_`), bloqueio de datas passadas (`422 PAST_DATE_NOT_ALLOWED`) e rate limit (`30 req / 15 min`) em `POST /api/reservations`.
  - **Testes:** tornado determinístico o teste de `is_reserved` em `server/src/api.test.ts` (antes falhava quando a data do dia divergia do seed) e adicionados testes de escape `ILIKE`, bloqueio de data passada e preservação de campos em `PUT` parcial.
  - **PWA:** atualizado `client/public/sw.js` (`festou-pwa-v2`) com fallback HTML offline `503` e restrição do cache da raiz `/` apenas para `url.pathname === '/'`, mantendo `/api/*` sempre sem cache.
  - **Totem (`/`):** chips removíveis de filtros ativos acima da vitrine, `min={todayStr}` no seletor de data, alvos de toque ajustados para `min-h-[48px]`, `tabular-nums` em preços/contadores, fallback de imagem no `ReservationModal` e exibição do **Código da Reserva (`#ID`)** na confirmação e no toast.
  - **Painel Admin (`/admin`):** criado `ConfirmDialog.tsx` (substituindo `window.confirm` em todas as abas), propagação imediata de `401` em mutações para `/login`, toasts de confirmação, busca/filtros em Decorações e Reservas (incluindo código `#ID`), fallback de imagens quebradas, atalhos `Enter`/`Escape`, labels sem crases literais e associação `htmlFor`/`id`.
  - **Documentação:** alinhado `README.md` com as variáveis `DB_*` opcionais e atualizado `GEMINI.md` para `v1.3.0`.
- **Arquivos afetados:** `server/src/db/pool.ts`, `server/src/schemas/validation.ts`, `server/src/routes/public.ts`, `server/src/api.test.ts`, `client/public/sw.js`, `client/src/pages/KioskPage.tsx`, `client/src/components/FilterSidebar.tsx`, `client/src/components/DecorationCard.tsx`, `client/src/components/ReservationModal.tsx`, `client/src/components/admin/ConfirmDialog.tsx`, `client/src/components/admin/AdminPanel.tsx`, `client/src/components/admin/DecorationsManager.tsx`, `client/src/components/admin/CategoriesManager.tsx`, `client/src/components/admin/ReservationsManager.tsx`, `README.md`, `GEMINI.md`.
- **Impacto em Banco / .env / Bibliotecas:** `Nenhum` (nenhuma migração SQL, nenhuma nova env var e nenhuma nova dependência).
- **Validação executada:** `npm.cmd --prefix server test` **15/15 passando** (2 arquivos: `rankInterleave.test.ts` 4/4 + `api.test.ts` 11/11); `npm.cmd --prefix server run build` OK (`exit 0`); `npm.cmd --prefix client run build` OK (`exit 0`); checagem estática confirmou zero chamadas reais a `localStorage` ou `window.confirm` em `client/src/`.

### v1.2.1 — 2026-12-28
- **Tipo:** `docs`
- **Resumo:** Criação do `GEMINI.md` completo com arquitetura, bibliotecas exatas, banco de dados, mapa da API, regras de negócio, armadilhas conhecidas e protocolo obrigatório de versionamento para futuras IAs.
- **Alterações realizadas:**
  - Documentada toda a stack atual (server, client, Docker/PostgreSQL, PWA).
  - Definido passo a passo e template obrigatório de SemVer + Changelog para futuras sessões de IA.
  - Registrado o histórico completo desde `v1.0.0`.
- **Arquivos afetados:** `GEMINI.md`
- **Impacto em Banco / .env / Bibliotecas:** `Nenhum`
- **Validação executada:** Conferidos `server/package.json`, `client/package.json` e estrutura real de arquivos do workspace.

### v1.2.0 — 2026-12-28
- **Tipo:** `feat`
- **Resumo:** Transformação da rota `/` em PWA instalável, criação das rotas dedicadas `/login` e `/admin`, e implementação de expiração JWT de 6 horas + expulsão por 1 hora de inatividade.
- **Alterações realizadas:**
  - Adicionados `manifest.webmanifest`, `sw.js` (sem cache para `/api/*`), ícones `icon-192.png` e `icon-512.png`, metadados PWA em `index.html`, registro do Service Worker em `main.tsx` e botão `Instalar App` (`beforeinstallprompt`) em `KioskPage.tsx`.
  - Instalado `react-router-dom` (`^7.18.8`) e separadas as rotas `/` (`KioskPage`), `/login` (`LoginPage`) e `/admin` (`AdminPage`); removido `AdminLoginModal.tsx`.
  - Adicionada coluna `last_activity_at TIMESTAMPTZ` na tabela `admins` com migração idempotente `ALTER TABLE`.
  - Atualizados `env.ts`, `middleware/auth.ts` e `routes/auth.ts` para JWT de 6h (`21600s`) e timeout de inatividade de 1h (`3600000ms`), renovando `last_activity_at` somente em mutações (`POST/PUT/PATCH/DELETE`).
  - Adicionado contador visual de tempo restante no `AdminPanel` e expulsão automática via polling (30s) + temporizador exato redirecionando para `/login?reason=idle|expired|unauthenticated`.
  - Expandidos testes em `server/src/api.test.ts` e atualizado `README.md`.
- **Arquivos afetados:** `database/schema_and_seed.sql`, `server/src/config/env.ts`, `server/src/middleware/auth.ts`, `server/src/routes/auth.ts`, `server/src/api.test.ts`, `client/package.json`, `client/index.html`, `client/public/manifest.webmanifest`, `client/public/sw.js`, `client/public/icons/icon-192.png`, `client/public/icons/icon-512.png`, `client/src/main.tsx`, `client/src/App.tsx`, `client/src/types.ts`, `client/src/lib/api.ts`, `client/src/pages/KioskPage.tsx`, `client/src/pages/LoginPage.tsx`, `client/src/pages/AdminPage.tsx`, `client/src/components/admin/AdminPanel.tsx`, `README.md`, remoção de `client/src/components/AdminLoginModal.tsx`.
- **Impacto em Banco / .env / Bibliotecas:** Nova coluna `admins.last_activity_at TIMESTAMPTZ` (migração idempotente aplicada via `db:setup`); nova dependência `react-router-dom` no client.
- **Validação executada:** `db:setup` OK; `npm.cmd --prefix server test` **13/13 passando**; builds `server` e `client` OK; smoke check HTTP OK em `/`, `/login`, `/admin`, `/manifest.webmanifest`, `/sw.js`, `/icons/icon-192.png` e `/icons/icon-512.png`.

### v1.1.0 — 2026-12-28
- **Tipo:** `feat`
- **Resumo:** Suporte a variáveis separadas de banco (`DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_SSL`) no `.env` e recriação do container Docker `totem-festou-db`.
- **Alterações realizadas:**
  - `env.ts` passou a montar `DATABASE_URL` automaticamente a partir de `DB_*` (com `encodeURIComponent`), mantendo `DATABASE_URL` como sobrescrita opcional.
  - Atualizados `.env.example` e `README.md`.
  - Recriado container Docker `totem-festou-db` na porta `5433:5432` reaproveitando volume `totemfestou_totem_festou_pgdata`.
- **Arquivos afetados:** `server/src/config/env.ts`, `server/src/db/pool.ts`, `.env.example`, `README.md`
- **Impacto em Banco / .env / Bibliotecas:** Suporte opcional a `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` e `DB_SSL`.
- **Validação executada:** `docker compose up -d` (`healthy`), `db:setup` OK, `npm.cmd --prefix server test` **12/12 passando**, `server` build OK.

### v1.0.0 — 2026-12-28
- **Tipo:** `feat`
- **Resumo:** Implementação inicial completa do Totem Festou em layout 70/30 conectado 100% ao PostgreSQL real.
- **Alterações realizadas:**
  - Criado schema e seed idempotente (`admins`, `categories`, `decorations`, `reservations`, constraint `UNIQUE (decoration_id, event_date)`, 3 índices, 1 admin, 6 categorias, 10 temas e 7 reservas relativas a `CURRENT_DATE`).
  - Geradas 10 fotos reais de decoração em `client/public/images/themes/*.jpg`.
  - Criada API Express + TypeScript com ordenação intercalada (`rankInterleave.ts`), busca `ILIKE`, filtros A–Z/categoria, disponibilidade `is_reserved`, reserva pública, auth `bcryptjs`/JWT cookie e CRUD administrativo protegido.
  - Criado front-end React 19 + Vite + Tailwind v4 com layout touch 70/30, bloqueio visual em escala de cinza (`INDISPONÍVEL NESTA DATA`), modal de reserva e painel administrativo com 3 abas.
- **Arquivos afetados:** Estrutura inicial completa (`database/`, `server/`, `client/`, `scripts/`, `docker-compose.yml`, `package.json`, `README.md`, `.env.example`, `.gitignore`).
- **Impacto em Banco / .env / Bibliotecas:** Criação inicial do schema PostgreSQL, Docker Compose na porta `5433` e todas as dependências de `server` e `client`.
- **Validação executada:** Verificação direta via `psql` (4 tabelas, índices, constraints e contagens), `db:setup` idempotente, `12/12` testes Vitest/Supertest passando, builds `server` e `client` OK, smoke check HTTP via proxy Vite (`/` e 10 imagens `200 OK`), zero `localStorage` em `client/src/`.
