import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "เข้าสู่ระบบ — LabCal" },
      { name: "description", content: "เข้าสู่ระบบบริหารเครื่องมือและการสอบเทียบ" },
      { property: "og:title", content: "เข้าสู่ระบบ — LabCal" },
      { property: "og:description", content: "เข้าสู่ระบบบริหารเครื่องมือและการสอบเทียบ" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");

  async function signIn(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);
    if (error) return void toast.error("เข้าสู่ระบบไม่สำเร็จ: " + error.message);
    navigate({ to: "/dashboard" });
  }
  async function signUp(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { emailRedirectTo: window.location.origin + "/dashboard", data: { full_name: fullName } },
    });
    setLoading(false);
    if (error) return void toast.error("สมัครไม่สำเร็จ: " + error.message);
    if (data.session) navigate({ to: "/dashboard" });
    else toast.success("กรุณายืนยันอีเมลจากลิงก์ที่ส่งไป แล้วจึงเข้าสู่ระบบ");
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-muted px-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <div className="font-mono text-xs text-secondary">LABCAL</div>
          <CardTitle>ระบบบริหารเครื่องมือและการสอบเทียบ</CardTitle>
          <CardDescription>ผู้ใช้ใหม่จะได้สิทธิ์ Viewer จนกว่า Admin จะปรับสิทธิ์</CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="in">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="in">เข้าสู่ระบบ</TabsTrigger>
              <TabsTrigger value="up">สมัครใช้งาน</TabsTrigger>
            </TabsList>
            <TabsContent value="in">
              <form onSubmit={signIn} className="space-y-4 pt-4">
                <div className="space-y-1.5"><Label>อีเมล</Label><Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
                <div className="space-y-1.5"><Label>รหัสผ่าน</Label><Input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} /></div>
                <Button className="w-full" disabled={loading}>เข้าสู่ระบบ</Button>
              </form>
            </TabsContent>
            <TabsContent value="up">
              <form onSubmit={signUp} className="space-y-4 pt-4">
                <div className="space-y-1.5"><Label>ชื่อ-นามสกุล</Label><Input required value={fullName} onChange={(e) => setFullName(e.target.value)} /></div>
                <div className="space-y-1.5"><Label>อีเมล</Label><Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
                <div className="space-y-1.5"><Label>รหัสผ่าน (อย่างน้อย 8 ตัว)</Label><Input type="password" minLength={8} required value={password} onChange={(e) => setPassword(e.target.value)} /></div>
                <Button className="w-full" disabled={loading}>สมัครใช้งาน</Button>
              </form>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
}
