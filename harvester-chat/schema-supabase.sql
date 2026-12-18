-- =========================================================
-- 하베스터 뮤직 사내 채팅방 (harvester-chat) Supabase 스키마
-- 프로젝트: cpc-fellowship (ucjatlhehtxsynvjvrwb)
-- 관리자 공용 PIN: 0420 (bcrypt 해시 저장)
-- 기존 public 테이블은 수정·삭제하지 않고, 새 테이블 2개 + RPC 7종만 추가합니다.
-- =========================================================

create extension if not exists pgcrypto with schema extensions;

-- ---------- 테이블 ----------
create table if not exists public.harvester_chat_settings (
  id smallint primary key default 1 check (id = 1),
  admin_pin_hash text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.harvester_chat_messages (
  id uuid primary key default gen_random_uuid(),
  author text not null check (char_length(btrim(author)) between 1 and 60),
  category text not null check (category in ('보고','요약','링크','할일')),
  title text not null check (char_length(btrim(title)) between 1 and 200),
  body text not null default '' check (char_length(body) <= 8000),
  links jsonb not null default '[]'::jsonb check (jsonb_typeof(links) = 'array'),
  is_done boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists harvester_chat_messages_created_idx
  on public.harvester_chat_messages (created_at desc);
create index if not exists harvester_chat_messages_category_idx
  on public.harvester_chat_messages (category, created_at desc);

-- 관리자 PIN 해시 시드 (이미 있으면 유지)
insert into public.harvester_chat_settings (id, admin_pin_hash)
values (1, extensions.crypt('0420', extensions.gen_salt('bf', 10)))
on conflict (id) do nothing;

-- ---------- RLS: anon/authenticated 직접 접근 전면 차단 ----------
alter table public.harvester_chat_settings enable row level security;
alter table public.harvester_chat_messages enable row level security;

revoke all on public.harvester_chat_settings from anon, authenticated, public;
revoke all on public.harvester_chat_messages from anon, authenticated, public;

-- ---------- 공통 PIN 검증 (내부 전용) ----------
create or replace function public.assert_harvester_chat_pin(p_pin text)
returns void
language plpgsql
stable
security definer
set search_path = public, extensions
as $$
declare
  v_hash text;
begin
  select s.admin_pin_hash into v_hash
  from public.harvester_chat_settings s
  where s.id = 1;

  if v_hash is null or p_pin is null
     or v_hash is distinct from extensions.crypt(btrim(p_pin), v_hash) then
    raise exception 'invalid_pin' using errcode = '28000';
  end if;
end;
$$;

revoke all on function public.assert_harvester_chat_pin(text) from public, anon, authenticated;

-- ---------- RPC 1: PIN 확인 ----------
create or replace function public.verify_harvester_chat_pin(p_pin text)
returns boolean
language plpgsql
stable
security definer
set search_path = public, extensions
as $$
begin
  perform public.assert_harvester_chat_pin(p_pin);
  return true;
end;
$$;

grant execute on function public.verify_harvester_chat_pin(text) to anon, authenticated;

-- ---------- RPC 2: 목록 조회 ----------
create or replace function public.list_harvester_chat_messages(
  p_pin text,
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
  v_limit integer;
  v_category text;
begin
  perform public.assert_harvester_chat_pin(p_pin);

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

grant execute on function public.list_harvester_chat_messages(text, text, integer) to anon, authenticated;

-- ---------- RPC 3: 작성 ----------
create or replace function public.create_harvester_chat_message(
  p_pin text,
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
  v_author text := btrim(coalesce(p_author, ''));
  v_category text := btrim(coalesce(p_category, ''));
  v_title text := btrim(coalesce(p_title, ''));
  v_body text := coalesce(p_body, '');
  v_links jsonb := coalesce(p_links, '[]'::jsonb);
  v_row public.harvester_chat_messages;
begin
  perform public.assert_harvester_chat_pin(p_pin);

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

  insert into public.harvester_chat_messages (author, category, title, body, links)
  values (v_author, v_category, v_title, v_body, v_links)
  returning * into v_row;

  return v_row;
end;
$$;

grant execute on function public.create_harvester_chat_message(text, text, text, text, text, jsonb) to anon, authenticated;

-- ---------- RPC 4: 할일 완료 토글 ----------
create or replace function public.toggle_harvester_chat_done(
  p_pin text,
  p_id uuid,
  p_is_done boolean
)
returns public.harvester_chat_messages
language plpgsql
volatile
security definer
set search_path = public, extensions
as $$
declare
  v_row public.harvester_chat_messages;
begin
  perform public.assert_harvester_chat_pin(p_pin);

  if p_id is null then
    raise exception 'invalid_id' using errcode = '22023';
  end if;

  update public.harvester_chat_messages m
     set is_done = coalesce(p_is_done, not m.is_done),
         updated_at = now()
   where m.id = p_id
  returning * into v_row;

  if v_row.id is null then
    raise exception 'message_not_found' using errcode = 'P0002';
  end if;

  return v_row;
end;
$$;

grant execute on function public.toggle_harvester_chat_done(text, uuid, boolean) to anon, authenticated;

-- ---------- RPC 5: 수정 ----------
create or replace function public.update_harvester_chat_message(
  p_pin text,
  p_id uuid,
  p_category text default null,
  p_title text default null,
  p_body text default null,
  p_links jsonb default null,
  p_is_done boolean default null
)
returns public.harvester_chat_messages
language plpgsql
volatile
security definer
set search_path = public, extensions
as $$
declare
  v_category text;
  v_title text;
  v_body text;
  v_links jsonb;
  v_row public.harvester_chat_messages;
begin
  perform public.assert_harvester_chat_pin(p_pin);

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
         is_done    = coalesce(p_is_done, m.is_done),
         updated_at = now()
   where m.id = p_id
  returning * into v_row;

  if v_row.id is null then
    raise exception 'message_not_found' using errcode = 'P0002';
  end if;

  return v_row;
end;
$$;

grant execute on function public.update_harvester_chat_message(text, uuid, text, text, text, jsonb, boolean) to anon, authenticated;

-- ---------- RPC 6: 삭제 ----------
create or replace function public.delete_harvester_chat_message(
  p_pin text,
  p_id uuid
)
returns boolean
language plpgsql
volatile
security definer
set search_path = public, extensions
as $$
declare
  v_deleted integer;
begin
  perform public.assert_harvester_chat_pin(p_pin);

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

grant execute on function public.delete_harvester_chat_message(text, uuid) to anon, authenticated;
