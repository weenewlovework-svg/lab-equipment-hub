
create or replace function public.activate_calibration_profile(_profile_id uuid) returns void
language plpgsql security definer set search_path=public as $$
declare p public.calibration_profiles;
begin
  select * into p from public.calibration_profiles where id = _profile_id for update;
  if p.id is null or not public.is_org_admin(p.organization_id) then raise exception 'ไม่มีสิทธิ์'; end if;
  if p.status <> 'draft' then raise exception 'เปิดใช้งานได้เฉพาะ Profile สถานะร่าง'; end if;
  if p.type_id is null then raise exception 'ต้องระบุประเภทเครื่องมือ'; end if;
  update public.calibration_profiles set status='retired' where type_id=p.type_id and status='active' and deleted_at is null and organization_id=p.organization_id;
  update public.calibration_profiles set status='active' where id=p.id;
end $$;
revoke execute on function public.activate_calibration_profile(uuid) from public, anon;
grant execute on function public.activate_calibration_profile(uuid) to authenticated;
