import { NextResponse } from "next/server";
import { z } from "zod";
import { isMockPaymentsEnabled, isSupabasePublicConfigured } from "@/lib/env";
import { createPixCharge } from "@/lib/payments/providers";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const demoBodySchema = z
  .object({
    email: z.string().email().optional(),
    displayName: z.string().min(1).max(60).optional(),
    userId: z.string().min(1).max(80).optional(),
  })
  .optional();

export async function POST(request: Request) {
  try {
    const supabase = await createSupabaseServerClient();

    if (isSupabasePublicConfigured() && supabase) {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        return NextResponse.json(
          { error: "Faça login antes de gerar a cobrança PIX." },
          { status: 401 }
        );
      }

      const { data: profile } = await supabase
        .from("profiles")
        .select("display_name, is_pro")
        .eq("id", user.id)
        .maybeSingle();

      if (profile?.is_pro) {
        return NextResponse.json(
          { error: "Sua conta já possui acesso vitalício ativo." },
          { status: 409 }
        );
      }

      const charge = await createPixCharge({
        userId: user.id,
        email: user.email || "jogador@xeque2.com.br",
        displayName: profile?.display_name || user.email?.split("@")[0] || "Jogador",
      });
      return NextResponse.json(charge);
    }

    // Modo Demo Local (somente quando Supabase ainda não foi configurado e MOCK_PAYMENTS=true)
    if (!isMockPaymentsEnabled()) {
      return NextResponse.json(
        {
          error:
            "Pagamentos simulados estão desativados. Defina MOCK_PAYMENTS=true no .env.local para testar localmente ou configure o Supabase + provedor PIX em produção.",
        },
        { status: 503 }
      );
    }

    let rawBody: unknown = undefined;
    try {
      rawBody = await request.json();
    } catch {
      rawBody = undefined;
    }
    const parsed = demoBodySchema.safeParse(rawBody);
    const data = parsed.success ? parsed.data : undefined;

    const charge = await createPixCharge({
      userId: data?.userId || "demo-local-user",
      email: data?.email || "demo@xeque2.com.br",
      displayName: data?.displayName || "Jogador Demo",
    });
    return NextResponse.json(charge);
  } catch (err) {
    console.error("[create-pix] erro:", err);
    return NextResponse.json(
      { error: "Não foi possível gerar o QR Code PIX agora. Tente novamente." },
      { status: 500 }
    );
  }
}
