-- Vivavo Migration 005: Progressive Lesson Difficulty Levels (L1 Basic -> L5 Principal)
-- Enables strictly progressive 5-tier lesson tracks (10 slides per level, 50/domain).

alter table public.lessons
  add column if not exists level int not null default 1 check (level between 1 and 5);

create index if not exists idx_lessons_domain_level_order
  on public.lessons(domain_slug, level, sort_order);
