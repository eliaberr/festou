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
  .min(1, 'A URL da imagem é obrigatória.')
  .max(1000, 'URL da imagem muito longa.')
  .refine((val) => {
    if (val.startsWith('/images/')) return !val.includes('..');
    try {
      const parsed = new URL(val);
      return parsed.protocol === 'https:' || parsed.protocol === 'http:';
    } catch {
      return false;
    }
  }, 'Informe uma URL válida (http://, https:// ou /images/...).');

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

const optionalRankSchema = z.preprocess(
  (val) => {
    if (val === '' || val === null || val === undefined) return null;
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

const optionalCategoryIdSchema = z.preprocess(
  (val) => {
    if (val === '' || val === null || val === undefined) return null;
    const parsed = Number(val);
    return Number.isNaN(parsed) ? val : parsed;
  },
  z.number().int().positive('Categoria inválida.').nullable().optional()
);

export const createDecorationSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'O nome do tema deve ter pelo menos 2 caracteres.')
    .max(150, 'O nome do tema deve ter no máximo 150 caracteres.'),
  description: z.string().trim().max(2000).default(''),
  price: z.coerce
    .number()
    .finite('Valor inválido.')
    .min(0, 'O valor não pode ser negativo.')
    .max(999999.99, 'Valor acima do limite permitido.'),
  image_url: safeImageUrlSchema,
  category_id: optionalCategoryIdSchema,
  rent_rank: optionalRankSchema,
  trend_rank: optionalRankSchema,
  is_active: z.boolean().default(true),
});

export const updateDecorationSchema = createDecorationSchema.partial();

export const adminReservationsQuerySchema = z.object({
  date: dateStringSchema.optional(),
  decorationId: positiveIntSchema.optional(),
});
