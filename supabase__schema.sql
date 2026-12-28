-- =====================================================================
-- Xeque2 — Schema SQL Completo (Supabase / PostgreSQL)
-- Cobre Etapas 1, 2, 3 e 4 com custo operacional mínimo e RLS seguro.
-- Execute no SQL Editor do seu projeto Supabase.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- 1. Perfis de Usuário (metadados leves, gamificação e status vitalício)
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default 'Jogador',
  avatar_url text,
  -- Controle de pagamento vitalício (protegido por trigger — somente service_role altera)
  is_pro boolean not null default false,
  pro_activated_at timestamptz,
  payment_provider text check (payment_provider in ('mock', 'mercadopago', 'asaas')),
  payment_reference text,
  -- Gamificação (moedas nunca compráveis com dinheiro real)
  coins integer not null default 100 check (coins >= 0),
  xp integer not null default 0 check (xp >= 0),
  rank_tier text not null default 'madeira' check (
    rank_tier in ('madeira', 'bronze', 'prata', 'ouro', 'platina', 'diamante', 'grao_mestre')
  ),
  streak_days integer not null default 1 check (streak_days >= 0),
  last_active_date date not null default current_date,
  -- Contas públicas conectadas (somente nick, leitura 100% client-side)
  lichess_username text,
  chesscom_username text,
  -- Cosméticos equipados
  selected_board_theme text not null default 'emerald',
  selected_sound_pack text not null default 'classic',
  selected_frame text not null default 'none',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Impede que usuários comuns alterem campos de pagamento via SDK client-side
create or replace function public.protect_profile_billing_fields()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if current_setting('request.jwt.claim.role', true) is distinct from 'service_role'
     and current_user not in ('postgres', 'supabase_admin') then
    if new.is_pro is distinct from old.is_pro
       or new.pro_activated_at is distinct from old.pro_activated_at
       or new.payment_provider is distinct from old.payment_provider
       or new.payment_reference is distinct from old.payment_reference then
      raise exception 'Campos de assinatura vitalícia só podem ser alterados pelo servidor.';
    end if;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_protect_profile_billing on public.profiles;
create trigger trg_protect_profile_billing
  before update on public.profiles
  for each row execute function public.protect_profile_billing_fields();

-- Cria perfil automaticamente quando um usuário se cadastra
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name, avatar_url)
  values (
    new.id,
    coalesce(
      new.raw_user_meta_data ->> 'full_name',
      new.raw_user_meta_data ->> 'name',
      split_part(coalesce(new.email, 'Jogador'), '@', 1)
    ),
    new.raw_user_meta_data ->> 'avatar_url'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

alter table public.profiles enable row level security;

drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
  on public.profiles for select
  using (auth.uid() = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- ---------------------------------------------------------------------
-- 2. Cobranças PIX (R$ 2,00 vitalício)
-- ---------------------------------------------------------------------
create table if not exists public.payment_charges (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  provider text not null check (provider in ('mock', 'mercadopago', 'asaas')),
  external_id text unique,
  amount_cents integer not null default 200 check (amount_cents = 200),
  currency text not null default 'BRL',
  status text not null default 'pending' check (status in ('pending', 'paid', 'expired', 'failed')),
  br_code text not null,
  expires_at timestamptz not null,
  paid_at timestamptz,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_payment_charges_user_id on public.payment_charges (user_id);
create index if not exists idx_payment_charges_external_id on public.payment_charges (external_id);

alter table public.payment_charges enable row level security;

-- Usuário só enxerga suas próprias cobranças; criação e confirmação são server-side (service_role)
drop policy if exists "payment_charges_select_own" on public.payment_charges;
create policy "payment_charges_select_own"
  on public.payment_charges for select
  using (auth.uid() = user_id);

-- ---------------------------------------------------------------------
-- 3. Partidas Salvas & Análises (PGNs leves + resumo calculado no cliente)
-- ---------------------------------------------------------------------
create table if not exists public.saved_games (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  source text not null default 'manual' check (source in ('manual', 'lichess', 'chesscom', 'bot', 'party')),
  external_game_id text,
  white_player text not null default 'Brancas',
  black_player text not null default 'Pretas',
  result text not null default '*',
  opening_name text,
  eco text,
  time_control text,
  pgn text not null,
  white_accuracy numeric(5, 2),
  black_accuracy numeric(5, 2),
  summary_counts jsonb not null default '{}'::jsonb,
  turning_point_ply integer,
  played_at timestamptz,
  created_at timestamptz not null default now()
);

create unique index if not exists idx_saved_games_user_external
  on public.saved_games (user_id, source, external_game_id)
  where external_game_id is not null;

create index if not exists idx_saved_games_user_created
  on public.saved_games (user_id, created_at desc);

alter table public.saved_games enable row level security;

drop policy if exists "saved_games_all_own" on public.saved_games;
create policy "saved_games_all_own"
  on public.saved_games for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ---------------------------------------------------------------------
-- 4. Fábrica de Puzzles ("Meus Erros Recentes") — Etapa 2
-- ---------------------------------------------------------------------
create table if not exists public.personal_puzzles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  saved_game_id uuid references public.saved_games (id) on delete set null,
  fen text not null,
  blunder_move text not null,
  best_move_uci text not null,
  best_move_san text,
  eval_before_cp integer,
  eval_after_cp integer,
  player_color text not null check (player_color in ('w', 'b')),
  theme text not null default 'erro_proprio',
  solved_count integer not null default 0 check (solved_count >= 0),
  attempts_count integer not null default 0 check (attempts_count >= 0),
  next_review_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists idx_personal_puzzles_user_review
  on public.personal_puzzles (user_id, next_review_at);

alter table public.personal_puzzles enable row level security;

drop policy if exists "personal_puzzles_all_own" on public.personal_puzzles;
create policy "personal_puzzles_all_own"
  on public.personal_puzzles for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ---------------------------------------------------------------------
-- 5. Estatísticas & Desafio Diário (Ranking) — Etapa 3
-- ---------------------------------------------------------------------
create table if not exists public.daily_puzzle_submissions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  display_name text not null default 'Jogador',
  puzzle_date date not null default current_date,
  solved boolean not null default true,
  solve_time_ms integer not null check (solve_time_ms > 0),
  mistakes integer not null default 0 check (mistakes >= 0),
  created_at timestamptz not null default now(),
  unique (user_id, puzzle_date)
);

create index if not exists idx_daily_puzzle_date_time
  on public.daily_puzzle_submissions (puzzle_date, solve_time_ms asc);

alter table public.daily_puzzle_submissions enable row level security;

drop policy if exists "daily_puzzle_read_leaderboard" on public.daily_puzzle_submissions;
create policy "daily_puzzle_read_leaderboard"
  on public.daily_puzzle_submissions for select
  using (true);

drop policy if exists "daily_puzzle_insert_own" on public.daily_puzzle_submissions;
create policy "daily_puzzle_insert_own"
  on public.daily_puzzle_submissions for insert
  with check (auth.uid() = user_id);

-- ---------------------------------------------------------------------
-- 6. Progresso do Modo História ("Do Zero ao Mestre") — Etapa 3
-- ---------------------------------------------------------------------
create table if not exists public.story_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kingdom_id text not null,
  lesson_id text not null,
  stars integer not null default 1 check (stars between 1 and 3),
  completed_at timestamptz not null default now(),
  unique (user_id, lesson_id)
);

alter table public.story_progress enable row level security;

drop policy if exists "story_progress_all_own" on public.story_progress;
create policy "story_progress_all_own"
  on public.story_progress for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ---------------------------------------------------------------------
-- 7. Repertório de Aberturas com SRS — Etapa 3
-- ---------------------------------------------------------------------
create table if not exists public.opening_repertoire_srs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  line_id text not null,
  ease_factor numeric(4, 2) not null default 2.50,
  interval_days integer not null default 1 check (interval_days >= 0),
  repetitions integer not null default 0 check (repetitions >= 0),
  next_review_at timestamptz not null default now(),
  last_result text check (last_result in ('again', 'good', 'easy')),
  updated_at timestamptz not null default now(),
  unique (user_id, line_id)
);

alter table public.opening_repertoire_srs enable row level security;

drop policy if exists "opening_srs_all_own" on public.opening_repertoire_srs;
create policy "opening_srs_all_own"
  on public.opening_repertoire_srs for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ---------------------------------------------------------------------
-- 8. Cosméticos Desbloqueados (Loja) — Etapa 4
-- ---------------------------------------------------------------------
create table if not exists public.cosmetic_unlocks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  item_id text not null,
  item_type text not null check (item_type in ('board_theme', 'sound_pack', 'frame')),
  unlocked_at timestamptz not null default now(),
  unique (user_id, item_id)
);

alter table public.cosmetic_unlocks enable row level security;

drop policy if exists "cosmetic_unlocks_select_insert_own" on public.cosmetic_unlocks;
create policy "cosmetic_unlocks_select_insert_own"
  on public.cosmetic_unlocks for select
  using (auth.uid() = user_id);

drop policy if exists "cosmetic_unlocks_insert_own" on public.cosmetic_unlocks;
create policy "cosmetic_unlocks_insert_own"
  on public.cosmetic_unlocks for insert
  with check (auth.uid() = user_id);

-- ---------------------------------------------------------------------
-- 9. Registro de Puzzle Rush / Sobrevivência (Recordes) — Etapa 3
-- ---------------------------------------------------------------------
create table if not exists public.puzzle_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  mode text not null check (mode in ('rush_3m', 'survival', 'thematic')),
  theme text,
  score integer not null check (score >= 0),
  created_at timestamptz not null default now()
);

create index if not exists idx_puzzle_records_user_mode
  on public.puzzle_records (user_id, mode, score desc);

alter table public.puzzle_records enable row level security;

drop policy if exists "puzzle_records_all_own" on public.puzzle_records;
create policy "puzzle_records_all_own"
  on public.puzzle_records for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
