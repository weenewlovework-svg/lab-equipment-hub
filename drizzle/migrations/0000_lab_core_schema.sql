
create type public.app_role as enum ('admin','viewer');
create type public.equipment_status as enum ('active','inactive','under_maintenance','out_of_service','retired');
create type public.workflow_status as enum ('draft','uploaded','processing','extraction_completed','extraction_failed','pending_review','revision_required','re_analysis','confirmed','rejected','superseded');
create type public.calibration_result as enum ('pass','fail','indeterminate','not_evaluated');
create type public.profile_status as enum ('not_configured','draft','active','retired');

create or replace function public.set_updated_at() returns trigger language plpgsql set search_path=public as $$
begin new.updated_at = now(); return new; end $$;

-- organizations
create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  code text unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select on public.organizations to authenticated;
grant all on public.organizations to service_role;
alter table public.organizations enable row level security;
insert into public.organizations (name, code) values ('งานเทคนิคการแพทย์ โรงพยาบาลวัดโบสถ์','DEFAULT');

-- profiles
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  organization_id uuid not null references public.organizations(id),
  full_name text,
  email text,
  department text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select, update on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;

-- user_roles
create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role public.app_role not null,
  created_at timestamptz not null default now(),
  unique (user_id, role)
);
grant select, insert, delete on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;

create or replace function public.has_role(_user_id uuid, _role public.app_role) returns boolean
language sql stable security definer set search_path=public as $$
  select exists (select 1 from public.user_roles where user_id=_user_id and role=_role) $$;

create or replace function public.current_org() returns uuid
language sql stable security definer set search_path=public as $$
  select organization_id from public.profiles where id = auth.uid() $$;

create or replace function public.is_org_admin(_org uuid) returns boolean
language sql stable security definer set search_path=public as $$
  select public.has_role(auth.uid(),'admin') and _org = public.current_org() $$;

create policy "org read" on public.organizations for select to authenticated using (id = public.current_org());
create policy "org members read profiles" on public.profiles for select to authenticated using (organization_id = public.current_org());
create policy "self update profile" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid() and organization_id = public.current_org());
create policy "admin update profiles" on public.profiles for update to authenticated using (public.is_org_admin(organization_id)) with check (public.is_org_admin(organization_id));
create policy "read roles in org" on public.user_roles for select to authenticated using (
  user_id = auth.uid() or (public.has_role(auth.uid(),'admin') and exists (select 1 from public.profiles p where p.id=user_id and p.organization_id=public.current_org())));
create policy "admin manage others roles insert" on public.user_roles for insert to authenticated with check (
  public.has_role(auth.uid(),'admin') and user_id <> auth.uid() and exists (select 1 from public.profiles p where p.id=user_id and p.organization_id=public.current_org()));
create policy "admin manage others roles delete" on public.user_roles for delete to authenticated using (
  public.has_role(auth.uid(),'admin') and user_id <> auth.uid() and exists (select 1 from public.profiles p where p.id=user_id and p.organization_id=public.current_org()));

-- protect profile columns from self-escalation
create or replace function public.protect_profile() returns trigger language plpgsql security definer set search_path=public as $$
begin
  if new.organization_id <> old.organization_id then raise exception 'ไม่สามารถเปลี่ยนหน่วยงานได้'; end if;
  if new.is_active <> old.is_active and not public.has_role(auth.uid(),'admin') then raise exception 'ไม่มีสิทธิ์'; end if;
  return new;
end $$;
create trigger profiles_protect before update on public.profiles for each row execute function public.protect_profile();
create trigger profiles_updated before update on public.profiles for each row execute function public.set_updated_at();

-- signup handler
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path=public as $$
declare _org uuid;
begin
  select id into _org from public.organizations where code='DEFAULT';
  insert into public.profiles (id, organization_id, full_name, email)
  values (new.id, _org, coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email,'@',1)), new.email);
  if not exists (select 1 from public.user_roles where role='admin') then
    insert into public.user_roles (user_id, role) values (new.id,'admin');
  else
    insert into public.user_roles (user_id, role) values (new.id,'viewer');
  end if;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- audit logs
create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references public.organizations(id),
  user_id uuid,
  action text not null,
  table_name text,
  record_id uuid,
  previous_value jsonb,
  new_value jsonb,
  reason text,
  created_at timestamptz not null default now()
);
create index on public.audit_logs (organization_id, created_at desc);
create index on public.audit_logs (record_id);
grant select, insert on public.audit_logs to authenticated;
grant all on public.audit_logs to service_role;
alter table public.audit_logs enable row level security;
create policy "org read audit" on public.audit_logs for select to authenticated using (organization_id = public.current_org());
create policy "insert own audit" on public.audit_logs for insert to authenticated with check (user_id = auth.uid() and organization_id = public.current_org());

create or replace function public.audit_trigger() returns trigger language plpgsql security definer set search_path=public as $$
declare _org uuid; _id uuid;
begin
  if tg_op = 'DELETE' then
    _org := (to_jsonb(old)->>'organization_id')::uuid; _id := old.id;
    insert into public.audit_logs(organization_id,user_id,action,table_name,record_id,previous_value)
    values (_org, auth.uid(), 'delete', tg_table_name, _id, to_jsonb(old));
    return old;
  end if;
  _org := (to_jsonb(new)->>'organization_id')::uuid; _id := new.id;
  insert into public.audit_logs(organization_id,user_id,action,table_name,record_id,previous_value,new_value)
  values (_org, auth.uid(), lower(tg_op), tg_table_name, _id, case when tg_op='UPDATE' then to_jsonb(old) end, to_jsonb(new));
  return new;
end $$;

-- generic org-scoped tables
create table public.equipment_categories (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  code text not null,
  name_th text not null,
  name_en text not null,
  sort_order int not null default 0,
  is_active boolean not null default true,
  deleted_at timestamptz,
  created_by uuid, updated_by uuid,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (organization_id, code)
);

create table public.equipment_types (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  category_id uuid not null references public.equipment_categories(id),
  code text not null,
  name_th text,
  name_en text not null,
  is_active boolean not null default true,
  deleted_at timestamptz,
  created_by uuid, updated_by uuid,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (organization_id, code)
);
create index on public.equipment_types (category_id);

create sequence public.equipment_code_seq;
create table public.equipment (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  equipment_code text not null,
  name text not null,
  category_id uuid references public.equipment_categories(id),
  type_id uuid references public.equipment_types(id),
  brand text, model text, serial_number text, asset_number text,
  measurement_range text, resolution text, unit text,
  location text, department text, responsible_person text,
  purchase_date date, installation_date date,
  calibration_interval_months int check (calibration_interval_months is null or calibration_interval_months > 0),
  last_calibration_date date,
  next_calibration_due date,
  status public.equipment_status not null default 'active',
  remarks text,
  deleted_at timestamptz,
  created_by uuid, updated_by uuid,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (organization_id, equipment_code)
);
create index on public.equipment (organization_id, status);
create index on public.equipment (category_id);
create index on public.equipment (type_id);
create index on public.equipment (next_calibration_due);
create index on public.equipment (department);

create or replace function public.equipment_before() returns trigger language plpgsql security definer set search_path=public as $$
begin
  if new.equipment_code is null or btrim(new.equipment_code) = '' then
    new.equipment_code := 'EQ-' || to_char(now(),'YYYY') || '-' || lpad(nextval('public.equipment_code_seq')::text, 4, '0');
  end if;
  if new.last_calibration_date is not null and new.calibration_interval_months is not null then
    new.next_calibration_due := (new.last_calibration_date + make_interval(months => new.calibration_interval_months))::date;
  end if;
  if tg_op = 'INSERT' then new.created_by := auth.uid(); end if;
  new.updated_by := auth.uid();
  return new;
end $$;
create trigger equipment_before before insert or update on public.equipment for each row execute function public.equipment_before();

create table public.calibration_profiles (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  type_id uuid references public.equipment_types(id),
  name text not null,
  parameter text,
  calculation_formula text,
  unit text,
  decision_rule text,
  uncertainty_requirements text,
  calculation_version text not null default '0.0.0',
  effective_date date,
  status public.profile_status not null default 'not_configured',
  deleted_at timestamptz,
  created_by uuid, updated_by uuid,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index on public.calibration_profiles (type_id, status);

create table public.acceptance_criteria (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  profile_id uuid not null references public.calibration_profiles(id),
  parameter text not null,
  nominal_value numeric,
  tolerance_type text,
  lower_limit numeric, upper_limit numeric,
  unit text,
  criteria_version text not null default '1',
  reference_source text,
  is_active boolean not null default true,
  created_by uuid, updated_by uuid,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index on public.acceptance_criteria (profile_id);

create table public.calibration_records (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  equipment_id uuid references public.equipment(id),
  profile_id uuid references public.calibration_profiles(id),
  certificate_number text,
  calibration_date date,
  report_date date,
  calibration_provider text,
  calibration_location text,
  next_due_date date,
  workflow_status public.workflow_status not null default 'draft',
  result public.calibration_result not null default 'not_evaluated',
  extracted_data jsonb,
  corrected_data jsonb,
  calculated_data jsonb,
  confirmed_data jsonb,
  criteria_snapshot jsonb,
  decision_rule_snapshot text,
  engine_version text,
  ai_model text,
  ai_prompt_version text,
  revision_of uuid references public.calibration_records(id),
  revision_number int not null default 1,
  confirmed_by uuid,
  confirmed_at timestamptz,
  deleted_at timestamptz,
  created_by uuid, updated_by uuid,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index on public.calibration_records (equipment_id, calibration_date desc);
create index on public.calibration_records (organization_id, workflow_status);
create index on public.calibration_records (result);

create table public.calibration_measurements (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  record_id uuid not null references public.calibration_records(id) on delete cascade,
  point_index int not null default 0,
  parameter text, nominal_value numeric, reference_value numeric, measured_value numeric,
  indication_value numeric, error numeric, correction numeric, uncertainty numeric,
  coverage_factor numeric, unit text, tolerance text, reported_result text,
  source text not null default 'extracted',
  calculated_error numeric,
  point_result public.calibration_result not null default 'not_evaluated',
  created_by uuid, updated_by uuid,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index on public.calibration_measurements (record_id);

create table public.calibration_attachments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  record_id uuid references public.calibration_records(id) on delete cascade,
  storage_path text not null,
  file_name text not null,
  mime_type text,
  size_bytes bigint,
  created_by uuid, updated_by uuid,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index on public.calibration_attachments (record_id);

create table public.calibration_interpretations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  record_id uuid not null references public.calibration_records(id) on delete cascade,
  ai_model text, prompt_version text,
  raw_output jsonb, classification jsonb, status text, error_message text,
  created_by uuid, updated_by uuid,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.calibration_reviews (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  record_id uuid not null references public.calibration_records(id) on delete cascade,
  action text not null, comment text, data_snapshot jsonb,
  created_by uuid, updated_by uuid,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.calibration_revisions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  original_record_id uuid not null references public.calibration_records(id),
  new_record_id uuid not null references public.calibration_records(id),
  reason text not null,
  created_by uuid, updated_by uuid,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);

create table public.maintenance_records (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  equipment_id uuid not null references public.equipment(id),
  maintenance_type text not null check (maintenance_type in ('pm','cm','repair')),
  maintenance_date date not null,
  provider text, description text, cost numeric(12,2),
  next_maintenance_date date,
  status text not null default 'completed',
  attachment_path text,
  deleted_at timestamptz,
  created_by uuid, updated_by uuid,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index on public.maintenance_records (equipment_id, maintenance_date desc);
create table public.maintenance_schedules (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  equipment_id uuid not null references public.equipment(id),
  maintenance_type text not null,
  interval_months int, next_date date, is_active boolean not null default true,
  created_by uuid, updated_by uuid,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  user_id uuid,
  kind text not null, title text not null, body text,
  equipment_id uuid references public.equipment(id),
  record_id uuid references public.calibration_records(id),
  read_at timestamptz,
  created_by uuid, updated_by uuid,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.system_settings (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  key text not null, value jsonb,
  created_by uuid, updated_by uuid,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (organization_id, key)
);
create table public.import_batches (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  file_name text, status text not null default 'pending', total_rows int, success_rows int, error_rows int,
  created_by uuid, updated_by uuid,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.import_rows (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  batch_id uuid not null references public.import_batches(id) on delete cascade,
  row_number int, data jsonb, status text, error text,
  created_by uuid, updated_by uuid,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);

-- confirmed records are immutable
create or replace function public.protect_confirmed_record() returns trigger language plpgsql set search_path=public as $$
begin
  if old.workflow_status = 'confirmed' and new.workflow_status not in ('confirmed','superseded') then
    raise exception 'บันทึกที่ยืนยันแล้วแก้ไขไม่ได้ กรุณาสร้าง Revision';
  end if;
  if old.workflow_status = 'confirmed' and (new.confirmed_data is distinct from old.confirmed_data or new.result is distinct from old.result) then
    raise exception 'บันทึกที่ยืนยันแล้วแก้ไขไม่ได้ กรุณาสร้าง Revision';
  end if;
  return new;
end $$;
create trigger calibration_records_protect before update on public.calibration_records for each row execute function public.protect_confirmed_record();

create or replace function public.stamp_actor() returns trigger language plpgsql security definer set search_path=public as $$
begin
  if tg_op = 'INSERT' then new.created_by := coalesce(new.created_by, auth.uid()); end if;
  new.updated_by := auth.uid();
  new.updated_at := now();
  return new;
end $$;

-- apply grants, RLS, policies, triggers across org tables
do $$
declare t text;
begin
  foreach t in array array['equipment_categories','equipment_types','equipment','calibration_profiles','acceptance_criteria','calibration_records','calibration_measurements','calibration_attachments','calibration_interpretations','calibration_reviews','calibration_revisions','maintenance_records','maintenance_schedules','notifications','system_settings','import_batches','import_rows']
  loop
    execute format('grant select, insert, update on public.%I to authenticated', t);
    execute format('grant all on public.%I to service_role', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "org read" on public.%I for select to authenticated using (organization_id = public.current_org())', t);
    execute format('create policy "admin insert" on public.%I for insert to authenticated with check (public.is_org_admin(organization_id))', t);
    execute format('create policy "admin update" on public.%I for update to authenticated using (public.is_org_admin(organization_id)) with check (public.is_org_admin(organization_id))', t);
    if t <> 'equipment' then
      execute format('create trigger %I before insert or update on public.%I for each row execute function public.stamp_actor()', t || '_stamp', t);
    else
      execute format('create trigger equipment_updated before update on public.equipment for each row execute function public.set_updated_at()');
    end if;
    execute format('create trigger %I after insert or update or delete on public.%I for each row execute function public.audit_trigger()', t || '_audit', t);
  end loop;
end $$;

-- seed categories & types for default org
do $$
declare _org uuid; _c uuid;
begin
  select id into _org from public.organizations where code='DEFAULT';
  insert into public.equipment_categories (organization_id, code, name_th, name_en, sort_order) values (_org,'VOL','เครื่องมือวัดปริมาตร','Volume Measuring Instruments',1) returning id into _c;
  insert into public.equipment_types (organization_id, category_id, code, name_en) values
    (_org,_c,'MICROPIPETTE','Micropipette'),(_org,_c,'VOL_PIPETTE','Volumetric Pipette'),(_org,_c,'DISPENSER','Dispenser'),(_org,_c,'BURETTE','Burette');
  insert into public.equipment_categories (organization_id, code, name_th, name_en, sort_order) values (_org,'TEMP','เครื่องมือวัดอุณหภูมิ','Temperature Measuring Instruments',2) returning id into _c;
  insert into public.equipment_types (organization_id, category_id, code, name_en) values
    (_org,_c,'DIGITAL_THERMO','Digital Thermometer'),(_org,_c,'LIG_THERMO','Liquid-in-glass Thermometer'),(_org,_c,'TEMP_LOGGER','Temperature Data Logger'),(_org,_c,'TEMP_PROBE','Temperature Probe'),(_org,_c,'TEMP_CTRL','Temperature Controller');
  insert into public.equipment_categories (organization_id, code, name_th, name_en, sort_order) values (_org,'SPEED','เครื่องมือวัดความเร็วรอบ','Speed & Centrifugal Instruments',3) returning id into _c;
  insert into public.equipment_types (organization_id, category_id, code, name_en) values
    (_org,_c,'CENTRIFUGE','Centrifuge'),(_org,_c,'TACHOMETER','RPM Meter / Tachometer');
  insert into public.equipment_categories (organization_id, code, name_th, name_en, sort_order) values (_org,'MASS','เครื่องมือวัดมวล','Mass Measuring Instruments',4) returning id into _c;
  insert into public.equipment_types (organization_id, category_id, code, name_en) values
    (_org,_c,'ANALYTICAL_BAL','Analytical Balance'),(_org,_c,'PRECISION_BAL','Precision Balance'),(_org,_c,'DIGITAL_BAL','Digital Balance');
  insert into public.equipment_categories (organization_id, code, name_th, name_en, sort_order) values (_org,'ANALYZER','เครื่องมือวิเคราะห์ทางห้องปฏิบัติการ','Laboratory Analytical Instruments',5) returning id into _c;
  insert into public.equipment_types (organization_id, category_id, code, name_en) values
    (_org,_c,'CHEM_ANALYZER','Clinical Chemistry Analyzer'),(_org,_c,'HEMA_ANALYZER','Hematology Analyzer'),(_org,_c,'ELECTROLYTE','Electrolyte Analyzer'),(_org,_c,'IMMUNO','Immunology Analyzer'),(_org,_c,'COAG','Coagulation Analyzer');
  insert into public.equipment_categories (organization_id, code, name_th, name_en, sort_order) values (_org,'TIME','เครื่องมือวัดเวลา','Time Measuring Instruments',6) returning id into _c;
  insert into public.equipment_types (organization_id, category_id, code, name_en) values
    (_org,_c,'STOPWATCH','Digital Stopwatch'),(_org,_c,'DIGITAL_TIMER','Digital Timer'),(_org,_c,'LAB_TIMER','Laboratory Timer');
  insert into public.equipment_categories (organization_id, code, name_th, name_en, sort_order) values (_org,'OTHER','เครื่องมืออื่น ๆ','Other Laboratory Equipment',7) returning id into _c;
  insert into public.equipment_types (organization_id, category_id, code, name_en) values
    (_org,_c,'AUTOCLAVE','Autoclave'),(_org,_c,'FRIDGE','Laboratory Refrigerator / Freezer'),(_org,_c,'BSC','Biosafety Cabinet'),(_org,_c,'INCUBATOR','Incubator'),(_org,_c,'OTHER_EQ','Other Equipment');
end $$;
