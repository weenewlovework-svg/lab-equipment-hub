import { createOpenAI } from "@ai-sdk/openai";
import { streamText, Output, jsonSchema, NoObjectGeneratedError } from "ai";
import { createLovableAiGatewayRunIdFetch } from "./run-id.server";

export const AI_MODEL = "openai/gpt-6.1-sol";
export const PROMPT_VERSION = "cert-extract-v1";

export type FieldStatus = "found" | "missing" | "unclear";
export type ExtractedField = { value: string | null; status: FieldStatus; source_text: string | null };
export type ExtractedPoint = {
  parameter: string | null; nominal_value: string | null; reference_value: string | null; measured_value: string | null;
  indication_value: string | null; error: string | null; correction: string | null; uncertainty: string | null;
  coverage_factor: string | null; unit: string | null; tolerance: string | null; reported_result: string | null;
  status: FieldStatus; source_text: string | null;
};
export const CERT_FIELDS = [
  "certificate_number", "calibration_date", "report_date", "calibration_provider", "calibration_location",
  "equipment_name", "brand", "model", "serial_number", "environmental_conditions",
  "calibration_method", "calibration_standard", "traceability", "remarks",
] as const;
export type Extraction = {
  certificate: Record<(typeof CERT_FIELDS)[number], ExtractedField>;
  measurements: ExtractedPoint[];
  classification: { suggested_type_code: string | null; confidence: "high" | "medium" | "low" | "none"; reason: string | null };
  document_notes: string | null;
};

const field: any = {
  type: "object", additionalProperties: false, required: ["value", "status", "source_text"],
  properties: {
    value: { type: ["string", "null"] },
    status: { type: "string", enum: ["found", "missing", "unclear"] },
    source_text: { type: ["string", "null"] },
  },
};
const pointKeys = ["parameter", "nominal_value", "reference_value", "measured_value", "indication_value", "error", "correction", "uncertainty", "coverage_factor", "unit", "tolerance", "reported_result", "source_text"];
const schema = jsonSchema<Extraction>(({
  type: "object", additionalProperties: false, required: ["certificate", "measurements", "classification", "document_notes"],
  properties: {
    certificate: { type: "object", additionalProperties: false, required: [...CERT_FIELDS], properties: Object.fromEntries(CERT_FIELDS.map((k) => [k, field])) },
    measurements: {
      type: "array",
      items: {
        type: "object", additionalProperties: false, required: [...pointKeys, "status"],
        properties: { ...Object.fromEntries(pointKeys.map((k) => [k, { type: ["string", "null"] }])), status: { type: "string", enum: ["found", "missing", "unclear"] } },
      },
    },
    classification: {
      type: "object", additionalProperties: false, required: ["suggested_type_code", "confidence", "reason"],
      properties: {
        suggested_type_code: { type: ["string", "null"] },
        confidence: { type: "string", enum: ["high", "medium", "low", "none"] },
        reason: { type: ["string", "null"] },
      },
    },
    document_notes: { type: ["string", "null"] },
  },
}) as any);

function instructions(types: { code: string; name: string }[]) {
  return `You read laboratory Calibration Certificates (any vendor, any layout, Thai or English) and transcribe them into structured data.
STRICT RULES:
- Transcribe only what is printed in the document. Never infer, compute, convert units, or fill in values that are not present.
- For each field: status "found" with the exact value; "unclear" if partly illegible/ambiguous (give best literal reading and explain in source_text); "missing" with value null if absent.
- Keep numbers exactly as printed (keep signs, decimals, ± notation). Put the unit in "unit"; do not guess units.
- Acceptance criteria / tolerance: only copy if explicitly printed. Never invent.
- Dates: copy as printed; additionally if unambiguous, output ISO YYYY-MM-DD in value; if ambiguous keep the printed text and mark "unclear".
- source_text: the short original snippet you read the value from (verbatim).
- measurements: one entry per measurement point / row in calibration result tables, in document order.
- classification: choose suggested_type_code ONLY from this list, or null if none fits: ${types.map((t) => `${t.code} (${t.name})`).join(", ")}. Base it on equipment name, model, parameters and method.
- You do NOT judge PASS/FAIL. reported_result is only what the certificate itself states.`;
}

function toBase64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

export async function extractCertificate(opts: {
  apiKey: string; file: ArrayBuffer; mimeType: string; fileName: string; types: { code: string; name: string }[];
}): Promise<{ ok: true; data: Extraction } | { ok: false; status: number; message: string }> {
  const runIdFetch = createLovableAiGatewayRunIdFetch();
  const provider = createOpenAI({
    baseURL: "https://ai.gateway.lovable.dev/v1",
    apiKey: opts.apiKey,
    headers: { "Lovable-API-Key": opts.apiKey, "X-Lovable-AIG-SDK": "vercel-ai-sdk" },
    fetch: runIdFetch.fetch,
  });
  const b64 = toBase64(opts.file);
  const part = opts.mimeType === "application/pdf"
    ? ({ type: "file", filename: opts.fileName, data: b64, mediaType: "application/pdf" } as const)
    : ({ type: "image", image: new URL(`data:${opts.mimeType};base64,${b64}`) } as const);
  try {
    const result = streamText({
      model: provider.responses(AI_MODEL),
      instructions: instructions(opts.types),
      messages: [{ role: "user", content: [{ type: "text", text: "Transcribe this calibration certificate." }, part] }],
      output: Output.object({ schema }),
      maxRetries: 0,
      providerOptions: {
        openai: { forceReasoning: true, reasoningEffort: "low", reasoningSummary: "auto", store: false, include: ["reasoning.encrypted_content"] },
      },
    });
    const data = await result.output;
    return { ok: true, data };
  } catch (e) {
    if (NoObjectGeneratedError.isInstance(e)) return { ok: false, status: 422, message: "AI ไม่สามารถอ่านโครงสร้างข้อมูลจากเอกสารได้" };
    const status = (e as { statusCode?: number }).statusCode ?? 500;
    const msg = status === 402 ? "เครดิต AI ของ workspace ไม่เพียงพอ กรุณาเติมเครดิตที่ Settings → Plans & credits"
      : status === 429 ? "AI ถูกใช้งานหนาแน่น กรุณาลองใหม่ภายหลัง"
      : status === 403 ? "ไม่ได้รับอนุญาตให้ใช้ AI (ติดต่อผู้ดูแล workspace)"
      : "AI อ่านเอกสารไม่สำเร็จ";
    console.error("certificate extraction failed", status, e);
    return { ok: false, status, message: msg };
  }
}
