-- =========================================================
-- 하베스터 나만의 주석 (my-commentary) · ☁️ 클라우드 주석함 (2026-12-19)
-- 실행 위치: Supabase 대시보드 → cpc-fellowship(ucjatlhehtxsynvjvrwb) → SQL Editor
--   · 개인 주석함 코드(p_key)로 JSON 한 덩어리를 저장/불러오기
--   · 기존 교회 테이블·권한·데이터는 수정·삭제하지 않습니다.
--   · commentary_boxes 테이블과 함수 2개만 다룹니다.
--   · 실행 전에는 앱의 「☁️ 클라우드 주석함」이 스스로 「준비 안 됨」으로 꺼져 있습니다.
-- =========================================================

create table if not exists public.commentary_boxes (
  box_key text primary key
    check (box_key ~ '^[A-Za-z0-9_-]{6,64}$'),
  payload jsonb not null
    check (jsonb_typeof(payload) = 'object'),
  note_count integer not null default 0,
  rev bigint not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.commentary_boxes enable row level security;
revoke all on table public.commentary_boxes from public, anon, authenticated;

-- 저장(처음이면 새로, 이미 있으면 덮어쓰기)
create or replace function public.save_commentary_box(p_key text, p_payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_rev bigint;
  v_at timestamptz;
  v_count integer;
begin
  if p_key is null or p_key !~ '^[A-Za-z0-9_-]{6,64}$' then
    raise exception 'invalid_key' using errcode = '22023';
  end if;
  if p_payload is null or jsonb_typeof(p_payload) <> 'object'
     or jsonb_typeof(p_payload -> 'notes') <> 'array' then
    raise exception 'invalid_payload' using errcode = '22023';
  end if;
  if octet_length(p_payload::text) > 4000000 then
    raise exception 'payload_too_large' using errcode = '22023';
  end if;

  v_count := coalesce(jsonb_array_length(p_payload -> 'notes'), 0);

  insert into public.commentary_boxes as b (box_key, payload, note_count, rev, updated_at)
  values (p_key, p_payload, v_count, 1, now())
  on conflict (box_key) do update
    set payload = excluded.payload,
        note_count = excluded.note_count,
        rev = b.rev + 1,
        updated_at = now()
  returning b.rev, b.updated_at into v_rev, v_at;

  return jsonb_build_object('ok', true, 'rev', v_rev, 'updated_at', v_at, 'note_count', v_count);
end;
$$;

-- 불러오기(없으면 found=false)
create or replace function public.get_commentary_box(p_key text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  r public.commentary_boxes;
begin
  if p_key is null or p_key !~ '^[A-Za-z0-9_-]{6,64}$' then
    raise exception 'invalid_key' using errcode = '22023';
  end if;

  select * into r from public.commentary_boxes where box_key = p_key;
  if not found then
    return jsonb_build_object('ok', true, 'found', false);
  end if;

  return jsonb_build_object(
    'ok', true, 'found', true,
    'rev', r.rev, 'updated_at', r.updated_at, 'note_count', r.note_count,
    'payload', r.payload
  );
end;
$$;

revoke all on function public.save_commentary_box(text, jsonb) from public;
revoke all on function public.get_commentary_box(text) from public;
grant execute on function public.save_commentary_box(text, jsonb) to anon, authenticated;
grant execute on function public.get_commentary_box(text) to anon, authenticated;

notify pgrst, 'reload schema';

-- 확인 (실행 직후 결과가 한 줄 나오면 성공)
select public.get_commentary_box('probe-check') as commentary_box_check;
