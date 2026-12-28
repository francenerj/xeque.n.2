import { NextResponse } from "next/server";
import { z } from "zod";
import { isSupabasePublicConfigured } from "@/lib/env";
import { getMockChargeStore } from "@/lib/payments/providers";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const querySchema = z.object({
  chargeId: z.string().uuid(),
});

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const parsed = querySchema.safeParse({ chargeId: searchParams.get("chargeId") });
  if (!parsed.success) {
    return NextResponse.json({ error: "Identificador de cobrança inválido." }, { status: 400 });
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
      .select("id, status, paid_at, expires_at")
      .eq("id", chargeId)
      .eq("user_id", user.id)
      .maybeSingle();

    if (!charge) {
      return NextResponse.json({ error: "Cobrança não encontrada." }, { status: 404 });
    }

    return NextResponse.json({
      chargeId: charge.id,
      status: charge.status,
      paidAt: charge.paid_at,
      expiresAt: charge.expires_at,
    });
  }

  const mock = getMockChargeStore().get(chargeId);
  if (!mock) {
    return NextResponse.json({ error: "Cobrança de demonstração não encontrada." }, { status: 404 });
  }

  return NextResponse.json({
    chargeId: mock.chargeId,
    status: mock.status,
    paidAt: mock.paidAt,
    expiresAt: mock.expiresAt,
  });
}
