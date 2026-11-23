import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { runEngine, parseNumber, ENGINE_VERSION, DECISION_RULES, type DecisionRuleCode, type ProfileInput } from "@/lib/calibration-engine";

type Ctx = { supabase: any; userId: string };

async function assertAdmin(ctx: Ctx) {
  const { data } = await ctx.supabase.rpc("has_role", { _user_id: ctx.userId, _role: "admin" });
  if (!data) throw new Error("เฉพาะ Admin เท่านั้น");
}

const isoOrNull = (s: string | null | undefined) => (s && /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : null);

async function recompute(ctx: Ctx, recordId: string, _organizationId: string, equipmentId: string | null) {
  const { data: meas } = await ctx.supabase.from("calibration_measurements").select("*").eq("record_id", recordId).order("point_index");
  let profile: ProfileInput | null = null;
  if (equipmentId) {
    const { data: eq } = await ctx.supabase.from("equipment").select("type_id").eq("id", equipmentId).maybeSingle();
    if (eq?.type_id) {
      const { data: p } = await ctx.supabase.from("calibration_profiles").select("*")
        .eq("type_id", eq.type_id).eq("status", "active").is("deleted_at", null).maybeSingle();
      if (p) {
        const { data: crit } = await ctx.supabase.from("acceptance_criteria").select("*").eq("profile_id", p.id).eq("is_active", true);
        profile = {
          id: p.id, name: p.name, status: p.status, decision_rule_code: p.decision_rule_code, calculation_version: p.calculation_version,
          criteria: (crit ?? []).map((c: any) => ({
            id: c.id, parameter: c.parameter, nominal_value: c.nominal_value == null ? null : Number(c.nominal_value),
            lower_limit: Number(c.lower_limit), upper_limit: Number(c.upper_limit), unit: c.unit, criteria_version: c.criteria_version, reference_source: c.reference_source,
          })),
        };
      }
    }
  }
  const num = (v: unknown) => (v == null ? null : Number(v));
  const out = runEngine((meas ?? []).map((m: any) => ({
    point_index: m.point_index, parameter: m.parameter, nominal_value: num(m.nominal_value), reference_value: num(m.reference_value),
    measured_value: num(m.measured_value), indication_value: num(m.indication_value), error: num(m.error), uncertainty: num(m.uncertainty), unit: m.unit,
  })), profile);
  const ruleText = out.decision_rule_code ? `${DECISION_RULES[out.decision_rule_code as DecisionRuleCode].label}: ${DECISION_RULES[out.decision_rule_code as DecisionRuleCode].description}` : null;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { error } = await supabaseAdmin.rpc("apply_engine_result", {
    _record_id: recordId, _actor: ctx.userId, _result: out.overall_result, _calc: out as any,
    _criteria: (out.profile_status === "active" ? { profile_id: profile!.id, profile_name: profile!.name, profile_version: profile!.calculation_version, criteria: profile!.criteria } : null) as any,
    _rule: ruleText as any, _engine_version: ENGINE_VERSION, _profile_id: (profile?.id ?? null) as any,
    _points: out.points.map((p) => ({ point_index: p.point_index, calculated_error: p.calculated_error, point_result: p.point_result })) as any,
  });
  if (error) throw new Error(error.message);
  return out;
}

export const reanalyzeFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { recordId: string }) => d)
  .handler(async ({ data, context }) => {
    const ctx = context as unknown as Ctx;
    await assertAdmin(ctx);
    const { data: rec } = await ctx.supabase.from("calibration_records").select("id, organization_id, equipment_id, workflow_status").eq("id", data.recordId).maybeSingle();
    if (!rec) throw new Error("ไม่พบรายการ");
    if (["confirmed", "superseded", "rejected", "processing"].includes(rec.workflow_status)) throw new Error("สถานะนี้คำนวณใหม่ไม่ได้");
    await recompute(ctx, rec.id, rec.organization_id, rec.equipment_id);
    return { ok: true };
  });

export const extractCertificateFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { recordId: string }) => d)
  .handler(async ({ data, context }) => {
    const ctx = context as unknown as Ctx;
    await assertAdmin(ctx);
    const apiKey = process.env["LOVABLE_API_KEY"];
    if (!apiKey) return { ok: false as const, message: "ยังไม่ได้เชื่อมต่อ AI (ไม่มี LOVABLE_API_KEY)" };
    const { data: rec } = await ctx.supabase.from("calibration_records").select("*").eq("id", data.recordId).maybeSingle();
    if (!rec) throw new Error("ไม่พบรายการ");
    if (!["uploaded", "extraction_failed", "revision_required", "pending_review"].includes(rec.workflow_status))
      return { ok: false as const, message: "สถานะปัจจุบันไม่สามารถสั่ง AI อ่านซ้ำได้" };
    const { data: att } = await ctx.supabase.from("calibration_attachments").select("*").eq("record_id", rec.id).order("created_at").limit(1).maybeSingle();
    if (!att) throw new Error("ไม่พบไฟล์ Certificate");

    await ctx.supabase.from("calibration_records").update({ workflow_status: "processing" }).eq("id", rec.id);
    const dl = await ctx.supabase.storage.from("certificates").download(att.storage_path);
    if (dl.error || !dl.data) {
      await ctx.supabase.from("calibration_records").update({ workflow_status: "extraction_failed" }).eq("id", rec.id);
      return { ok: false as const, message: "ดาวน์โหลดไฟล์ไม่สำเร็จ" };
    }
    const { data: types } = await ctx.supabase.from("equipment_types").select("code, name_en").is("deleted_at", null);
    const { extractCertificate, AI_MODEL, PROMPT_VERSION } = await import("@/lib/ai/certificate-extract.server");
    const res = await extractCertificate({
      apiKey, file: await dl.data.arrayBuffer(), mimeType: att.mime_type ?? "application/pdf", fileName: att.file_name,
      types: (types ?? []).map((t: any) => ({ code: t.code, name: t.name_en })),
    });
    if (!res.ok) {
      await ctx.supabase.from("calibration_interpretations").insert({ organization_id: rec.organization_id, record_id: rec.id, ai_model: AI_MODEL, prompt_version: PROMPT_VERSION, status: "failed", error_message: res.message });
      await ctx.supabase.from("calibration_records").update({ workflow_status: "extraction_failed" }).eq("id", rec.id);
      return { ok: false as const, message: res.message };
    }
    const x = res.data;
    const c = x.certificate;
    await ctx.supabase.from("calibration_interpretations").insert({
      organization_id: rec.organization_id, record_id: rec.id, ai_model: AI_MODEL, prompt_version: PROMPT_VERSION,
      raw_output: x, classification: x.classification, status: "completed",
    });
    const existing = await ctx.supabase.from("calibration_measurements").select("id", { count: "exact", head: true }).eq("record_id", rec.id);
    if (!existing.count) {
      const rows = x.measurements.map((m, i) => ({
        organization_id: rec.organization_id, record_id: rec.id, point_index: i, parameter: m.parameter,
        nominal_value: parseNumber(m.nominal_value), reference_value: parseNumber(m.reference_value), measured_value: parseNumber(m.measured_value),
        indication_value: parseNumber(m.indication_value), error: parseNumber(m.error), correction: parseNumber(m.correction),
        uncertainty: parseNumber(m.uncertainty), coverage_factor: parseNumber(m.coverage_factor), unit: m.unit, tolerance: m.tolerance,
        reported_result: m.reported_result, source: "extracted",
      }));
      if (rows.length) await ctx.supabase.from("calibration_measurements").insert(rows);
    }
    await ctx.supabase.from("calibration_records").update({
      workflow_status: "extraction_completed", extracted_data: x, corrected_data: Object.fromEntries(Object.entries(c).map(([k, v]) => [k, v.value])),
      ai_model: AI_MODEL, ai_prompt_version: PROMPT_VERSION,
      certificate_number: c.certificate_number.value, calibration_provider: c.calibration_provider.value, calibration_location: c.calibration_location.value,
      calibration_date: isoOrNull(c.calibration_date.value), report_date: isoOrNull(c.report_date.value),
    }).eq("id", rec.id);
    await recompute(ctx, rec.id, rec.organization_id, rec.equipment_id);
    return { ok: true as const };
  });

export type MeasurementEdit = {
  id: string | null; point_index: number; parameter: string | null; nominal_value: number | null; reference_value: number | null;
  measured_value: number | null; indication_value: number | null; error: number | null; correction: number | null;
  uncertainty: number | null; coverage_factor: number | null; unit: string | null; tolerance: string | null; reported_result: string | null;
};

export const saveCorrectionsFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: {
    recordId: string; equipmentId: string | null; certificate: Record<string, string | null>;
    calibrationDate: string | null; reportDate: string | null; measurements: MeasurementEdit[]; comment: string | null;
  }) => d)
  .handler(async ({ data, context }) => {
    const ctx = context as unknown as Ctx;
    await assertAdmin(ctx);
    const { data: rec } = await ctx.supabase.from("calibration_records").select("*").eq("id", data.recordId).maybeSingle();
    if (!rec) throw new Error("ไม่พบรายการ");
    if (["confirmed", "superseded", "rejected", "processing"].includes(rec.workflow_status)) throw new Error("สถานะนี้แก้ไขข้อมูลไม่ได้");
    const { data: prevMeas } = await ctx.supabase.from("calibration_measurements").select("*").eq("record_id", rec.id);
    const c = data.certificate;
    const upd = await ctx.supabase.from("calibration_records").update({
      workflow_status: "re_analysis", equipment_id: data.equipmentId, corrected_data: c,
      certificate_number: c["certificate_number"] ?? null, calibration_provider: c["calibration_provider"] ?? null,
      calibration_location: c["calibration_location"] ?? null, calibration_date: isoOrNull(data.calibrationDate), report_date: isoOrNull(data.reportDate),
    }).eq("id", rec.id);
    if (upd.error) throw new Error(upd.error.message);
    for (const m of data.measurements) {
      const { id, ...vals } = m;
      const prev = (prevMeas ?? []).find((p: any) => p.id === id);
      const changed = !prev || Object.entries(vals).some(([k, v]) => (prev as any)[k] !== v);
      if (id && changed) await ctx.supabase.from("calibration_measurements").update({ ...vals, source: "corrected" }).eq("id", id).eq("record_id", rec.id);
      if (!id) await ctx.supabase.from("calibration_measurements").insert({ ...vals, record_id: rec.id, organization_id: rec.organization_id, source: "manual" });
    }
    await ctx.supabase.from("calibration_reviews").insert({
      organization_id: rec.organization_id, record_id: rec.id, action: "correction", comment: data.comment,
      data_snapshot: { previous: { certificate: rec.corrected_data, measurements: prevMeas }, new: { certificate: c, measurements: data.measurements } },
    });
    await recompute(ctx, rec.id, rec.organization_id, data.equipmentId);
    return { ok: true };
  });

export const aiStatusFn = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async () => ({ connected: !!process.env["LOVABLE_API_KEY"] }));
