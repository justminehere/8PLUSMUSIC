/*
# Revoke anonymous report-function execution

1. Security
- Removes EXECUTE on the profile-report function from both the anonymous role and PUBLIC.
- Keeps execution available only to signed-in users, where the function still derives the reporter from auth.uid() and validates the target profile.
*/

REVOKE EXECUTE ON FUNCTION public.submit_profile_report(text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_profile_report(text, text, text) TO authenticated;
