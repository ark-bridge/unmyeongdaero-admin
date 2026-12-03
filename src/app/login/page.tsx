import { useState } from "react";
import { Lock, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { adminUrl, SUCCESS_CODE } from "@/utils/api";
import { navigate, setAuthed } from "@/lib/nav";
import { toast } from "sonner";

/** 로그인 - POST /auth/login {loginId, password} → httpOnly 쿠키 adminAccessToken */
export default function AdminLogin() {
  const [loginId, setLoginId] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch(adminUrl("/auth/login"), {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ loginId: loginId.trim(), password }),
      });
      const result = await res.json().catch(() => null);
      if (!result) throw new Error("관리자 서버에 닿지 못했어요. 서버가 켜져 있는지 확인해 주세요.");
      if (!res.ok || result.code !== SUCCESS_CODE) throw new Error(result.message || "아이디 또는 비밀번호를 확인해 주세요.");
      const admin = result.data?.admin ?? {};
      setAuthed(admin.name ?? result.data?.adminName ?? "", admin.role ?? result.data?.role ?? "ROLE_ADMIN");
      toast.success("로그인했어요");
      navigate("/app/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "로그인하지 못했어요.");
      setPassword("");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <img src="/logo-mark.png" alt="" className="mx-auto mb-4 h-16 w-16 rounded-2xl border bg-white object-contain" />
          <h1 className="text-xl font-bold tracking-tight">운명대로 관리자</h1>
          <p className="mt-1 text-[13px] text-muted-foreground">관리자 전용 페이지예요. 로그인해 주세요.</p>
        </div>
        <div className="rounded-2xl border bg-card p-7 shadow-sm">
          <form onSubmit={handleLogin} className="space-y-5">
            <div>
              <label htmlFor="loginId" className="mb-1.5 block text-[12.5px] font-medium text-muted-foreground">관리자 아이디</label>
              <div className="relative">
                <User className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input id="loginId" type="text" autoComplete="username" value={loginId} onChange={(e) => setLoginId(e.target.value)} placeholder="아이디" required className="h-11 pl-9" />
              </div>
            </div>
            <div>
              <label htmlFor="password" className="mb-1.5 block text-[12.5px] font-medium text-muted-foreground">비밀번호</label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input id="password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="비밀번호" required className="h-11 pl-9" />
              </div>
              {error && <p className="mt-2 text-[12.5px] text-destructive">{error}</p>}
            </div>
            <Button type="submit" disabled={loading} className="h-11 w-full text-[14px] font-semibold">{loading ? "로그인 중…" : "로그인"}</Button>
          </form>
        </div>
        <p className="mt-6 text-center text-[12px] text-muted-foreground">관리자 계정으로만 들어올 수 있어요.</p>
      </div>
    </div>
  );
}
