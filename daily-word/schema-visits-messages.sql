-- 오늘의 매일성경 · 방문자 수 + 나에게 연락하기 (2026-12-03)
-- 실행 위치: Supabase 대시보드 → cpc-fellowship → SQL Editor

-- 1) 방문자 수 ---------------------------------------------------------
create table if not exists public.daily_word_stats (
  visit_date text primary key,
  visits bigint not null default 0
);
alter table public.daily_word_stats enable row level security;
revoke all on table public.daily_word_stats from anon, authenticated;

create or replace function public.record_daily_word_visit(p_date text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_today bigint;
  v_total bigint;
begin
  if p_date is null or p_date !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then
    raise exception 'invalid_date' using errcode = '22023';
  end if;

  insert into public.daily_word_stats as s (visit_date, visits)
  values (p_date, 1)
  on conflict (visit_date) do update set visits = s.visits + 1
  returning s.visits into v_today;

  select coalesce(sum(visits), 0) into v_total from public.daily_word_stats;

  return jsonb_build_object('today_visits', v_today, 'total_visits', v_total);
end;
$$;

create or replace function public.get_daily_word_stats(p_date text)
returns jsonb
language sql
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'today_visits', coalesce((select visits from public.daily_word_stats where visit_date = p_date), 0),
    'total_visits', coalesce((select sum(visits) from public.daily_word_stats), 0)
  );
$$;

-- 2) 나에게 연락하기 메시지 -------------------------------------------
create table if not exists public.daily_word_messages (
  id uuid primary key default gen_random_uuid(),
  sender_name text not null,
  sender_contact text not null default '',
  message text not null,
  created_at timestamptz not null default now()
);
alter table public.daily_word_messages enable row level security;
revoke all on table public.daily_word_messages from anon, authenticated;
create index if not exists daily_word_messages_created_idx
  on public.daily_word_messages (created_at desc);

create or replace function public.submit_daily_word_message(p_name text, p_contact text, p_message text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
  v_name text;
  v_contact text;
  v_message text;
begin
  v_name := left(btrim(coalesce(p_name, '')), 60);
  v_contact := left(btrim(coalesce(p_contact, '')), 120);
  v_message := left(btrim(coalesce(p_message, '')), 2000);

  if length(v_name) = 0 then
    raise exception 'name_required' using errcode = '22023';
  end if;
  if length(v_message) = 0 then
    raise exception 'message_required' using errcode = '22023';
  end if;

  insert into public.daily_word_messages (sender_name, sender_contact, message)
  values (v_name, v_contact, v_message)
  returning id into v_id;

  return jsonb_build_object('ok', true, 'id', v_id);
end;
$$;

create or replace function public.get_daily_word_messages(p_pin text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_list jsonb;
begin
  if p_pin is distinct from '0420' then
    raise exception 'invalid_password' using errcode = '42501';
  end if;

  select coalesce(jsonb_agg(row_to_json(m)::jsonb order by m.created_at desc), '[]'::jsonb)
    into v_list
  from (
    select id, sender_name, sender_contact, message, created_at
    from public.daily_word_messages
    order by created_at desc
    limit 200
  ) m;

  return v_list;
end;
$$;

create or replace function public.delete_daily_word_message(p_pin text, p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_pin is distinct from '0420' then
    raise exception 'invalid_password' using errcode = '42501';
  end if;

  delete from public.daily_word_messages where id = p_id;
  return jsonb_build_object('ok', true);
end;
$$;

-- 3) 실행 권한 (RPC만 anon/authenticated 허용) -------------------------
revoke all on function public.record_daily_word_visit(text) from public;
revoke all on function public.get_daily_word_stats(text) from public;
revoke all on function public.submit_daily_word_message(text, text, text) from public;
revoke all on function public.get_daily_word_messages(text) from public;
revoke all on function public.delete_daily_word_message(text, uuid) from public;

grant execute on function public.record_daily_word_visit(text) to anon, authenticated;
grant execute on function public.get_daily_word_stats(text) to anon, authenticated;
grant execute on function public.submit_daily_word_message(text, text, text) to anon, authenticated;
grant execute on function public.get_daily_word_messages(text) to anon, authenticated;
grant execute on function public.delete_daily_word_message(text, uuid) to anon, authenticated;

-- 4) 확인 --------------------------------------------------------------
select public.get_daily_word_stats('2026-12-03') as stats_check;
