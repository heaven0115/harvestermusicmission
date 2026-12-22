-- =========================================================
-- 사역보고서 클라우드 동기화 — Supabase 스키마 문서 (공개 저장소용)
-- 프로젝트: ucjatlhehtxsynvjvrwb (CPC 공동체 · 사내 채팅방과 같은 곳)
--
-- ⚠️ 이 파일은 공개용 '스키마 문서'입니다. 관리자 PIN 해시는 넣지 않았습니다.
--    실제 실행은 유효석 목사님 워크스페이스의
--      downloads/사역보고서_supabase_설정.sql
--    파일을 Supabase SQL Editor에 붙여넣어 한 번만 Run 하세요.
--    (그 파일은 이 스키마와 같고, 4)번의 PIN 해시 한 줄만 채워져 있습니다.)
--
-- · 테이블 2개  : ministry_report_auth (관리자 PIN bcrypt 해시), ministry_report_weeks (주간 보고서)
-- · RLS 켜고 anon 직접 SELECT/INSERT/UPDATE/DELETE 전부 차단 — 아래 RPC 로만 접근
-- · RPC 3개     : mr_list_weeks / mr_upsert_week / mr_delete_week (모두 PIN 검증)
-- · 앱: https://heaven0115.github.io/harvestermusicmission/report/
-- =========================================================

create extension if not exists pgcrypto with schema extensions;

-- 1) 관리자 PIN 해시 (id = 1 한 줄만)
create table if not exists public.ministry_report_auth (
  id smallint primary key default 1 check (id = 1),
  pin_hash text not null,
  updated_at timestamptz not null default now()
);

-- 2) 주간 보고서 (week_start = 그 주 화요일 날짜 'YYYY-MM-DD')
create table if not exists public.ministry_report_weeks (
  week_start text primary key check (week_start ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'),
  payload jsonb not null,
  updated_at timestamptz not null default now()
);

-- 3) RLS: 직접 접근 전부 차단 (정책 없음 + 권한 회수)
alter table public.ministry_report_auth enable row level security;
alter table public.ministry_report_weeks enable row level security;
revoke all on table public.ministry_report_auth from public, anon, authenticated;
revoke all on table public.ministry_report_weeks from public, anon, authenticated;

-- 4) 초기 관리자 PIN 해시 — 실행용 파일(downloads/사역보고서_supabase_설정.sql)에만
--    실제 bcrypt 해시가 들어 있습니다. 공개 문서에는 해시를 적지 않습니다.
-- insert into public.ministry_report_auth (id, pin_hash)
-- values (1, '<BCRYPT_HASH>')
-- on conflict (id) do nothing;

-- 5) PIN 확인 공통 함수 (내부용 — 밖에서 직접 부를 수 없게 권한 회수)
create or replace function public._mr_check_pin(p_pin text)
returns void
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_hash text;
begin
  select pin_hash into v_hash from public.ministry_report_auth where id = 1;
  if v_hash is null or extensions.crypt(coalesce(p_pin, ''), v_hash) is distinct from v_hash then
    raise exception 'INVALID_PIN' using errcode = '28000';
  end if;
end;
$$;

revoke all on function public._mr_check_pin(text) from public, anon, authenticated;

-- 6) 전체 주간 목록 → [{week_start, payload, updated_at}, ...]
create or replace function public.mr_list_weeks(p_pin text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_out jsonb;
begin
  perform public._mr_check_pin(p_pin);
  select coalesce(jsonb_agg(jsonb_build_object(
           'week_start', week_start,
           'payload', payload,
           'updated_at', updated_at
         ) order by week_start), '[]'::jsonb)
    into v_out
    from public.ministry_report_weeks;
  return v_out;
end;
$$;

revoke all on function public.mr_list_weeks(text) from public;
grant execute on function public.mr_list_weeks(text) to anon, authenticated;

-- 7) 주간 하나 저장 (없으면 넣고, 있으면 바꿈) → {week_start, updated_at}
create or replace function public.mr_upsert_week(p_pin text, p_week_start text, p_payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_ts timestamptz;
begin
  perform public._mr_check_pin(p_pin);
  if p_week_start is null or p_week_start !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then
    raise exception 'INVALID_WEEK_START' using errcode = '22023';
  end if;
  if p_payload is null or jsonb_typeof(p_payload) <> 'object' then
    raise exception 'INVALID_PAYLOAD' using errcode = '22023';
  end if;
  if octet_length(p_payload::text) > 8388608 then
    raise exception 'PAYLOAD_TOO_LARGE' using errcode = '22023';
  end if;

  insert into public.ministry_report_weeks (week_start, payload, updated_at)
  values (p_week_start, p_payload, now())
  on conflict (week_start) do update
    set payload = excluded.payload,
        updated_at = now()
  returning updated_at into v_ts;

  return jsonb_build_object('week_start', p_week_start, 'updated_at', v_ts);
end;
$$;

revoke all on function public.mr_upsert_week(text, text, jsonb) from public;
grant execute on function public.mr_upsert_week(text, text, jsonb) to anon, authenticated;

-- 8) 주간 하나 삭제 → {week_start, deleted}
create or replace function public.mr_delete_week(p_pin text, p_week_start text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_n integer;
begin
  perform public._mr_check_pin(p_pin);
  delete from public.ministry_report_weeks where week_start = p_week_start;
  get diagnostics v_n = row_count;
  return jsonb_build_object('week_start', p_week_start, 'deleted', v_n > 0);
end;
$$;

revoke all on function public.mr_delete_week(text, text) from public;
grant execute on function public.mr_delete_week(text, text) to anon, authenticated;

-- 9) (참고) 나중에 비밀번호를 바꾸려면 SQL Editor 에서 아래 주석을 풀고 실행하세요.
-- update public.ministry_report_auth
--    set pin_hash = extensions.crypt('새 비밀번호', extensions.gen_salt('bf', 10)),
--        updated_at = now()
--  where id = 1;
