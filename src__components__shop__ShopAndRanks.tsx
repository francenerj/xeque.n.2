"use client";

import { useState } from "react";
import {
  CheckCircle2,
  Coins,
  Palette,
  Shield,
  ShoppingBag,
  Sparkles,
  Trophy,
  Volume2,
} from "lucide-react";
import { useAuth } from "@/components/auth/AuthProvider";
import { COSMETIC_CATALOG, getFrameClass, type CosmeticItem } from "@/data/cosmetics";
import { playChessSound, type SoundPackId } from "@/lib/audio/chessSounds";
import { cn, formatNumberPT, getRankInfo, RANK_LADDER } from "@/lib/utils";

export function ShopAndRanks() {
  const { profile, unlockedCosmetics, unlockCosmetic, equipCosmetic } = useAuth();
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const coins = profile?.coins ?? 0;
  const xp = profile?.xp ?? 0;
  const rankInfo = getRankInfo(xp);

  const handleAction = async (item: CosmeticItem) => {
    setError(null);
    setFeedback(null);
    const owned = unlockedCosmetics.includes(item.id);
    if (owned) {
      await equipCosmetic(item.itemType, item.previewValue);
      setFeedback(`"${item.name}" equipado!`);
      if (item.soundPack) playChessSound("capture", item.soundPack);
      return;
    }

    // Atualiza desbloqueio, débito de moedas e equipamento de forma atômica
    const res = await unlockCosmetic(item.id, item.itemType, item.price, item.previewValue);
    if (res.error) {
      setError(res.error);
      return;
    }
    setFeedback(`"${item.name}" desbloqueado e equipado!`);
    if (item.soundPack) playChessSound("victory", item.soundPack);
  };

  const isEquipped = (item: CosmeticItem): boolean => {
    if (!profile) return false;
    if (item.itemType === "board_theme") return profile.selected_board_theme === item.previewValue;
    if (item.itemType === "sound_pack") return profile.selected_sound_pack === item.previewValue;
    return profile.selected_frame === item.previewValue;
  };

  const groups: Array<{
    type: CosmeticItem["itemType"];
    title: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { type: "board_theme", title: "Temas de Tabuleiro", icon: Palette },
    { type: "sound_pack", title: "Pacotes de Som (Web Audio)", icon: Volume2 },
    { type: "frame", title: "Molduras de Perfil", icon: Sparkles },
  ];

  return (
    <div className="flex flex-col gap-8">
      {/* Cabeçalho */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-yellow-500/30 bg-yellow-500/10 px-3 py-1 text-xs font-semibold text-yellow-200">
            <ShoppingBag className="h-3.5 w-3.5" />
            Zero Pay-to-Win
          </span>
          <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
            Loja Cosmética &amp; Patentes
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Moedas virtuais são conquistadas apenas jogando e treinando — nunca vendidas com
            dinheiro real.
          </p>
        </div>

        <div className="flex items-center gap-3 rounded-2xl border border-yellow-500/30 bg-yellow-950/20 px-4 py-3">
          <Coins className="h-6 w-6 text-yellow-300" />
          <div>
            <p className="text-[10px] font-semibold tracking-wide text-yellow-200/80 uppercase">
              Seu Saldo
            </p>
            <p className="font-mono text-2xl font-extrabold text-yellow-200">
              {formatNumberPT(coins)}
            </p>
          </div>
        </div>
      </div>

      {feedback && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-3 text-xs font-semibold text-emerald-200">
          <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          {feedback}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-red-500/35 bg-red-500/10 px-4 py-3 text-xs font-semibold text-red-200">
          {error}
        </div>
      )}

      {/* Catálogo por categoria */}
      {groups.map((group) => {
        const Icon = group.icon;
        const items = COSMETIC_CATALOG.filter((c) => c.itemType === group.type);
        return (
          <section key={group.type} className="space-y-3">
            <h2 className="inline-flex items-center gap-2 text-lg font-bold text-white">
              <Icon className="h-5 w-5 text-emerald-400" />
              {group.title}
            </h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {items.map((item) => {
                const owned = unlockedCosmetics.includes(item.id);
                const equipped = isEquipped(item);
                const canAfford = coins >= item.price;
                return (
                  <div
                    key={item.id}
                    className={cn(
                      "flex flex-col justify-between gap-3 rounded-2xl border bg-[#10141d] p-4 transition",
                      equipped ? "border-emerald-400/60" : "border-white/10"
                    )}
                  >
                    <div className="space-y-2.5">
                      {/* Preview visual */}
                      {item.colors && (
                        <div className="grid h-14 w-full grid-cols-4 overflow-hidden rounded-xl border border-white/15">
                          {[0, 1, 2, 3].map((i) => (
                            <div
                              key={i}
                              style={{ backgroundColor: item.colors![i % 2] }}
                            />
                          ))}
                        </div>
                      )}
                      {item.soundPack && (
                        <button
                          type="button"
                          onClick={() => playChessSound("capture", item.soundPack as SoundPackId)}
                          className="flex h-14 w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-[#090b10] text-xs font-semibold text-emerald-300 transition hover:bg-white/5"
                        >
                          <Volume2 className="h-4 w-4" />
                          Ouvir prévia
                        </button>
                      )}
                      {item.itemType === "frame" && (
                        <div className="flex h-14 items-center justify-center">
                          <div
                            className={cn(
                              "flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-200",
                              getFrameClass(item.previewValue)
                            )}
                          >
                            <Shield className="h-5 w-5" />
                          </div>
                        </div>
                      )}

                      <div>
                        <h3 className="text-sm font-bold text-white">{item.name}</h3>
                        <p className="mt-0.5 text-[11px] text-slate-400">{item.description}</p>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={equipped || (!owned && !canAfford)}
                      onClick={() => void handleAction(item)}
                      className={cn(
                        "flex w-full items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition",
                        equipped
                          ? "bg-emerald-500/20 text-emerald-300"
                          : owned
                            ? "bg-white/10 text-white hover:bg-white/20"
                            : canAfford
                              ? "bg-amber-400 text-[#1c1300] hover:bg-amber-300"
                              : "cursor-not-allowed bg-white/5 text-slate-500"
                      )}
                    >
                      {equipped ? (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5" /> Equipado
                        </>
                      ) : owned ? (
                        "Equipar"
                      ) : (
                        <>
                          <Coins className="h-3.5 w-3.5" /> Desbloquear ({item.price})
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}

      {/* Sistema de Patentes */}
      <section className="space-y-4 rounded-3xl border border-white/10 bg-[#10141d] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="inline-flex items-center gap-2 text-lg font-bold text-white">
              <Trophy className="h-5 w-5 text-amber-400" />
              Escada de Patentes do Clube
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Atual: <strong className={rankInfo.current.colorClass}>{rankInfo.current.label}</strong>{" "}
              ({formatNumberPT(xp)} XP)
            </p>
          </div>
          {rankInfo.next && (
            <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1 font-mono text-xs text-slate-300">
              Faltam {formatNumberPT(rankInfo.next.minXp - xp)} XP para {rankInfo.next.label}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-7">
          {RANK_LADDER.map((tier) => {
            const reached = xp >= tier.minXp;
            const isCurrent = rankInfo.current.tier === tier.tier;
            return (
              <div
                key={tier.tier}
                className={cn(
                  "rounded-2xl border p-3 text-center transition",
                  tier.badgeBg,
                  isCurrent ? "ring-2 ring-emerald-400" : reached ? "opacity-100" : "opacity-45"
                )}
              >
                <Trophy className={cn("mx-auto mb-1.5 h-5 w-5", tier.colorClass)} />
                <p className={cn("text-xs font-extrabold", tier.colorClass)}>{tier.label}</p>
                <p className="mt-1 font-mono text-[10px] text-slate-400">
                  {formatNumberPT(tier.minXp)} XP
                </p>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
