export const workflowLabel: Record<string, string> = {
  draft: "ร่าง (Draft)", uploaded: "อัปโหลดแล้ว (Uploaded)", processing: "AI กำลังอ่าน (Processing)",
  extraction_completed: "อ่านเสร็จ (Extraction Completed)", extraction_failed: "อ่านไม่สำเร็จ (Extraction Failed)",
  pending_review: "รอตรวจสอบ (Pending Review)", revision_required: "ส่งกลับแก้ไข (Revision Required)",
  re_analysis: "กำลังคำนวณใหม่ (Re-analysis)", confirmed: "ยืนยันแล้ว (Confirmed)", rejected: "ปฏิเสธ (Rejected)",
  superseded: "ถูกแทนที่ (Superseded)",
};
export const reviewActionLabel: Record<string, string> = {
  re_analysis: "คำนวณใหม่", correction: "แก้ไขข้อมูล", confirm: "ยืนยันผล", reject: "ปฏิเสธ", return: "ส่งกลับแก้ไข", upload: "อัปโหลด",
};

export const certFieldLabels: [string, string][] = [
  ["certificate_number", "เลขที่ Certificate (Certificate No.)"], ["calibration_date", "วันที่สอบเทียบ (Calibration Date)"],
  ["report_date", "วันที่ออกรายงาน (Report Date)"], ["calibration_provider", "ผู้ให้บริการ (Provider)"],
  ["calibration_location", "สถานที่สอบเทียบ (Location)"], ["equipment_name", "ชื่อเครื่องมือ (Equipment Name)"],
  ["brand", "ยี่ห้อ (Brand)"], ["model", "รุ่น (Model)"], ["serial_number", "Serial Number"],
  ["environmental_conditions", "สภาวะแวดล้อม (Environmental Conditions)"], ["calibration_method", "วิธีสอบเทียบ (Method)"],
  ["calibration_standard", "มาตรฐานอ้างอิง (Standard)"], ["traceability", "การสอบกลับได้ (Traceability)"], ["remarks", "หมายเหตุ (Remarks)"],
];
