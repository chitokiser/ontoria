-- ============================================================
-- ONETORIA 게임 개발자 · 스튜디오 파트너 신청 v2
--  * 신청 항목 확장 (게임명 · 장르 · 플랫폼 · 연락처 · 소개 · 개인정보 동의)
--  * 제출은 검증/스팸방지 RPC(submit_dev_application)로만 가능
--  * 관리자 조회/처리 RPC (admin.html)
-- 여러 번 실행해도 안전합니다.
-- ============================================================

alter table public.onetoria_dev_applications
  add column if not exists game_title     text,
  add column if not exists genre          text,
  add column if not exists platforms      text,
  add column if not exists contact_handle text,
  add column if not exists message        text,
  add column if not exists consent        boolean not null default false,
  add column if not exists admin_memo     text,
  add column if not exists reviewed_at    timestamptz,
  add column if not exists reviewed_by    uuid;

create index if not exists onetoria_dev_applications_email_idx
  on public.onetoria_dev_applications (lower(email), created_at desc);
create index if not exists onetoria_dev_applications_created_idx
  on public.onetoria_dev_applications (created_at desc);

-- 새 화면(RPC 제출)이 배포된 뒤에는 아래 한 줄을 실행해 직접 INSERT 경로를 막으세요.
-- (지금 바로 막으면 이미 배포된 예전 폼이 배포 전까지 동작하지 않음)
-- drop policy if exists "Public insert dev applications" on public.onetoria_dev_applications;

-- ------------------------------------------------------------
-- 1) 신청 접수
-- ------------------------------------------------------------
create or replace function public.submit_dev_application(
  p_studio_name    text,
  p_email          text,
  p_engine         text default null,
  p_game_title     text default null,
  p_genre          text default null,
  p_platforms      text default null,
  p_repo_or_desc   text default null,
  p_contact_handle text default null,
  p_message        text default null,
  p_consent        boolean default false,
  p_hp             text default null      -- honeypot (사람은 비워둠)
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid    uuid := auth.uid();
  v_studio text := left(trim(coalesce(p_studio_name, '')), 80);
  v_email  text := lower(left(trim(coalesce(p_email, '')), 120));
  v_engine text := left(trim(coalesce(p_engine, '')), 40);
  v_title  text := left(nullif(trim(coalesce(p_game_title, '')), ''), 80);
  v_genre  text := left(nullif(trim(coalesce(p_genre, '')), ''), 40);
  v_plat   text := left(nullif(trim(coalesce(p_platforms, '')), ''), 80);
  v_repo   text := left(nullif(trim(coalesce(p_repo_or_desc, '')), ''), 500);
  v_handle text := left(nullif(trim(coalesce(p_contact_handle, '')), ''), 80);
  v_msg    text := left(nullif(trim(coalesce(p_message, '')), ''), 2000);
  v_recent int;
  v_global int;
  v_row    public.onetoria_dev_applications%rowtype;
begin
  -- 봇이 숨김 필드를 채운 경우: 성공처럼 응답하고 저장하지 않음
  if coalesce(trim(p_hp), '') <> '' then
    return jsonb_build_object('ok', true, 'ticket', 'DEV-' || upper(substr(md5(random()::text), 1, 6)));
  end if;

  if length(v_studio) < 2 then
    return jsonb_build_object('ok', false, 'error', 'STUDIO_REQUIRED');
  end if;
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]{2,}$' then
    return jsonb_build_object('ok', false, 'error', 'EMAIL_INVALID');
  end if;
  if not coalesce(p_consent, false) then
    return jsonb_build_object('ok', false, 'error', 'CONSENT_REQUIRED');
  end if;
  if v_engine = '' then v_engine := 'Custom'; end if;

  -- 스팸 방지: 같은 이메일 24시간 3건, 전체 10분 30건
  select count(*) into v_recent from public.onetoria_dev_applications
   where lower(email) = v_email and created_at > now() - interval '24 hours';
  if v_recent >= 3 then
    return jsonb_build_object('ok', false, 'error', 'TOO_MANY_FOR_EMAIL');
  end if;
  select count(*) into v_global from public.onetoria_dev_applications
   where created_at > now() - interval '10 minutes';
  if v_global >= 30 then
    return jsonb_build_object('ok', false, 'error', 'BUSY');
  end if;

  insert into public.onetoria_dev_applications
    (studio_name, email, engine, repo_or_desc, user_id, status,
     game_title, genre, platforms, contact_handle, message, consent)
  values
    (v_studio, v_email, v_engine, v_repo, v_uid, 'PENDING_REVIEW',
     v_title, v_genre, v_plat, v_handle, v_msg, true)
  returning * into v_row;

  return jsonb_build_object(
    'ok', true,
    'ticket', 'DEV-' || upper(substr(replace(v_row.id::text, '-', ''), 1, 6)),
    'createdAt', v_row.created_at
  );
end;
$$;

revoke all on function public.submit_dev_application(text, text, text, text, text, text, text, text, text, boolean, text) from public;
grant execute on function public.submit_dev_application(text, text, text, text, text, text, text, text, text, boolean, text) to anon, authenticated;

-- ------------------------------------------------------------
-- 2) 관리자: 목록 조회
-- ------------------------------------------------------------
create or replace function public.admin_list_dev_applications(
  p_status text default null,
  p_limit  integer default 100
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_is_admin boolean;
begin
  select is_admin into v_is_admin from public.onetoria_users where id = auth.uid();
  if not coalesce(v_is_admin, false) then
    return jsonb_build_object('ok', false, 'error', 'ADMIN_ONLY');
  end if;

  return jsonb_build_object(
    'ok', true,
    'counts', (
      select coalesce(jsonb_object_agg(status, n), '{}'::jsonb)
        from (select status, count(*) n from public.onetoria_dev_applications group by status) c
    ),
    'items', (
      select coalesce(jsonb_agg(row_to_json(a) order by a.created_at desc), '[]'::jsonb)
        from (
          select id, 'DEV-' || upper(substr(replace(id::text, '-', ''), 1, 6)) as ticket,
                 studio_name, email, engine, game_title, genre, platforms, contact_handle,
                 repo_or_desc, message, status, admin_memo, created_at, reviewed_at
            from public.onetoria_dev_applications
           where p_status is null or p_status = '' or status = p_status
           order by created_at desc
           limit least(500, greatest(1, coalesce(p_limit, 100)))
        ) a
    )
  );
end;
$$;

revoke all on function public.admin_list_dev_applications(text, integer) from public;
grant execute on function public.admin_list_dev_applications(text, integer) to authenticated;

-- ------------------------------------------------------------
-- 3) 관리자: 상태 변경 (APPROVED / ON_HOLD / REJECTED / PENDING_REVIEW)
-- ------------------------------------------------------------
create or replace function public.admin_update_dev_application(
  p_id     uuid,
  p_status text,
  p_memo   text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_is_admin boolean;
begin
  select is_admin into v_is_admin from public.onetoria_users where id = v_uid;
  if not coalesce(v_is_admin, false) then
    return jsonb_build_object('ok', false, 'error', 'ADMIN_ONLY');
  end if;
  if p_status not in ('PENDING_REVIEW', 'APPROVED', 'ON_HOLD', 'REJECTED') then
    return jsonb_build_object('ok', false, 'error', 'BAD_STATUS');
  end if;

  update public.onetoria_dev_applications
     set status = p_status,
         admin_memo = coalesce(left(nullif(trim(p_memo), ''), 500), admin_memo),
         reviewed_at = now(),
         reviewed_by = v_uid
   where id = p_id;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'NOT_FOUND');
  end if;
  return jsonb_build_object('ok', true, 'status', p_status);
end;
$$;

revoke all on function public.admin_update_dev_application(uuid, text, text) from public;
grant execute on function public.admin_update_dev_application(uuid, text, text) to authenticated;

notify pgrst, 'reload schema';
