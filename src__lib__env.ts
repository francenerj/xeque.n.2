export function isSupabasePublicConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return Boolean(url && anonKey && url.startsWith("https://"));
}

export function isSupabaseAdminConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return Boolean(url && serviceKey && url.startsWith("https://"));
}

export function isMockPaymentsEnabled(): boolean {
  // Em servidor, MOCK_PAYMENTS tem precedência; no cliente, usa NEXT_PUBLIC_MOCK_PAYMENTS
  if (typeof window === "undefined") {
    if (process.env.MOCK_PAYMENTS === "false") return false;
    if (process.env.MOCK_PAYMENTS === "true") return true;
    return process.env.NODE_ENV !== "production";
  }
  return process.env.NEXT_PUBLIC_MOCK_PAYMENTS !== "false";
}

export function getAppUrl(): string {
  return (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/+$/, "");
}

export const LIFETIME_PRICE_CENTS = 200;
export const LIFETIME_PRICE_BRL = "R$ 2,00";
