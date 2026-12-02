# Lab Equipment Hub

# MASTER PROMPT: Laboratory Equipment & Calibration Management System

## 1. Project Overview

สร้าง Web Application ชื่อ

**Laboratory Equipment & Calibration Management System**

ระบบบริหารจัดการเครื่องมือห้องปฏิบัติการทางการแพทย์ และระบบวิเคราะห์ผลการสอบเทียบเครื่องมือโดยใช้ AI (AI-Powered Calibration Certificate Interpretation)

วัตถุประสงค์หลัก:
1. จัดทำทะเบียนเครื่องมือห้องปฏิบัติการ
2. จัดเก็บประวัติการสอบเทียบเครื่องมือ
3. อัปโหลด Calibration Certificate ในรูปแบบ PDF และ Image
4. ใช้ AI OCR อ่านและดึงข้อมูลจาก Calibration Certificate โดยอัตโนมัติ
5. วิเคราะห์และคำนวณผลการสอบเทียบตามหลักวิชาการ
6. แสดงผล PASS / FAIL / INDETERMINATE / NOT EVALUATED
7. ให้ Admin ตรวจสอบและยืนยันผลก่อนบันทึกเป็นข้อมูลอย่างเป็นทางการ
8. ติดตามกำหนดการสอบเทียบและบำรุงรักษา
9. แสดงข้อมูลผ่าน Dashboard และสร้างรายงานได้

ออกแบบให้เป็นระบบที่สามารถนำไปใช้งานจริงในห้องปฏิบัติการทางการแพทย์ และสามารถขยายไปยังโรงพยาบาลหรือหน่วยงานอื่นในอนาคตได้

## 2. Technology Stack

ใช้เทคโนโลยีดังต่อไปนี้

- Frontend: React + TypeScript
- UI Framework: Tailwind CSS + shadcn/ui
- Backend: Supabase
- Database: Supabase PostgreSQL
- Authentication: Supabase Auth
- File Storage: Supabase Storage
- AI/OCR: ใช้ AI API ที่รองรับการอ่านเอกสาร PDF และ Image
- Deployment: Vercel

ข้อกำหนด:
- ใช้ Supabase เป็น Backend หลัก
- ห้ามเก็บ API Key หรือ Secret ใน Frontend
- การเรียก AI API ต้องผ่าน Secure Server-side Function หรือ Edge Function
- ใช้ Row Level Security (RLS) กับข้อมูลทุกตารางที่มีข้อมูลสำคัญ
- ไฟล์ Calibration Certificate ต้องจัดเก็บใน Private Storage Bucket
- ห้ามเปิดเผย URL ของไฟล์ส่วนตัวแบบ Public
- ออกแบบ Database ให้รองรับ organization_id เพื่อขยายเป็น Multi-Organization ในอนาคต

ก่อนเริ่มพัฒนา ให้ตรวจสอบโครงสร้างและความสามารถของโปรเจกต์ หากยังไม่มี Supabase Connection ให้เตรียมระบบและแจ้งขั้นตอนการเชื่อมต่อ โดยห้ามสร้างข้อมูลจำลองแล้วแสดงเสมือนเป็นข้อมูลจริง

## 3. User Roles & Permissions

กำหนดผู้ใช้งาน 2 บทบาทหลัก

### Admin
สามารถ:
- จัดการทะเบียนเครื่องมือ
- เพิ่ม แก้ไข และปิดใช้งานข้อมูลเครื่องมือ
- Upload Calibration Certificate
- สั่งให้ AI อ่านและวิเคราะห์เอกสาร
- ตรวจสอบและแก้ไขข้อมูลที่ AI อ่านผิด
- สั่งคำนวณและวิเคราะห์ใหม่
- ยืนยันและบันทึกผลสอบเทียบ
- จัดการข้อมูล Maintenance
- ดู Dashboard และรายงาน
- จัดการผู้ใช้งานและตั้งค่าระบบ

### Viewer
สามารถ:
- ดูทะเบียนเครื่องมือ
- ดูประวัติการสอบเทียบ
- ดูผลสอบเทียบที่ได้รับการยืนยันแล้ว
- ดู Dashboard และรายงาน

Viewer ห้ามเพิ่ม แก้ไข ลบ หรือยืนยันข้อมูล

กำหนดสิทธิ์จริงที่ Backend และ Database ไม่ใช่เพียงซ่อนปุ่มใน Frontend

## 4. Equipment Categories

สร้างหมวดหมู่เครื่องมือดังต่อไปนี้

1. Volume Measuring Instruments
   - Micropipette
   - Volumetric Pipette
   - Dispenser
   - Burette

2. Temperature Measuring Instruments
   - Digital Thermometer
   - Liquid-in-glass Thermometer
   - Temperature Data Logger
   - Temperature Probe
   - Temperature Controller

3. Speed & Centrifugal Instruments
   - Centrifuge
   - RPM Meter / Tachometer

4. Mass Measuring Instruments
   - Analytical Balance
   - Precision Balance
   - Digital Balance

5. Laboratory Analytical Instruments
   - Clinical Chemistry Analyzer
   - Hematology Analyzer
   - Electrolyte Analyzer
   - Immunology Analyzer
   - Coagulation Analyzer

6. Time Measuring Instruments
   - Digital Stopwatch
   - Digital Timer
   - Laboratory Timer

7. Other Laboratory Equipment
   - Autoclave
   - Laboratory Refrigerator / Freezer
   - Biosafety Cabinet
   - Incubator
   - Other Equipment

ระบบต้องสามารถเพิ่มประเภทเครื่องมือใหม่ได้โดย Admin ไม่ต้องแก้ไข Source Code

## 5. Main Modules

### Module 1: Dashboard

ออกแบบ Dashboard สำหรับผู้บริหารและผู้ปฏิบัติงาน โดยแสดงข้อมูล:

- จำนวนเครื่องมือทั้งหมด
- จำนวนเครื่องมือที่ใช้งาน
- จำนวนเครื่องมือที่รอสอบเทียบ
- จำนวนเครื่องมือที่สอบเทียบแล้ว
- จำนวนเครื่องมือที่ผลสอบเทียบ PASS
- จำนวนเครื่องมือที่ผลสอบเทียบ FAIL
- จำนวนเครื่องมือที่รอตรวจสอบผล
- จำนวนเครื่องมือที่สอบเทียบใกล้ครบกำหนด
- จำนวนเครื่องมือที่เกินกำหนดสอบเทียบ
- จำนวนเครื่องมือที่อยู่ระหว่างซ่อมบำรุง

แสดงกราฟ:
- จำนวนเครื่องมือแยกตามประเภท
- สถานะการสอบเทียบ
- ผลสอบเทียบ PASS / FAIL
- ประวัติการสอบเทียบรายเดือน
- กำหนดการสอบเทียบในอนาคต

Dashboard ต้องดึงข้อมูลจริงจาก Supabase และสามารถ Filter ตามประเภทเครื่องมือ หน่วยงาน และช่วงเวลาได้

ห้ามแสดงตัวเลขหรือกราฟจำลองเมื่อไม่มีข้อมูลจริง

### Module 2: Equipment Registry

สร้างระบบทะเบียนเครื่องมือ โดยมีข้อมูล:

- Equipment ID
- Equipment Name
- Category
- Equipment Type
- Brand
- Model
- Serial Number
- Asset Number
- Measurement Range
- Resolution
- Unit
- Location
- Department
- Responsible Person
- Date of Purchase
- Date of Installation
- Calibration Interval
- Last Calibration Date
- Next Calibration Due Date
- Equipment Status
- Remarks

ฟังก์ชัน:
- เพิ่มเครื่องมือ
- แก้ไขข้อมูล
- ค้นหาเครื่องมือ
- Filter ตามประเภทและสถานะ
- ดูรายละเอียดเครื่องมือ
- ดูประวัติการสอบเทียบ
- ดูประวัติการซ่อมบำรุง
- Export ข้อมูล Excel

Equipment ID ต้องไม่ซ้ำกัน และรองรับการสร้างรหัสอัตโนมัติ

### Module 3: AI Calibration Certificate Upload & Interpretation

เป็นฟังก์ชันสำคัญที่สุดของระบบ

สร้างหน้า Upload Calibration Certificate ที่รองรับ:

- PDF
- JPG
- JPEG
- PNG

ขั้นตอนการทำงาน:

1. Admin เลือกเครื่องมือที่ต้องการสอบเทียบ หรือเลือกให้ AI ช่วยจำแนกประเภท
2. Admin Upload Calibration Certificate
3. ระบบส่งเอกสารไปยัง AI OCR Service ผ่าน Secure Backend
4. AI อ่านและดึงข้อมูลจากเอกสาร
5. AI วิเคราะห์โครงสร้างเอกสารและจำแนกประเภทเครื่องมือ
6. ระบบแสดงข้อมูลที่อ่านได้ในรูปแบบ Form
7. Admin ตรวจสอบข้อมูลและแก้ไขข้อมูลที่อ่านผิด
8. ระบบนำข้อมูลที่ตรวจสอบแล้วเข้าสู่ Calculation Engine
9. ระบบแสดงผลการประเมิน
10. Admin ตรวจสอบและยืนยันผล
11. บันทึกเป็น Final Calibration Record

AI ต้องรองรับ Calibration Certificate จากหลายบริษัทและหลายรูปแบบเอกสาร ไม่จำกัดเฉพาะ Template เดียว

### 3.1 ข้อมูลที่ AI ต้อง Extract

A. Certificate Information
- Certificate Number
- Calibration Date
- Calibration Provider
- Calibration Location
- Report Date
- Equipment Name
- Brand
- Model
- Serial Number
- Environmental Conditions (ถ้ามี)

B. Calibration Measurement Data
- Parameter
- Nominal Value
- Reference Value
- Measured Value
- Indication Value
- Error
- Correction
- Measurement Uncertainty
- Coverage Factor (k)
- Unit
- Acceptance Criteria / Tolerance
- Reported Result

C. Other Information
- Calibration Method
- Calibration Standard
- Traceability Information
- Remarks

AI ต้อง:
- แสดงข้อมูลต้นฉบับที่อ่านได้
- แสดงค่าที่ Extract ได้
- แสดง Confidence หรือสถานะความมั่นใจของการอ่าน หาก AI Provider รองรับ
- ระบุข้อมูลที่อ่านไม่ได้หรือไม่ชัดเจน
- แยกค่าที่อ่านจากเอกสารออกจากค่าที่ระบบคำนวณใหม่
- ไม่เติมข้อมูลที่ไม่มีในเอกสาร
- ไม่เดาค่าตัวเลข หน่วย หรือ Acceptance Criteria
- หากอ่านไม่ได้ ให้แสดงเป็น Missing / Unclear เพื่อให้ Admin ตรวจสอบ

ควรมี Document Preview แสดง PDF หรือ Image ควบคู่กับข้อมูลที่ AI Extract ได้ เพื่อให้ Admin ตรวจสอบเอกสารต้นฉบับได้สะดวก

### 3.2 Automatic Equipment Classification

ให้ AI วิเคราะห์ประเภทเครื่องมือจาก:
- Equipment Name
- Brand / Model
- Certificate Description
- Measurement Parameters
- Calibration Method

ระบบต้องแสดงประเภทเครื่องมือที่ AI จำแนกได้ พร้อมให้ Admin ยืนยันหรือเปลี่ยนประเภทก่อนวิเคราะห์

หากจำแนกไม่ได้ ให้ Admin เลือกประเภทเอง

ห้ามเริ่มคำนวณด้วย Calibration Profile ที่ไม่ตรงกับเครื่องมือ

## 6. Calibration Calculation Engine

ออกแบบ Calculation Engine ให้แยกตามประเภทเครื่องมือ

ข้อสำคัญ:
- ห้ามใช้สูตรคำนวณเดียวกับเครื่องมือทุกประเภท
- ห้ามใช้ LLM เป็นตัวคำนวณหรือตัดสิน PASS / FAIL โดยตรง
- ใช้ Deterministic Calculation Engine สำหรับการคำนวณตัวเลข
- AI ทำหน้าที่อ่านข้อมูล ตรวจสอบความสมบูรณ์ และอธิบายผลจาก Calculation Engine
- ทุกสูตรและ Acceptance Criteria ต้องกำหนดอย่างชัดเจน
- ต้องสามารถจัดเก็บ Calculation Engine Version และ Criteria Version

รองรับผลการประเมิน 4 สถานะ:

1. PASS
2. FAIL
3. INDETERMINATE
4. NOT EVALUATED

ความหมาย:
- PASS: ผ่านเกณฑ์ที่กำหนดภายใต้ Decision Rule ที่ใช้
- FAIL: ไม่ผ่านเกณฑ์ที่กำหนด
- INDETERMINATE: ข้อมูลหรือเงื่อนไขไม่เพียงพอที่จะตัดสิน
- NOT EVALUATED: ยังไม่ได้ทำการประเมิน

หากข้อมูลไม่ครบ หน่วยไม่ชัดเจน เกณฑ์ไม่ครบ หรือไม่พบ Calibration Profile ที่เหมาะสม ต้องไม่สรุป PASS

### 6.1 Calibration Profiles

สร้างระบบ Calibration Profile เพื่อกำหนด:

- Equipment Category
- Equipment Type
- Parameter
- Calculation Formula
- Acceptance Criteria
- Unit
- Decision Rule
- Measurement Uncertainty Requirements
- Calculation Version
- Effective Date
- Profile Status

Admin สามารถจัดการ Calibration Profile ได้

แต่ต้องมีการควบคุม Version และเก็บ Snapshot ของเกณฑ์ที่ใช้ในแต่ละ Calibration Record

ห้ามให้ AI สร้างหรือเปลี่ยน Acceptance Criteria เอง

### 6.2 Initial Calculation Profiles

เตรียมโครงสร้างรองรับการพัฒนา Calculation Profile สำหรับ:

- Micropipette
- Thermometer
- Centrifuge
- Stopwatch
- Balance
- Laboratory Analytical Instruments
- Other Laboratory Equipment

สำหรับเครื่องมือแต่ละชนิด ให้สร้าง Calculation Profile แยกกัน

ในระยะแรก หากยังไม่มีสูตรหรือเกณฑ์ที่ผ่านการตรวจสอบจากผู้เชี่ยวชาญ ให้แสดงสถานะ NOT CONFIGURED และไม่อนุญาตให้ระบบตัดสิน PASS / FAIL

ห้ามสร้างเกณฑ์ยอมรับหรือค่าความคลาดเคลื่อนขึ้นเองเพื่อให้ระบบทำงานได้

### 6.3 Calculation Result Display

เมื่อระบบวิเคราะห์เสร็จ ให้แสดง:

- ข้อมูลที่อ่านจาก Certificate
- ค่าที่ระบบนำมาคำนวณ
- สูตรคำนวณ
- ผลการคำนวณแต่ละจุด
- Acceptance Criteria
- Decision Rule
- Measurement Uncertainty (ถ้ามี)
- ผลประเมินแต่ละ Parameter
- Overall Result
- คำอธิบายเหตุผลประกอบผลประเมิน

หากเครื่องมือมีหลาย Measurement Points ต้องแสดงผลทุกจุดอย่างชัดเจน

Overall Result ต้องใช้ Decision Rule ของ Calibration Profile ที่กำหนดไว้ ไม่ใช้การสรุปผลด้วย LLM

## 7. Admin Review & Confirmation

หลังจาก AI วิเคราะห์เสร็จ ให้เข้าสู่สถานะ Pending Review

สร้างหน้า Review Interface ให้ Admin สามารถ:

- เปิดดู Certificate ต้นฉบับ
- ตรวจสอบข้อมูลที่ AI อ่าน
- แก้ไขข้อมูลต้นทางที่อ่านผิด
- ดูสูตรและผลคำนวณ
- ดู Acceptance Criteria
- ดูเหตุผลของผลประเมิน
- สั่ง Re-analysis เมื่อแก้ไขข้อมูล
- ยืนยันผลและบันทึก
- ยกเลิกหรือส่งกลับไปแก้ไข

หลักการ:
1. Admin สามารถแก้ไขข้อมูลต้นทางได้
2. เมื่อแก้ไขข้อมูล ต้องคำนวณใหม่ทุกครั้ง
3. Admin ไม่สามารถแก้ PASS / FAIL โดยตรง
4. หากไม่เห็นด้วยกับผล ต้องตรวจสอบข้อมูลและสั่งให้ระบบคำนวณใหม่
5. ต้องมีการบันทึกประวัติการดำเนินการทุกครั้ง
6. ห้ามบันทึกเป็น Final Calibration Record ก่อน Admin ยืนยัน

เมื่อ Admin ยืนยันแล้ว ให้จัดเก็บ:
- ผู้ยืนยัน
- วันและเวลาที่ยืนยัน
- ข้อมูลต้นทางฉบับที่ยืนยัน
- ผลการคำนวณ
- Acceptance Criteria Snapshot
- Decision Rule Snapshot
- Calculation Engine Version
- AI Model / Prompt Version (ถ้ามี)
- Certificate File Reference

ห้ามแก้ไขทับข้อมูลที่ยืนยันแล้ว หากต้องแก้ไขให้สร้าง Revision ใหม่ พร้อมเชื่อมโยงกับรายการเดิม

## 8. Calibration Workflow Status

แยก Workflow Status ออกจาก Calibration Result

Workflow Status:
- Draft
- Uploaded
- Processing
- Extraction Completed
- Extraction Failed
- Pending Review
- Revision Required
- Re-analysis
- Confirmed
- Rejected
- Superseded

Calibration Result:
- PASS
- FAIL
- INDETERMINATE
- NOT EVALUATED

ห้ามนำสองสถานะนี้มาปะปนกัน

## 9. Calibration History & Schedule

สร้างระบบติดตามประวัติการสอบเทียบ

ข้อมูล:
- Equipment
- Calibration Date
- Certificate Number
- Calibration Provider
- Calibration Result
- Next Due Date
- Certificate Attachment
- Confirmed By
- Confirmation Date

คำนวณ Next Calibration Due Date จาก Calibration Interval ที่กำหนดไว้

สร้างระบบแจ้งเตือน:
- ใกล้ครบกำหนดสอบเทียบ
- ถึงกำหนดสอบเทียบ
- เกินกำหนดสอบเทียบ
- ผลสอบเทียบ FAIL
- ผลสอบเทียบ INDETERMINATE
- รอ Admin ตรวจสอบ

สามารถกำหนดช่วงเวลาแจ้งเตือนล่วงหน้าได้

## 10. Maintenance Management

สร้างระบบบันทึกการบำรุงรักษาเครื่องมือ

รองรับ:
- Preventive Maintenance (PM)
- Corrective Maintenance (CM)
- Repair History
- Maintenance Date
- Maintenance Provider
- Maintenance Description
- Cost
- Next Maintenance Date
- Maintenance Status
- Attachment

สามารถดูประวัติการซ่อมบำรุงแยกตามเครื่องมือได้

## 11. Reports & Export

สร้างรายงาน:
- Equipment Registry Report
- Calibration History Report
- Calibration Due Report
- Overdue Calibration Report
- PASS / FAIL Summary
- Maintenance Report
- Equipment Status Report

รองรับ:
- PDF Export
- Excel Export
- Print Report

รายงานต้องดึงข้อมูลจริงจาก Database

## 12. Database Design

ออกแบบ Supabase PostgreSQL โดยแยกตารางอย่างเป็นระบบ

Master Data:
- organizations
- profiles
- equipment_categories
- equipment_types
- equipment
- calibration_profiles
- acceptance_criteria

Calibration:
- calibration_records
- calibration_measurements
- calibration_attachments
- calibration_interpretations
- calibration_reviews
- calibration_revisions

Maintenance:
- maintenance_records
- maintenance_schedules

System:
- notifications
- audit_logs
- system_settings

Import:
- import_batches
- import_rows

ข้อกำหนด Database:
- ทุกตารางที่เกี่ยวข้องกับหน่วยงานต้องมี organization_id
- ใช้ UUID เป็น Primary Key
- กำหนด Foreign Key อย่างถูกต้อง
- กำหนด Unique Constraint สำหรับรหัสเครื่องมือที่ไม่ซ้ำภายในหน่วยงาน
- มี created_at และ updated_at ตามความเหมาะสม
- เก็บ created_by และ updated_by
- มี Index สำหรับการค้นหาและ Filter
- ใช้ Soft Delete สำหรับข้อมูลที่ไม่ควรถูกลบถาวร
- ใช้ Database Transaction สำหรับการยืนยันผล
- ห้ามเก็บข้อมูลสำคัญเฉพาะใน Frontend

### Important Data Integrity

แยกข้อมูลดังต่อไปนี้ออกจากกัน:
1. Original Extracted Data
2. Admin Corrected Data
3. System Calculated Data
4. Final Confirmed Data

ต้องสามารถตรวจสอบย้อนกลับได้ว่าข้อมูลแต่ละชุดมาจากแหล่งใดและผ่านการแก้ไขอย่างไร

## 13. Audit Trail & Security

สร้าง Audit Trail สำหรับ:
- Login / Logout (ตามความเหมาะสม)
- Create Equipment
- Update Equipment
- Upload Certificate
- AI Extraction
- Data Correction
- Re-analysis
- Calibration Confirmation
- Revision
- Maintenance Record
- User Management

บันทึก:
- User ID
- Action
- Record ID
- Timestamp
- Previous Value
- New Value
- Reason / Comment

Security:
- ใช้ Supabase Auth
- ใช้ RLS
- Admin เท่านั้นที่เพิ่ม แก้ไข และยืนยันผลได้
- Viewer อ่านได้เฉพาะข้อมูลที่มีสิทธิ์
- Private Storage
- Signed URL สำหรับเปิดไฟล์
- ป้องกัน Unauthorized Access
- ตรวจสอบสิทธิ์ใน Backend ทุกครั้ง
- ห้ามให้ผู้ใช้แก้ไข Role ของตนเอง
- ห้ามใช้ API Key หรือ Service Role Key ใน Frontend

## 14. UI/UX Design

ออกแบบหน้าตาแบบ Professional Laboratory Management System

แนวทาง:
- Modern
- Clean
- Professional
- Minimal
- Easy to use
- Responsive

Color Theme:
- Primary: Navy Blue
- Secondary: Electric Teal
- Accent: Gold
- Background: White / Light Gray
- PASS: Green
- FAIL: Red
- INDETERMINATE: Amber
- NOT EVALUATED: Gray

Layout:
- Sidebar Navigation ด้านซ้าย
- Top Navigation Bar
- Dashboard Cards
- Data Tables
- Search & Filter
- Detail View
- Modal / Dialog สำหรับยืนยันการดำเนินการ

ภาษา:
- ใช้ภาษาไทยเป็นภาษาหลัก
- แสดงศัพท์ภาษาอังกฤษมาตรฐานควบคู่ในจุดที่จำเป็น
- ใช้วันที่แบบไทยในการแสดงผลได้ แต่เก็บวันที่ใน Database เป็น ISO Date
- แสดงหน่วยวัดอย่างถูกต้อง

หน้าหลัก:
1. Dashboard
2. Equipment Registry
3. Calibration Management
4. AI Certificate Analysis
5. Calibration History
6. Calibration Schedule
7. Maintenance Management
8. Reports
9. User Management
10. System Settings

## 15. Development Requirements

ให้พัฒนาเป็นระบบที่ใช้งานได้จริง ไม่ใช

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/be3d241e-6f7b-4e02-b574-badfb832bffc).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
