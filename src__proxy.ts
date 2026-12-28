import type { NextRequest } from "next/server";
import { refreshSupabaseSession } from "@/lib/supabase/middleware";

export async function proxy(request: NextRequest) {
  return refreshSupabaseSession(request);
}

export const config = {
  matcher: [
    /*
     * Ignora arquivos estáticos, imagens e binários WASM do Stockfish
     * para evitar overhead desnecessário de CPU/edge.
     */
    "/((?!_next/static|_next/image|stockfish|favicon.ico|manifest.webmanifest|.*\\.(?:svg|png|jpg|jpeg|gif|webp|wasm|js)$).*)",
  ],
};
