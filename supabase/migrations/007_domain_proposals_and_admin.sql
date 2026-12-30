-- ============================================================================
-- Migration 007: Domain Proposals & Admin Content Generation Jobs
-- ============================================================================

create table if not exists public.domain_proposals (
  id uuid primary key default gen_random_uuid(),
  proposed_name text not null,
  suggested_slug text not null,
  tagline text not null default '',
  target_role text not null default '',
  rationale text not null default '',
  accent_hex text not null default '#06E5C3',
  secondary_hex text not null default '#8B5CF6',
  icon_name text not null default 'sparkles',
  proposed_by_user_id text,
  proposed_by_name text,
  upvotes integer not null default 1,
  status text not null default 'pending' check (status in ('pending', 'refining', 'generating', 'published', 'rejected')),
  refined_curriculum_json jsonb not null default '[]'::jsonb,
  stt_glossary_json jsonb not null default '[]'::jsonb,
  admin_notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_domain_proposals_status_upvotes
  on public.domain_proposals (status, upvotes desc, created_at desc);

create table if not exists public.domain_generation_jobs (
  id uuid primary key default gen_random_uuid(),
  proposal_id uuid references public.domain_proposals(id) on delete set null,
  domain_slug text not null,
  domain_name text not null,
  status text not null default 'queued' check (status in ('queued', 'running', 'completed', 'failed')),
  stage text not null default 'initializing',
  progress_pct integer not null default 0,
  lessons_generated integer not null default 0,
  questions_generated integer not null default 0,
  target_lessons integer not null default 15,
  target_questions integer not null default 15,
  logs_json jsonb not null default '[]'::jsonb,
  error_message text,
  started_at timestamptz not null default now(),
  completed_at timestamptz
);

create index if not exists idx_domain_generation_jobs_started
  on public.domain_generation_jobs (started_at desc);

-- Row Level Security: public can read proposals; writes & generation jobs go through service_role API
alter table public.domain_proposals enable row level security;
alter table public.domain_generation_jobs enable row level security;

drop policy if exists "Public can read domain proposals" on public.domain_proposals;
create policy "Public can read domain proposals"
  on public.domain_proposals for select
  using (true);
