-- Vivavo Initial PostgreSQL + Supabase Schema
-- Enforces strict separation between public question payloads and protected rubrics/model answers.

create extension if not exists "pgcrypto";
create extension if not exists "vector";

-- 1. User Profiles (extends auth.users)
create table if not exists public.user_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'Engineer',
  avatar_url text,
  target_role text not null default 'ML Engineer',
  target_domains text[] not null default array['python', 'ml', 'genai'],
  target_interview_date date,
  daily_goal_minutes int not null default 15,
  total_xp int not null default 0,
  account_level int not null default 1,
  current_streak_days int not null default 0,
  longest_streak_days int not null default 0,
  streak_freezes int not null default 1,
  last_active_date date,
  audio_retention_days int not null default 30,
  preferences_json jsonb not null default '{"holdToSpeak":false,"showLiveTranscript":true,"autoReadTts":true,"hapticsEnabled":true,"sfxEnabled":true,"theme":"dark"}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Domains & Topics
create table if not exists public.domains (
  slug text primary key,
  name text not null,
  short_name text not null,
  tagline text not null,
  accent_hex text not null,
  secondary_hex text not null,
  icon_name text not null,
  stt_glossary text[] not null default '{}',
  is_custom boolean not null default false,
  owner_user_id uuid references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.topics (
  id uuid primary key default gen_random_uuid(),
  domain_slug text not null references public.domains(slug) on delete cascade,
  slug text not null,
  name text not null,
  description text not null,
  sort_order int not null default 0,
  unique(domain_slug, slug)
);

-- 3. Questions (Public Card Fields)
create table if not exists public.questions (
  id text primary key,
  domain_slug text not null references public.domains(slug) on delete cascade,
  topic_slug text not null,
  topic_name text not null,
  level int not null check (level between 1 and 5),
  title text not null,
  prompt text not null,
  constraints text[] not null default '{}',
  time_limit_sec int not null default 60,
  hint text not null,
  diagram_spec_json jsonb not null,
  tts_audio_url text,
  follow_up_prompt text,
  created_at timestamptz not null default now()
);

-- 4. Protected Question Solutions & Rubrics (NEVER exposed directly to client RLS!)
-- Only service_role (apps/api grading server) can read this table.
create table if not exists public.question_solutions (
  question_id text primary key references public.questions(id) on delete cascade,
  rubric_version text not null default '1.0.0',
  rubric_json jsonb not null,
  model_answer_json jsonb not null,
  updated_at timestamptz not null default now()
);

-- 5. Sessions & Attempts (Stores user transcript & score, NEVER copies model_answer_json)
create table if not exists public.sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  domain_slug text references public.domains(slug),
  mode text not null default 'practice',
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  total_xp int not null default 0,
  hiring_verdict text
);

create table if not exists public.attempts (
  id uuid primary key default gen_random_uuid(),
  session_id uuid references public.sessions(id) on delete set null,
  user_id uuid not null references auth.users(id) on delete cascade,
  question_id text not null references public.questions(id) on delete cascade,
  attempt_number int not null default 1,
  audio_object_key text,
  transcript_text text not null,
  duration_sec numeric(6,1) not null default 0,
  used_hint boolean not null default false,
  within_timebox boolean not null default true,
  computed_score int not null check (computed_score between 0 and 100),
  rank_grade text not null check (rank_grade in ('S','A','B','C','D','F')),
  passed boolean not null default false,
  integrity_violation boolean not null default false,
  elo_delta int not null default 0,
  xp_earned int not null default 0,
  red_flag_count int not null default 0,
  claim_grades_json jsonb not null default '[]'::jsonb,
  triggered_red_flags_json jsonb not null default '[]'::jsonb,
  speaking_telemetry_json jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_attempts_user_question on public.attempts(user_id, question_id, created_at desc);
create index if not exists idx_attempts_user_created on public.attempts(user_id, created_at desc);

-- 6. Domain Mastery Progress (Elo & Readiness)
create table if not exists public.user_domain_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  domain_slug text not null references public.domains(slug) on delete cascade,
  elo_rating int not null default 1000,
  rank_tier text not null default 'Bronze',
  readiness_score int not null default 0,
  attempted_count int not null default 0,
  mastered_count int not null default 0,
  s_rank_count int not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, domain_slug)
);

-- 7. FSRS Spaced Repetition Memory
create table if not exists public.user_concept_memory (
  user_id uuid not null references auth.users(id) on delete cascade,
  question_id text not null references public.questions(id) on delete cascade,
  stability_days numeric(6,1) not null default 1.0,
  difficulty numeric(4,1) not null default 5.0,
  lapses int not null default 0,
  due_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, question_id)
);

-- Row Level Security (RLS)
alter table public.user_profiles enable row level security;
alter table public.domains enable row level security;
alter table public.topics enable row level security;
alter table public.questions enable row level security;
alter table public.question_solutions enable row level security;
alter table public.sessions enable row level security;
alter table public.attempts enable row level security;
alter table public.user_domain_progress enable row level security;
alter table public.user_concept_memory enable row level security;

-- Public read for curated domains, topics, and question prompts (NO solutions!)
create policy "Public read domains" on public.domains for select using (is_custom = false or owner_user_id = auth.uid());
create policy "Public read topics" on public.topics for select using (true);
create policy "Public read questions" on public.questions for select using (true);

-- CRITICAL ANTI-SPOILER POLICY: ZERO client policies on question_solutions (service_role only!)

-- User-owned policies
create policy "Users own profile" on public.user_profiles for all using (auth.uid() = id);
create policy "Users own sessions" on public.sessions for all using (auth.uid() = user_id);
create policy "Users own attempts" on public.attempts for select using (auth.uid() = user_id);
create policy "Users own domain progress" on public.user_domain_progress for select using (auth.uid() = user_id);
create policy "Users own concept memory" on public.user_concept_memory for select using (auth.uid() = user_id);
