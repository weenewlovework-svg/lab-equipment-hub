import { createFileRoute, Link } from "@tanstack/react-router";
import { FlaskConical, ShieldCheck, FileSearch, CalendarClock } from "lucide-react";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "LabCal — ระบบบริหารเครื่องมือและการสอบเทียบห้องปฏิบัติการ" },
      { name: "description", content: "ทะเบียนเครื่องมือ ประวัติการสอบเทียบ และการวิเคราะห์ Calibration Certificate สำหรับห้องปฏิบัติการทางการแพทย์" },
      { property: "og:title", content: "LabCal — Laboratory Equipment & Calibration" },
      { property: "og:description", content: "ระบบบริหารเครื่องมือห้องปฏิบัติการและการสอบเทียบที่ตรวจสอบย้อนกลับได้" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Landing,
});

function Landing() {
  const items = [
    { icon: FlaskConical, t: "ทะเบียนเครื่องมือ", d: "Equipment Registry พร้อมรหัสอัตโนมัติ" },
    { icon: FileSearch, t: "อ่าน Certificate ด้วย AI", d: "ตรวจทานโดย Admin ก่อนบันทึกทุกครั้ง" },
    { icon: CalendarClock, t: "ติดตามกำหนดสอบเทียบ", d: "เห็นรายการใกล้ครบและเกินกำหนด" },
    { icon: ShieldCheck, t: "Audit Trail", d: "บันทึกทุกการเปลี่ยนแปลง ตรวจสอบย้อนกลับได้" },
  ];
  return (
    <div className="min-h-screen bg-primary text-primary-foreground">
      <div className="mx-auto flex max-w-5xl flex-col px-6 py-16 md:py-24">
        <div className="flex items-center gap-2 font-mono text-sm text-secondary">
          <span className="h-2 w-2 rounded-full bg-accent" /> LABCAL · MEDICAL LABORATORY
        </div>
        <h1 className="mt-6 max-w-3xl text-4xl font-bold leading-tight md:text-5xl">
          ระบบบริหารเครื่องมือและการสอบเทียบ
          <span className="block text-secondary">Laboratory Equipment & Calibration</span>
        </h1>
        <p className="mt-6 max-w-2xl text-lg text-primary-foreground/75">
          ผลประเมิน PASS / FAIL ตัดสินด้วยเกณฑ์ที่กำหนดไว้ชัดเจนเท่านั้น ไม่ใช่การเดาของ AI
        </p>
        <div className="mt-10">
          <Button asChild size="lg" className="bg-accent text-accent-foreground hover:bg-accent/90">
            <Link to="/auth">เข้าสู่ระบบ</Link>
          </Button>
        </div>
        <div className="mt-16 grid gap-4 sm:grid-cols-2">
          {items.map(({ icon: I, t, d }) => (
            <div key={t} className="rounded-lg border border-primary-foreground/15 bg-primary-foreground/5 p-5">
              <I className="h-5 w-5 text-secondary" />
              <div className="mt-3 font-semibold">{t}</div>
              <div className="text-sm text-primary-foreground/70">{d}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
