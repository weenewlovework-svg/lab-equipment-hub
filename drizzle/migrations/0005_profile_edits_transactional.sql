CREATE FUNCTION public.add_lab_criterion(_profile_id uuid,_values jsonb,_reason text) RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
DECLARE p public.calibration_profiles; c public.acceptance_criteria; result uuid; BEGIN
SELECT * INTO p FROM public.calibration_profiles WHERE id=_profile_id FOR UPDATE;
IF p.id IS NULL OR NOT public.is_org_admin(p.organization_id) OR p.deleted_at IS NOT NULL OR p.status<>'draft' THEN RAISE EXCEPTION 'เฉพาะ Admin แก้ไขร่าง Profile ได้'; END IF;
IF coalesce(btrim(_reason),'')='' THEN RAISE EXCEPTION 'กรุณาระบุเหตุผล'; END IF;
PERFORM set_config('app.audit_reason',btrim(_reason),true);
c:=jsonb_populate_record(NULL::public.acceptance_criteria,_values);
INSERT INTO public.acceptance_criteria(organization_id,profile_id,parameter,nominal_value,lower_limit,upper_limit,unit,reference_source,tolerance_type,criteria_version)
VALUES(p.organization_id,p.id,coalesce(c.parameter,''),c.nominal_value,c.lower_limit,c.upper_limit,c.unit,c.reference_source,'error_limits',p.calculation_version) RETURNING id INTO result;
RETURN result; END $$;
REVOKE ALL ON FUNCTION public.add_lab_criterion(uuid,jsonb,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.add_lab_criterion(uuid,jsonb,text) TO authenticated;
CREATE FUNCTION public.copy_lab_profile(_profile_id uuid,_version text,_reason text) RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
DECLARE p public.calibration_profiles; result uuid; BEGIN
SELECT * INTO p FROM public.calibration_profiles WHERE id=_profile_id FOR UPDATE;
IF p.id IS NULL OR NOT public.is_org_admin(p.organization_id) OR p.deleted_at IS NOT NULL THEN RAISE EXCEPTION 'เฉพาะ Admin เท่านั้น'; END IF;
IF coalesce(btrim(_reason),'')='' OR coalesce(btrim(_version),'')='' THEN RAISE EXCEPTION 'กรุณาระบุเวอร์ชันและเหตุผล'; END IF;
PERFORM set_config('app.audit_reason',btrim(_reason),true);
INSERT INTO public.calibration_profiles(organization_id,type_id,name,parameter,calculation_formula,unit,decision_rule,decision_rule_code,uncertainty_requirements,calculation_version,status,previous_version_id,approved_by_name,effective_date)
VALUES(p.organization_id,p.type_id,p.name,p.parameter,p.calculation_formula,p.unit,p.decision_rule,p.decision_rule_code,p.uncertainty_requirements,btrim(_version),'draft',p.id,p.approved_by_name,p.effective_date) RETURNING id INTO result;
INSERT INTO public.acceptance_criteria(organization_id,profile_id,parameter,nominal_value,lower_limit,upper_limit,unit,reference_source,tolerance_type,criteria_version,match_by)
SELECT organization_id,result,parameter,nominal_value,lower_limit,upper_limit,unit,reference_source,tolerance_type,btrim(_version),match_by FROM public.acceptance_criteria WHERE profile_id=p.id AND is_active AND deleted_at IS NULL;
RETURN result; END $$;
REVOKE ALL ON FUNCTION public.copy_lab_profile(uuid,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.copy_lab_profile(uuid,text,text) TO authenticated;
CREATE FUNCTION public.reset_confirmed_schedule() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
BEGIN
IF new.workflow_status='confirmed' AND old.workflow_status<>'confirmed' AND new.equipment_id IS NOT NULL THEN
UPDATE public.equipment SET schedule_due_override=NULL,schedule_deleted_at=NULL WHERE id=new.equipment_id AND organization_id=new.organization_id; END IF;
RETURN new; END $$;
CREATE TRIGGER calibration_reset_schedule AFTER UPDATE ON public.calibration_records FOR EACH ROW EXECUTE FUNCTION public.reset_confirmed_schedule();