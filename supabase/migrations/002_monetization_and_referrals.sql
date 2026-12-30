-- Vivavo Migration 002: Monetization ($2/mo Pro Tier), Level Access Gating & Invite Bonus Points

alter table public.user_profiles
  add column if not exists subscription_tier text not null default 'free' check (subscription_tier in ('free', 'pro', 'team')),
  add column if not exists unlocked_max_level int not null default 1 check (unlocked_max_level between 1 and 5),
  add column if not exists bonus_points int not null default 0 check (bonus_points >= 0),
  add column if not exists referral_code text unique,
  add column if not exists referred_by_code text,
  add column if not exists invite_count int not null default 0 check (invite_count >= 0),
  add column if not exists completed_lessons text[] not null default '{}';

-- Referral events ledger (awards +250 bonus points per successful invite to unlock L2-L5)
create table if not exists public.referral_events (
  id uuid primary key default gen_random_uuid(),
  inviter_user_id uuid not null references auth.users(id) on delete cascade,
  invitee_user_id uuid references auth.users(id) on delete set null,
  referral_code text not null,
  bonus_points_awarded int not null default 250,
  created_at timestamptz not null default now()
);

-- Curated Illustrated Lessons table (Pre-Assessment Cheatsheets)
create table if not exists public.lessons (
  id text primary key,
  domain_slug text not null references public.domains(slug) on delete cascade,
  sort_order int not null default 1,
  kicker text not null,
  title text not null,
  fact_summary text not null,
  key_takeaways text[] not null default '{}',
  production_trap text not null,
  diagram_spec_json jsonb not null,
  read_time_sec int not null default 25,
  created_at timestamptz not null default now()
);

alter table public.referral_events enable row level security;
alter table public.lessons enable row level security;

create policy "Public read lessons" on public.lessons for select using (true);
create policy "Users view own referrals" on public.referral_events for select using (auth.uid() = inviter_user_id);
