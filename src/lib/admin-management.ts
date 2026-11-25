export function managementMode(entity: string, status: string) {
  if (entity === "calibration" && ["confirmed", "superseded"].includes(status)) return "revision";
  if (entity === "profile" && ["active", "retired"].includes(status)) return "version";
  return "update";
}

export function requireReason(reason: string) {
  if (!reason.trim()) throw new Error("กรุณาระบุเหตุผล");
  return reason.trim();
}

export function isReasonOptional(entity: string, action: string) {
  return entity === "profile" && action === "update";
}

export function managementAuditReason(entity: string, action: string, reason: string) {
  return requireReason(reason.trim() || (isReasonOptional(entity, action) ? "แก้ไข Profile โดยผู้ดูแลระบบ" : ""));
}

export function profileChangeAuditReason(action: "add" | "version", reason: string) {
  return requireReason(reason.trim() || (action === "add" ? "เพิ่มเกณฑ์ยอมรับโดยผู้ดูแลระบบ" : ""));
}