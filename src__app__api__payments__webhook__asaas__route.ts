import { NextResponse } from "next/server";
import { activateLifetimePro, safeEqualStrings } from "@/lib/payments/providers";

export async function POST(request: Request) {
  const expectedToken = process.env.ASAAS_WEBHOOK_TOKEN;
  if (!expectedToken) {
    return NextResponse.json({ error: "Webhook Asaas não configurado." }, { status: 503 });
  }

  const providedToken = request.headers.get("asaas-access-token") ?? "";
  if (!providedToken || !safeEqualStrings(providedToken, expectedToken)) {
    return NextResponse.json({ error: "Token de webhook inválido." }, { status: 401 });
  }

  let body: {
    event?: string;
    payment?: {
      id?: string;
      status?: string;
      value?: number;
      externalReference?: string;
    };
  } = {};

  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }

  const event = body.event;
  const payment = body.payment;

  if (
    (event === "PAYMENT_RECEIVED" || event === "PAYMENT_CONFIRMED") &&
    payment?.id &&
    payment?.externalReference &&
    Number(payment.value) >= 2
  ) {
    await activateLifetimePro({
      userId: payment.externalReference,
      provider: "asaas",
      externalReference: payment.id,
    });
  }

  return NextResponse.json({ received: true });
}
