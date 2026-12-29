export interface Category {
  id: number;
  name: string;
  created_at: string;
  decoration_count?: number;
}

export interface Decoration {
  id: number;
  code: string | null;
  name: string;
  description: string;
  price: number;
  image_url: string;
  original_image_url?: string | null;
  category_id: number | null;
  category_name: string | null;
  rent_rank: number | null;
  trend_rank: number | null;
  is_active: boolean;
  is_reserved?: boolean;
  created_at: string;
}

export interface Reservation {
  id: number;
  decoration_id: number;
  decoration_name?: string;
  decoration_image_url?: string;
  event_date: string;
  customer_name: string;
  created_at: string;
}

export interface AdminUser {
  id: number;
  name: string;
  email: string;
}

export interface AdminSessionInfo {
  expiresAt: string;
  idleExpiresAt: string;
  jwtTtlSeconds?: number;
  idleTimeoutSeconds?: number;
}

export interface AdminAuthResponse {
  admin: AdminUser;
  session: AdminSessionInfo;
}

export interface DecorationPayload {
  code?: string | null;
  name: string;
  description: string;
  price: number;
  image_url: string;
  category_id: number | null;
  rent_rank: number | null;
  trend_rank: number | null;
  is_active: boolean;
}
