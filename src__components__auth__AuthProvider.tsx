"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type { User } from "@supabase/supabase-js";
import { DEFAULT_FREE_UNLOCKS, type CosmeticType } from "@/data/cosmetics";
import { isMockPaymentsEnabled, isSupabasePublicConfigured } from "@/lib/env";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { getRankInfo } from "@/lib/utils";
import type { SavedGame, UserProfile } from "@/types/database";
import type { PersonalPuzzle } from "@/types/integrations";

const DEMO_PROFILE_KEY = "xeque2_demo_profile_v1";
const DEMO_GAMES_KEY = "xeque2_demo_games_v1";
const DEMO_PUZZLES_KEY = "xeque2_demo_puzzles_v1";
const DEMO_COSMETICS_KEY = "xeque2_demo_cosmetics_v1";

function createDefaultDemoProfile(overrides?: Partial<UserProfile>): UserProfile {
  const now = new Date().toISOString();
  return {
    id: "demo-local-user",
    email: "jogador@xeque2.local",
    display_name: "Enxadrista",
    avatar_url: null,
    is_pro: false,
    pro_activated_at: null,
    payment_provider: null,
    payment_reference: null,
    coins: 120,
    xp: 260,
    rank_tier: "bronze",
    streak_days: 3,
    last_active_date: now.slice(0, 10),
    lichess_username: null,
    chesscom_username: null,
    selected_board_theme: "emerald",
    selected_sound_pack: "classic",
    selected_frame: "none",
    created_at: now,
    updated_at: now,
    ...overrides,
  };
}

interface AuthContextValue {
  user: { id: string; email: string | null } | null;
  profile: UserProfile | null;
  savedGames: SavedGame[];
  personalPuzzles: PersonalPuzzle[];
  loading: boolean;
  isDemoMode: boolean;
  supabaseConfigured: boolean;
  mockPaymentsEnabled: boolean;
  signInWithEmail: (email: string, password: string) => Promise<{ error: string | null }>;
  signUpWithEmail: (
    email: string,
    password: string,
    displayName: string
  ) => Promise<{ error: string | null; needsConfirmation?: boolean }>;
  signInWithGoogle: () => Promise<{ error: string | null }>;
  enterDemoAccount: (displayName?: string) => void;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  updateLocalOrRemoteProfile: (
    patch: Partial<
      Pick<
        UserProfile,
        "display_name" | "lichess_username" | "chesscom_username" | "selected_board_theme"
      >
    >
  ) => Promise<{ error: string | null }>;
  markProLocally: (provider?: "mock" | "mercadopago" | "asaas") => void;
  saveAnalyzedGame: (game: Omit<SavedGame, "id" | "user_id" | "created_at">) => Promise<{
    error: string | null;
    id?: string;
  }>;
  addPersonalPuzzles: (
    items: Array<
      Omit<PersonalPuzzle, "id" | "user_id" | "created_at" | "next_review_at">
    >
  ) => Promise<{ added: number; error: string | null }>;
  recordPersonalPuzzleAttempt: (puzzleId: string, solved: boolean) => Promise<void>;
  deletePersonalPuzzle: (puzzleId: string) => Promise<void>;
  awardReward: (coinsDelta: number, xpDelta: number) => Promise<void>;
  unlockedCosmetics: string[];
  unlockCosmetic: (
    itemId: string,
    itemType: CosmeticType,
    price: number,
    equipValue?: string
  ) => Promise<{ error: string | null }>;
  equipCosmetic: (itemType: CosmeticType, previewValue: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const supabaseConfigured = isSupabasePublicConfigured();
  const mockPaymentsEnabled = isMockPaymentsEnabled();
  const supabase = useMemo(() => createSupabaseBrowserClient(), []);

  const [user, setUser] = useState<{ id: string; email: string | null } | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [savedGames, setSavedGames] = useState<SavedGame[]>([]);
  const [personalPuzzles, setPersonalPuzzles] = useState<PersonalPuzzle[]>([]);
  const [unlockedCosmetics, setUnlockedCosmetics] = useState<string[]>(DEFAULT_FREE_UNLOCKS);
  const [loading, setLoading] = useState(true);

  const loadSupabaseProfileAndGames = useCallback(
    async (authUser: User) => {
      if (!supabase) return;
      const { data: prof } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", authUser.id)
        .maybeSingle();

      if (prof) {
        setProfile({
          ...(prof as Omit<UserProfile, "email">),
          email: authUser.email ?? null,
        });
      } else {
        setProfile(
          createDefaultDemoProfile({
            id: authUser.id,
            email: authUser.email ?? null,
            display_name:
              (authUser.user_metadata?.full_name as string | undefined) ||
              authUser.email?.split("@")[0] ||
              "Jogador",
          })
        );
      }

      const { data: games } = await supabase
        .from("saved_games")
        .select("*")
        .eq("user_id", authUser.id)
        .order("created_at", { ascending: false })
        .limit(20);

      if (games) {
        setSavedGames(games as SavedGame[]);
      }

      const { data: puzzles } = await supabase
        .from("personal_puzzles")
        .select("*")
        .eq("user_id", authUser.id)
        .order("created_at", { ascending: false })
        .limit(100);

      if (puzzles) {
        setPersonalPuzzles(puzzles as PersonalPuzzle[]);
      }

      const { data: unlocks } = await supabase
        .from("cosmetic_unlocks")
        .select("item_id")
        .eq("user_id", authUser.id);

      if (unlocks) {
        const ids = unlocks.map((u) => (u as { item_id: string }).item_id);
        setUnlockedCosmetics(Array.from(new Set([...DEFAULT_FREE_UNLOCKS, ...ids])));
      }
    },
    [supabase]
  );

  useEffect(() => {
    let active = true;

    async function bootstrap() {
      if (supabaseConfigured && supabase) {
        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (!active) return;
        if (session?.user) {
          setUser({ id: session.user.id, email: session.user.email ?? null });
          await loadSupabaseProfileAndGames(session.user);
        } else {
          setUser(null);
          setProfile(null);
          setSavedGames([]);
        }
        setLoading(false);

        const {
          data: { subscription },
        } = supabase.auth.onAuthStateChange(async (_event, nextSession) => {
          if (!active) return;
          if (nextSession?.user) {
            setUser({ id: nextSession.user.id, email: nextSession.user.email ?? null });
            await loadSupabaseProfileAndGames(nextSession.user);
          } else {
            setUser(null);
            setProfile(null);
            setSavedGames([]);
          }
        });

        return () => {
          subscription.unsubscribe();
        };
      }

      // Modo Demo Local (sem Supabase configurado ainda)
      try {
        const rawProfile = localStorage.getItem(DEMO_PROFILE_KEY);
        if (rawProfile) {
          const parsed = JSON.parse(rawProfile) as UserProfile;
          setUser({ id: parsed.id, email: parsed.email });
          setProfile(parsed);
        }
        const rawGames = localStorage.getItem(DEMO_GAMES_KEY);
        if (rawGames) {
          setSavedGames(JSON.parse(rawGames) as SavedGame[]);
        }
        const rawPuzzles = localStorage.getItem(DEMO_PUZZLES_KEY);
        if (rawPuzzles) {
          setPersonalPuzzles(JSON.parse(rawPuzzles) as PersonalPuzzle[]);
        }
        const rawCosmetics = localStorage.getItem(DEMO_COSMETICS_KEY);
        if (rawCosmetics) {
          const parsedIds = JSON.parse(rawCosmetics) as string[];
          setUnlockedCosmetics(Array.from(new Set([...DEFAULT_FREE_UNLOCKS, ...parsedIds])));
        }
      } catch {
        // Ignora erro de localStorage corrompido
      }
      setLoading(false);
    }

    const cleanupPromise = bootstrap();
    return () => {
      active = false;
      void cleanupPromise.then((cleanup) => {
        if (typeof cleanup === "function") cleanup();
      });
    };
  }, [supabase, supabaseConfigured, loadSupabaseProfileAndGames]);

  const persistDemoProfile = useCallback((next: UserProfile) => {
    setProfile(next);
    setUser({ id: next.id, email: next.email });
    try {
      localStorage.setItem(DEMO_PROFILE_KEY, JSON.stringify(next));
    } catch {
      // Sem ação se storage estiver cheio
    }
  }, []);

  const enterDemoAccount = useCallback(
    (displayName?: string) => {
      try {
        const existing = localStorage.getItem(DEMO_PROFILE_KEY);
        if (existing) {
          const parsed = JSON.parse(existing) as UserProfile;
          const updated = displayName ? { ...parsed, display_name: displayName } : parsed;
          persistDemoProfile(updated);
          return;
        }
      } catch {
        // Cria novo perfil demo
      }
      persistDemoProfile(createDefaultDemoProfile(displayName ? { display_name: displayName } : undefined));
    },
    [persistDemoProfile]
  );

  const signInWithEmail = useCallback(
    async (email: string, password: string) => {
      if (!supabaseConfigured || !supabase) {
        const name = email.split("@")[0] || "Jogador";
        persistDemoProfile(createDefaultDemoProfile({ email, display_name: name }));
        return { error: null };
      }
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      return { error: error ? error.message : null };
    },
    [supabase, supabaseConfigured, persistDemoProfile]
  );

  const signUpWithEmail = useCallback(
    async (email: string, password: string, displayName: string) => {
      if (!supabaseConfigured || !supabase) {
        persistDemoProfile(
          createDefaultDemoProfile({
            email,
            display_name: displayName.trim() || email.split("@")[0] || "Jogador",
          })
        );
        return { error: null };
      }

      const redirectTo = `${window.location.origin}/auth/callback?next=/dashboard`;
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: redirectTo,
          data: { full_name: displayName.trim() },
        },
      });
      if (error) return { error: error.message };
      if (data.user && !data.session) {
        return { error: null, needsConfirmation: true };
      }
      return { error: null };
    },
    [supabase, supabaseConfigured, persistDemoProfile]
  );

  const signInWithGoogle = useCallback(async () => {
    if (!supabaseConfigured || !supabase) {
      return {
        error:
          "Login com Google requer configurar NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_ANON_KEY.",
      };
    }
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/auth/callback?next=/dashboard`,
      },
    });
    return { error: error ? error.message : null };
  }, [supabase, supabaseConfigured]);

  const signOut = useCallback(async () => {
    if (supabaseConfigured && supabase) {
      await supabase.auth.signOut();
    } else {
      try {
        localStorage.removeItem(DEMO_PROFILE_KEY);
      } catch {
        // ignore
      }
    }
    setUser(null);
    setProfile(null);
    setSavedGames([]);
    setPersonalPuzzles([]);
  }, [supabase, supabaseConfigured]);

  const refreshProfile = useCallback(async () => {
    if (supabaseConfigured && supabase) {
      const {
        data: { user: authUser },
      } = await supabase.auth.getUser();
      if (authUser) {
        await loadSupabaseProfileAndGames(authUser);
      }
      return;
    }
    try {
      const raw = localStorage.getItem(DEMO_PROFILE_KEY);
      if (raw) {
        setProfile(JSON.parse(raw) as UserProfile);
      }
    } catch {
      // ignore
    }
  }, [supabase, supabaseConfigured, loadSupabaseProfileAndGames]);

  const updateLocalOrRemoteProfile = useCallback(
    async (
      patch: Partial<
        Pick<
          UserProfile,
          "display_name" | "lichess_username" | "chesscom_username" | "selected_board_theme"
        >
      >
    ) => {
      if (!profile) return { error: "Faça login para salvar alterações." };
      if (supabaseConfigured && supabase) {
        const { error } = await supabase.from("profiles").update(patch).eq("id", profile.id);
        if (error) return { error: error.message };
        setProfile({ ...profile, ...patch, updated_at: new Date().toISOString() });
        return { error: null };
      }
      persistDemoProfile({ ...profile, ...patch, updated_at: new Date().toISOString() });
      return { error: null };
    },
    [profile, supabase, supabaseConfigured, persistDemoProfile]
  );

  const markProLocally = useCallback(
    (provider: "mock" | "mercadopago" | "asaas" = "mock") => {
      if (!profile) return;
      const now = new Date().toISOString();
      const updated: UserProfile = {
        ...profile,
        is_pro: true,
        pro_activated_at: now,
        payment_provider: provider,
        updated_at: now,
      };
      if (!supabaseConfigured) {
        persistDemoProfile(updated);
      } else {
        setProfile(updated);
      }
    },
    [profile, supabaseConfigured, persistDemoProfile]
  );

  const saveAnalyzedGame = useCallback(
    async (game: Omit<SavedGame, "id" | "user_id" | "created_at">) => {
      const targetUserId = profile?.id ?? "demo-local-user";
      if (supabaseConfigured && supabase && profile) {
        const { data, error } = await supabase
          .from("saved_games")
          .insert({
            ...game,
            user_id: profile.id,
          })
          .select("*")
          .single();
        if (error) return { error: error.message };
        if (data) {
          setSavedGames((prev) => [data as SavedGame, ...prev].slice(0, 20));
          return { error: null, id: (data as SavedGame).id };
        }
        return { error: null };
      }

      const newId = crypto.randomUUID();
      const newEntry: SavedGame = {
        ...game,
        id: newId,
        user_id: targetUserId,
        created_at: new Date().toISOString(),
      };
      const next = [newEntry, ...savedGames].slice(0, 20);
      setSavedGames(next);
      try {
        localStorage.setItem(DEMO_GAMES_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return { error: null, id: newId };
    },
    [profile, savedGames, supabase, supabaseConfigured]
  );

  const persistDemoPuzzles = useCallback((next: PersonalPuzzle[]) => {
    setPersonalPuzzles(next);
    try {
      localStorage.setItem(DEMO_PUZZLES_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }, []);

  const addPersonalPuzzles = useCallback(
    async (
      items: Array<
        Omit<PersonalPuzzle, "id" | "user_id" | "created_at" | "next_review_at">
      >
    ) => {
      if (items.length === 0) return { added: 0, error: null };
      const existingKeys = new Set(
        personalPuzzles.map((p) => `${p.fen}|${p.best_move_uci.toLowerCase()}`)
      );
      const unique = items.filter((item) => {
        const key = `${item.fen}|${item.best_move_uci.toLowerCase()}`;
        if (existingKeys.has(key)) return false;
        existingKeys.add(key);
        return true;
      });
      if (unique.length === 0) return { added: 0, error: null };

      const now = new Date().toISOString();
      if (supabaseConfigured && supabase && profile) {
        const rows = unique.map((u) => ({
          ...u,
          user_id: profile.id,
          next_review_at: now,
        }));
        const { data, error } = await supabase
          .from("personal_puzzles")
          .insert(rows)
          .select("*");
        if (error) return { added: 0, error: error.message };
        if (data) {
          setPersonalPuzzles((prev) => [...(data as PersonalPuzzle[]), ...prev].slice(0, 100));
        }
        return { added: data?.length ?? unique.length, error: null };
      }

      const targetUserId = profile?.id ?? "demo-local-user";
      const created: PersonalPuzzle[] = unique.map((u) => ({
        ...u,
        id: crypto.randomUUID(),
        user_id: targetUserId,
        next_review_at: now,
        created_at: now,
      }));
      persistDemoPuzzles([...created, ...personalPuzzles].slice(0, 100));
      return { added: created.length, error: null };
    },
    [personalPuzzles, profile, supabase, supabaseConfigured, persistDemoPuzzles]
  );

  const recordPersonalPuzzleAttempt = useCallback(
    async (puzzleId: string, solved: boolean) => {
      const target = personalPuzzles.find((p) => p.id === puzzleId);
      if (!target) return;

      const nextSolved = target.solved_count + (solved ? 1 : 0);
      const nextAttempts = target.attempts_count + 1;
      const daysAhead = solved ? Math.min(14, nextSolved === 1 ? 1 : nextSolved * 3) : 0;
      const nextReviewAt = new Date(Date.now() + daysAhead * 86400000).toISOString();

      const updatedItem: PersonalPuzzle = {
        ...target,
        solved_count: nextSolved,
        attempts_count: nextAttempts,
        next_review_at: nextReviewAt,
      };
      const nextList = personalPuzzles.map((p) => (p.id === puzzleId ? updatedItem : p));

      if (supabaseConfigured && supabase && profile) {
        setPersonalPuzzles(nextList);
        await supabase
          .from("personal_puzzles")
          .update({
            solved_count: nextSolved,
            attempts_count: nextAttempts,
            next_review_at: nextReviewAt,
          })
          .eq("id", puzzleId);

        if (solved) {
          const nextCoins = profile.coins + 10;
          const nextXp = profile.xp + 15;
          const nextRank = getRankInfo(nextXp).current.tier;
          await supabase
            .from("profiles")
            .update({ coins: nextCoins, xp: nextXp, rank_tier: nextRank })
            .eq("id", profile.id);
          setProfile({ ...profile, coins: nextCoins, xp: nextXp, rank_tier: nextRank });
        }
        return;
      }

      persistDemoPuzzles(nextList);
      if (solved && profile) {
        const nextXp = profile.xp + 15;
        persistDemoProfile({
          ...profile,
          coins: profile.coins + 10,
          xp: nextXp,
          rank_tier: getRankInfo(nextXp).current.tier,
          updated_at: new Date().toISOString(),
        });
      }
    },
    [personalPuzzles, profile, supabase, supabaseConfigured, persistDemoPuzzles, persistDemoProfile]
  );

  const deletePersonalPuzzle = useCallback(
    async (puzzleId: string) => {
      const nextList = personalPuzzles.filter((p) => p.id !== puzzleId);
      if (supabaseConfigured && supabase && profile) {
        setPersonalPuzzles(nextList);
        await supabase.from("personal_puzzles").delete().eq("id", puzzleId);
        return;
      }
      persistDemoPuzzles(nextList);
    },
    [personalPuzzles, profile, supabase, supabaseConfigured, persistDemoPuzzles]
  );

  const awardReward = useCallback(
    async (coinsDelta: number, xpDelta: number) => {
      if (!profile) return;
      const nextCoins = Math.max(0, profile.coins + coinsDelta);
      const nextXp = Math.max(0, profile.xp + xpDelta);
      const nextRank = getRankInfo(nextXp).current.tier;
      const today = new Date().toISOString().slice(0, 10);

      if (supabaseConfigured && supabase) {
        setProfile({ ...profile, coins: nextCoins, xp: nextXp, rank_tier: nextRank, last_active_date: today });
        await supabase
          .from("profiles")
          .update({ coins: nextCoins, xp: nextXp, rank_tier: nextRank, last_active_date: today })
          .eq("id", profile.id);
        return;
      }

      persistDemoProfile({
        ...profile,
        coins: nextCoins,
        xp: nextXp,
        rank_tier: nextRank,
        last_active_date: today,
        updated_at: new Date().toISOString(),
      });
    },
    [profile, supabase, supabaseConfigured, persistDemoProfile]
  );

  const unlockCosmetic = useCallback(
    async (itemId: string, itemType: CosmeticType, price: number, equipValue?: string) => {
      if (!profile) return { error: "Faça login para desbloquear itens." };
      const alreadyOwned = unlockedCosmetics.includes(itemId);
      if (!alreadyOwned && profile.coins < price) {
        return { error: `Moedas insuficientes. Você precisa de ${price} moedas.` };
      }

      const nextCoins = alreadyOwned ? profile.coins : profile.coins - price;
      const nextUnlocks = alreadyOwned
        ? unlockedCosmetics
        : Array.from(new Set([...unlockedCosmetics, itemId]));

      const equipPatch = equipValue
        ? itemType === "board_theme"
          ? { selected_board_theme: equipValue }
          : itemType === "sound_pack"
            ? { selected_sound_pack: equipValue }
            : { selected_frame: equipValue }
        : {};

      if (supabaseConfigured && supabase) {
        if (!alreadyOwned) {
          const { error: insErr } = await supabase.from("cosmetic_unlocks").insert({
            user_id: profile.id,
            item_id: itemId,
            item_type: itemType,
          });
          if (insErr) return { error: insErr.message };
        }
        const updatePayload = { coins: nextCoins, ...equipPatch };
        await supabase.from("profiles").update(updatePayload).eq("id", profile.id);
        setUnlockedCosmetics(nextUnlocks);
        setProfile({ ...profile, ...updatePayload, updated_at: new Date().toISOString() });
        return { error: null };
      }

      if (!alreadyOwned) {
        setUnlockedCosmetics(nextUnlocks);
        try {
          localStorage.setItem(DEMO_COSMETICS_KEY, JSON.stringify(nextUnlocks));
        } catch {
          // ignore
        }
      }
      persistDemoProfile({
        ...profile,
        coins: nextCoins,
        ...equipPatch,
        updated_at: new Date().toISOString(),
      });
      return { error: null };
    },
    [profile, unlockedCosmetics, supabase, supabaseConfigured, persistDemoProfile]
  );

  const equipCosmetic = useCallback(
    async (itemType: CosmeticType, previewValue: string) => {
      if (!profile) return;
      const patch =
        itemType === "board_theme"
          ? { selected_board_theme: previewValue }
          : itemType === "sound_pack"
            ? { selected_sound_pack: previewValue }
            : { selected_frame: previewValue };

      if (supabaseConfigured && supabase) {
        await supabase.from("profiles").update(patch).eq("id", profile.id);
        setProfile({ ...profile, ...patch, updated_at: new Date().toISOString() });
        return;
      }

      persistDemoProfile({ ...profile, ...patch, updated_at: new Date().toISOString() });
    },
    [profile, supabase, supabaseConfigured, persistDemoProfile]
  );

  const value: AuthContextValue = {
    user,
    profile,
    savedGames,
    personalPuzzles,
    loading,
    isDemoMode: !supabaseConfigured,
    supabaseConfigured,
    mockPaymentsEnabled,
    signInWithEmail,
    signUpWithEmail,
    signInWithGoogle,
    enterDemoAccount,
    signOut,
    refreshProfile,
    updateLocalOrRemoteProfile,
    markProLocally,
    saveAnalyzedGame,
    addPersonalPuzzles,
    recordPersonalPuzzleAttempt,
    deletePersonalPuzzle,
    awardReward,
    unlockedCosmetics,
    unlockCosmetic,
    equipCosmetic,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth deve ser utilizado dentro de <AuthProvider>.");
  }
  return ctx;
}
