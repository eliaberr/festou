import type {
  AdminAuthResponse,
  Category,
  Decoration,
  DecorationPayload,
  Reservation,
} from '../types';

export class ApiError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function requestJson<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(url, {
    ...options,
    headers,
    credentials: 'include',
  });

  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const errBody = payload as { error?: { code?: string; message?: string } } | null;
    throw new ApiError(
      response.status,
      errBody?.error?.code ?? 'REQUEST_ERROR',
      errBody?.error?.message ?? `Erro na requisição (${response.status}).`
    );
  }

  return payload as T;
}

export interface DecorationFilterParams {
  date: string;
  search?: string;
  letter?: string | null;
  categoryId?: number | null;
}

export async function fetchCategories(signal?: AbortSignal): Promise<Category[]> {
  const res = await requestJson<{ data: Category[] }>('/api/categories', { signal });
  return res.data;
}

export async function fetchDecorations(
  filters: DecorationFilterParams,
  signal?: AbortSignal
): Promise<{ date: string; total: number; data: Decoration[] }> {
  const params = new URLSearchParams();
  params.set('date', filters.date);
  if (filters.search && filters.search.trim().length > 0) {
    params.set('search', filters.search.trim());
  }
  if (filters.letter) {
    params.set('letter', filters.letter);
  }
  if (filters.categoryId !== null && filters.categoryId !== undefined) {
    params.set('categoryId', String(filters.categoryId));
  }
  return requestJson<{ date: string; total: number; data: Decoration[] }>(
    `/api/decorations?${params.toString()}`,
    { signal }
  );
}

export async function createReservation(input: {
  decoration_id: number;
  event_date: string;
  customer_name: string;
}): Promise<Reservation> {
  const res = await requestJson<{ data: Reservation }>('/api/reservations', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return res.data;
}

// ==================== AUTH ====================

export async function fetchAdminSession(): Promise<AdminAuthResponse> {
  return requestJson<AdminAuthResponse>('/api/auth/me');
}

export async function loginAdmin(email: string, password: string): Promise<AdminAuthResponse> {
  return requestJson<AdminAuthResponse>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
}

export async function logoutAdmin(): Promise<void> {
  await requestJson<{ ok: boolean }>('/api/auth/logout', { method: 'POST' });
}

// ==================== ADMIN CRUD ====================

export async function fetchNextDecorationCode(): Promise<string> {
  const res = await requestJson<{ code: string }>('/api/admin/decorations/next-code');
  return res.code;
}

export async function uploadAdminDecorationImage(file: File): Promise<string> {
  const response = await fetch('/api/admin/uploads/image', {
    method: 'POST',
    headers: {
      'Content-Type': file.type,
    },
    body: file,
    credentials: 'include',
  });

  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const errBody = payload as { error?: { code?: string; message?: string } } | null;
    throw new ApiError(
      response.status,
      errBody?.error?.code ?? 'UPLOAD_ERROR',
      errBody?.error?.message ?? `Erro ao enviar imagem (${response.status}).`
    );
  }

  const data = payload as { data: { image_url: string } };
  return data.data.image_url;
}

export async function fetchAdminDecorations(): Promise<Decoration[]> {
  const res = await requestJson<{ data: Decoration[] }>('/api/admin/decorations');
  return res.data;
}

export async function createAdminDecoration(payload: DecorationPayload): Promise<Decoration> {
  const res = await requestJson<{ data: Decoration }>('/api/admin/decorations', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function updateAdminDecoration(
  id: number,
  payload: Partial<DecorationPayload>
): Promise<Decoration> {
  const res = await requestJson<{ data: Decoration }>(`/api/admin/decorations/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
  return res.data;
}

export async function deleteAdminDecoration(id: number): Promise<void> {
  await requestJson<{ deletedId: number }>(`/api/admin/decorations/${id}`, {
    method: 'DELETE',
  });
}

export async function fetchAdminCategories(): Promise<Category[]> {
  const res = await requestJson<{ data: Category[] }>('/api/admin/categories');
  return res.data;
}

export async function createAdminCategory(name: string): Promise<Category> {
  const res = await requestJson<{ data: Category }>('/api/admin/categories', {
    method: 'POST',
    body: JSON.stringify({ name }),
  });
  return res.data;
}

export async function updateAdminCategory(id: number, name: string): Promise<Category> {
  const res = await requestJson<{ data: Category }>(`/api/admin/categories/${id}`, {
    method: 'PUT',
    body: JSON.stringify({ name }),
  });
  return res.data;
}

export async function deleteAdminCategory(id: number): Promise<void> {
  await requestJson<{ deletedId: number }>(`/api/admin/categories/${id}`, {
    method: 'DELETE',
  });
}

export async function fetchAdminReservations(params?: {
  date?: string;
  decorationId?: number;
}): Promise<Reservation[]> {
  const search = new URLSearchParams();
  if (params?.date) search.set('date', params.date);
  if (params?.decorationId) search.set('decorationId', String(params.decorationId));
  const query = search.toString() ? `?${search.toString()}` : '';
  const res = await requestJson<{ data: Reservation[] }>(`/api/admin/reservations${query}`);
  return res.data;
}

export async function createAdminReservation(input: {
  decoration_id: number;
  event_date: string;
  customer_name: string;
}): Promise<Reservation> {
  const res = await requestJson<{ data: Reservation }>('/api/admin/reservations', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return res.data;
}

export async function deleteAdminReservation(id: number): Promise<void> {
  await requestJson<{ deletedId: number }>(`/api/admin/reservations/${id}`, {
    method: 'DELETE',
  });
}
