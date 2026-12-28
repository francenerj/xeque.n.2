"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2, Mail, ShieldCheck, Sparkles, Swords } from "lucide-react";
import { useAuth } from "@/components/auth/AuthProvider";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawNext = searchParams.get("next") ?? "/dashboard";
  const nextPath = rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : "/dashboard";

  const { signInWithEmail, signUpWithEmail, signInWithGoogle, enterDemoAccount, isDemoMode } =
    useAuth();

  const [mode, setMode] = useState<"login" | "signup">("login");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(
    searchParams.get("error") === "auth_callback"
      ? "Não foi possível concluir o login social. Tente novamente."
      : null
  );
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);
    setSubmitting(true);

    try {
      if (mode === "login") {
        const res = await signInWithEmail(email.trim(), password);
        if (res.error) {
          setError(res.error);
          return;
        }
        router.push(nextPath);
      } else {
        const res = await signUpWithEmail(email.trim(), password, displayName);
        if (res.error) {
          setError(res.error);
          return;
        }
        if (res.needsConfirmation) {
          setInfoMessage(
            "Conta criada! Verifique sua caixa de entrada para confirmar o e-mail e liberar o acesso."
          );
          return;
        }
        router.push(nextPath);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogle = async () => {
    setError(null);
    const res = await signInWithGoogle();
    if (res.error) setError(res.error);
  };

  const handleDemo = () => {
    enterDemoAccount(displayName.trim() || "Enxadrista Demo");
    router.push(nextPath);
  };

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-6 rounded-3xl border border-white/10 bg-[#10141d] p-6 shadow-2xl sm:p-8">
      <div className="flex flex-col items-center text-center">
        <Link
          href="/"
          className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-400 to-emerald-600 text-[#052e1c] shadow-lg shadow-emerald-500/20"
        >
          <Swords className="h-6 w-6" strokeWidth={2.5} />
        </Link>
        <h1 className="text-2xl font-black tracking-tight text-white">
          {mode === "login" ? "Entrar no Xeque2" : "Criar conta no Xeque2"}
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Xadrez completo, sem mensalidade, pelo preço de uma bala.
        </p>
      </div>

      {isDemoMode && (
        <div className="rounded-xl border border-cyan-500/30 bg-cyan-500/10 p-3 text-xs text-cyan-200">
          <strong>Modo Demo Local ativo:</strong> as chaves do Supabase ainda não foram definidas.
          Você pode entrar com qualquer e-mail ou clicar em <strong>Explorar Demo Local</strong>.
        </div>
      )}

      {/* Abas Entrar / Criar conta */}
      <div className="grid grid-cols-2 rounded-xl border border-white/10 bg-[#090b10] p-1">
        <button
          type="button"
          onClick={() => {
            setMode("login");
            setError(null);
          }}
          className={`rounded-lg py-2 text-xs font-bold transition ${
            mode === "login" ? "bg-emerald-500 text-[#052e1c]" : "text-slate-400 hover:text-white"
          }`}
        >
          Já tenho conta
        </button>
        <button
          type="button"
          onClick={() => {
            setMode("signup");
            setError(null);
          }}
          className={`rounded-lg py-2 text-xs font-bold transition ${
            mode === "signup"
              ? "bg-emerald-500 text-[#052e1c]"
              : "text-slate-400 hover:text-white"
          }`}
        >
          Criar conta
        </button>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
        {mode === "signup" && (
          <div>
            <label htmlFor="auth-name" className="mb-1 block text-xs font-medium text-slate-300">
              Seu nome ou apelido
            </label>
            <input
              id="auth-name"
              type="text"
              required
              minLength={2}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Ex.: MestreCapivara"
              className="w-full rounded-xl border border-white/10 bg-[#090b10] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-600"
            />
          </div>
        )}

        <div>
          <label htmlFor="auth-email" className="mb-1 block text-xs font-medium text-slate-300">
            E-mail
          </label>
          <input
            id="auth-email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="voce@exemplo.com.br"
            className="w-full rounded-xl border border-white/10 bg-[#090b10] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-600"
          />
        </div>

        <div>
          <label htmlFor="auth-password" className="mb-1 block text-xs font-medium text-slate-300">
            Senha
          </label>
          <input
            id="auth-password"
            type="password"
            required
            minLength={6}
            autoComplete={mode === "login" ? "current-password" : "new-password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Mínimo 6 caracteres"
            className="w-full rounded-xl border border-white/10 bg-[#090b10] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-600"
          />
        </div>

        {error && (
          <p className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300">
            {error}
          </p>
        )}

        {infoMessage && (
          <p className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-200">
            {infoMessage}
          </p>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="mt-1 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-3 text-sm font-extrabold text-[#052e1c] transition hover:bg-emerald-400 disabled:opacity-60"
        >
          {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />}
          {mode === "login" ? "Entrar" : "Criar minha conta"}
        </button>
      </form>

      <div className="relative flex items-center justify-center">
        <span className="w-full border-t border-white/10" />
        <span className="absolute bg-[#10141d] px-3 text-[11px] text-slate-500">ou</span>
      </div>

      <div className="flex flex-col gap-2.5">
        <button
          type="button"
          onClick={handleGoogle}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/10"
        >
          <ShieldCheck className="h-4 w-4 text-emerald-400" />
          Continuar com Google
        </button>

        {isDemoMode && (
          <button
            type="button"
            onClick={handleDemo}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs font-bold text-amber-300 transition hover:bg-amber-500/20"
          >
            <Sparkles className="h-4 w-4" />
            Explorar Demo Local agora (sem cadastro)
          </button>
        )}
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <div className="bg-chess-grid flex min-h-dvh flex-col items-center justify-center px-4 py-12">
      <Suspense
        fallback={
          <div className="flex items-center gap-2 text-sm text-slate-400">
            <Loader2 className="h-4 w-4 animate-spin" /> Carregando...
          </div>
        }
      >
        <LoginForm />
      </Suspense>
    </div>
  );
}
