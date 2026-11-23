
alter table public.calibration_profiles add column if not exists decision_rule_code text;
alter table public.calibration_profiles add column if not exists approved_by_name text;
alter table public.calibration_profiles add column if not exists previous_version_id uuid references public.calibration_profiles(id);
alter table public.acceptance_criteria add column if not exists match_by text not null default 'nominal';

create unique index if not exists one_active_profile_per_type on public.calibration_profiles (type_id) where status = 'active' and deleted_at is null;

create or replace function public.protect_profile_version() returns trigger language plpgsql set search_path=public as $$
begin
  if old.status in ('active','retired') then
    if new.status = 'retired' and old.status = 'active'
       and (new.name, new.parameter, new.calculation_formula, new.unit, new.decision_rule, new.decision_rule_code, new.calculation_version, new.type_id)
           is not distinct from (old.name, old.parameter, old.calculation_formula, old.unit, old.decision_rule, old.decision_rule_code, old.calculation_version, old.type_id) then
      return new;
    end if;
    raise exception 'Profile ที่เปิดใช้งาน/ปลดระวางแล้วแก้ไขไม่ได้ กรุณาสร้างเวอร์ชันใหม่';
  end if;
  if new.status = 'active' then
    if new.decision_rule_code is null then raise exception 'ต้องเลือก Decision Rule ก่อนเปิดใช้งาน'; end if;
    if not exists (select 1 from public.acceptance_criteria a where a.profile_id = new.id and a.is_active) then
      raise exception 'ต้องมี Acceptance Criteria อย่างน้อย 1 รายการก่อนเปิดใช้งาน';
    end if;
    if new.effective_date is null then raise exception 'ต้องระบุวันที่มีผลบังคับใช้'; end if;
  end if;
  return new;
end $$;
create trigger calibration_profiles_version before update on public.calibration_profiles for each row execute function public.protect_profile_version();

create or replace function public.protect_criteria() returns trigger language plpgsql set search_path=public as $$
declare s public.profile_status;
begin
  select status into s from public.calibration_profiles where id = new.profile_id;
  if s in ('active','retired') then raise exception 'เกณฑ์ของ Profile ที่เปิดใช้งานแล้วแก้ไขไม่ได้ กรุณาสร้างเวอร์ชันใหม่'; end if;
  if coalesce(btrim(new.reference_source),'') = '' then raise exception 'ต้องระบุแหล่งอ้างอิงของเกณฑ์ (เช่น ISO 8655 / คู่มือผู้ผลิต / ข้อกำหนดห้องปฏิบัติการ)'; end if;
  if new.lower_limit is null or new.upper_limit is null or new.lower_limit > new.upper_limit then raise exception 'ช่วงเกณฑ์ไม่ถูกต้อง'; end if;
  return new;
end $$;
create trigger acceptance_criteria_protect before insert or update on public.acceptance_criteria for each row execute function public.protect_criteria();

create or replace function public.apply_engine_result(_record_id uuid, _actor uuid, _result public.calibration_result, _calc jsonb,
  _criteria jsonb, _rule text, _engine_version text, _profile_id uuid, _points jsonb) returns void
language plpgsql security definer set search_path=public as $$
declare r public.calibration_records; p jsonb;
begin
  select * into r from public.calibration_records where id = _record_id for update;
  if r.id is null then raise exception 'not found'; end if;
  if not (public.has_role(_actor,'admin') and exists (select 1 from public.profiles where id=_actor and organization_id=r.organization_id)) then raise exception 'forbidden'; end if;
  if r.workflow_status in ('confirmed','superseded','rejected') then raise exception 'บันทึกนี้ถูกปิดแล้ว'; end if;
  perform set_config('app.engine','on', true);
  update public.calibration_records set result=_result, calculated_data=_calc, criteria_snapshot=_criteria, decision_rule_snapshot=_rule,
    engine_version=_engine_version, profile_id=_profile_id, workflow_status='pending_review', updated_by=_actor where id=_record_id;
  for p in select * from jsonb_array_elements(coalesce(_points,'[]'::jsonb)) loop
    update public.calibration_measurements set calculated_error = nullif(p->>'calculated_error','')::numeric,
      point_result = (p->>'point_result')::public.calibration_result
      where record_id=_record_id and point_index=(p->>'point_index')::int;
  end loop;
  perform set_config('app.engine','off', true);
  insert into public.calibration_reviews (organization_id, record_id, action, data_snapshot, created_by) values (r.organization_id, r.id, 're_analysis', _calc, _actor);
end $$;
revoke execute on function public.apply_engine_result(uuid, uuid, public.calibration_result, jsonb, jsonb, text, text, uuid, jsonb) from public, anon, authenticated;
grant execute on function public.apply_engine_result(uuid, uuid, public.calibration_result, jsonb, jsonb, text, text, uuid, jsonb) to service_role;
