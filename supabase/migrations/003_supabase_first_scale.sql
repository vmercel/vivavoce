-- Vivavo Migration 003: Supabase-First Scale (900+ Questions, 300+ Lessons, Direct Lesson Mapping & Fast Indexes)

alter table public.questions
  add column if not exists recommended_lesson_id text references public.lessons(id) on delete set null;

create index if not exists idx_questions_domain_level
  on public.questions(domain_slug, level);

create index if not exists idx_lessons_domain_order
  on public.lessons(domain_slug, sort_order);

-- App-level durable state mirror for guest & authenticated sessions when auth.users UUID is provisioned
create table if not exists public.vivavo_state_profiles (
  user_id text primary key,
  email text not null,
  display_name text not null default 'Engineer',
  avatar_url text,
  target_role text not null default 'Senior ML & GenAI Engineer',
  target_domains text[] not null default array['python', 'ml', 'genai'],
  target_interview_date text,
  daily_goal_minutes int not null default 15,
  total_xp int not null default 0,
  account_level int not null default 1,
  current_streak_days int not null default 0,
  longest_streak_days int not null default 0,
  streak_freezes int not null default 1,
  last_active_date text,
  combo_count int not null default 0,
  audio_retention_days int not null default 30,
  preferences_json jsonb not null default '{}'::jsonb,
  completed_lessons text[] not null default '{}',
  subscription_tier text not null default 'free',
  unlocked_max_level int not null default 1,
  earned_unlocked_max_level int not null default 1,
  bonus_points int not null default 0,
  referral_code text not null,
  invite_count int not null default 0,
  redeemed_referral_codes text[] not null default '{}',
  is_guest boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.vivavo_state_attempts (
  attempt_id text primary key,
  user_id text not null references public.vivavo_state_profiles(user_id) on delete cascade,
  question_id text not null references public.questions(id) on delete cascade,
  domain_slug text not null,
  topic_slug text not null,
  level int not null check (level between 1 and 5),
  attempt_number int not null default 1,
  transcript text not null,
  score int not null check (score between 0 and 100),
  rank text not null check (rank in ('S','A','B','C','D','F')),
  passed boolean not null default false,
  integrity_violation boolean not null default false,
  used_hint boolean not null default false,
  within_timebox boolean not null default true,
  duration_sec numeric(6,1) not null default 0,
  elo_delta int not null default 0,
  xp_earned int not null default 0,
  red_flag_count int not null default 0,
  triggered_red_flag_labels text[] not null default '{}',
  speaking_telemetry_json jsonb not null default '{}'::jsonb,
  audio_url text,
  created_at timestamptz not null default now()
);

create index if not exists idx_vivavo_state_attempts_user_q
  on public.vivavo_state_attempts(user_id, question_id, created_at desc);

create table if not exists public.vivavo_state_domain_progress (
  user_id text not null references public.vivavo_state_profiles(user_id) on delete cascade,
  domain_slug text not null references public.domains(slug) on delete cascade,
  elo int not null default 1000,
  updated_at timestamptz not null default now(),
  primary key (user_id, domain_slug)
);

create table if not exists public.vivavo_state_fsrs (
  user_id text not null references public.vivavo_state_profiles(user_id) on delete cascade,
  question_id text not null references public.questions(id) on delete cascade,
  stability_days numeric(6,1) not null default 1.0,
  difficulty numeric(4,1) not null default 5.0,
  lapses int not null default 0,
  due_at_iso text not null,
  primary key (user_id, question_id)
);

-- Strictly service_role only (apps/api mediates all user state & anti-spoiler checks)
alter table public.vivavo_state_profiles enable row level security;
alter table public.vivavo_state_attempts enable row level security;
alter table public.vivavo_state_domain_progress enable row level security;
alter table public.vivavo_state_fsrs enable row level security;
