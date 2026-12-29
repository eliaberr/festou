-- =============================================================================
-- Totem Festou — Schema & Seed Inicial (PostgreSQL)
-- =============================================================================
-- Este script é idempotente: pode ser executado múltiplas vezes sem duplicar
-- registros ou causar erro caso as tabelas/índices já existam.
--
-- Credencial padrão do Painel Administrativo:
--   E-mail: admin@festou.com.br
--   Senha:  admin123  (hash bcrypt custo 12 armazenado abaixo)
-- =============================================================================

-- 1. Tabela de administradores
CREATE TABLE IF NOT EXISTS admins (
  id SERIAL PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(180) UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  last_activity_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Migração idempotente caso a tabela admins já exista sem last_activity_at
ALTER TABLE admins ADD COLUMN IF NOT EXISTS last_activity_at TIMESTAMPTZ;

-- 2. Tabela de categorias dinâmicas
CREATE TABLE IF NOT EXISTS categories (
  id SERIAL PRIMARY KEY,
  name VARCHAR(100) UNIQUE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Tabela de decorações/temas
CREATE TABLE IF NOT EXISTS decorations (
  id SERIAL PRIMARY KEY,
  code VARCHAR(40),
  name VARCHAR(150) NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  price NUMERIC(10, 2) NOT NULL CHECK (price >= 0),
  image_url TEXT NOT NULL,
  original_image_url TEXT,
  category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
  rent_rank INTEGER CHECK (rent_rank IS NULL OR rent_rank > 0),
  trend_rank INTEGER CHECK (trend_rank IS NULL OR trend_rank > 0),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Migração idempotente caso a tabela decorations já exista sem code ou original_image_url
ALTER TABLE decorations ADD COLUMN IF NOT EXISTS code VARCHAR(40);
ALTER TABLE decorations ADD COLUMN IF NOT EXISTS original_image_url TEXT;

-- 4. Tabela de reservas (impede duplicidade de reserva na mesma data)
CREATE TABLE IF NOT EXISTS reservations (
  id SERIAL PRIMARY KEY,
  decoration_id INTEGER NOT NULL REFERENCES decorations(id) ON DELETE CASCADE,
  event_date DATE NOT NULL,
  customer_name VARCHAR(150) NOT NULL,
  source VARCHAR(20) NOT NULL DEFAULT 'totem' CHECK (source IN ('totem', 'whatsapp', 'admin')),
  customer_phone VARCHAR(30),
  status VARCHAR(20) NOT NULL DEFAULT 'confirmed' CHECK (status IN ('pending', 'confirmed', 'cancelled')),
  payment_status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (payment_status IN ('pending', 'partial', 'paid', 'refunded')),
  payment_method VARCHAR(30),
  payment_amount NUMERIC(10, 2) CHECK (payment_amount IS NULL OR payment_amount >= 0),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_reservations_decoration_date UNIQUE (decoration_id, event_date)
);

-- Migração idempotente caso a tabela reservations já exista sem colunas de WhatsApp/pagamento/status
ALTER TABLE reservations
  ADD COLUMN IF NOT EXISTS source VARCHAR(20) NOT NULL DEFAULT 'totem'
    CHECK (source IN ('totem', 'whatsapp', 'admin')),
  ADD COLUMN IF NOT EXISTS customer_phone VARCHAR(30),
  ADD COLUMN IF NOT EXISTS status VARCHAR(20) NOT NULL DEFAULT 'confirmed'
    CHECK (status IN ('pending', 'confirmed', 'cancelled')),
  ADD COLUMN IF NOT EXISTS payment_status VARCHAR(20) NOT NULL DEFAULT 'pending'
    CHECK (payment_status IN ('pending', 'partial', 'paid', 'refunded')),
  ADD COLUMN IF NOT EXISTS payment_method VARCHAR(30),
  ADD COLUMN IF NOT EXISTS payment_amount NUMERIC(10, 2)
    CHECK (payment_amount IS NULL OR payment_amount >= 0),
  ADD COLUMN IF NOT EXISTS notes TEXT;

-- 5. Tabela de controle de sessão do atendimento WhatsApp (n8n + Evolution API)
CREATE TABLE IF NOT EXISTS whatsapp_sessions (
  phone VARCHAR(30) PRIMARY KEY,
  instance_name VARCHAR(100),
  current_step VARCHAR(40) NOT NULL DEFAULT 'MENU_INICIAL',
  event_date DATE,
  selected_codes TEXT[],
  customer_name VARCHAR(150),
  payment_method VARCHAR(30),
  last_interaction_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  status VARCHAR(30) NOT NULL DEFAULT 'ATIVO'
    CHECK (status IN ('ATIVO', 'HUMANO', 'AGUARDANDO_INATIVIDADE', 'ENCERRADO')),
  closed_at TIMESTAMPTZ
);

-- Índices para desempenho das consultas em tempo real
CREATE INDEX IF NOT EXISTS idx_decorations_name_lower ON decorations (LOWER(name));
CREATE UNIQUE INDEX IF NOT EXISTS idx_decorations_code_unique ON decorations (LOWER(code)) WHERE code IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_decorations_category_id ON decorations (category_id);
CREATE INDEX IF NOT EXISTS idx_reservations_event_date ON reservations (event_date);
CREATE INDEX IF NOT EXISTS idx_reservations_source ON reservations (source);
CREATE INDEX IF NOT EXISTS idx_reservations_status ON reservations (status);
CREATE INDEX IF NOT EXISTS idx_whatsapp_sessions_inactivity
  ON whatsapp_sessions (status, last_interaction_at)
  WHERE status IN ('ATIVO', 'AGUARDANDO_INATIVIDADE');

-- =============================================================================
-- SEED INICIAL
-- =============================================================================

-- Administrador padrão (admin@festou.com.br / admin123)
INSERT INTO admins (name, email, password_hash)
VALUES (
  'Administrador Festou',
  'admin@festou.com.br',
  '$2a$12$0tTFVB5tJBdVLFTJ9g79c.3DHbfN88xw3WtAy4//56.07rMC1Mkna'
)
ON CONFLICT (email) DO NOTHING;

-- Categorias dinâmicas exibidas na barra lateral de 30% do totem
INSERT INTO categories (name)
VALUES
  ('Heróis'),
  ('Princesas'),
  ('Chá de Bebê'),
  ('Safari & Natureza'),
  ('Infantil Clássico'),
  ('Adulto & Elegante')
ON CONFLICT (name) DO NOTHING;

-- 10 temas de decoração com rankings variados para demonstrar a ordenação
-- intercalada: rent_rank=1, trend_rank=1, rent_rank=2, trend_rank=2, ...
INSERT INTO decorations (name, description, price, image_url, category_id, rent_rank, trend_rank, is_active)
SELECT v.name, v.description, v.price, v.image_url, c.id, v.rent_rank, v.trend_rank, TRUE
FROM (
  VALUES
    (
      'Homem-Aranha',
      'Painel redondo skyline com detalhes em teia, arco orgânico desconstruído em vermelho, azul royal e preto, trio de cilindros personalizados, bandejas de doces e iluminação em LED. Ideal para festas infantis cheias de ação.',
      489.90,
      '/images/themes/homem-aranha.jpg',
      'Heróis',
      1,
      3
    ),
    (
      'Princesas Disney',
      'Cenário de castelo encantado em rosa pastel e dourado, arco de balões perolados em tons blush e ouro metálico, trio de mesas cilindro, suportes dourados para bolo e arranjos florais delicados.',
      549.90,
      '/images/themes/princesas-disney.jpg',
      'Princesas',
      2,
      2
    ),
    (
      'Chá de Bebê Ursinho',
      'Decoração acolhedora em bege, areia, creme e branco com painel ripado em arco, ursinhos de pelúcia premium, arco orgânico de balões terrosos, capim dos pampas e trio de mesas em madeira clara.',
      429.90,
      '/images/themes/cha-bebe-ursinho.jpg',
      'Chá de Bebê',
      3,
      1
    ),
    (
      'Vingadores Épico',
      'Fundo panorâmico estilo quadrinhos com horizonte de metrópole, arco vibrante em vermelho, azul, amarelo e verde, balões metalizados de estrelas, trio de cilindros temáticos e suportes completos para doces.',
      599.90,
      '/images/themes/vingadores-epico.jpg',
      'Heróis',
      4,
      5
    ),
    (
      'Frozen Reino de Gelo',
      'Painel de palácio cristalino em azul gelo, prata e branco com flocos de neve, arco orgânico cintilante, cilindros brancos laqueados, boleiras efeito cristal e iluminação fria que destaca todo o cenário.',
      529.90,
      '/images/themes/frozen-gelo.jpg',
      'Princesas',
      5,
      4
    ),
    (
      'Safari Aventura',
      'Parede verde tropical com painel arco amadeirado, bichinhos fofos (girafa, leão e elefante), arco de balões em verde oliva, areia, terracota e dourado, mais trio de mesas cilíndricas em madeira natural.',
      469.90,
      '/images/themes/safari-aventura.jpg',
      'Safari & Natureza',
      6,
      6
    ),
    (
      'Jardim Encantado',
      'Composição romântica em rosa bebê, verde sálvia e lavanda com painéis em arco decorados com flores de seda e borboletas, balões pastel, suportes em cerâmica e boleiras artesanais de madeira.',
      499.90,
      '/images/themes/jardim-encantado.jpg',
      'Infantil Clássico',
      7,
      8
    ),
    (
      'Neon Balada Glow',
      'Cenário moderno preto fosco com fitas de LED em ciano, pink e verde limão, arco metalizado preto e magenta, cilindros em acrílico iluminados e acabamento sofisticado para festas jovens e adultas.',
      649.90,
      '/images/themes/neon-balada.jpg',
      'Adulto & Elegante',
      8,
      7
    ),
    (
      'Dinossauros Jurassic',
      'Painel de selva pré-histórica com vulcão em destaque, miniaturas de dinossauros, arco orgânico em verde floresta, laranja queimado e mostarda, folhagens artificiais e cilindros rústicos para mesa principal.',
      479.90,
      '/images/themes/dinossauros-jurassic.jpg',
      'Safari & Natureza',
      9,
      10
    ),
    (
      'Astronauta & Galáxia',
      'Fundo espacial azul-marinho estrelado com planetas em relevo e foguete decorativo, arco orgânico navy, prata, dourado cromado e azul celeste, cilindros metálicos e iluminação ambiente suave.',
      459.90,
      '/images/themes/astronauta-galaxia.jpg',
      'Infantil Clássico',
      10,
      9
    )
) AS v(name, description, price, image_url, category_name, rent_rank, trend_rank)
JOIN categories c ON c.name = v.category_name
WHERE NOT EXISTS (
  SELECT 1 FROM decorations d WHERE LOWER(d.name) = LOWER(v.name)
);

-- Atribui códigos sequenciais (01, 02, ...) para decorações existentes sem código
WITH numbered AS (
  SELECT
    id,
    LPAD(
      (ROW_NUMBER() OVER (ORDER BY COALESCE(rent_rank, 999999) ASC, id ASC))::text,
      2,
      '0'
    ) AS next_code
  FROM decorations
  WHERE code IS NULL
)
UPDATE decorations d
SET code = n.next_code
FROM numbered n
WHERE d.id = n.id
  AND NOT EXISTS (
    SELECT 1 FROM decorations existing WHERE LOWER(existing.code) = LOWER(n.next_code)
  );

-- Preserva a URL da imagem original limpa antes de carimbar o código nos pixels
UPDATE decorations
SET original_image_url = image_url
WHERE original_image_url IS NULL;

-- Reservas de teste relativas à data atual (CURRENT_DATE)
-- Assim, ao abrir o totem hoje já existem itens bloqueados e datas diferentes
-- apresentam disponibilidades distintas.
INSERT INTO reservations (decoration_id, event_date, customer_name)
SELECT d.id, v.event_date, v.customer_name
FROM (
  VALUES
    ('Princesas Disney', CURRENT_DATE, 'Maria Clara Silva'),
    ('Safari Aventura', CURRENT_DATE, 'Lucas Oliveira'),
    ('Homem-Aranha', CURRENT_DATE + 1, 'Pedro Henrique'),
    ('Chá de Bebê Ursinho', CURRENT_DATE + 1, 'Fernanda Costa'),
    ('Neon Balada Glow', CURRENT_DATE + 3, 'Camila Rocha'),
    ('Homem-Aranha', CURRENT_DATE + 7, 'Rafael Mendes'),
    ('Frozen Reino de Gelo', CURRENT_DATE + 7, 'Beatriz Almeida')
) AS v(decoration_name, event_date, customer_name)
JOIN decorations d ON LOWER(d.name) = LOWER(v.decoration_name)
ON CONFLICT (decoration_id, event_date) DO NOTHING;
