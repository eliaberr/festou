import type { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';

export class AppError extends Error {
  statusCode: number;
  code: string;
  details?: unknown;

  constructor(statusCode: number, code: string, message: string, details?: unknown) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

interface PgError {
  code?: string;
  constraint?: string;
  detail?: string;
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      error: {
        code: err.code,
        message: err.message,
        ...(err.details !== undefined ? { details: err.details } : {}),
      },
    });
    return;
  }

  if (err instanceof ZodError) {
    res.status(422).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: err.issues[0]?.message ?? 'Dados inválidos.',
        details: err.flatten().fieldErrors,
      },
    });
    return;
  }

  const pgErr = err as PgError;
  if (pgErr && typeof pgErr.code === 'string') {
    if (pgErr.code === '23505') {
      let message = 'Já existe um registro com esses dados.';
      if (pgErr.constraint === 'uq_reservations_decoration_date') {
        message = 'Esta decoração já está reservada para a data selecionada.';
      } else if (pgErr.constraint === 'idx_decorations_code_unique') {
        message = 'Já existe uma decoração cadastrada com este código.';
      }
      res.status(409).json({
        error: { code: 'CONFLICT', message },
      });
      return;
    }
    if (pgErr.code === '23503') {
      res.status(400).json({
        error: {
          code: 'INVALID_REFERENCE',
          message: 'Referência inválida. Verifique se o item relacionado existe.',
        },
      });
      return;
    }
    if (pgErr.code === '22P02') {
      res.status(400).json({
        error: {
          code: 'INVALID_INPUT',
          message: 'Formato de dado inválido enviado na requisição.',
        },
      });
      return;
    }
  }

  console.error('Unhandled error:', err);
  res.status(500).json({
    error: {
      code: 'INTERNAL_ERROR',
      message: 'Erro interno ao processar a solicitação.',
    },
  });
}

export function asyncHandler<T extends Request = Request>(
  fn: (req: T, res: Response, next: NextFunction) => Promise<void>
) {
  return (req: T, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}
