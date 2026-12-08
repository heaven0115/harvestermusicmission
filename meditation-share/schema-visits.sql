-- 하베스터 말씀 묵상(성도 배포용 · 개인용) · 방문자 수 (2026-12-08)
-- 실행 위치: Supabase 대시보드 → cpc-fellowship(ucjatlhehtxsynvjvrwb) → SQL Editor
-- meditation-share(성도 배포용)가 하루 첫 방문을 기록하고, meditation(개인용)은 조회만 합니다.

create table if not exists public.meditation_stats (
  visit_date text primary key,
  visits bigint not null default 0
);
alter table public.meditation_stats enable row level security;
revoke all on table public.meditation_stats from anon, authenticated;

create or replace function public.record_meditation_visit(p_date text)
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

  insert into public.meditation_stats as s (visit_date, visits)
  values (p_date, 1)
  on conflict (visit_date) do update set visits = s.visits + 1
  returning s.visits into v_today;

  select coalesce(sum(visits), 0) into v_total from public.meditation_stats;

  return jsonb_build_object('today_visits', v_today, 'total_visits', v_total);
end;
$$;

create or replace function public.get_meditation_stats(p_date text)
returns jsonb
language sql
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'today_visits', coalesce((select visits from public.meditation_stats where visit_date = p_date), 0),
    'total_visits', coalesce((select sum(visits) from public.meditation_stats), 0)
  );
$$;

revoke all on function public.record_meditation_visit(text) from public;
revoke all on function public.get_meditation_stats(text) from public;
grant execute on function public.record_meditation_visit(text) to anon, authenticated;
grant execute on function public.get_meditation_stats(text) to anon, authenticated;

notify pgrst, 'reload schema';

-- 확인
select public.get_meditation_stats('2026-12-08') as stats_check;
