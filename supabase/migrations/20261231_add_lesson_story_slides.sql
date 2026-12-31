-- Add progressive 3-to-5-slide horizontal visual story carousel column to lessons
ALTER TABLE public.lessons
  ADD COLUMN IF NOT EXISTS story_slides_json jsonb;

COMMENT ON COLUMN public.lessons.story_slides_json IS
  'Ordered 3-to-5-slide progressive visual story teaching a concept from first principles via horizontally swipeable illustrations and concise explanations.';
