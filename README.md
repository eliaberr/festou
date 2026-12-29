# Festou — Totem de Autoatendimento para Decorações de Festa

Aplicação web interativa em formato **70/30** (otimizada para telas *touch* estilo totem de fast-food) para loja de artigos de festa, decoração e personalização, conectada **100% a um banco de dados PostgreSQL real** (sem dados mocados no front-end e sem `localStorage`).

## Estrutura do Projeto

- `database/schema_and_seed.sql` — Script SQL idempotente com criação das tabelas (`admins`, `categories`, `decorations`, `reservations`), restrição `UNIQUE (decoration_id, event_date)`, índices (`LOWER(name)`, `category_id`, `event_date`) e *seed* inicial com 10 temas, 6 categorias, administrador padrão e reservas de teste.
- `server/` — API REST em Node.js + Express + TypeScript + PostgreSQL (`pg`), validação com `zod`, autenticação administrativa via `bcryptjs` + cookie JWT `httpOnly` e algoritmo de ordenação intercalada (`rent_rank` × `trend_rank`).
- `client/` — Front-end React 19 + Vite + TypeScript + Tailwind CSS v4 com vitrine visual (70%), painel lateral de data/busca/filtros (30%), modal de reserva e painel administrativo completo.
- `docker-compose.yml` — Container PostgreSQL 16 pré-configurado na porta `5433` (evita conflito caso já exista um PostgreSQL local na `5432`).

---

## Pré-requisitos

- **Node.js** 20+ (com `npm`)
- **PostgreSQL** 14+ **ou** **Docker** (recomendado)

> **Dica (Windows PowerShell):** Se o comando `npm` for bloqueado pela política de execução de scripts, utilize `npm.cmd`.

---

## 1. Configurar o `.env`

Copie o arquivo de exemplo para a raiz do projeto:

```bash
cp .env.example .env
```

Conteúdo padrão do `.env`:

```env
DATABASE_URL=postgresql://festou:festou123@localhost:5433/totem_festou
PORT=3001
JWT_SECRET=troque-por-uma-chave-secreta-forte-com-32-caracteres
CORS_ORIGIN=http://localhost:5173
NODE_ENV=development
```

- Você pode usar `DATABASE_URL` **ou** variáveis separadas (`DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` e `DB_SSL=true|false`). Se `DATABASE_URL` estiver preenchida, ela tem prioridade.
- Para acesso via rede Wi-Fi (tablet/celular), inclua o endereço `http://<IP_DO_PC>:5173` em `CORS_ORIGIN` (separado por vírgula).

---

## 2. Subir o Banco de Dados PostgreSQL

### Opção A — Via Docker (mais rápido)
```bash
docker compose up -d
```
O container `totem-festou-db` executa automaticamente o script `database/schema_and_seed.sql` na primeira inicialização.

### Opção B — PostgreSQL próprio
Crie o banco vazio (ex.: `totem_festou`), configure `DATABASE_URL` no `.env` e execute:
```bash
npm run db:setup
```
*(Ou rode `psql "$DATABASE_URL" -f database/schema_and_seed.sql` diretamente.)*

---

## 3. Instalar Dependências e Executar

Na raiz do projeto:

```bash
npm run install:all
npm run dev
```

Isso inicia simultaneamente:
- **API Back-end:** `http://localhost:3001` (health check: `GET /api/health`)
- **Front-end Totem:** `http://localhost:5173`

### Scripts úteis
- `npm run build` — Compila o back-end (`server/dist`) e o front-end (`client/dist`).
- `npm test` — Executa testes unitários e de integração da API contra o PostgreSQL real.
- `npm run db:setup` — Executa novamente o script SQL idempotente (cria tabelas/índices faltantes e garante o seed).

---

## 4. Rotas, PWA e Painel Administrativo

- **`/` (PWA do Totem):** Aplicativo web progressivo instalável (manifest, ícones e service worker em `client/public/`). Navegação offline segura para assets, enquanto consultas `/api/*` buscam sempre dados ao vivo no PostgreSQL.
- **`/login`:** Tela dedicada de autenticação do administrador.
- **`/admin`:** Painel administrativo protegido (acessado diretamente pelas rotas `/login` ou `/admin`, sem botão visível na tela do cliente `/`).

### Credenciais padrão do *seed*
- **E-mail:** `admin@festou.com.br`
- **Senha:** `admin123`

### Política de sessão e expiração
- **JWT com expiração máxima de 6 horas** (cookie `httpOnly` + `sameSite: 'lax'`).
- **Expulsão por inatividade após 1 hora sem atualizações** (validada no PostgreSQL via coluna `admins.last_activity_at`; leituras `GET /api/auth/me` não renovam o relógio).
- Sempre que não houver sessão válida, ou quando expirar (6h ou 1h inativo), o acesso a `/admin` é bloqueado e redirecionado automaticamente para `/login`.

> Recomenda-se alterar a senha/hash e o `JWT_SECRET` antes de publicar em produção.

No painel administrativo você pode:
- Criar, editar, ativar/desativar e excluir **Decorações** (incluindo `rent_rank` e `trend_rank`).
- Criar, renomear e excluir **Categorias** (atualizadas dinamicamente na barra lateral de 30%).
- Visualizar, adicionar e remover **Reservas / Bloqueios de datas**.

---

## Principais Endpoints da API

| Método | Rota | Descrição |
| --- | --- | --- |
| `GET` | `/api/health` | Verifica conexão com o PostgreSQL |
| `GET` | `/api/categories` | Lista categorias dinâmicas |
| `GET` | `/api/decorations?date=&search=&letter=&categoryId=` | Vitrine intercalada com `is_reserved` |
| `POST` | `/api/reservations` | Confirma reserva (retorna `409` se já reservada na data) |
| `POST` | `/api/auth/login` | Login do administrador (cookie `httpOnly`) |
| `POST` | `/api/auth/logout` | Encerra sessão administrativa |
| `GET` | `/api/auth/me` | Dados do administrador autenticado |
| `GET/POST/PUT/DELETE` | `/api/admin/decorations` | CRUD de decorações *(autenticado)* |
| `GET/POST/PUT/DELETE` | `/api/admin/categories` | CRUD de categorias *(autenticado)* |
| `GET/POST/DELETE` | `/api/admin/reservations` | CRUD de reservas/bloqueios *(autenticado)* |
