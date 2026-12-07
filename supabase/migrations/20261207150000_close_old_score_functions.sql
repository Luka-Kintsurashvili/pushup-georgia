-- Anti-cheat, step 2: run this only once the site that uses step 1 is live.
-- Closes the old ways to save a score, which believed whatever they were sent.
revoke all on function public.submit_session(int, int, jsonb) from public, anon, authenticated;
drop function public.finish_match(uuid, int);
