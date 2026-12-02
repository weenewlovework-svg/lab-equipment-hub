import { GatewayError, streamResponse } from "@lovable.dev/ai-gateway";

export const AI_MODEL = "openai/gpt-6.1-sol";
export const PROMPT_VERSION = "cert-extract-v2";

export type FieldStatus = "found" | "missing" | "unclear";
export type ExtractedField = { value: string | null; status: FieldStatus; source_text: string | null };
export type ExtractedPoint = {
  parameter: string | null; nominal_value: string | null; reference_value: string | null; measured_value: string | null;
  indication_value: string | null; error: string | null; error_unit: string | null; correction: string | null;
  uncertainty: string | null; uncertainty_unit: string | null; uncertainty_status: FieldStatus; uncertainty_source: string | null;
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

const fieldStatusSchema = { type: "string", enum: ["found", "missing", "unclear"] } as const;
const nullableTextSchema = { type: ["string", "null"] } as const;
const fieldSchema = {
  type: "object", additionalProperties: false, required: ["value", "status", "source_text"],
  properties: { value: nullableTextSchema, status: fieldStatusSchema, source_text: nullableTextSchema },
} as const;
const certificateProperties = Object.fromEntries(CERT_FIELDS.map((key) => [key, fieldSchema]));
const pointTextKeys = [
  "parameter", "nominal_value", "reference_value", "measured_value", "indication_value", "error", "error_unit", "correction",
  "uncertainty", "uncertainty_unit", "uncertainty_source", "coverage_factor", "unit", "tolerance", "reported_result", "source_text",
];
const measurementProperties = Object.fromEntries([
  ...pointTextKeys.map((key) => [key, nullableTextSchema]),
  ["status", fieldStatusSchema], ["uncertainty_status", fieldStatusSchema],
]);
const schema = {
  type: "object", additionalProperties: false, required: ["certificate", "measurements", "classification", "document_notes"],
  properties: {
    certificate: { type: "object", additionalProperties: false, required: [...CERT_FIELDS], properties: certificateProperties },
    measurements: {
      type: "array", items: {
        type: "object", additionalProperties: false, required: [...pointTextKeys, "status", "uncertainty_status"],
        properties: measurementProperties,
      },
    },
    classification: {
      type: "object", additionalProperties: false, required: ["suggested_type_code", "confidence", "reason"],
      properties: {
        suggested_type_code: nullableTextSchema,
        confidence: { type: "string", enum: ["high", "medium", "low", "none"] },
        reason: nullableTextSchema,
      },
    },
    document_notes: nullableTextSchema,
  },
} as const;

function instructions(types: { code: string; name: string }[]) {
  return `You read laboratory Calibration Certificates (any vendor, any layout, Thai or English) and transcribe them into structured data.
STRICT TRANSCRIPTION RULES:
- Transcribe only what is printed. Never infer, compute, convert units, or fill values that are absent.
- For every field: status "found" with its literal value; "unclear" when partly illegible or ambiguous; "missing" with null when absent.
- Keep signs, decimals, and precision exactly as printed. Never set missing or unreadable uncertainty to 0.
- Read measurement uncertainty when labeled "Uncertainty", "Measurement Uncertainty", "Expanded Uncertainty", or "U". Keep uncertainty separate from Error, Correction, and Tolerance; never copy a tolerance into U.
- For each calibration point, take U from that same point's row/column and return it only on that measurement. Do not copy one point's U to another. If the certificate explicitly states one U applies to every listed point, repeat it only for those points and quote that statement in uncertainty_source.
- Put the numeric U in uncertainty, its printed unit in uncertainty_unit, the exact short supporting text in uncertainty_source, and mark uncertainty_status as found/missing/unclear. If no valid number or unit can be read, use null for the affected value; do not guess.
- Read the coverage factor k only when printed and put it in coverage_factor. Keep k separate from U.
- Put a Certificate Error in error and its unit in error_unit only when explicitly reported; do not recompute or reinterpret it. Put the point's measurement unit in unit. If a table heading explicitly applies a unit to a field, use that printed heading.
- Tolerance/acceptance statements belong only in tolerance and only when printed. They are not U and do not replace the system's Acceptance Criteria.
- source_text is the short original row snippet; uncertainty_source is the specific U text and its unit/k context.
- measurements: one entry per measurement point / row in calibration result tables, in document order; do not mix values between rows.
- Dates: copy as printed; additionally use ISO YYYY-MM-DD only when unambiguous.
- classification: choose suggested_type_code ONLY from this list, or null if none fits: ${types.map((t) => `${t.code} (${t.name})`).join(", ")}.
- You do NOT judge PASS/FAIL or apply Acceptance Criteria. reported_result is only what the certificate itself states.`;
}

function toBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
  }
  return btoa(binary);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNullableString(value: unknown): value is string | null {
  return value === null || typeof value === "string";
}

function isFieldStatus(value: unknown): value is FieldStatus {
  return value === "found" || value === "missing" || value === "unclear";
}

function isExtractedField(value: unknown): value is ExtractedField {
  return isRecord(value) && isNullableString(value["value"]) && isFieldStatus(value["status"]) && isNullableString(value["source_text"]);
}

function isExtractedPoint(value: unknown): value is ExtractedPoint {
  if (!isRecord(value) || !isFieldStatus(value["status"]) || !isFieldStatus(value["uncertainty_status"])) return false;
  return pointTextKeys.every((key) => isNullableString(value[key]));
}

function isExtraction(value: unknown): value is Extraction {
  if (!isRecord(value) || !isRecord(value["certificate"]) || !Array.isArray(value["measurements"]) || !isRecord(value["classification"])) return false;
  const certificate = value["certificate"];
  const classification = value["classification"];
  return CERT_FIELDS.every((key) => isExtractedField(certificate[key]))
    && value["measurements"].every(isExtractedPoint)
    && isNullableString(classification["suggested_type_code"])
    && isNullableString(classification["reason"])
    && (classification["confidence"] === "high" || classification["confidence"] === "medium" || classification["confidence"] === "low" || classification["confidence"] === "none")
    && isNullableString(value["document_notes"]);
}

function safeFailureMessage(error: GatewayError): string {
  if (error.code === "payment_required") return "เครดิต AI ของ workspace ไม่เพียงพอ กรุณาตรวจสอบเครดิตก่อนลองใหม่";
  if (error.code === "rate_limited") return "AI กำลังมีผู้ใช้งานจำนวนมาก กรุณารอสักครู่ก่อนลองใหม่";
  if (error.code === "permission_denied" || error.code === "authentication_error" || error.code === "configuration_error") return "การเชื่อมต่อ AI ยังไม่พร้อมใช้งาน กรุณาติดต่อผู้ดูแลระบบ";
  if (error.code === "request_rejected") return "AI ไม่สามารถอ่านเอกสารนี้ได้ กรุณาตรวจสอบไฟล์และลองใหม่";
  return "AI อ่านเอกสารไม่สำเร็จ กรุณาตรวจสอบสถานะก่อนสั่งอ่านอีกครั้ง";
}

export async function extractCertificate(opts: {
  file: ArrayBuffer; mimeType: string; fileName: string; types: { code: string; name: string }[];
}): Promise<{ ok: true; data: Extraction } | { ok: false; status: number; message: string }> {
  if (!(["application/pdf", "image/jpeg", "image/png"] as const).includes(opts.mimeType as "application/pdf" | "image/jpeg" | "image/png")) {
    return { ok: false, status: 415, message: "รองรับเฉพาะ PDF, JPG และ PNG" };
  }

  const base64 = toBase64(opts.file);
  const filePart = opts.mimeType === "application/pdf"
    ? { type: "input_file", filename: opts.fileName, file_data: `data:${opts.mimeType};base64,${base64}` } as const
    : { type: "input_image", detail: "high", image_url: `data:${opts.mimeType};base64,${base64}` } as const;

  try {
    const stream = await streamResponse({
      model: AI_MODEL,
      instructions: instructions(opts.types),
      input: [{
        role: "user",
        content: [{ type: "input_text", text: "Transcribe this calibration certificate and return the strict structured data." }, filePart],
      }],
      text: { format: { type: "json_schema", name: "calibration_certificate_extraction", schema, strict: true } },
      reasoning: { effort: "low", summary: "auto" },
      include: ["reasoning.encrypted_content"],
    }, { maxRetries: 0 });

    let responseText = "";
    let completed = false;
    let refused = false;
    for await (const event of stream) {
      if (event.type === "response.output_text.delta") responseText += event.delta;
      else if (event.type === "response.refusal.done") refused = true;
      else if (event.type === "response.completed") completed = event.response.status === "completed";
    }
    if (refused) return { ok: false, status: 422, message: "AI ไม่สามารถอ่านข้อความจากเอกสารนี้ได้ กรุณาตรวจเอกสารและกรอกข้อมูลด้วยตนเอง" };
    if (!completed || !responseText) return { ok: false, status: 422, message: "AI อ่านเอกสารไม่ครบ กรุณาตรวจไฟล์แล้วสั่งอ่านใหม่" };

    let parsed: unknown;
    try { parsed = JSON.parse(responseText); }
    catch { return { ok: false, status: 422, message: "AI ไม่สามารถจัดรูปแบบข้อมูลจากเอกสารได้ กรุณาตรวจและกรอกข้อมูลด้วยตนเอง" }; }
    if (!isExtraction(parsed)) return { ok: false, status: 422, message: "ข้อมูล OCR ไม่ครบรูปแบบ กรุณาตรวจและกรอกข้อมูลด้วยตนเอง" };
    return { ok: true, data: parsed };
  } catch (error) {
    if (error instanceof GatewayError) {
      console.error("certificate extraction failed", error.toJSON());
      return { ok: false, status: error.httpStatus ?? 500, message: safeFailureMessage(error) };
    }
    console.error("certificate extraction application failure", error);
    return { ok: false, status: 500, message: "AI อ่านเอกสารไม่สำเร็จ กรุณาลองใหม่ภายหลัง" };
  }
}