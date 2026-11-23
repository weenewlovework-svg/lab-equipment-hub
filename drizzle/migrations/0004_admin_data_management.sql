ALTER TABLE public.equipment ADD COLUMN schedule_deleted_at timestamptz, ADD COLUMN schedule_due_override date;
ALTER TABLE public.acceptance_criteria ADD COLUMN deleted_at timestamptz;
CREATE OR REPLACE FUNCTION public.audit_trigger() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE r jsonb; BEGIN
r := CASE WHEN TG_OP='DELETE' THEN to_jsonb(old) ELSE to_jsonb(new) END;
INSERT INTO public.audit_logs(organization_id,user_id,action,table_name,record_id,previous_value,new_value,reason)
VALUES ((r->>'organization_id')::uuid,auth.uid(),lower(TG_OP),TG_TABLE_NAME,(r->>'id')::uuid,CASE WHEN TG_OP<>'INSERT' THEN to_jsonb(old) END,CASE WHEN TG_OP<>'DELETE' THEN to_jsonb(new) END,nullif(current_setting('app.audit_reason',true),''));
IF TG_OP='DELETE' THEN RETURN old; END IF; RETURN new; END $$;
CREATE OR REPLACE FUNCTION public.equipment_before() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
IF new.equipment_code IS NULL OR btrim(new.equipment_code)='' THEN new.equipment_code := 'EQ-'||to_char(now(),'YYYY')||'-'||lpad(nextval('public.equipment_code_seq')::text,4,'0'); END IF;
IF new.schedule_deleted_at IS NOT NULL THEN new.next_calibration_due := NULL;
ELSIF new.schedule_due_override IS NOT NULL THEN new.next_calibration_due := new.schedule_due_override;
ELSIF new.last_calibration_date IS NOT NULL AND new.calibration_interval_months IS NOT NULL THEN new.next_calibration_due := (new.last_calibration_date+make_interval(months=>new.calibration_interval_months))::date; END IF;
IF new.calibration_interval_months IS NOT NULL AND new.calibration_interval_months < 1 THEN RAISE EXCEPTION 'รอบสอบเทียบต้องมากกว่า 0 เดือน'; END IF;
IF TG_OP='INSERT' THEN new.created_by := auth.uid(); END IF; new.updated_by:=auth.uid(); RETURN new; END $$;
CREATE OR REPLACE FUNCTION public.protect_confirmed_record() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
IF old.workflow_status IN ('confirmed','superseded') AND
(to_jsonb(new)-ARRAY['workflow_status','updated_at','updated_by']) IS DISTINCT FROM (to_jsonb(old)-ARRAY['workflow_status','updated_at','updated_by']) THEN RAISE EXCEPTION 'บันทึกยืนยันแล้วแก้ไขไม่ได้ กรุณาสร้าง Revision'; END IF;
IF old.workflow_status='confirmed' AND new.workflow_status NOT IN ('confirmed','superseded') OR old.workflow_status='superseded' AND new.workflow_status<>'superseded' THEN RAISE EXCEPTION 'บันทึกยืนยันแล้วแก้ไขไม่ได้'; END IF;
RETURN new; END $$;
CREATE OR REPLACE FUNCTION public.protect_profile_version() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
IF old.status IN ('active','retired') THEN
IF new.status='retired' AND (to_jsonb(new)-ARRAY['status','deleted_at','updated_at','updated_by']) IS NOT DISTINCT FROM (to_jsonb(old)-ARRAY['status','deleted_at','updated_at','updated_by']) THEN RETURN new; END IF;
RAISE EXCEPTION 'Profile ที่เปิดใช้งานแล้วแก้ไขไม่ได้ กรุณาสร้างเวอร์ชันใหม่'; END IF;
IF new.status='active' THEN
IF new.deleted_at IS NOT NULL OR new.decision_rule_code IS NULL OR new.effective_date IS NULL THEN RAISE EXCEPTION 'Profile ยังไม่พร้อมเปิดใช้งาน'; END IF;
IF NOT EXISTS(SELECT 1 FROM public.acceptance_criteria WHERE profile_id=new.id AND is_active AND deleted_at IS NULL) THEN RAISE EXCEPTION 'ต้องมีเกณฑ์ยอมรับ'; END IF; END IF; RETURN new; END $$;
CREATE OR REPLACE FUNCTION public.manage_lab_data(_entity text,_id uuid,_action text,_patch jsonb,_reason text) RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
DECLARE t text; allowed text[]; r jsonb; assignments text; k text;
BEGIN
IF auth.uid() IS NULL OR NOT public.is_org_admin(public.current_org()) THEN RAISE EXCEPTION 'เฉพาะ Admin เท่านั้น'; END IF;
IF coalesce(btrim(_reason),'')='' THEN RAISE EXCEPTION 'กรุณาระบุเหตุผล'; END IF;
PERFORM set_config('app.audit_reason',btrim(_reason),true);
CASE _entity
WHEN 'equipment' THEN t:='equipment'; allowed:=ARRAY['equipment_code','name','category_id','type_id','brand','model','serial_number','asset_number','measurement_range','resolution','unit','location','department','responsible_person','purchase_date','installation_date','calibration_interval_months','last_calibration_date','next_calibration_due','status','remarks'];
WHEN 'schedule' THEN t:='equipment'; allowed:=ARRAY['calibration_interval_months','schedule_due_override','status'];
WHEN 'profile' THEN t:='calibration_profiles'; allowed:=ARRAY['name','type_id','parameter','unit','decision_rule','decision_rule_code','uncertainty_requirements','calculation_version','effective_date','approved_by_name'];
WHEN 'criterion' THEN t:='acceptance_criteria'; allowed:=ARRAY['parameter','nominal_value','lower_limit','upper_limit','unit','reference_source','is_active'];
WHEN 'calibration' THEN t:='calibration_records'; allowed:=ARRAY[]::text[];
ELSE RAISE EXCEPTION 'รายการไม่ถูกต้อง'; END CASE;
EXECUTE format('SELECT to_jsonb(x) FROM public.%I x WHERE id=$1 AND organization_id=public.current_org() FOR UPDATE',t) INTO r USING _id;
IF r IS NULL OR r->>'deleted_at' IS NOT NULL THEN RAISE EXCEPTION 'ไม่พบรายการ'; END IF;
IF _entity='calibration' AND _action='revision' THEN RETURN public.create_calibration_revision(_id,_reason); END IF;
IF _entity='calibration' AND (r->>'workflow_status') IN ('confirmed','superseded','processing') THEN RAISE EXCEPTION 'รายการยืนยันแล้วต้องสร้าง Revision หรือรอการประมวลผล'; END IF;
IF _action='archive' THEN
IF _entity='schedule' THEN _patch:=jsonb_build_object('schedule_deleted_at',now(),'schedule_due_override',null,'next_calibration_due',null); allowed:=ARRAY['schedule_deleted_at','schedule_due_override','next_calibration_due'];
ELSIF _entity='criterion' THEN _patch:=jsonb_build_object('deleted_at',now(),'is_active',false); allowed:=ARRAY['deleted_at','is_active'];
ELSIF _entity='profile' THEN _patch:=jsonb_build_object('deleted_at',now(),'status','retired'); allowed:=ARRAY['deleted_at','status'];
ELSE _patch:=jsonb_build_object('deleted_at',now()); allowed:=ARRAY['deleted_at']; END IF;
ELSIF _action='update' THEN
IF _entity='calibration' THEN RAISE EXCEPTION 'แก้ไขผ่านหน้าตรวจสอบและคำนวณใหม่'; END IF;
IF _entity='schedule' THEN _patch:=_patch||jsonb_build_object('schedule_deleted_at',null); allowed:=allowed||ARRAY['schedule_deleted_at']; END IF;
ELSE RAISE EXCEPTION 'การดำเนินการไม่ถูกต้อง'; END IF;
FOR k IN SELECT jsonb_object_keys(_patch) LOOP IF NOT k=ANY(allowed) THEN RAISE EXCEPTION 'ไม่อนุญาตให้แก้ไข %',k; END IF; END LOOP;
SELECT string_agg(format('%I=p.%I',key,key),',') INTO assignments FROM jsonb_object_keys(_patch) key;
IF assignments IS NULL THEN RAISE EXCEPTION 'ไม่มีข้อมูลเปลี่ยนแปลง'; END IF;
EXECUTE format('UPDATE public.%I x SET %s FROM jsonb_populate_record(NULL::public.%I,$1) p WHERE x.id=$2',t,assignments,t) USING r||_patch,_id;
RETURN _id;
END $$;
REVOKE ALL ON FUNCTION public.manage_lab_data(text,uuid,text,jsonb,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.manage_lab_data(text,uuid,text,jsonb,text) TO authenticated;