import { NextResponse } from "next/server";
import { z } from "zod";
import { isMockPaymentsEnabled, isSupabasePublicConfigured } from "@/lib/env";
import { activateLifetimePro, getMockChargeStore } from "@/lib/payments/providers";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const bodySchema = z.object({
  chargeId: z.string().uuid(),
});

export async function POST(request: Request) {
  if (!isMockPaymentsEnabled()) {
    return NextResponse.json(
      { error: "Confirmação simulada desabilitada neste ambiente." },
      { status: 403 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Corpo JSON inválido." }, { status: 400 });
  }

  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "chargeId inválido." }, { status: 400 });
  }

  const { chargeId } = parsed.data;
  const supabase = await createSupabaseServerClient();

  if (isSupabasePublicConfigured() && supabase) {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
    }

    const { data: charge } = await supabase
      .from("payment_charges")
      .select("id, user_id, external_id, provider, status")
      .eq("id", chargeId)
      .eq("user_id", user.id)
      .maybeSingle();

    if (!charge) {
      return NextResponse.json({ error: "Cobrança não encontrada." }, { status: 404 });
    }

    await activateLifetimePro({
      userId: user.id,
      provider: "mock",
      externalReference: charge.external_id || charge.id,
      chargeId: charge.id,
    });

    return NextResponse.json({ ok: true, status: "paid", isPro: true });
  }

  const record = getMockChargeStore().get(chargeId);
  if (!record) {
    return NextResponse.json({ error: "Cobrança mock não encontrada." }, { status: 404 });
  }

  await activateLifetimePro({
    userId: record.userId,
    provider: "mock",
    externalReference: chargeId,
    chargeId,
  });

  return NextResponse.json({ ok: true, status: "paid", isPro: true });
}
