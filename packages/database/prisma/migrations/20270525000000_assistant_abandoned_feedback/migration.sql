BEGIN;
-- Only an explicit visitor vote counts. Closing a browser is not evidence of failure.
ALTER TABLE public.assistant_feedback_daily
  DROP CONSTRAINT assistant_feedback_daily_outcome_check,
  ADD CONSTRAINT assistant_feedback_daily_outcome_check
    CHECK (outcome IN ('helpful', 'unresolved', 'unmatched', 'abandoned'));
COMMIT;
