# แผนพัฒนา: ระบบบริหารเครื่องมือและการสอบเทียบ (Lab Equipment & Calibration)

เอกสารที่ส่งมาถูกตัดจบที่หัวข้อ 15 ("ให้พัฒนาเป็นระบบที่ใช้งานได้จริง ไม่ใช...") แผนนี้ครอบคลุมหัวข้อ 1–14

## ข้อปรับจากเอกสาร
- Backend ใช้ Lovable Cloud (ฐานข้อมูล, ล็อกอิน, ที่เก็บไฟล์แบบ private) แทนการตั้ง Supabase เอง — ความสามารถเทียบเท่า
- เผยแพร่ผ่านปุ่ม Publish ของ Lovable แทน Vercel
- AI อ่านเอกสารผ่าน Lovable AI (เรียกจากฝั่งเซิร์ฟเวอร์เท่านั้น ไม่มี API key ในหน้าเว็บ) ใช้เครดิต workspace
- ไม่ใส่ข้อมูลจำลอง; เกณฑ์ยอมรับทุกประเภทเริ่มที่ NOT CONFIGURED จนกว่า Admin จะกำหนด

## ระยะที่ 1 (รอบนี้) — แกนระบบที่ใช้งานได้จริง
1. ล็อกอินอีเมล/รหัสผ่าน, บทบาท Admin / Viewer (ตารางแยก, ผู้สมัครคนแรกเป็น Admin, ที่เหลือเป็น Viewer)
2. ฐานข้อมูลทั้งหมดตามหัวข้อ 12 พร้อม organization_id, RLS, audit_logs, soft delete
3. Layout: Sidebar + Top bar, ธีม Navy / Teal / Gold, ภาษาไทย + ศัพท์อังกฤษ, วันที่แบบไทย
4. Dashboard: การ์ดสถิติและกราฟจากข้อมูลจริง (แสดง "ยังไม่มีข้อมูล" เมื่อว่าง) + ตัวกรอง
5. ทะเบียนเครื่องมือ: เพิ่ม/แก้ไข/ปิดใช้งาน, รหัสอัตโนมัติไม่ซ้ำ, ค้นหา/กรอง, หน้ารายละเอียด, Export Excel
6. หมวดหมู่/ประเภทเครื่องมือ (ข้อมูลตั้งต้นตามหัวข้อ 4) Admin เพิ่มเองได้
7. AI Certificate Analysis: อัปโหลด PDF/JPG/PNG → AI ดึงข้อมูล + จำแนกประเภท → ฟอร์มตรวจแก้คู่กับ preview เอกสาร (signed URL)
8. Calculation Engine แบบ deterministic ต่อประเภท + Calibration Profiles มีเวอร์ชัน; ไม่มีเกณฑ์ = INDETERMINATE/NOT CONFIGURED
9. Review & Confirm: แก้ข้อมูลแล้วคำนวณใหม่, ยืนยันบันทึก snapshot, revision แทนการแก้ทับ, workflow status แยกจากผล
10. ประวัติและกำหนดการสอบเทียบ, คำนวณวันครบกำหนดจาก interval

## ระยะที่ 2
- Maintenance (PM/CM), การแจ้งเตือน, รายงาน PDF/Excel/Print, User Management, System Settings, Import

## Technical details
- TanStack Start + createServerFn (requireSupabaseAuth) สำหรับ AI extraction และการยืนยันผล (RPC transaction ใน Postgres)
- Storage bucket `certificates` แบบ private, เปิดไฟล์ด้วย signed URL
- Engine version และ criteria snapshot เก็บเป็น jsonb ใน calibration_records
- แยก extracted_data / corrected_data / calculated_data / confirmed_data เป็นคอลัมน์ jsonb
