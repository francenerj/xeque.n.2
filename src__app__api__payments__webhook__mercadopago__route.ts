import { NextResponse } from "next/server";
import { activateLifetimePro, verifyMercadoPagoSignature } from "@/lib/payments/providers";

export async function POST(request: Request) {
  const webhookSecret = process.env.MERCADOPAGO_WEBHOOK_SECRET;
  const accessToken = process.env.MERCADOPAGO_ACCESS_TOKEN;

  if (!webhookSecret || !accessToken) {
    return NextResponse.json({ error: "Webhook Mercado Pago não configurado." }, { status: 503 });
  }

  const url = new URL(request.url);
  let body: { data?: { id?: string | number }; type?: string; action?: string } = {};
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }

  const dataId = String(url.searchParams.get("data.id") ?? body.data?.id ?? "");
  const isValid = verifyMercadoPagoSignature({
    secret: webhookSecret,
    xSignature: request.headers.get("x-signature"),
    xRequestId: request.headers.get("x-request-id"),
    dataId,
  });

  if (!isValid) {
    return NextResponse.json({ error: "Assinatura inválida." }, { status: 401 });
  }

  if (!dataId) {
    return NextResponse.json({ received: true });
  }

  // Confirma status diretamente na API oficial do Mercado Pago (nunca confie apenas no payload do webhook)
  const paymentRes = await fetch(`https://api.mercadopago.com/v1/payments/${encodeURIComponent(dataId)}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!paymentRes.ok) {
    return NextResponse.json({ error: "Falha ao consultar pagamento." }, { status: 502 });
  }

  const payment = (await paymentRes.json()) as {
    status?: string;
    transaction_amount?: number;
    external_reference?: string;
    currency_id?: string;
  };

  if (
    payment.status === "approved" &&
    payment.currency_id === "BRL" &&
    Number(payment.transaction_amount) >= 2 &&
    payment.external_reference
  ) {
    await activateLifetimePro({
      userId: payment.external_reference,
      provider: "mercadopago",
      externalReference: dataId,
    });
  }

  return NextResponse.json({ received: true });
}
