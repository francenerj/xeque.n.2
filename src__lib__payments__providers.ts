import crypto from "node:crypto";
import QRCode from "qrcode";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import {
  isMockPaymentsEnabled,
  isSupabaseAdminConfigured,
  LIFETIME_PRICE_CENTS,
} from "@/lib/env";
import { buildPixBrCode } from "./pixPayload";
import type { PaymentProvider, PaymentStatus, PixChargeResponse } from "@/types/database";

export interface StoredMockCharge {
  chargeId: string;
  userId: string;
  provider: PaymentProvider;
  status: PaymentStatus;
  amountCents: number;
  brCode: string;
  expiresAt: string;
  paidAt: string | null;
}

// Store em memória usado SOMENTE em modo dev/mock quando Supabase admin não está configurado
const globalForMocks = globalThis as typeof globalThis & {
  __xeque2MockCharges?: Map<string, StoredMockCharge>;
};

export function getMockChargeStore(): Map<string, StoredMockCharge> {
  if (!globalForMocks.__xeque2MockCharges) {
    globalForMocks.__xeque2MockCharges = new Map();
  }
  return globalForMocks.__xeque2MockCharges;
}

export function getSupabaseAdmin(): SupabaseClient | null {
  if (!isSupabaseAdminConfigured()) return null;
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    }
  );
}

export async function generateQrDataUrl(payload: string): Promise<string> {
  return QRCode.toDataURL(payload, {
    width: 280,
    margin: 2,
    color: {
      dark: "#090b10",
      light: "#ffffff",
    },
    errorCorrectionLevel: "M",
  });
}

export async function createPixCharge(params: {
  userId: string;
  email: string;
  displayName: string;
}): Promise<PixChargeResponse> {
  const mockMode = isMockPaymentsEnabled();
  const configuredProvider = (process.env.PAYMENT_PROVIDER || "mercadopago") as PaymentProvider;
  const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();

  if (mockMode) {
    const chargeId = crypto.randomUUID();
    const txId = `XQ2${chargeId.replace(/-/g, "").slice(0, 18).toUpperCase()}`;
    const brCode = buildPixBrCode({
      pixKey: process.env.PIX_MOCK_KEY || "pix@xeque2.com.br",
      merchantName: "XEQUE2 XADREZ",
      merchantCity: "SAO PAULO",
      amountCents: LIFETIME_PRICE_CENTS,
      txId,
    });

    const admin = getSupabaseAdmin();
    if (admin) {
      await admin.from("payment_charges").insert({
        id: chargeId,
        user_id: params.userId,
        provider: "mock",
        external_id: txId,
        amount_cents: LIFETIME_PRICE_CENTS,
        currency: "BRL",
        status: "pending",
        br_code: brCode,
        expires_at: expiresAt,
        metadata: { email: params.email, mock: true },
      });
    } else {
      getMockChargeStore().set(chargeId, {
        chargeId,
        userId: params.userId,
        provider: "mock",
        status: "pending",
        amountCents: LIFETIME_PRICE_CENTS,
        brCode,
        expiresAt,
        paidAt: null,
      });
    }

    const qrCodeDataUrl = await generateQrDataUrl(brCode);
    return {
      chargeId,
      provider: "mock",
      status: "pending",
      amountCents: LIFETIME_PRICE_CENTS,
      brCode,
      qrCodeDataUrl,
      expiresAt,
      mockEnabled: true,
    };
  }

  if (configuredProvider === "mercadopago") {
    return createMercadoPagoPix({ ...params, expiresAt });
  }

  if (configuredProvider === "asaas") {
    return createAsaasPix({ ...params, expiresAt });
  }

  throw new Error(`Provedor de pagamento desconhecido: ${configuredProvider}`);
}

async function createMercadoPagoPix(params: {
  userId: string;
  email: string;
  displayName: string;
  expiresAt: string;
}): Promise<PixChargeResponse> {
  const token = process.env.MERCADOPAGO_ACCESS_TOKEN;
  if (!token) {
    throw new Error("MERCADOPAGO_ACCESS_TOKEN não configurado no servidor.");
  }

  const idempotencyKey = crypto.randomUUID();
  const res = await fetch("https://api.mercadopago.com/v1/payments", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      "X-Idempotency-Key": idempotencyKey,
    },
    body: JSON.stringify({
      transaction_amount: 2.0,
      description: "Xeque2 — Acesso Vitalício",
      payment_method_id: "pix",
      date_of_expiration: params.expiresAt,
      external_reference: params.userId,
      payer: {
        email: params.email,
        first_name: params.displayName.slice(0, 40),
      },
      notification_url: `${(process.env.NEXT_PUBLIC_APP_URL || "").replace(/\/+$/, "")}/api/payments/webhook/mercadopago`,
    }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Erro Mercado Pago (${res.status}): ${text.slice(0, 200)}`);
  }

  const data = (await res.json()) as {
    id: number;
    point_of_interaction?: {
      transaction_data?: { qr_code?: string; qr_code_base64?: string };
    };
  };

  const brCode = data.point_of_interaction?.transaction_data?.qr_code ?? "";
  const mpBase64 = data.point_of_interaction?.transaction_data?.qr_code_base64;
  const qrCodeDataUrl = mpBase64
    ? `data:image/png;base64,${mpBase64}`
    : await generateQrDataUrl(brCode);

  const chargeId = crypto.randomUUID();
  const admin = getSupabaseAdmin();
  if (admin) {
    await admin.from("payment_charges").insert({
      id: chargeId,
      user_id: params.userId,
      provider: "mercadopago",
      external_id: String(data.id),
      amount_cents: LIFETIME_PRICE_CENTS,
      currency: "BRL",
      status: "pending",
      br_code: brCode,
      expires_at: params.expiresAt,
      metadata: { mp_payment_id: data.id },
    });
  }

  return {
    chargeId,
    provider: "mercadopago",
    status: "pending",
    amountCents: LIFETIME_PRICE_CENTS,
    brCode,
    qrCodeDataUrl,
    expiresAt: params.expiresAt,
    mockEnabled: false,
  };
}

async function createAsaasPix(params: {
  userId: string;
  email: string;
  displayName: string;
  expiresAt: string;
}): Promise<PixChargeResponse> {
  const apiKey = process.env.ASAAS_API_KEY;
  const baseUrl = (process.env.ASAAS_API_URL || "https://api.asaas.com/v3").replace(/\/+$/, "");
  if (!apiKey) {
    throw new Error("ASAAS_API_KEY não configurada no servidor.");
  }

  // Nota: em produção com Asaas, vincule/reaproveite o customerId do usuário antes de criar a cobrança.
  const customerRes = await fetch(`${baseUrl}/customers`, {
    method: "POST",
    headers: { "Content-Type": "application/json", access_token: apiKey },
    body: JSON.stringify({
      name: params.displayName,
      email: params.email,
      externalReference: params.userId,
    }),
  });
  if (!customerRes.ok) {
    throw new Error(`Erro ao criar cliente Asaas (${customerRes.status}).`);
  }
  const customer = (await customerRes.json()) as { id: string };

  const dueDate = new Date().toISOString().slice(0, 10);
  const chargeRes = await fetch(`${baseUrl}/payments`, {
    method: "POST",
    headers: { "Content-Type": "application/json", access_token: apiKey },
    body: JSON.stringify({
      customer: customer.id,
      billingType: "PIX",
      value: 2.0,
      dueDate,
      description: "Xeque2 — Acesso Vitalício",
      externalReference: params.userId,
    }),
  });
  if (!chargeRes.ok) {
    throw new Error(`Erro ao criar cobrança Asaas (${chargeRes.status}).`);
  }
  const charge = (await chargeRes.json()) as { id: string };

  const qrRes = await fetch(`${baseUrl}/payments/${charge.id}/pixQrCode`, {
    headers: { access_token: apiKey },
  });
  if (!qrRes.ok) {
    throw new Error(`Erro ao obter QR Code Asaas (${qrRes.status}).`);
  }
  const qr = (await qrRes.json()) as { payload: string; encodedImage?: string };
  const qrCodeDataUrl = qr.encodedImage
    ? `data:image/png;base64,${qr.encodedImage}`
    : await generateQrDataUrl(qr.payload);

  const chargeId = crypto.randomUUID();
  const admin = getSupabaseAdmin();
  if (admin) {
    await admin.from("payment_charges").insert({
      id: chargeId,
      user_id: params.userId,
      provider: "asaas",
      external_id: charge.id,
      amount_cents: LIFETIME_PRICE_CENTS,
      currency: "BRL",
      status: "pending",
      br_code: qr.payload,
      expires_at: params.expiresAt,
      metadata: { asaas_payment_id: charge.id },
    });
  }

  return {
    chargeId,
    provider: "asaas",
    status: "pending",
    amountCents: LIFETIME_PRICE_CENTS,
    brCode: qr.payload,
    qrCodeDataUrl,
    expiresAt: params.expiresAt,
    mockEnabled: false,
  };
}

export async function activateLifetimePro(params: {
  userId: string;
  provider: PaymentProvider;
  externalReference: string;
  chargeId?: string;
}): Promise<void> {
  const now = new Date().toISOString();
  const admin = getSupabaseAdmin();

  if (admin) {
    if (params.chargeId) {
      await admin
        .from("payment_charges")
        .update({ status: "paid", paid_at: now })
        .eq("id", params.chargeId);
    } else {
      await admin
        .from("payment_charges")
        .update({ status: "paid", paid_at: now })
        .eq("external_id", params.externalReference);
    }

    await admin
      .from("profiles")
      .update({
        is_pro: true,
        pro_activated_at: now,
        payment_provider: params.provider,
        payment_reference: params.externalReference,
      })
      .eq("id", params.userId);
    return;
  }

  if (params.chargeId) {
    const store = getMockChargeStore();
    const record = store.get(params.chargeId);
    if (record) {
      record.status = "paid";
      record.paidAt = now;
    }
  }
}

export function safeEqualStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Validação da assinatura HMAC-SHA256 do Mercado Pago (`x-signature` + `x-request-id`).
 * Segue a especificação oficial: manifest = `id:{data.id};request-id:{x-request-id};ts:{ts};`
 */
export function verifyMercadoPagoSignature(params: {
  secret: string;
  xSignature: string | null;
  xRequestId: string | null;
  dataId: string | null;
}): boolean {
  if (!params.xSignature || !params.dataId) return false;
  const parts = Object.fromEntries(
    params.xSignature.split(",").map((kv) => {
      const [k, v] = kv.trim().split("=");
      return [k, v];
    })
  );
  const ts = parts.ts;
  const v1 = parts.v1;
  if (!ts || !v1) return false;

  const manifest = `id:${params.dataId};request-id:${params.xRequestId ?? ""};ts:${ts};`;
  const digest = crypto.createHmac("sha256", params.secret).update(manifest).digest("hex");
  return safeEqualStrings(digest, v1);
}
