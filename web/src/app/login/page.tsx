"use client";
import { useState } from "react";
import { api, setAuth } from "@/lib/api";
import { useAuth } from "@/lib/store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { useRouter } from "next/navigation";

export default function LoginPage() {
  const [email, setEmail] = useState("test@example.com");
  const [password, setPassword] = useState("Test123!");
  const [error, setError] = useState<string>();
  const [loading, setLoading] = useState(false);
  const setAuthStore = useAuth((s) => s.setAuth);
  const router = useRouter();

  async function handleSignup() {
    setLoading(true);
    setError(undefined);
    try {
      const response = await api.post("/auth/signup", {
        email,
        password,
        workspace_name: "Demo Workspace"
      });
      const workspace = response.data.workspaces?.[0];
      if (!workspace) throw new Error("No workspace created");
      
      setAuth(response.data.access_token, workspace.id);
      setAuthStore(response.data.access_token, workspace);
      router.push("/dashboard");
    } catch (e: any) {
      setError(e?.response?.data?.detail || "Signup failed");
    } finally {
      setLoading(false);
    }
  }

  async function handleLogin() {
    setLoading(true);
    setError(undefined);
    try {
      const params = new URLSearchParams();
      params.append("username", email);
      params.append("password", password);
      
      const response = await api.post("/auth/login", params, {
        headers: { "Content-Type": "application/x-www-form-urlencoded" }
      });
      
      const workspace = response.data.workspaces?.[0];
      if (!workspace) throw new Error("No workspace found");
      
      setAuth(response.data.access_token, workspace.id);
      setAuthStore(response.data.access_token, workspace);
      router.push("/dashboard");
    } catch (e: any) {
      setError(e?.response?.data?.detail || "Login failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle className="text-2xl text-center">
            AI CS Dashboard
          </CardTitle>
          <p className="text-center text-muted-foreground">
            Müşteri Destek Analiz Platformu
          </p>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Input
              type="email"
              placeholder="E-posta"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={loading}
            />
            <Input
              type="password"
              placeholder="Şifre"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={loading}
            />
          </div>
          
          {error && (
            <div className="p-3 text-sm text-red-600 bg-red-50 rounded-md">
              {error}
            </div>
          )}
          
          <div className="flex gap-2">
            <Button 
              onClick={handleLogin} 
              disabled={loading}
              className="flex-1"
            >
              {loading ? "Giriş yapılıyor..." : "Giriş Yap"}
            </Button>
            <Button 
              variant="secondary" 
              onClick={handleSignup}
              disabled={loading}
              className="flex-1"
            >
              {loading ? "Kayıt..." : "Kayıt Ol"}
            </Button>
          </div>
          
          <div className="text-xs text-center text-muted-foreground">
            Demo: Kayıt ol butonuna tıklayarak hızlıca test edebilirsiniz
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
