-- =========================================================
-- 하베스터 뮤직 사내 채팅방 (harvester-chat) v2 Supabase 스키마
-- 프로젝트: cpc-fellowship (ucjatlhehtxsynvjvrwb)
--   · 개인별 아이디/비밀번호 로그인 (bcrypt)
--   · 관리자 초대(초기비밀번호 또는 1회성 초대코드) · 권한 회수/복구/삭제
--   · 세션 토큰(30일, SHA-256 해시 저장) — 회수 시 세션 즉시 삭제
--   · 기존 교회 테이블·권한·데이터는 수정·삭제하지 않습니다.
--   · harvester_chat_* 테이블과 함수만 다룹니다.
-- =========================================================

create extension if not exists pgcrypto with schema extensions;

-- ---------- 1. 테이블 ----------
create table if not exists public.harvester_chat_settings (
  id smallint primary key default 1 check (id = 1),
  admin_pin_hash text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.harvester_chat_members (
  id uuid primary key default gen_random_uuid(),
  username text not null unique
    check (username = lower(username) and username ~ '^[a-z0-9_.@-]{2,40}$'),
  display_name text not null
    check (char_length(btrim(display_name)) between 1 and 60),
  role text not null check (role in ('admin', 'member')),
  passcode_hash text,
  invite_code_hash text,
  is_active boolean not null default true,
  created_by text,
  last_login_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint harvester_chat_members_secret_chk
    check (passcode_hash is not null or invite_code_hash is not null)
);

create table if not exists public.harvester_chat_sessions (
  token_hash text primary key,
  member_id uuid not null references public.harvester_chat_members(id) on delete cascade,
  expires_at timestamptz not null default (now() + interval '30 days'),
  created_at timestamptz not null default now()
);

create index if not exists harvester_chat_sessions_member_idx
  on public.harvester_chat_sessions (member_id);
create index if not exists harvester_chat_sessions_expires_idx
  on public.harvester_chat_sessions (expires_at);

create table if not exists public.harvester_chat_messages (
  id uuid primary key default gen_random_uuid(),
  author text not null check (char_length(btrim(author)) between 1 and 60),
  category text not null check (category in ('보고','요약','링크','할일')),
  title text not null check (char_length(btrim(title)) between 1 and 200),
  body text not null default '' check (char_length(body) <= 8000),
  links jsonb not null default '[]'::jsonb check (jsonb_typeof(links) = 'array'),
  is_done boolean not null default false,
  member_id uuid references public.harvester_chat_members(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 기존 테이블(v1)에는 member_id 컬럼만 추가 — 기존 컬럼·데이터 유지
alter table public.harvester_chat_messages
  add column if not exists member_id uuid references public.harvester_chat_members(id) on delete set null;

create index if not exists harvester_chat_messages_created_idx
  on public.harvester_chat_messages (created_at desc);
create index if not exists harvester_chat_messages_category_idx
  on public.harvester_chat_messages (category, created_at desc);
create index if not exists harvester_chat_messages_member_idx
  on public.harvester_chat_messages (member_id);

-- ---------- 2. 구버전 공용 PIN 함수 제거 (PIN 우회 차단) ----------
drop function if exists public.verify_harvester_chat_pin(text);
drop function if exists public.assert_harvester_chat_pin(text);
drop function if exists public.list_harvester_chat_messages(text, text, integer);
drop function if exists public.create_harvester_chat_message(text, text, text, text, text, jsonb);
drop function if exists public.toggle_harvester_chat_done(text, uuid, boolean);
drop function if exists public.update_harvester_chat_message(text, uuid, text, text, text, jsonb, boolean);
drop function if exists public.delete_harvester_chat_message(text, uuid);

-- ---------- 3. RLS · anon/authenticated 직접 접근 전면 차단 ----------
alter table public.harvester_chat_settings enable row level security;
alter table public.harvester_chat_messages enable row level security;
alter table public.harvester_chat_members enable row level security;
alter table public.harvester_chat_sessions enable row level security;

revoke all on table public.harvester_chat_settings from public, anon, authenticated;
revoke all on table public.harvester_chat_messages from public, anon, authenticated;
revoke all on table public.harvester_chat_members from public, anon, authenticated;
revoke all on table public.harvester_chat_sessions from public, anon, authenticated;

-- ---------- 4. 초기 관리자 시드 (username=hyoseok, 기존 관리자 PIN과 동일한 초기 비밀번호) ----------
insert into public.harvester_chat_members (username, display_name, role, passcode_hash, is_active, created_by)
values (
  'hyoseok',
  '유효석 목사',
  'admin',
  extensions.crypt(chr(48) || chr(52) || chr(50) || chr(48), extensions.gen_salt('bf', 10)),
  true,
  'seed'
)
on conflict (username) do nothing;

-- ---------- 5. 내부 함수 (공개 권한 회수) ----------
create or replace function public.assert_harvester_chat_session(
  p_session_token text,
  p_require_admin boolean default false
)
returns public.harvester_chat_members
language plpgsql
stable
security definer
set search_path = public, extensions
as $$
declare
  v_member public.harvester_chat_members;
  v_hash text;
begin
  if p_session_token is null or char_length(btrim(p_session_token)) < 10 then
    raise exception 'unauthorized' using errcode = '28000';
  end if;

  v_hash := encode(extensions.digest(btrim(p_session_token), 'sha256'), 'hex');

  select m.* into v_member
  from public.harvester_chat_sessions s
  join public.harvester_chat_members m on m.id = s.member_id
  where s.token_hash = v_hash
    and s.expires_at > now();

  if v_member.id is null or v_member.is_active is not true then
    raise exception 'unauthorized' using errcode = '28000';
  end if;

  if coalesce(p_require_admin, false) and v_member.role <> 'admin' then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  return v_member;
end;
$$;

revoke all on function public.assert_harvester_chat_session(text, boolean) from public, anon, authenticated;

create or replace function public._harvester_chat_new_session(p_member_id uuid)
returns text
language plpgsql
volatile
security definer
set search_path = public, extensions
as $$
declare
  v_token text;
begin
  v_token := encode(extensions.gen_random_bytes(32), 'hex');
  insert into public.harvester_chat_sessions (token_hash, member_id, expires_at)
  values (encode(extensions.digest(v_token, 'sha256'), 'hex'), p_member_id, now() + interval '30 days');
  return v_token;
end;
$$;

revoke all on function public._harvester_chat_new_session(uuid) from public, anon, authenticated;

-- ---------- 6. 인증 RPC ----------
create or replace function public.login_harvester_chat(p_username text, p_password text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public, extensions
as $$
declare
  v_username text := lower(btrim(coalesce(p_username, '')));
  v_password text := coalesce(p_password, '');
  v_member public.harvester_chat_members;
  v_token text;
begin
  if v_username = '' or v_password = '' then
    raise exception 'invalid_credentials' using errcode = '28000';
  end if;

  select * into v_member
  from public.harvester_chat_members m
  where m.username = v_username;

  if v_member.id is null
     or v_member.passcode_hash is null
     or extensions.crypt(v_password, v_member.passcode_hash) is distinct from v_member.passcode_hash then
    raise exception 'invalid_credentials' using errcode = '28000';
  end if;

  if not v_member.is_active then
    raise exception 'account_disabled' using errcode = '42501';
  end if;

  delete from public.harvester_chat_sessions where expires_at <= now();

  v_token := public._harvester_chat_new_session(v_member.id);

  update public.harvester_chat_members
     set last_login_at = now(),
         updated_at = now()
   where id = v_member.id;

  return jsonb_build_object(
    'session_token', v_token,
    'member', jsonb_build_object(
      'id', v_member.id,
      'username', v_member.username,
      'display_name', v_member.display_name,
      'role', v_member.role
    )
  );
end;
$$;

revoke all on function public.login_harvester_chat(text, text) from public;
grant execute on function public.login_harvester_chat(text, text) to anon, authenticated;

create or replace function public.claim_harvester_chat_invite(
  p_username text,
  p_invite_code text,
  p_new_password text
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public, extensions
as $$
declare
  v_username text := lower(btrim(coalesce(p_username, '')));
  v_code text := btrim(coalesce(p_invite_code, ''));
  v_pw text := coalesce(p_new_password, '');
  v_member public.harvester_chat_members;
  v_token text;
begin
  if char_length(v_pw) < 4 or char_length(v_pw) > 64 then
    raise exception 'invalid_password' using errcode = '22023';
  end if;

  select * into v_member
  from public.harvester_chat_members m
  where m.username = v_username;

  if v_member.id is null
     or v_member.invite_code_hash is null
     or v_code = ''
     or extensions.crypt(v_code, v_member.invite_code_hash) is distinct from v_member.invite_code_hash then
    raise exception 'invalid_invite' using errcode = '28000';
  end if;

  if not v_member.is_active then
    raise exception 'account_disabled' using errcode = '42501';
  end if;

  update public.harvester_chat_members
     set passcode_hash = extensions.crypt(v_pw, extensions.gen_salt('bf', 10)),
         invite_code_hash = null,
         last_login_at = now(),
         updated_at = now()
   where id = v_member.id
  returning * into v_member;

  delete from public.harvester_chat_sessions where expires_at <= now();
  v_token := public._harvester_chat_new_session(v_member.id);

  return jsonb_build_object(
    'session_token', v_token,
    'member', jsonb_build_object(
      'id', v_member.id,
      'username', v_member.username,
      'display_name', v_member.display_name,
      'role', v_member.role
    )
  );
end;
$$;

revoke all on function public.claim_harvester_chat_invite(text, text, text) from public;
grant execute on function public.claim_harvester_chat_invite(text, text, text) to anon, authenticated;

create or replace function public.whoami_harvester_chat(p_session_token text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, extensions
as $$
declare
  v_member public.harvester_chat_members;
begin
  v_member := public.assert_harvester_chat_session(p_session_token, false);
  return jsonb_build_object(
    'member', jsonb_build_object(
      'id', v_member.id,
      'username', v_member.username,
      'display_name', v_member.display_name,
      'role', v_member.role
    )
  );
end;
$$;

revoke all on function public.whoami_harvester_chat(text) from public;
grant execute on function public.whoami_harvester_chat(text) to anon, authenticated;

create or replace function public.logout_harvester_chat(p_session_token text)
returns boolean
language plpgsql
volatile
security definer
set search_path = public, extensions
as $$
begin
  if p_session_token is null or btrim(p_session_token) = '' then
    return false;
  end if;

  delete from public.harvester_chat_sessions
   where token_hash = encode(extensions.digest(btrim(p_session_token), 'sha256'), 'hex');

  return true;
end;
$$;

revoke all on function public.logout_harvester_chat(text) from public;
grant execute on function public.logout_harvester_chat(text) to anon, authenticated;

create or replace function public.change_harvester_chat_password(
  p_session_token text,
  p_current_password text,
  p_new_password text
)
returns boolean
language plpgsql
volatile
security definer
set search_path = public, extensions
as $$
declare
  v_member public.harvester_chat_members;
  v_cur text := coalesce(p_current_password, '');
  v_pw text := coalesce(p_new_password, '');
  v_hash text;
begin
  v_member := public.assert_harvester_chat_session(p_session_token, false);

  if v_member.passcode_hash is null
     or extensions.crypt(v_cur, v_member.passcode_hash) is distinct from v_member.passcode_hash then
    raise exception 'invalid_credentials' using errcode = '28000';
  end if;

  if char_length(v_pw) < 4 or char_length(v_pw) > 64 then
    raise exception 'invalid_password' using errcode = '22023';
  end if;

  update public.harvester_chat_members
     set passcode_hash = extensions.crypt(v_pw, extensions.gen_salt('bf', 10)),
         updated_at = now()
   where id = v_member.id;

  -- 현재 세션은 유지하고 다른 기기의 세션은 정리
  v_hash := encode(extensions.digest(btrim(p_session_token), 'sha256'), 'hex');
  delete from public.harvester_chat_sessions
   where member_id = v_member.id
     and token_hash <> v_hash;

  return true;
end;
$$;

revoke all on function public.change_harvester_chat_password(text, text, text) from public;
grant execute on function public.change_harvester_chat_password(text, text, text) to anon, authenticated;

-- ---------- 7. 관리자 전용 멤버 관리 RPC ----------
create or replace function public.list_harvester_chat_members(p_session_token text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, extensions
as $$
declare
  v_admin public.harvester_chat_members;
  v_list jsonb;
begin
  v_admin := public.assert_harvester_chat_session(p_session_token, true);

  select coalesce(jsonb_agg(jsonb_build_object(
           'id', m.id,
           'username', m.username,
           'display_name', m.display_name,
           'role', m.role,
           'is_active', m.is_active,
           'has_password', (m.passcode_hash is not null),
           'has_invite', (m.invite_code_hash is not null),
           'created_by', m.created_by,
           'last_login_at', m.last_login_at,
           'created_at', m.created_at,
           'updated_at', m.updated_at
         ) order by (m.role = 'admin') desc, m.created_at asc), '[]'::jsonb)
    into v_list
  from public.harvester_chat_members m;

  return v_list;
end;
$$;

revoke all on function public.list_harvester_chat_members(text) from public;
grant execute on function public.list_harvester_chat_members(text) to anon, authenticated;

create or replace function public.invite_harvester_chat_member(
  p_session_token text,
  p_username text,
  p_display_name text,
  p_role text,
  p_temp_password text,
  p_as_invite_code boolean default false
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public, extensions
as $$
declare
  v_admin public.harvester_chat_members;
  v_username text := lower(btrim(coalesce(p_username, '')));
  v_display text := btrim(coalesce(p_display_name, ''));
  v_role text := lower(btrim(coalesce(p_role, 'member')));
  v_secret text := btrim(coalesce(p_temp_password, ''));
  v_is_invite boolean := coalesce(p_as_invite_code, false);
  v_row public.harvester_chat_members;
begin
  v_admin := public.assert_harvester_chat_session(p_session_token, true);

  if v_username !~ '^[a-z0-9_.@-]{2,40}$' then
    raise exception 'invalid_username' using errcode = '22023';
  end if;
  if char_length(v_display) < 1 or char_length(v_display) > 60 then
    raise exception 'invalid_display_name' using errcode = '22023';
  end if;
  if v_role not in ('admin', 'member') then
    raise exception 'invalid_role' using errcode = '22023';
  end if;
  if exists (select 1 from public.harvester_chat_members m where m.username = v_username) then
    raise exception 'username_exists' using errcode = '23505';
  end if;

  if v_secret = '' then
    v_secret := substr(encode(extensions.gen_random_bytes(8), 'hex'), 1, 10);
  end if;
  if char_length(v_secret) < 4 or char_length(v_secret) > 64 then
    raise exception 'invalid_password' using errcode = '22023';
  end if;

  insert into public.harvester_chat_members
    (username, display_name, role, passcode_hash, invite_code_hash, is_active, created_by)
  values (
    v_username,
    v_display,
    v_role,
    case when v_is_invite then null else extensions.crypt(v_secret, extensions.gen_salt('bf', 10)) end,
    case when v_is_invite then extensions.crypt(v_secret, extensions.gen_salt('bf', 10)) else null end,
    true,
    v_admin.username
  )
  returning * into v_row;

  return jsonb_build_object(
    'member', jsonb_build_object(
      'id', v_row.id,
      'username', v_row.username,
      'display_name', v_row.display_name,
      'role', v_row.role,
      'is_active', v_row.is_active,
      'has_password', (v_row.passcode_hash is not null),
      'has_invite', (v_row.invite_code_hash is not null),
      'created_by', v_row.created_by,
      'created_at', v_row.created_at
    ),
    'as_invite_code', v_is_invite,
    'initial_secret', v_secret
  );
end;
$$;

revoke all on function public.invite_harvester_chat_member(text, text, text, text, text, boolean) from public;
grant execute on function public.invite_harvester_chat_member(text, text, text, text, text, boolean) to anon, authenticated;

create or replace function public.set_harvester_chat_member_active(
  p_session_token text,
  p_member_id uuid,
  p_is_active boolean
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public, extensions
as $$
declare
  v_admin public.harvester_chat_members;
  v_target public.harvester_chat_members;
  v_other_admins integer;
  v_revoked integer := 0;
begin
  v_admin := public.assert_harvester_chat_session(p_session_token, true);

  if p_member_id is null then
    raise exception 'invalid_id' using errcode = '22023';
  end if;

  select * into v_target
  from public.harvester_chat_members m
  where m.id = p_member_id;

  if v_target.id is null then
    raise exception 'member_not_found' using errcode = 'P0002';
  end if;

  if coalesce(p_is_active, false) is not true then
    if v_target.id = v_admin.id then
      raise exception 'cannot_deactivate_self' using errcode = '42501';
    end if;
    if v_target.role = 'admin' and v_target.is_active then
      select count(*) into v_other_admins
      from public.harvester_chat_members m
      where m.role = 'admin' and m.is_active and m.id <> v_target.id;
      if v_other_admins = 0 then
        raise exception 'last_admin' using errcode = '42501';
      end if;
    end if;
  end if;

  update public.harvester_chat_members
     set is_active = coalesce(p_is_active, false),
         updated_at = now()
   where id = p_member_id
  returning * into v_target;

  if v_target.is_active is not true then
    delete from public.harvester_chat_sessions where member_id = p_member_id;
    get diagnostics v_revoked = row_count;
  end if;

  return jsonb_build_object(
    'member', jsonb_build_object(
      'id', v_target.id,
      'username', v_target.username,
      'display_name', v_target.display_name,
      'role', v_target.role,
      'is_active', v_target.is_active,
      'has_password', (v_target.passcode_hash is not null),
      'has_invite', (v_target.invite_code_hash is not null),
      'created_by', v_target.created_by,
      'last_login_at', v_target.last_login_at,
      'created_at', v_target.created_at,
      'updated_at', v_target.updated_at
    ),
    'sessions_revoked', v_revoked
  );
end;
$$;

revoke all on function public.set_harvester_chat_member_active(text, uuid, boolean) from public;
grant execute on function public.set_harvester_chat_member_active(text, uuid, boolean) to anon, authenticated;

create or replace function public.delete_harvester_chat_member(
  p_session_token text,
  p_member_id uuid
)
returns boolean
language plpgsql
volatile
security definer
set search_path = public, extensions
as $$
declare
  v_admin public.harvester_chat_members;
  v_target public.harvester_chat_members;
  v_other_admins integer;
begin
  v_admin := public.assert_harvester_chat_session(p_session_token, true);

  if p_member_id is null then
    raise exception 'invalid_id' using errcode = '22023';
  end if;

  select * into v_target
  from public.harvester_chat_members m
  where m.id = p_member_id;

  if v_target.id is null then
    raise exception 'member_not_found' using errcode = 'P0002';
  end if;

  if v_target.id = v_admin.id then
    raise exception 'cannot_delete_self' using errcode = '42501';
  end if;

  if v_target.role = 'admin' and v_target.is_active then
    select count(*) into v_other_admins
    from public.harvester_chat_members m
    where m.role = 'admin' and m.is_active and m.id <> v_target.id;
    if v_other_admins = 0 then
      raise exception 'last_admin' using errcode = '42501';
    end if;
  end if;

  delete from public.harvester_chat_members where id = p_member_id;
  return true;
end;
$$;

revoke all on function public.delete_harvester_chat_member(text, uuid) from public;
grant execute on function public.delete_harvester_chat_member(text, uuid) to anon, authenticated;

-- ---------- 8. 메시지 RPC (세션 토큰 필수) ----------
create or replace function public.list_harvester_chat_messages(
  p_session_token text,
  p_category text default null,
  p_limit integer default 100
)
returns setof public.harvester_chat_messages
language plpgsql
stable
security definer
set search_path = public, extensions
as $$
declare
  v_member public.harvester_chat_members;
  v_limit integer;
  v_category text;
begin
  v_member := public.assert_harvester_chat_session(p_session_token, false);

  v_category := nullif(btrim(coalesce(p_category, '')), '');
  if v_category is not null and v_category not in ('보고','요약','링크','할일') then
    raise exception 'invalid_category' using errcode = '22023';
  end if;

  v_limit := least(greatest(coalesce(p_limit, 100), 1), 500);

  return query
    select m.*
    from public.harvester_chat_messages m
    where v_category is null or m.category = v_category
    order by m.created_at desc
    limit v_limit;
end;
$$;

revoke all on function public.list_harvester_chat_messages(text, text, integer) from public;
grant execute on function public.list_harvester_chat_messages(text, text, integer) to anon, authenticated;

create or replace function public.create_harvester_chat_message(
  p_session_token text,
  p_author text,
  p_category text,
  p_title text,
  p_body text default '',
  p_links jsonb default '[]'::jsonb
)
returns public.harvester_chat_messages
language plpgsql
volatile
security definer
set search_path = public, extensions
as $$
declare
  v_member public.harvester_chat_members;
  v_author text := btrim(coalesce(p_author, ''));
  v_category text := btrim(coalesce(p_category, ''));
  v_title text := btrim(coalesce(p_title, ''));
  v_body text := coalesce(p_body, '');
  v_links jsonb := coalesce(p_links, '[]'::jsonb);
  v_row public.harvester_chat_messages;
begin
  v_member := public.assert_harvester_chat_session(p_session_token, false);

  if v_author = '' then
    v_author := v_member.display_name;
  end if;
  if char_length(v_author) < 1 or char_length(v_author) > 60 then
    raise exception 'invalid_author' using errcode = '22023';
  end if;
  if v_category not in ('보고','요약','링크','할일') then
    raise exception 'invalid_category' using errcode = '22023';
  end if;
  if char_length(v_title) < 1 or char_length(v_title) > 200 then
    raise exception 'invalid_title' using errcode = '22023';
  end if;
  if char_length(v_body) > 8000 then
    raise exception 'invalid_body' using errcode = '22023';
  end if;
  if v_links is null or jsonb_typeof(v_links) <> 'array' or jsonb_array_length(v_links) > 20 then
    raise exception 'invalid_links' using errcode = '22023';
  end if;

  insert into public.harvester_chat_messages (author, category, title, body, links, member_id)
  values (v_author, v_category, v_title, v_body, v_links, v_member.id)
  returning * into v_row;

  return v_row;
end;
$$;

revoke all on function public.create_harvester_chat_message(text, text, text, text, text, jsonb) from public;
grant execute on function public.create_harvester_chat_message(text, text, text, text, text, jsonb) to anon, authenticated;

create or replace function public.toggle_harvester_chat_done(
  p_session_token text,
  p_id uuid
)
returns public.harvester_chat_messages
language plpgsql
volatile
security definer
set search_path = public, extensions
as $$
declare
  v_member public.harvester_chat_members;
  v_row public.harvester_chat_messages;
begin
  v_member := public.assert_harvester_chat_session(p_session_token, false);

  if p_id is null then
    raise exception 'invalid_id' using errcode = '22023';
  end if;

  update public.harvester_chat_messages m
     set is_done = not m.is_done,
         updated_at = now()
   where m.id = p_id
  returning * into v_row;

  if v_row.id is null then
    raise exception 'message_not_found' using errcode = 'P0002';
  end if;

  return v_row;
end;
$$;

revoke all on function public.toggle_harvester_chat_done(text, uuid) from public;
grant execute on function public.toggle_harvester_chat_done(text, uuid) to anon, authenticated;

create or replace function public.update_harvester_chat_message(
  p_session_token text,
  p_id uuid,
  p_category text default null,
  p_title text default null,
  p_body text default null,
  p_links jsonb default null
)
returns public.harvester_chat_messages
language plpgsql
volatile
security definer
set search_path = public, extensions
as $$
declare
  v_member public.harvester_chat_members;
  v_category text;
  v_title text;
  v_body text;
  v_links jsonb;
  v_row public.harvester_chat_messages;
begin
  v_member := public.assert_harvester_chat_session(p_session_token, false);

  if p_id is null then
    raise exception 'invalid_id' using errcode = '22023';
  end if;

  if p_category is not null then
    v_category := btrim(p_category);
    if v_category not in ('보고','요약','링크','할일') then
      raise exception 'invalid_category' using errcode = '22023';
    end if;
  end if;

  if p_title is not null then
    v_title := btrim(p_title);
    if char_length(v_title) < 1 or char_length(v_title) > 200 then
      raise exception 'invalid_title' using errcode = '22023';
    end if;
  end if;

  if p_body is not null then
    v_body := p_body;
    if char_length(v_body) > 8000 then
      raise exception 'invalid_body' using errcode = '22023';
    end if;
  end if;

  if p_links is not null then
    v_links := p_links;
    if jsonb_typeof(v_links) <> 'array' or jsonb_array_length(v_links) > 20 then
      raise exception 'invalid_links' using errcode = '22023';
    end if;
  end if;

  update public.harvester_chat_messages m
     set category   = coalesce(v_category, m.category),
         title      = coalesce(v_title, m.title),
         body       = coalesce(v_body, m.body),
         links      = coalesce(v_links, m.links),
         updated_at = now()
   where m.id = p_id
  returning * into v_row;

  if v_row.id is null then
    raise exception 'message_not_found' using errcode = 'P0002';
  end if;

  return v_row;
end;
$$;

revoke all on function public.update_harvester_chat_message(text, uuid, text, text, text, jsonb) from public;
grant execute on function public.update_harvester_chat_message(text, uuid, text, text, text, jsonb) to anon, authenticated;

create or replace function public.delete_harvester_chat_message(
  p_session_token text,
  p_id uuid
)
returns boolean
language plpgsql
volatile
security definer
set search_path = public, extensions
as $$
declare
  v_member public.harvester_chat_members;
  v_deleted integer;
begin
  v_member := public.assert_harvester_chat_session(p_session_token, false);

  if p_id is null then
    raise exception 'invalid_id' using errcode = '22023';
  end if;

  delete from public.harvester_chat_messages m where m.id = p_id;
  get diagnostics v_deleted = row_count;

  if v_deleted = 0 then
    raise exception 'message_not_found' using errcode = 'P0002';
  end if;

  return true;
end;
$$;

revoke all on function public.delete_harvester_chat_message(text, uuid) from public;
grant execute on function public.delete_harvester_chat_message(text, uuid) to anon, authenticated;

notify pgrst, 'reload schema';
