-- Additive template: inspect existing migrations first. Do not overwrite existing progress.
create table if not exists public.eight_level_completions (
 user_id uuid not null references auth.users(id) on delete cascade,
 level integer not null check(level between 1 and 20),
 completed_at timestamptz not null default now(),
 primary key(user_id,level)
);
alter table public.eight_level_completions enable row level security;
create policy eight_read_own_completions on public.eight_level_completions
 for select to authenticated using(user_id=auth.uid());
revoke all on public.eight_level_completions from anon,authenticated;
grant select on public.eight_level_completions to authenticated;

-- Read authoritative access; never use the device clock to grant access.
create or replace function public.eight_level_status()
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare uid uuid:=auth.uid(); nxt integer; previous_time timestamptz; opens timestamptz;
begin
 if uid is null then raise exception 'Authentication required'; end if;
 select min(n) into nxt from generate_series(1,20) n
 where not exists(select 1 from public.eight_level_completions c where c.user_id=uid and c.level=n);
 if nxt is null then return jsonb_build_object('finished',true,'nextLevel',null,'unlockAt',null,'unlocked',false,'serverNow',now()); end if;
 if nxt=1 then opens:=now();
 else
  select completed_at into previous_time from public.eight_level_completions where user_id=uid and level=nxt-1;
  if previous_time is null then raise exception 'Previous level missing'; end if;
  opens:=previous_time+case when nxt<=3 then interval '24 hours' else interval '168 hours' end;
 end if;
 return jsonb_build_object('finished',false,'nextLevel',nxt,'unlockAt',opens,'unlocked',now()>=opens,'serverNow',now());
end $$;
revoke all on function public.eight_level_status() from public,anon;
grant execute on function public.eight_level_status() to authenticated;

-- ONLY call after server-side evidence validation. Browser cannot call this RPC.
-- Edge Function must derive p_user from a verified JWT, never from request body.
create or replace function public.eight_complete_level(p_user uuid,p_level integer)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare nxt integer; previous_time timestamptz; opens timestamptz; recorded timestamptz;
begin
 if p_user is null or p_level not between 1 and 20 then raise exception 'Invalid input'; end if;
 perform pg_advisory_xact_lock(hashtextextended(p_user::text,0));
 select completed_at into recorded from public.eight_level_completions where user_id=p_user and level=p_level;
 if recorded is not null then return jsonb_build_object('completed',true,'alreadyCompleted',true,'completedAt',recorded); end if;
 select min(n) into nxt from generate_series(1,20) n
 where not exists(select 1 from public.eight_level_completions c where c.user_id=p_user and c.level=n);
 if nxt is null or nxt<>p_level then raise exception 'Complete levels in order'; end if;
 if p_level>1 then
  select completed_at into previous_time from public.eight_level_completions where user_id=p_user and level=p_level-1;
  opens:=previous_time+case when p_level<=3 then interval '24 hours' else interval '168 hours' end;
  if now()<opens then raise exception 'Level locked until %',opens; end if;
 end if;
 insert into public.eight_level_completions(user_id,level) values(p_user,p_level) returning completed_at into recorded;
 return jsonb_build_object('completed',true,'alreadyCompleted',false,'completedAt',recorded);
end $$;
revoke all on function public.eight_complete_level(uuid,integer) from public,anon,authenticated;
grant execute on function public.eight_complete_level(uuid,integer) to service_role;
