CREATE FUNCTION public.save_lab_corrections(_record_id uuid,_equipment_id uuid,_certificate jsonb,_calibration_date date,_report_date date,_measurements jsonb,_reason text) RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
DECLARE r public.calibration_records; m jsonb; prev jsonb; BEGIN
SELECT * INTO r FROM public.calibration_records WHERE id=_record_id FOR UPDATE;
IF r.id IS NULL OR NOT public.is_org_admin(r.organization_id) OR r.deleted_at IS NOT NULL THEN RAISE EXCEPTION 'ไม่มีสิทธิ์'; END IF;
IF r.workflow_status IN ('confirmed','superseded','rejected','processing') THEN RAISE EXCEPTION 'รายการนี้แก้ไขไม่ได้ กรุณาสร้าง Revision'; END IF;
IF coalesce(btrim(_reason),'')='' THEN RAISE EXCEPTION 'กรุณาระบุเหตุผล'; END IF;
IF _equipment_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.equipment WHERE id=_equipment_id AND organization_id=r.organization_id AND deleted_at IS NULL) THEN RAISE EXCEPTION 'เครื่องมือไม่ถูกต้อง'; END IF;
PERFORM set_config('app.audit_reason',btrim(_reason),true);
SELECT jsonb_agg(to_jsonb(x)) INTO prev FROM public.calibration_measurements x WHERE record_id=r.id;
UPDATE public.calibration_records SET workflow_status='re_analysis',equipment_id=_equipment_id,corrected_data=_certificate,certificate_number=_certificate->>'certificate_number',calibration_provider=_certificate->>'calibration_provider',calibration_location=_certificate->>'calibration_location',calibration_date=_calibration_date,report_date=_report_date WHERE id=r.id;
FOR m IN SELECT value FROM jsonb_array_elements(_measurements) LOOP
IF m->>'id' IS NOT NULL THEN
IF NOT EXISTS(SELECT 1 FROM public.calibration_measurements WHERE id=(m->>'id')::uuid AND record_id=r.id) THEN RAISE EXCEPTION 'จุดวัดไม่ถูกต้อง'; END IF;
UPDATE public.calibration_measurements x SET parameter=p.parameter,nominal_value=p.nominal_value,reference_value=p.reference_value,measured_value=p.measured_value,indication_value=p.indication_value,error=p.error,correction=p.correction,uncertainty=p.uncertainty,coverage_factor=p.coverage_factor,unit=p.unit,tolerance=p.tolerance,reported_result=p.reported_result,source='corrected' FROM jsonb_populate_record(NULL::public.calibration_measurements,m) p WHERE x.id=(m->>'id')::uuid AND x.record_id=r.id;
ELSE
INSERT INTO public.calibration_measurements(organization_id,record_id,point_index,parameter,nominal_value,reference_value,measured_value,indication_value,error,correction,uncertainty,coverage_factor,unit,tolerance,reported_result,source)
SELECT r.organization_id,r.id,p.point_index,p.parameter,p.nominal_value,p.reference_value,p.measured_value,p.indication_value,p.error,p.correction,p.uncertainty,p.coverage_factor,p.unit,p.tolerance,p.reported_result,'manual' FROM jsonb_populate_record(NULL::public.calibration_measurements,m) p;
END IF; END LOOP;
INSERT INTO public.calibration_reviews(organization_id,record_id,action,comment,data_snapshot) VALUES(r.organization_id,r.id,'correction',btrim(_reason),jsonb_build_object('previous',jsonb_build_object('certificate',r.corrected_data,'measurements',prev),'new',jsonb_build_object('certificate',_certificate,'measurements',_measurements)));
END $$;
REVOKE ALL ON FUNCTION public.save_lab_corrections(uuid,uuid,jsonb,date,date,jsonb,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.save_lab_corrections(uuid,uuid,jsonb,date,date,jsonb,text) TO authenticated;
CREATE FUNCTION public.protect_calibration_child() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
DECLARE s public.workflow_status; BEGIN
IF TG_OP='UPDATE' THEN
SELECT workflow_status INTO s FROM public.calibration_records WHERE id=old.record_id;
IF s IN ('confirmed','superseded') THEN RAISE EXCEPTION 'ข้อมูลยืนยันแล้วแก้ไขไม่ได้ กรุณาสร้าง Revision'; END IF;
IF new.record_id IS DISTINCT FROM old.record_id OR new.organization_id IS DISTINCT FROM old.organization_id THEN RAISE EXCEPTION 'ย้ายข้อมูลสอบเทียบไม่ได้'; END IF; END IF;
SELECT workflow_status INTO s FROM public.calibration_records WHERE id=new.record_id;
IF s IN ('confirmed','superseded') THEN RAISE EXCEPTION 'ข้อมูลยืนยันแล้วแก้ไขไม่ได้ กรุณาสร้าง Revision'; END IF;
RETURN new; END $$;
CREATE TRIGGER calibration_measurements_immutable BEFORE INSERT OR UPDATE ON public.calibration_measurements FOR EACH ROW EXECUTE FUNCTION public.protect_calibration_child();
CREATE TRIGGER calibration_attachments_immutable BEFORE INSERT OR UPDATE ON public.calibration_attachments FOR EACH ROW EXECUTE FUNCTION public.protect_calibration_child();
CREATE FUNCTION public.protect_criterion_parent() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$ BEGIN
IF new.profile_id IS DISTINCT FROM old.profile_id OR new.organization_id IS DISTINCT FROM old.organization_id THEN RAISE EXCEPTION 'ย้ายเกณฑ์ยอมรับไม่ได้ กรุณาสร้างเวอร์ชันใหม่'; END IF; RETURN new; END $$;
CREATE TRIGGER criterion_parent_lock BEFORE UPDATE ON public.acceptance_criteria FOR EACH ROW EXECUTE FUNCTION public.protect_criterion_parent();