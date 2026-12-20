-- =========================================================
-- 세리토스장로교회 교적부 — 성도 사진 제출 (directory/photo-submit)
-- 프로젝트: cpc-fellowship (ucjatlhehtxsynvjvrwb)
--   · 성도는 로그인 없이 성함·전화번호 뒷 4자리·사진(240px JPEG dataURL)을 제출합니다.
--   · anon 은 INSERT 만 가능하고 SELECT / UPDATE / DELETE 는 전부 차단합니다.
--   · 관리자(교적부)는 community_settings.admin_pin 검증을 거치는
--     SECURITY DEFINER RPC 로만 대기 목록 조회·반영·제외·삭제를 합니다.
--   · 기존 테이블(community_settings 등)은 읽기만 하고 수정하지 않습니다.
-- =========================================================

-- ---------- 1. 제출 사진 테이블 ----------
create table if not exists public.directory_photo_submissions (
  id uuid primary key default gen_random_uuid(),
  member_name text not null
    check (char_length(btrim(member_name)) between 1 and 40),
  phone_last4 text not null default ''
    check (phone_last4 = '' or phone_last4 ~ '^[0-9]{4}$'),
  photo_data_url text not null
    check (octet_length(photo_data_url) between 100 and 250000)
    check (photo_data_url like 'data:image/jpeg;base64,%'),
  status text not null default 'pending'
    check (status in ('pending', 'applied', 'dismissed')),
  matched_hid text,
  created_at timestamptz not null default now(),
  applied_at timestamptz
);

create index if not exists directory_photo_submissions_status_created_idx
  on public.directory_photo_submissions (status, created_at desc);

-- ---------- 2. RLS — anon 은 INSERT 만 ----------
alter table public.directory_photo_submissions enable row level security;

revoke all on table public.directory_photo_submissions from public, anon, authenticated;
-- 값이 들어가는 세 칸만 INSERT 허용 (상태·id·시각은 기본값/서버만)
grant insert (member_name, phone_last4, photo_data_url)
  on table public.directory_photo_submissions to anon, authenticated;

drop policy if exists directory_photo_submissions_anon_insert on public.directory_photo_submissions;
create policy directory_photo_submissions_anon_insert
  on public.directory_photo_submissions
  for insert to anon, authenticated
  with check (status = 'pending' and matched_hid is null and applied_at is null);

-- ---------- 3. 관리자 RPC (admin_pin 검증) ----------
create or replace function public.directory_photo_admin(
  p_pin text,
  p_action text,
  p_payload jsonb default '{}'::jsonb
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_ok boolean;
  v_id uuid;
  v_hid text;
  v_row public.directory_photo_submissions;
  v_items jsonb;
begin
  select exists (
    select 1 from public.community_settings
     where key = 'admin_pin'
       and value = p_pin
       and coalesce(p_pin, '') <> ''
  ) into v_ok;
  if not v_ok then
    raise exception 'invalid_admin_pin' using errcode = '28000';
  end if;

  p_payload := coalesce(p_payload, '{}'::jsonb);

  if p_action = 'list_pending' then
    select coalesce(jsonb_agg(to_jsonb(t) order by t.created_at desc), '[]'::jsonb)
      into v_items
      from (
        select id, member_name, phone_last4, photo_data_url, status, matched_hid, created_at, applied_at
          from public.directory_photo_submissions
         where status = 'pending'
         order by created_at desc
         limit 200
      ) t;
    return jsonb_build_object('ok', true, 'submissions', v_items, 'count', jsonb_array_length(v_items));

  elsif p_action = 'mark_applied' then
    begin
      v_id := (p_payload->>'id')::uuid;
    exception when others then
      raise exception 'invalid_id' using errcode = '22023';
    end;
    v_hid := nullif(btrim(coalesce(p_payload->>'matched_hid', '')), '');
    if v_hid is not null then v_hid := left(v_hid, 200); end if;
    update public.directory_photo_submissions
       set status = 'applied', matched_hid = v_hid, applied_at = now()
     where id = v_id and status = 'pending'
     returning * into v_row;
    if not found then
      return jsonb_build_object('ok', false, 'error', 'not_found', 'id', v_id);
    end if;
    return jsonb_build_object(
      'ok', true, 'id', v_row.id, 'status', v_row.status,
      'matched_hid', v_row.matched_hid, 'applied_at', v_row.applied_at
    );

  elsif p_action = 'mark_dismissed' then
    begin
      v_id := (p_payload->>'id')::uuid;
    exception when others then
      raise exception 'invalid_id' using errcode = '22023';
    end;
    update public.directory_photo_submissions
       set status = 'dismissed'
     where id = v_id and status in ('pending', 'applied')
     returning * into v_row;
    if not found then
      return jsonb_build_object('ok', false, 'error', 'not_found', 'id', v_id);
    end if;
    return jsonb_build_object('ok', true, 'id', v_row.id, 'status', v_row.status);

  elsif p_action = 'delete_submission' then
    begin
      v_id := (p_payload->>'id')::uuid;
    exception when others then
      raise exception 'invalid_id' using errcode = '22023';
    end;
    delete from public.directory_photo_submissions
     where id = v_id
     returning * into v_row;
    return jsonb_build_object('ok', true, 'deleted', found, 'id', v_id);

  else
    raise exception 'invalid_action' using errcode = '22023';
  end if;
end;
$$;

revoke all on function public.directory_photo_admin(text, text, jsonb) from public;
grant execute on function public.directory_photo_admin(text, text, jsonb) to anon, authenticated;

-- 확인용
-- select count(*) from public.directory_photo_submissions;
-- select proname, prosecdef, proconfig from pg_proc where proname = 'directory_photo_admin';
