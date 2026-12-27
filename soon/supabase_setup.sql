-- ============================================================================
-- CPC 믿음·소망·사랑·생명 공동체 앱 (soon/) — Supabase 설정 SQL
-- 프로젝트: ucjatlhehtxsynvjvrwb (CPC 공동체 앱과 같은 곳)
--
-- ■ 실행 방법 (한 번만)
--   Supabase 대시보드 → SQL Editor → New query → 이 파일 전체를 붙여넣고 Run.
--   여러 번 실행해도 안전합니다(멱등).
--
-- ■ 실행 직후 딱 한 번: 코드 해시 등록 (비밀번호는 저장소·이 파일에 남기지 마세요)
--   SQL Editor 에서 아래 두 자리에 실제 코드를 넣어 실행합니다:
--
--     select public.soon_bootstrap('CHANGE_ME_ADMIN_CODE', 'CHANGE_ME_ENTRY_CODE');
--
--   · 첫 번째 = 담당 목사님(관리자) 번호, 두 번째 = 순원 입장 코드
--   · bcrypt 해시로만 저장됩니다. soon_bootstrap 은 이미 등록된 뒤에는
--     'already_configured' 로 막히고, anon(앱)에서는 부를 수 없게 권한을 회수합니다.
--   · 코드를 바꾸려면 SQL Editor 에서:
--       delete from public.soon_config where key in ('admin_pin', 'entry_pin');
--       select public.soon_bootstrap('새_관리자_번호', '새_입장_코드');
--   · 순장 인증 코드는 앱 [관리자 → 순장·코드·승인] 화면에서 직접 정하고 바꿉니다.
--
-- ■ 구성
--   테이블 8개 : soon_config, soon_leaders, soon_member_overrides, soon_member_updates,
--                soon_private_messages, soon_visitation_requests, soon_group_reports, soon_resources
--   · soon_member_overrides — 관리자 명단 편집(순원 추가·수정·이동·역할·삭제) 덧씌우기
--   RLS 켬 + anon/authenticated 직접 SELECT·INSERT·UPDATE·DELETE 전부 차단(정책 없음)
--   접근은 아래 SECURITY DEFINER RPC 로만 하며, 모든 RPC 가 코드 해시를 검증합니다.
--   · 순원 RPC : soon_member_get / soon_member_submit_update /
--                soon_member_submit_message / soon_member_submit_visitation
--   · 순장 RPC : soon_leader_verify / soon_leader_submit_report
--   · 관리자 RPC : soon_admin_get / soon_admin_set_leader / soon_admin_delete_leader /
--                soon_admin_set_leader_code / soon_admin_decide_update /
--                soon_admin_update_message / soon_admin_update_visitation /
--                soon_admin_update_report / soon_admin_save_resource /
--                soon_admin_delete_resource /
--                soon_admin_upsert_member / soon_admin_delete_member
-- ============================================================================

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------------
-- 1) 테이블
-- ---------------------------------------------------------------------------
create table if not exists public.soon_config (
  key        text primary key,
  value      text not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.soon_leaders (
  community  text not null default '',
  district   text not null default '',
  sun        text not null default '',
  member_id  text,
  name       text not null default '',
  phone      text not null default '',
  photo_url  text,
  note       text not null default '',
  updated_at timestamptz not null default now(),
  primary key (community, district, sun)
);

create table if not exists public.soon_member_overrides (
  id          text primary key,
  community   text not null default '',
  district    text not null default '',
  sun         text not null default '',
  name        text not null default '',
  phone       text not null default '',
  address     text not null default '',
  role        text not null default '',
  jikbun      text not null default '',
  note        text not null default '',
  photo_url   text,
  deleted     boolean not null default false,
  updated_at  timestamptz not null default now()
);

create table if not exists public.soon_member_updates (
  id          bigserial primary key,
  member_id   text not null,
  community   text not null default '',
  member_name text not null default '',
  phone       text not null default '',
  address     text not null default '',
  photo_url   text,
  status      text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  admin_note  text not null default '',
  created_at  timestamptz not null default now(),
  decided_at  timestamptz
);
create index if not exists soon_member_updates_member_idx on public.soon_member_updates (member_id, status);

create table if not exists public.soon_private_messages (
  id          bigserial primary key,
  member_id   text,
  member_name text not null default '',
  community   text not null default '',
  phone       text not null default '',
  anonymous   boolean not null default false,
  body        text not null,
  status      text not null default 'new' check (status in ('new', 'read', 'done')),
  reply_note  text not null default '',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz
);

create table if not exists public.soon_visitation_requests (
  id             bigserial primary key,
  member_id      text,
  member_name    text not null default '',
  community      text not null default '',
  vtype          text not null default '',
  preferred_date date,
  preferred_time text not null default '',
  address        text not null default '',
  phone          text not null default '',
  note           text not null default '',
  status         text not null default 'received' check (status in ('received', 'scheduled', 'done')),
  pastor_memo    text not null default '',
  created_at     timestamptz not null default now(),
  updated_at     timestamptz
);

create table if not exists public.soon_group_reports (
  id               bigserial primary key,
  community        text not null default '',
  district         text not null default '',
  sun              text not null default '',
  leader_member_id text,
  leader_name      text not null default '',
  meeting_date     date not null,
  attendance_count integer not null default 0,
  attendees        jsonb not null default '[]'::jsonb,
  absentees        text not null default '',
  notes            text not null default '',
  prayer           text not null default '',
  pastor_memo      text not null default '',
  created_at       timestamptz not null default now(),
  updated_at       timestamptz
);
create index if not exists soon_group_reports_meeting_idx on public.soon_group_reports (meeting_date desc);

create table if not exists public.soon_resources (
  id           bigserial primary key,
  kind         text not null,
  title        text not null default '',
  url          text not null default '',
  post_url     text not null default '',
  youtube_url  text not null default '',
  scripture    text not null default '',
  preached_on  date,
  note         text not null default '',
  created_at   timestamptz not null default now(),
  updated_at   timestamptz
);

-- ---------------------------------------------------------------------------
-- 2) RLS: 직접 접근 전부 차단 (정책 없음 + 권한 회수)
-- ---------------------------------------------------------------------------
alter table public.soon_config              enable row level security;
alter table public.soon_leaders             enable row level security;
alter table public.soon_member_updates      enable row level security;
alter table public.soon_private_messages    enable row level security;
alter table public.soon_visitation_requests enable row level security;
alter table public.soon_group_reports       enable row level security;
alter table public.soon_resources           enable row level security;

revoke all on table public.soon_config              from public, anon, authenticated;
revoke all on table public.soon_leaders             from public, anon, authenticated;
revoke all on table public.soon_member_overrides    from public, anon, authenticated;
revoke all on table public.soon_member_updates      from public, anon, authenticated;
revoke all on table public.soon_private_messages    from public, anon, authenticated;
revoke all on table public.soon_visitation_requests from public, anon, authenticated;
revoke all on table public.soon_group_reports       from public, anon, authenticated;
revoke all on table public.soon_resources           from public, anon, authenticated;

revoke all on sequence public.soon_member_updates_id_seq      from public, anon, authenticated;
revoke all on sequence public.soon_private_messages_id_seq    from public, anon, authenticated;
revoke all on sequence public.soon_visitation_requests_id_seq from public, anon, authenticated;
revoke all on sequence public.soon_group_reports_id_seq       from public, anon, authenticated;
revoke all on sequence public.soon_resources_id_seq           from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 3) 내부 도우미 (밖에서는 직접 부를 수 없게 권한 회수)
-- ---------------------------------------------------------------------------
create or replace function public._soon_pin_match(p_pin text, p_key text)
returns boolean
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_hash text;
begin
  select value into v_hash from public.soon_config where key = p_key;
  if v_hash is null then
    return false;
  end if;
  return extensions.crypt(coalesce(p_pin, ''), v_hash) = v_hash;
end;
$$;

create or replace function public._soon_check_admin(p_pin text)
returns void
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  if not public._soon_pin_match(p_pin, 'admin_pin') then
    raise exception 'invalid_admin_pin' using errcode = '28000';
  end if;
end;
$$;

create or replace function public._soon_check_entry(p_pin text)
returns void
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  if not (public._soon_pin_match(p_pin, 'entry_pin') or public._soon_pin_match(p_pin, 'admin_pin')) then
    raise exception 'invalid_entry_pin' using errcode = '28000';
  end if;
end;
$$;

create or replace function public._soon_verify_leader(p_code text)
returns text
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  r record;
  v_scope text := null;
begin
  -- 공동체별 코드를 먼저, 그다음 전체 공통 코드(leader_pin:) 순서
  for r in
    select key, value from public.soon_config
     where key like 'leader_pin:%'
     order by length(key) desc
  loop
    if extensions.crypt(coalesce(p_code, ''), r.value) = r.value then
      v_scope := replace(r.key, 'leader_pin:', '');
      exit;
    end if;
  end loop;
  if v_scope is null then
    if not exists (select 1 from public.soon_config where key like 'leader_pin:%') then
      raise exception 'leader_code_not_set' using errcode = '28000';
    end if;
    raise exception 'invalid_leader_code' using errcode = '28000';
  end if;
  return v_scope;
end;
$$;

revoke all on function public._soon_pin_match(text, text) from public, anon, authenticated;
revoke all on function public._soon_check_admin(text)       from public, anon, authenticated;
revoke all on function public._soon_check_entry(text)       from public, anon, authenticated;
revoke all on function public._soon_verify_leader(text)     from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 4) 최초 코드 등록 (SQL Editor 전용 — anon 권한 없음)
--    사용법: select public.soon_bootstrap('관리자_번호', '순원_입장_코드');
-- ---------------------------------------------------------------------------
create or replace function public.soon_bootstrap(p_admin_pin text, p_entry_pin text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  if length(coalesce(p_admin_pin, '')) < 4 or length(coalesce(p_entry_pin, '')) < 4 then
    raise exception 'pin_too_short' using errcode = '22023';
  end if;
  if exists (select 1 from public.soon_config where key in ('admin_pin', 'entry_pin')) then
    raise exception 'already_configured' using errcode = '22023';
  end if;
  insert into public.soon_config (key, value, updated_at)
  values ('admin_pin', extensions.crypt(p_admin_pin, extensions.gen_salt('bf', 10)), now())
  on conflict (key) do update set value = excluded.value, updated_at = now();
  insert into public.soon_config (key, value, updated_at)
  values ('entry_pin', extensions.crypt(p_entry_pin, extensions.gen_salt('bf', 10)), now())
  on conflict (key) do update set value = excluded.value, updated_at = now();
  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.soon_bootstrap(text, text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 5) 순원 RPC
-- ---------------------------------------------------------------------------
create or replace function public.soon_member_get(p_pin text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v jsonb;
begin
  perform public._soon_check_entry(p_pin);
  select jsonb_build_object(
    'leaders', coalesce((
      select jsonb_agg(jsonb_build_object(
               'community', community, 'district', district, 'sun', sun, 'member_id', member_id,
               'name', name, 'phone', phone, 'photo_url', photo_url, 'note', note
             ) order by community, district, sun)
        from public.soon_leaders), '[]'::jsonb),
    'updates', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', id, 'member_id', member_id, 'community', community, 'member_name', member_name,
               'phone', phone, 'address', address, 'photo_url', photo_url, 'status', status, 'created_at', created_at
             ) order by id)
        from public.soon_member_updates where status = 'approved'), '[]'::jsonb),
    'member_overrides', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', id, 'community', community, 'district', district, 'sun', sun, 'name', name,
               'phone', phone, 'address', address, 'role', role, 'jikbun', jikbun, 'note', note,
               'photo_url', photo_url, 'deleted', deleted
             ) order by id)
        from public.soon_member_overrides), '[]'::jsonb),
    'resources', coalesce((
      select jsonb_agg(to_jsonb(r) order by r.id) from public.soon_resources r), '[]'::jsonb),
    'leader_config', coalesce((
      select jsonb_object_agg(replace(key, 'leader_pin:', ''), true)
        from public.soon_config where key like 'leader_pin:%'), '{}'::jsonb)
  ) into v;
  return v;
end;
$$;

create or replace function public.soon_member_submit_update(
  p_pin text, p_member_id text, p_community text, p_name text,
  p_phone text, p_address text, p_photo_url text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_id bigint;
begin
  perform public._soon_check_entry(p_pin);
  if coalesce(trim(p_member_id), '') = '' then
    raise exception 'missing_field' using errcode = '22023';
  end if;
  -- 같은 순원의 이전 대기 요청은 새 요청으로 대체
  update public.soon_member_updates
     set status = 'rejected', decided_at = now(), admin_note = '새 요청으로 대체됨'
   where member_id = p_member_id and status = 'pending';
  insert into public.soon_member_updates (member_id, community, member_name, phone, address, photo_url, status)
  values (p_member_id, left(coalesce(p_community, ''), 20), left(coalesce(p_name, ''), 120),
          left(coalesce(p_phone, ''), 40), left(coalesce(p_address, ''), 300),
          nullif(p_photo_url, ''), 'pending')
  returning id into v_id;
  return jsonb_build_object('ok', true, 'id', v_id);
end;
$$;

create or replace function public.soon_member_submit_message(
  p_pin text, p_member_id text, p_member_name text, p_community text,
  p_phone text, p_anonymous boolean, p_body text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_id bigint;
  v_anon boolean := coalesce(p_anonymous, false);
begin
  perform public._soon_check_entry(p_pin);
  if coalesce(trim(p_body), '') = '' then
    raise exception 'missing_field' using errcode = '22023';
  end if;
  insert into public.soon_private_messages (member_id, member_name, community, phone, anonymous, body, status)
  values (case when v_anon then null else nullif(p_member_id, '') end,
          case when v_anon then '' else left(coalesce(p_member_name, ''), 80) end,
          left(coalesce(p_community, ''), 20), left(coalesce(p_phone, ''), 40),
          v_anon, left(trim(p_body), 4000), 'new')
  returning id into v_id;
  return jsonb_build_object('ok', true, 'id', v_id);
end;
$$;

create or replace function public.soon_member_submit_visitation(
  p_pin text, p_member_id text, p_member_name text, p_community text, p_vtype text,
  p_preferred_date date, p_preferred_time text, p_address text, p_phone text, p_note text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_id bigint;
begin
  perform public._soon_check_entry(p_pin);
  if coalesce(trim(p_member_name), '') = '' then
    raise exception 'missing_field' using errcode = '22023';
  end if;
  insert into public.soon_visitation_requests
    (member_id, member_name, community, vtype, preferred_date, preferred_time, address, phone, note, status)
  values (nullif(p_member_id, ''), left(trim(p_member_name), 80), left(coalesce(p_community, ''), 20),
          left(coalesce(p_vtype, ''), 30), p_preferred_date, left(coalesce(p_preferred_time, ''), 40),
          left(coalesce(p_address, ''), 300), left(coalesce(p_phone, ''), 40),
          left(coalesce(p_note, ''), 3000), 'received')
  returning id into v_id;
  return jsonb_build_object('ok', true, 'id', v_id);
end;
$$;

-- ---------------------------------------------------------------------------
-- 6) 순장 RPC
-- ---------------------------------------------------------------------------
create or replace function public.soon_leader_verify(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_scope text;
begin
  v_scope := public._soon_verify_leader(p_code);
  return jsonb_build_object('ok', true, 'scope', coalesce(v_scope, ''));
end;
$$;

create or replace function public.soon_leader_submit_report(
  p_code text, p_community text, p_district text, p_sun text, p_leader_name text,
  p_leader_member_id text, p_meeting_date date, p_attendees jsonb,
  p_absentees text, p_notes text, p_prayer text, p_pastor_memo text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_scope text;
  v_id bigint;
  v_att jsonb;
begin
  v_scope := coalesce(public._soon_verify_leader(p_code), '');
  if v_scope <> '' and coalesce(p_community, '') <> v_scope then
    raise exception 'leader_scope_mismatch' using errcode = '28000';
  end if;
  if p_meeting_date is null then
    raise exception 'missing_field' using errcode = '22023';
  end if;
  v_att := case when jsonb_typeof(coalesce(p_attendees, '[]'::jsonb)) = 'array'
                then coalesce(p_attendees, '[]'::jsonb) else '[]'::jsonb end;
  insert into public.soon_group_reports
    (community, district, sun, leader_member_id, leader_name, meeting_date, attendance_count,
     attendees, absentees, notes, prayer, pastor_memo)
  values (left(coalesce(p_community, ''), 20), left(coalesce(p_district, ''), 20), left(coalesce(p_sun, ''), 20),
          nullif(p_leader_member_id, ''), left(coalesce(p_leader_name, ''), 80), p_meeting_date,
          jsonb_array_length(v_att), v_att,
          left(coalesce(p_absentees, ''), 3000), left(coalesce(p_notes, ''), 3000),
          left(coalesce(p_prayer, ''), 3000), left(coalesce(p_pastor_memo, ''), 3000))
  returning id into v_id;
  return jsonb_build_object('ok', true, 'id', v_id);
end;
$$;

-- ---------------------------------------------------------------------------
-- 7) 담당 목사님(관리자) RPC
-- ---------------------------------------------------------------------------
create or replace function public.soon_admin_get(p_admin_pin text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v jsonb;
begin
  perform public._soon_check_admin(p_admin_pin);
  select jsonb_build_object(
    'leaders', coalesce((
      select jsonb_agg(jsonb_build_object(
               'community', community, 'district', district, 'sun', sun, 'member_id', member_id,
               'name', name, 'phone', phone, 'photo_url', photo_url, 'note', note
             ) order by community, district, sun)
        from public.soon_leaders), '[]'::jsonb),
    'updates', coalesce((
      select jsonb_agg(to_jsonb(u) order by u.id desc) from public.soon_member_updates u), '[]'::jsonb),
    'member_overrides', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', id, 'community', community, 'district', district, 'sun', sun, 'name', name,
               'phone', phone, 'address', address, 'role', role, 'jikbun', jikbun, 'note', note,
               'photo_url', photo_url, 'deleted', deleted
             ) order by id)
        from public.soon_member_overrides), '[]'::jsonb),
    'messages', coalesce((
      select jsonb_agg(to_jsonb(m) order by m.id desc) from public.soon_private_messages m), '[]'::jsonb),
    'visitations', coalesce((
      select jsonb_agg(to_jsonb(v2) order by v2.id desc) from public.soon_visitation_requests v2), '[]'::jsonb),
    'reports', coalesce((
      select jsonb_agg(to_jsonb(r) order by r.id desc) from public.soon_group_reports r), '[]'::jsonb),
    'resources', coalesce((
      select jsonb_agg(to_jsonb(x) order by x.id) from public.soon_resources x), '[]'::jsonb),
    'leader_config', coalesce((
      select jsonb_object_agg(replace(key, 'leader_pin:', ''), true)
        from public.soon_config where key like 'leader_pin:%'), '{}'::jsonb)
  ) into v;
  return v;
end;
$$;

create or replace function public.soon_admin_set_leader(
  p_admin_pin text, p_community text, p_district text, p_sun text,
  p_member_id text, p_name text, p_phone text, p_photo_url text, p_note text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  perform public._soon_check_admin(p_admin_pin);
  insert into public.soon_leaders (community, district, sun, member_id, name, phone, photo_url, note, updated_at)
  values (left(coalesce(p_community, ''), 20), left(coalesce(p_district, ''), 20), left(coalesce(p_sun, ''), 20),
          nullif(p_member_id, ''), left(coalesce(p_name, ''), 80), left(coalesce(p_phone, ''), 40),
          nullif(p_photo_url, ''), left(coalesce(p_note, ''), 200), now())
  on conflict (community, district, sun) do update set
    member_id = excluded.member_id,
    name      = excluded.name,
    phone     = excluded.phone,
    photo_url = excluded.photo_url,
    note      = excluded.note,
    updated_at = now();
  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.soon_admin_delete_leader(
  p_admin_pin text, p_community text, p_district text, p_sun text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  perform public._soon_check_admin(p_admin_pin);
  delete from public.soon_leaders
   where community = coalesce(p_community, '')
     and district  = coalesce(p_district, '')
     and sun       = coalesce(p_sun, '');
  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.soon_admin_set_leader_code(
  p_admin_pin text, p_scope text, p_code text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_key text;
begin
  perform public._soon_check_admin(p_admin_pin);
  v_key := 'leader_pin:' || coalesce(p_scope, '');
  if coalesce(trim(p_code), '') = '' then
    delete from public.soon_config where key = v_key;
  else
    if p_code !~ '^[0-9]{4,12}$' then
      raise exception 'pin_format' using errcode = '22023';
    end if;
    insert into public.soon_config (key, value, updated_at)
    values (v_key, extensions.crypt(p_code, extensions.gen_salt('bf', 10)), now())
    on conflict (key) do update set value = excluded.value, updated_at = now();
  end if;
  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.soon_admin_decide_update(
  p_admin_pin text, p_id bigint, p_status text, p_note text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  perform public._soon_check_admin(p_admin_pin);
  if p_status not in ('approved', 'rejected') then
    raise exception 'bad_status' using errcode = '22023';
  end if;
  update public.soon_member_updates
     set status = p_status, admin_note = left(coalesce(p_note, ''), 500), decided_at = now()
   where id = p_id;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.soon_admin_update_message(
  p_admin_pin text, p_id bigint, p_status text, p_reply_note text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  perform public._soon_check_admin(p_admin_pin);
  if p_status not in ('new', 'read', 'done') then
    raise exception 'bad_status' using errcode = '22023';
  end if;
  update public.soon_private_messages
     set status = p_status, reply_note = left(coalesce(p_reply_note, ''), 2000), updated_at = now()
   where id = p_id;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.soon_admin_update_visitation(
  p_admin_pin text, p_id bigint, p_status text, p_pastor_memo text,
  p_preferred_date date, p_preferred_time text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  perform public._soon_check_admin(p_admin_pin);
  if p_status not in ('received', 'scheduled', 'done') then
    raise exception 'bad_status' using errcode = '22023';
  end if;
  update public.soon_visitation_requests
     set status = p_status,
         pastor_memo = left(coalesce(p_pastor_memo, ''), 2000),
         preferred_date = coalesce(p_preferred_date, preferred_date),
         preferred_time = coalesce(nullif(p_preferred_time, ''), preferred_time),
         updated_at = now()
   where id = p_id;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.soon_admin_update_report(
  p_admin_pin text, p_id bigint, p_pastor_memo text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  perform public._soon_check_admin(p_admin_pin);
  update public.soon_group_reports
     set pastor_memo = left(coalesce(p_pastor_memo, ''), 3000), updated_at = now()
   where id = p_id;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.soon_admin_save_resource(
  p_admin_pin text, p_id bigint, p_kind text, p_title text, p_url text, p_post_url text,
  p_youtube_url text, p_scripture text, p_preached_on date, p_note text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_id bigint;
begin
  perform public._soon_check_admin(p_admin_pin);
  if p_id is null then
    insert into public.soon_resources
      (kind, title, url, post_url, youtube_url, scripture, preached_on, note, created_at, updated_at)
    values (left(coalesce(p_kind, ''), 20), left(coalesce(p_title, ''), 200), left(coalesce(p_url, ''), 1000),
            left(coalesce(p_post_url, ''), 1000), left(coalesce(p_youtube_url, ''), 500),
            left(coalesce(p_scripture, ''), 100), p_preached_on, left(coalesce(p_note, ''), 200), now(), now())
    returning id into v_id;
  else
    update public.soon_resources
       set kind = left(coalesce(p_kind, ''), 20),
           title = left(coalesce(p_title, ''), 200),
           url = left(coalesce(p_url, ''), 1000),
           post_url = left(coalesce(p_post_url, ''), 1000),
           youtube_url = left(coalesce(p_youtube_url, ''), 500),
           scripture = left(coalesce(p_scripture, ''), 100),
           preached_on = p_preached_on,
           note = left(coalesce(p_note, ''), 200),
           updated_at = now()
     where id = p_id
    returning id into v_id;
    if v_id is null then
      raise exception 'not_found' using errcode = 'P0002';
    end if;
  end if;
  return jsonb_build_object('ok', true, 'id', v_id);
end;
$$;

create or replace function public.soon_admin_delete_resource(
  p_admin_pin text, p_id bigint)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  perform public._soon_check_admin(p_admin_pin);
  delete from public.soon_resources where id = p_id;
  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.soon_admin_upsert_member(
  p_admin_pin text, p_id text, p_community text, p_district text, p_sun text, p_name text,
  p_phone text, p_address text, p_role text, p_jikbun text, p_note text, p_photo_url text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_id text := left(trim(coalesce(p_id, '')), 60);
begin
  perform public._soon_check_admin(p_admin_pin);
  if v_id = '' then
    raise exception 'missing_field' using errcode = '22023';
  end if;
  if trim(coalesce(p_name, '')) = '' then
    raise exception 'missing_field' using errcode = '22023';
  end if;
  insert into public.soon_member_overrides (id, community, district, sun, name, phone, address, role, jikbun, note, photo_url, deleted, updated_at)
  values (v_id, left(coalesce(p_community, ''), 20), left(coalesce(p_district, ''), 20), left(coalesce(p_sun, ''), 20),
          left(coalesce(p_name, ''), 120), left(coalesce(p_phone, ''), 40), left(coalesce(p_address, ''), 200),
          left(coalesce(p_role, ''), 30), left(coalesce(p_jikbun, ''), 40), left(coalesce(p_note, ''), 300),
          nullif(p_photo_url, ''), false, now())
  on conflict (id) do update set
    community  = excluded.community,
    district   = excluded.district,
    sun        = excluded.sun,
    name       = excluded.name,
    phone      = excluded.phone,
    address    = excluded.address,
    role       = excluded.role,
    jikbun     = excluded.jikbun,
    note       = excluded.note,
    photo_url  = coalesce(excluded.photo_url, public.soon_member_overrides.photo_url),
    deleted    = false,
    updated_at = now();
  return jsonb_build_object('ok', true, 'id', v_id);
end;
$$;

create or replace function public.soon_admin_delete_member(
  p_admin_pin text, p_id text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_id text := left(trim(coalesce(p_id, '')), 60);
begin
  perform public._soon_check_admin(p_admin_pin);
  if v_id = '' then
    raise exception 'missing_field' using errcode = '22023';
  end if;
  insert into public.soon_member_overrides (id, deleted, updated_at)
  values (v_id, true, now())
  on conflict (id) do update set deleted = true, updated_at = now();
  return jsonb_build_object('ok', true, 'id', v_id);
end;
$$;

-- ---------------------------------------------------------------------------
-- 8) 앱(anon)에 열어 줄 RPC 실행 권한
-- ---------------------------------------------------------------------------
grant execute on function public.soon_member_get(text) to anon, authenticated;
grant execute on function public.soon_member_submit_update(text, text, text, text, text, text, text) to anon, authenticated;
grant execute on function public.soon_member_submit_message(text, text, text, text, text, boolean, text) to anon, authenticated;
grant execute on function public.soon_member_submit_visitation(text, text, text, text, text, date, text, text, text, text) to anon, authenticated;
grant execute on function public.soon_leader_verify(text) to anon, authenticated;
grant execute on function public.soon_leader_submit_report(text, text, text, text, text, text, date, jsonb, text, text, text, text) to anon, authenticated;
grant execute on function public.soon_admin_get(text) to anon, authenticated;
grant execute on function public.soon_admin_set_leader(text, text, text, text, text, text, text, text, text) to anon, authenticated;
grant execute on function public.soon_admin_delete_leader(text, text, text, text) to anon, authenticated;
grant execute on function public.soon_admin_set_leader_code(text, text, text) to anon, authenticated;
grant execute on function public.soon_admin_decide_update(text, bigint, text, text) to anon, authenticated;
grant execute on function public.soon_admin_update_message(text, bigint, text, text) to anon, authenticated;
grant execute on function public.soon_admin_update_visitation(text, bigint, text, text, date, text) to anon, authenticated;
grant execute on function public.soon_admin_update_report(text, bigint, text) to anon, authenticated;
grant execute on function public.soon_admin_save_resource(text, bigint, text, text, text, text, text, text, date, text) to anon, authenticated;
grant execute on function public.soon_admin_delete_resource(text, bigint) to anon, authenticated;
grant execute on function public.soon_admin_upsert_member(text, text, text, text, text, text, text, text, text, text, text, text) to anon, authenticated;
grant execute on function public.soon_admin_delete_member(text, text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 9) 확인용 (선택): 등록된 키 이름만 보기 — 해시 값은 조회하지 않습니다
--    select key, updated_at from public.soon_config order by key;
-- ---------------------------------------------------------------------------
