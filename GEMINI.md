# GEMINI.md — Documentação Viva e Memória do Projeto **Totem Festou**

> **Versão atual do sistema:** `v1.2.1`  
> **Última atualização:** `2026-12-28`  
> **Arquivo raiz de governança:** `GEMINI.md`

Este arquivo é a **fonte única da verdade** do projeto **Totem Festou**. Toda IA (Gemini, Antigravity ou outro agente) que abrir este repositório **deve ler este arquivo antes de alterar qualquer código** e **deve atualizá-lo ao final de cada tarefa**.

---

## 1. Regras Obrigatórias para a Próxima IA

### 1.1 Antes de codificar
1. Leia este `GEMINI.md` inteiro para entender a arquitetura, as bibliotecas já instaladas, o schema PostgreSQL e o histórico de versões.
2. **Invariantes que NUNCA podem ser quebrados:**
   - **Banco real em PostgreSQL:** proibido usar arrays mocados estáticos no front-end e proibido usar `localStorage` para dados, filtros ou autenticação.
   - **Layout 70/30 do totem (`/`):** 70% esquerda (vitrine visual) e 30% direita (data, busca, categorias dinâmicas, filtro A–Z fixo, Limpar Filtros e acesso admin discreto).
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
| `express-rate-limit` | `^7.5.0` | Rate limiting na rota `POST /api/auth/login` (20 tentativas / 15 min) |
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
│   └── schema_and_seed.sql              # DDL idempotente + índices + migração last_activity_at + seed inicial
├── server/
│   ├── package.json
│   ├── tsconfig.json
│   └── src/
│       ├── index.ts                     # Bootstrap HTTP + graceful shutdown
│       ├── app.ts                       # Configuração Express (helmet, cors, cookies, rotas, errorHandler)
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
│           └── rankInterleave.test.ts   # Testes unitários da ordenação intercalada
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
            ├── FilterSidebar.tsx        # Coluna lateral 30% (data, busca, categorias, A–Z, cadeado)
            ├── ReservationModal.tsx     # Modal de detalhes + confirmação de reserva
            └── admin/
                ├── AdminPanel.tsx       # Shell do painel admin (abas + contador Inatividade/JWT)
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
   - `name VARCHAR(150) NOT NULL`
   - `description TEXT NOT NULL DEFAULT ''`
   - `price NUMERIC(10, 2) NOT NULL CHECK (price >= 0)`
   - `image_url TEXT NOT NULL`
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
   - `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`
   - Constraint: **`CONSTRAINT uq_reservations_decoration_date UNIQUE (decoration_id, event_date)`**

### 5.2 Índices obrigatórios
- `idx_decorations_name_lower` em `decorations (LOWER(name))`
- `idx_decorations_category_id` em `decorations (category_id)`
- `idx_reservations_event_date` em `reservations (event_date)`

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
- Busca instantânea com debounce leve de `80ms` + `AbortController` → `d.name ILIKE '%termo%'` (ex.: `"hom"` ou `"ara"` retornam `Homem-Aranha`).
- Filtro A–Z fixo (`A`..`Z`) → `d.name ILIKE 'X%'`.
- Categorias carregadas dinamicamente de `GET /api/categories`.
- Data do evento (default local `getLocalDateString(0)`) com atalhos **Hoje**, **Amanhã**, **+7 dias**.
- Disponibilidade retornada por `EXISTS (SELECT 1 FROM reservations r WHERE r.decoration_id = d.id AND r.event_date = $1::date) AS is_reserved`.
- Card indisponível permanece visível em `grayscale`, com faixa `INDISPONÍVEL NESTA DATA` e `disabled`.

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
- Service Worker: `client/public/sw.js` (pré-cache de manifest/ícones; cache-first para `/images/themes/` e `/icons/`; network-first para navegação; **`/api/*` sempre direto na rede**).
- Botão `Instalar App` aparece no cabeçalho de `/` quando o navegador dispara `beforeinstallprompt`.

### 6.5 Design System (Identidade Visual Festou)
- **Canvas:** `#FAF8F5` | **Surface:** `#FFFFFF` | **Bordas:** `#E8E2D9` / `#D4CBC0`
- **Texto principal:** `#1A1A2E` | **Texto secundário:** `#52525B`
- **Marca / CTA:** Coral Festivo `#E63946` (hover `#C82333`, soft `#FDECEF`)
- **Mais Alugado (Ouro):** fundo `#FEF3C7`, texto `#92400E`, destaque `#F59E0B`
- **Em Alta / Disponível (Teal):** fundo `#CCFBF1`, texto `#115E59`, destaque `#0D9488`
- **Alvo de toque mínimo:** `48px`.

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
| `POST` | `/api/reservations` | Pública | Body: `{ decoration_id, event_date, customer_name }`. Cria reserva (`201`, `404`, `409`, `422`) |
| `POST` | `/api/auth/login` | Pública + rate limit | Autentica na tabela `admins`, grava `last_activity_at`, emite cookie JWT 6h (`200`, `401`, `422`, `429`) |
| `POST` | `/api/auth/logout` | Pública | Limpa cookie `festou_admin_token` (`200`) |
| `GET` | `/api/auth/me` | `requireAdmin` | Retorna `{ admin, session }` sem resetar `last_activity_at` (`200`, `401`) |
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

---

## 9. Histórico de Versões (Changelog)

> Novas versões devem ser inseridas sempre **no topo** desta lista.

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
