import { z } from 'zod';

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export function isValidCalendarDate(value: string): boolean {
  if (!DATE_REGEX.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export const dateStringSchema = z
  .string()
  .trim()
  .refine(isValidCalendarDate, 'Data inválida. Use o formato YYYY-MM-DD.');

export const positiveIntSchema = z.coerce
  .number()
  .int()
  .positive('ID deve ser um número inteiro positivo.');

export const safeImageUrlSchema = z
  .string()
  .trim()
  .min(1, 'A imagem da decoração é obrigatória.')
  .max(1000, 'Caminho da imagem muito longo.')
  .refine((val) => {
    if (val.startsWith('/images/') || val.startsWith('/api/uploads/')) {
      return !val.includes('..');
    }
    try {
      const parsed = new URL(val);
      return parsed.protocol === 'https:' || parsed.protocol === 'http:';
    } catch {
      return false;
    }
  }, 'Envie uma imagem válida ou informe um caminho válido.');

export const decorationsQuerySchema = z.object({
  date: dateStringSchema.optional(),
  search: z.string().trim().max(120).optional(),
  letter: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]$/, 'A letra deve estar entre A e Z.')
    .optional(),
  categoryId: positiveIntSchema.optional(),
});

export const createReservationSchema = z.object({
  decoration_id: positiveIntSchema,
  event_date: dateStringSchema,
  customer_name: z
    .string()
    .trim()
    .min(2, 'Informe o nome completo (mínimo 2 caracteres).')
    .max(150, 'O nome deve ter no máximo 150 caracteres.'),
});

export const loginSchema = z.object({
  email: z.string().trim().email('E-mail inválido.').max(180),
  password: z.string().min(1, 'Informe a senha.').max(200),
});

export const createCategorySchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'O nome da categoria deve ter pelo menos 2 caracteres.')
    .max(100, 'O nome da categoria deve ter no máximo 100 caracteres.'),
});

export const updateCategorySchema = createCategorySchema;

const nullableRankSchema = z.preprocess(
  (val) => {
    if (val === undefined) return undefined;
    if (val === '' || val === null) return null;
    const parsed = Number(val);
    return Number.isNaN(parsed) ? val : parsed;
  },
  z
    .number()
    .int('O ranking deve ser um número inteiro.')
    .positive('O ranking deve ser maior que zero.')
    .nullable()
    .optional()
);

const nullableCategoryIdSchema = z.preprocess(
  (val) => {
    if (val === undefined) return undefined;
    if (val === '' || val === null) return null;
    const parsed = Number(val);
    return Number.isNaN(parsed) ? val : parsed;
  },
  z.number().int().positive('Categoria inválida.').nullable().optional()
);

const decorationNameSchema = z
  .string()
  .trim()
  .min(2, 'O nome do tema deve ter pelo menos 2 caracteres.')
  .max(150, 'O nome do tema deve ter no máximo 150 caracteres.');

const decorationPriceSchema = z.coerce
  .number()
  .finite('Valor inválido.')
  .min(0, 'O valor não pode ser negativo.')
  .max(999999.99, 'Valor acima do limite permitido.');

const nullableCodeSchema = z.preprocess(
  (val) => {
    if (val === undefined) return undefined;
    if (val === null) return null;
    if (typeof val === 'string') {
      const trimmed = val.trim();
      return trimmed === '' ? null : trimmed;
    }
    return val;
  },
  z
    .string()
    .max(40, 'O código deve ter no máximo 40 caracteres.')
    .regex(
      /^[A-Za-z0-9_-]+$/,
      'O código deve conter apenas letras, números, hífen ou underline.'
    )
    .nullable()
    .optional()
);

export const createDecorationSchema = z.object({
  code: nullableCodeSchema,
  name: decorationNameSchema,
  description: z.string().trim().max(2000).default(''),
  price: decorationPriceSchema,
  image_url: safeImageUrlSchema,
  category_id: nullableCategoryIdSchema,
  rent_rank: nullableRankSchema,
  trend_rank: nullableRankSchema,
  is_active: z.boolean().default(true),
});

export const updateDecorationSchema = z.object({
  code: nullableCodeSchema,
  name: decorationNameSchema.optional(),
  description: z.string().trim().max(2000).optional(),
  price: decorationPriceSchema.optional(),
  image_url: safeImageUrlSchema.optional(),
  category_id: nullableCategoryIdSchema,
  rent_rank: nullableRankSchema,
  trend_rank: nullableRankSchema,
  is_active: z.boolean().optional(),
});

export const adminReservationsQuerySchema = z.object({
  date: dateStringSchema.optional(),
  decorationId: positiveIntSchema.optional(),
});
