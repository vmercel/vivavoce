-- Vivavo Migration 004: Practitioner Technique Fields on Lessons (Read Signal + Action Step)
-- Ensures every lesson slide teaches concrete hands-on signal interpretation and engineering action.

alter table public.lessons
  add column if not exists how_to_read text,
  add column if not exists action_step text;
