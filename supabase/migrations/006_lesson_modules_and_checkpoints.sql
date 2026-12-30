-- Vivavo Migration 006: Cohesive Lesson Modules & Active Recall Micro-Checkpoints
-- Groups 50 lessons into cohesive chapters and attaches 10-second active recall checkpoints.

alter table public.lessons
  add column if not exists module_name text,
  add column if not exists checkpoint_json jsonb;
