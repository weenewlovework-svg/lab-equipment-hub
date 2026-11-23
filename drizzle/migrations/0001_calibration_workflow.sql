
create policy "org read certificates" on storage.objects for select to authenticated
  using (bucket_id = 'certificates' and (storage.foldername(name))[1] = public.current_org()::text);
create policy "admin upload certificates" on storage.objects for insert to authenticated
  with check (bucket_id = 'certificates' and (storage.foldername(name))[1] = public.current_org()::text and public.has_role(auth.uid(),'admin'));

create or replace function public.protect_result() returns trigger language plpgsql set search_path=public as $$
begin
  if new.result is distinct from old.result and coalesce(current_setting('app.engine', true),'') <> 'on' then
    raise exception 'ไม่สามารถแก้ไขผลประเมินโดยตรง ต้องคำนวณผ่าน Calculation Engine';
  end if;
  return new;
end $$;
create trigger calibration_records_result_lock before update on public.calibration_records for each row execute function public.protect_result();

create or replace function public.confirm_calibration(_record_id uuid, _comment text) returns void
language plpgsql security definer set search_path=public as $$
declare r public.calibration_records; e public.equipment; _meas jsonb; _due date;
begin
  select * into r from public.calibration_records where id = _record_id for update;
  if r.id is null or not public.is_org_admin(r.organization_id) then raise exception 'ไม่มีสิทธิ์'; end if;
  if r.workflow_status not in ('pending_review','re_analysis') then raise exception 'สถานะปัจจุบันไม่สามารถยืนยันได้'; end if;
  if r.equipment_id is null then raise exception 'กรุณาเลือกเครื่องมือก่อนยืนยัน'; end if;
  if r.calibration_date is null then raise exception 'กรุณาระบุวันที่สอบเทียบก่อนยืนยัน'; end if;
  select * into e from public.equipment where id = r.equipment_id;
  select coalesce(jsonb_agg(to_jsonb(m) order by m.point_index), '[]'::jsonb) into _meas from public.calibration_measurements m where m.record_id = r.id;
  if e.calibration_interval_months is not null then
    _due := (r.calibration_date + make_interval(months => e.calibration_interval_months))::date;
  end if;
  update public.calibration_records set
    workflow_status = 'confirmed',
    confirmed_data = jsonb_build_object('certificate', r.corrected_data, 'measurements', _meas, 'calculated', r.calculated_data),
    next_due_date = coalesce(_due, r.next_due_date),
    confirmed_by = auth.uid(), confirmed_at = now()
  where id = r.id;
  if r.revision_of is not null then
    update public.calibration_records set workflow_status = 'superseded' where id = r.revision_of;
  end if;
  if e.last_calibration_date is null or r.calibration_date >= e.last_calibration_date then
    update public.equipment set last_calibration_date = r.calibration_date,
      next_calibration_due = coalesce(_due, next_calibration_due) where id = e.id;
  end if;
  insert into public.calibration_reviews (organization_id, record_id, action, comment, data_snapshot)
  values (r.organization_id, r.id, 'confirm', _comment, jsonb_build_object('certificate', r.corrected_data, 'measurements', _meas));
end $$;

create or replace function public.create_calibration_revision(_record_id uuid, _reason text) returns uuid
language plpgsql security definer set search_path=public as $$
declare r public.calibration_records; _new uuid;
begin
  select * into r from public.calibration_records where id = _record_id;
  if r.id is null or not public.is_org_admin(r.organization_id) then raise exception 'ไม่มีสิทธิ์'; end if;
  if r.workflow_status <> 'confirmed' then raise exception 'สร้าง Revision ได้เฉพาะบันทึกที่ยืนยันแล้ว'; end if;
  if coalesce(btrim(_reason),'') = '' then raise exception 'กรุณาระบุเหตุผล'; end if;
  insert into public.calibration_records (organization_id, equipment_id, profile_id, certificate_number, calibration_date, report_date,
    calibration_provider, calibration_location, workflow_status, extracted_data, corrected_data, calculated_data, ai_model, ai_prompt_version,
    revision_of, revision_number)
  values (r.organization_id, r.equipment_id, r.profile_id, r.certificate_number, r.calibration_date, r.report_date,
    r.calibration_provider, r.calibration_location, 'pending_review', r.extracted_data, r.corrected_data, r.calculated_data, r.ai_model, r.ai_prompt_version,
    r.id, r.revision_number + 1)
  returning id into _new;
  insert into public.calibration_measurements (organization_id, record_id, point_index, parameter, nominal_value, reference_value, measured_value,
    indication_value, error, correction, uncertainty, coverage_factor, unit, tolerance, reported_result, source, calculated_error)
  select organization_id, _new, point_index, parameter, nominal_value, reference_value, measured_value, indication_value, error, correction,
    uncertainty, coverage_factor, unit, tolerance, reported_result, source, calculated_error
  from public.calibration_measurements where record_id = r.id;
  insert into public.calibration_attachments (organization_id, record_id, storage_path, file_name, mime_type, size_bytes)
  select organization_id, _new, storage_path, file_name, mime_type, size_bytes from public.calibration_attachments where record_id = r.id;
  insert into public.calibration_revisions (organization_id, original_record_id, new_record_id, reason) values (r.organization_id, r.id, _new, _reason);
  return _new;
end $$;

revoke execute on function public.confirm_calibration(uuid, text) from anon, public;
revoke execute on function public.create_calibration_revision(uuid, text) from anon, public;
grant execute on function public.confirm_calibration(uuid, text) to authenticated;
grant execute on function public.create_calibration_revision(uuid, text) to authenticated;
