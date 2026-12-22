/*
# Lock username history to the profile trigger

1. Security change
- Removes direct authenticated INSERT access to `username_history`.
- Username history is now written only by the controlled profile username trigger.
- Owners retain read-only access to their own history.
*/

DROP POLICY IF EXISTS "owners create username history" ON public.username_history;
REVOKE INSERT, UPDATE, DELETE ON public.username_history FROM authenticated;
