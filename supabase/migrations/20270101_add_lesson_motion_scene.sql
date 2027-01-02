-- Add Curious-Stack-style 60fps animated motion explainer scene JSONB column to public.lessons
ALTER TABLE public.lessons
ADD COLUMN IF NOT EXISTS motion_scene_json jsonb;

COMMENT ON COLUMN public.lessons.motion_scene_json IS 'Beat-by-beat 60fps animated MotionSceneSpec JSON (archetype, persistent nodes/curves/memory/tracks, beats, packets, overlays, live readout bar, synced narration)';
