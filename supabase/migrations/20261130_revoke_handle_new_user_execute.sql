-- handle_new_user() is the SECURITY DEFINER trigger function behind on_auth_user_created.
-- Triggers do not need EXECUTE, so stop exposing it as /rest/v1/rpc/handle_new_user.
revoke execute on function public.handle_new_user() from public, anon, authenticated;
