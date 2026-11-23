# แผนพัฒนา: ระบบบริหารเครื่องมือและการสอบเทียบ (Lab Equipment & Calibration)

ครอบคลุมข้อกำหนดหัวข้อ 1–17 ตามลำดับ Phase ที่กำหนด

## ข้อปรับจากเอกสาร
- Backend ใช้ Lovable Cloud (ฐานข้อมูล PostgreSQL, Auth, Private Storage, RLS) — ความสามารถเทียบเท่า Supabase
- เผยแพร่ผ่าน Publish ของ Lovable แทน Vercel
- AI OCR ผ่าน Lovable AI เรียกจากฝั่งเซิร์ฟเวอร์เท่านั้น ใช้เครดิต workspace; หน้า Settings แสดงสถานะการเชื่อมต่อ AI จริง
- ไม่มี Mock Data; ทุก Calibration Profile เริ่มเป็น NOT CONFIGURED จนกว่า Admin กำหนดเกณฑ์ที่ผ่านผู้เชี่ยวชาญ

## Phase 1 (แบ่งเป็น 1A และ 1B ทำทีละขั้น พร้อมสรุปตามข้อ 17 เมื่อจบแต่ละขั้น)

### 1A (รอบนี้): ข้อ 1–6 — Auth, Database/RLS, Layout, Dashboard พื้นฐาน, Equipment Registry + Categories
### 1B (รอบถัดไป): ข้อ 7–10 — Upload, AI Extraction, Review/Confirm, Calibration Record, Audit Trail

1. Authentication (อีเมล/รหัสผ่าน) + Role Management: ตาราง user_roles แยก, ผู้สมัครคนแรกเป็น Admin, ที่เหลือเป็น Viewer, ห้ามแก้ role ตนเอง
2. Database Schema ครบตามหัวข้อ 12 (organization_id, UUID, FK, unique รหัสเครื่องมือต่อหน่วยงาน, created_by/updated_by, index, soft delete) + RLS ทุกตาราง
3. Layout: Sidebar + Top bar, ธีม Navy / Teal / Gold, ภาษาไทย + ศัพท์อังกฤษ, วันที่ไทย (เก็บ ISO)
4. Dashboard: การ์ดสถิติ + กราฟจากข้อมูลจริง, ตัวกรองประเภท/หน่วยงาน/ช่วงเวลา, แสดง "ยังไม่มีข้อมูล" เมื่อว่าง
5. Equipment Registry: เพิ่ม/แก้ไข/ปิดใช้งาน, รหัสอัตโนมัติ, ค้นหา/กรอง, หน้ารายละเอียด + ประวัติ, Export Excel
6. หมวดหมู่/ประเภทเครื่องมือตามหัวข้อ 4 (ข้อมูลตั้งต้น) Admin เพิ่มเองได้
7. Certificate Upload (PDF/JPG/PNG) → Private bucket → AI Extraction + จำแนกประเภท (แสดง Missing/Unclear, ไม่เดาค่า)
8. Admin Review: preview เอกสาร (signed URL) คู่กับฟอร์มแก้ไข, ส่งกลับ/ปฏิเสธ/ยืนยัน, Workflow Status แยกจาก Result
9. Calibration Record: ยืนยันผ่าน DB transaction เก็บ snapshot + ผู้ยืนยัน + เวลา, Revision แทนการแก้ทับ, แยก extracted/corrected/calculated/confirmed data
10. Audit Trail: บันทึกทุก action (ผู้ใช้, record, ค่าเดิม/ใหม่, เหตุผล) ผ่าน trigger ใน DB

## Phase 2
Calibration Profiles (มีเวอร์ชัน), Calculation Engine + Decision Engine แบบ deterministic แยกตามประเภท (ไม่ใช้ AI ตัดสิน), Calibration Schedule, Notifications

## Phase 3
Maintenance (PM/CM), Advanced Dashboard, Reports (PDF/Excel/Print), Excel Import, Multi-Organization

ปิดท้ายทุก Phase ด้วยสรุป: สิ่งที่สร้าง, ตาราง, Backend Functions, Security Policies, ส่วนที่ยังใช้ไม่ได้, สิ่งที่ Admin ต้องตั้งค่า

## Technical details
- TanStack Start + createServerFn (requireSupabaseAuth + ตรวจ has_role admin) สำหรับ AI extraction, re-analysis, confirm
- Confirm/revision เป็น Postgres function (security definer, ตรวจ admin) ทำงานใน transaction เดียว
- Bucket `certificates` private; policy อ่านได้เฉพาะผู้ใช้ในหน่วยงาน, เขียนได้เฉพาะ Admin
- ใน Phase 1 ผลประเมินเป็น NOT EVALUATED จนกว่า Engine (Phase 2) พร้อม
