export function managementMode(entity: string, status: string) {
  if (entity === "calibration" && ["confirmed", "superseded"].includes(status)) return "revision";
  if (entity === "profile" && ["active", "retired"].includes(status)) return "version";
  return "update";
}

export function requireReason(reason: string) {
  if (!reason.trim()) throw new Error("กรุณาระบุเหตุผล");
  return reason.trim();
}