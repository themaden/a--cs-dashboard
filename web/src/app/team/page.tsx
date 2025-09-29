"use client";
import { useEffect, useState } from "react";
import { api, setAuth } from "@/lib/api";
import { useAuth } from "@/lib/store";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ArrowLeft, UserPlus, Settings, Shield, Crown, User, Trash2, Mail } from "lucide-react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";

type Member = {
  user_id: number;
  email: string;
  role: string;
  created_at: string;
};

type Subscription = {
  plan: string;
  status: string;
  current_period_end?: string;
};

export default function TeamPage() {
  const { token, workspace } = useAuth();
  const router = useRouter();
  const [members, setMembers] = useState<Member[]>([]);
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [loading, setLoading] = useState(true);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState("member");
  const [inviting, setInviting] = useState(false);

  // Redirect if not authenticated
  if (!token || !workspace) {
    if (typeof window !== "undefined") {
      router.push("/login");
    }
    return null;
  }

  const fetchTeamData = async () => {
    setLoading(true);
    try {
      setAuth(token, workspace.id);
      
      // Fetch members
      const membersResponse = await api.get<{ members: Member[] }>("/workspaces/members");
      setMembers(membersResponse.data.members);
      
      // Fetch subscription
      const subResponse = await api.get<Subscription>("/billing/subscription");
      setSubscription(subResponse.data);
      
    } catch (e: any) {
      toast.error(e?.response?.data?.detail || "Veri alınamadı");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTeamData();
  }, [token, workspace]);

  const handleInvite = async () => {
    if (!inviteEmail.trim()) {
      toast.error("E-posta adresi gerekli");
      return;
    }

    setInviting(true);
    try {
      const response = await api.post("/workspaces/invite", {
        email: inviteEmail,
        role: inviteRole
      });
      
      toast.success(`${inviteEmail} başarıyla davet edildi!`);
      setInviteEmail("");
      fetchTeamData(); // Refresh
    } catch (e: any) {
      if (e?.response?.status === 403) {
        toast.error("Yalnızca owner ve admin kullanıcıları davet edebilir");
      } else {
        toast.error(e?.response?.data?.detail || "Davet gönderilemedi");
      }
    } finally {
      setInviting(false);
    }
  };

  const handleRoleChange = async (userId: number, newRole: string) => {
    try {
      await api.post("/workspaces/members/role", {
        user_id: userId,
        role: newRole
      });
      
      toast.success("Rol başarıyla güncellendi");
      fetchTeamData(); // Refresh
    } catch (e: any) {
      if (e?.response?.status === 403) {
        toast.error("Yalnızca owner kullanıcıları rol değiştirebilir");
      } else {
        toast.error(e?.response?.data?.detail || "Rol güncellenemedi");
      }
    }
  };

  const handleUpgradeToPro = async () => {
    try {
      const response = await api.post("/billing/checkout", {
        plan: "PRO"
      });
      
      toast.success("PRO planına yükseltildi! 🎉");
      fetchTeamData(); // Refresh
    } catch (e: any) {
      if (e?.response?.status === 403) {
        toast.error("Yalnızca owner ve admin kullanıcıları plan değiştirebilir");
      } else {
        toast.error(e?.response?.data?.detail || "Plan yükseltme başarısız");
      }
    }
  };

  const getRoleIcon = (role: string) => {
    switch (role) {
      case "owner": return <Crown className="h-4 w-4 text-yellow-600" />;
      case "admin": return <Shield className="h-4 w-4 text-blue-600" />;
      default: return <User className="h-4 w-4 text-gray-600" />;
    }
  };

  const getRoleBadge = (role: string) => {
    const colors = {
      owner: "bg-yellow-100 text-yellow-800",
      admin: "bg-blue-100 text-blue-800", 
      member: "bg-gray-100 text-gray-800"
    };
    const labels = {
      owner: "Owner",
      admin: "Admin",
      member: "Üye"
    };
    return (
      <span className={`px-2 py-1 rounded-full text-xs font-medium ${colors[role as keyof typeof colors] || colors.member}`}>
        {labels[role as keyof typeof labels] || role}
      </span>
    );
  };

  const currentUserRole = members.find(m => m.email === "")?.role || "member"; // You'd need to get current user's email

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center h-16">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => router.back()}
              className="mr-4"
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              Geri
            </Button>
            <div>
              <h1 className="text-xl font-semibold text-gray-900">
                Takım Yönetimi
              </h1>
              <p className="text-sm text-gray-500">{workspace?.name}</p>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="space-y-6">
          {/* Subscription Info */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <Settings className="h-5 w-5 mr-2" />
                Abonelik Durumu
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-lg font-semibold">
                      Plan: {subscription?.plan || "FREE"}
                    </span>
                    <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                      subscription?.plan === "PRO" 
                        ? "bg-green-100 text-green-800" 
                        : "bg-gray-100 text-gray-800"
                    }`}>
                      {subscription?.status || "active"}
                    </span>
                  </div>
                  {subscription?.current_period_end && (
                    <p className="text-sm text-gray-600">
                      Bitiş: {new Date(subscription.current_period_end).toLocaleDateString('tr-TR')}
                    </p>
                  )}
                </div>
                
                {subscription?.plan !== "PRO" && (
                  <Button onClick={handleUpgradeToPro}>
                    PRO'ya Yükselt
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Team Members */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <User className="h-5 w-5 mr-2" />
                Takım Üyeleri ({members.length})
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {/* Invite Form */}
                <div className="p-4 bg-gray-50 rounded-lg">
                  <h4 className="font-medium mb-3">Yeni Üye Davet Et</h4>
                  <div className="flex gap-2">
                    <Input
                      type="email"
                      placeholder="E-posta adresi"
                      value={inviteEmail}
                      onChange={(e) => setInviteEmail(e.target.value)}
                      className="flex-1"
                    />
                    <select
                      value={inviteRole}
                      onChange={(e) => setInviteRole(e.target.value)}
                      className="px-3 py-2 border border-gray-300 rounded-md text-sm"
                    >
                      <option value="member">Üye</option>
                      <option value="admin">Admin</option>
                    </select>
                    <Button 
                      onClick={handleInvite}
                      disabled={inviting}
                    >
                      {inviting ? (
                        <>
                          <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                          Gönderiliyor...
                        </>
                      ) : (
                        <>
                          <UserPlus className="h-4 w-4 mr-2" />
                          Davet Et
                        </>
                      )}
                    </Button>
                  </div>
                </div>

                {/* Members List */}
                {loading ? (
                  <div className="text-center py-8">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
                    <p className="mt-2 text-gray-600">Yükleniyor...</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {members.map((member) => (
                      <div key={member.user_id} className="flex items-center justify-between p-3 bg-white border rounded-lg">
                        <div className="flex items-center space-x-3">
                          {getRoleIcon(member.role)}
                          <div>
                            <div className="flex items-center gap-2">
                              <Mail className="h-4 w-4 text-gray-400" />
                              <span className="font-medium">{member.email}</span>
                              {getRoleBadge(member.role)}
                            </div>
                            <p className="text-sm text-gray-500">
                              Katılım: {new Date(member.created_at).toLocaleDateString('tr-TR')}
                            </p>
                          </div>
                        </div>
                        
                        <div className="flex items-center gap-2">
                          {member.role !== "owner" && (
                            <select
                              value={member.role}
                              onChange={(e) => handleRoleChange(member.user_id, e.target.value)}
                              className="px-2 py-1 border border-gray-300 rounded text-sm"
                            >
                              <option value="member">Üye</option>
                              <option value="admin">Admin</option>
                              <option value="owner">Owner</option>
                            </select>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Empty State */}
                {!loading && members.length === 0 && (
                  <div className="text-center py-8">
                    <User className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                    <h3 className="text-lg font-medium text-gray-900 mb-2">
                      Henüz takım üyesi yok
                    </h3>
                    <p className="text-gray-600">
                      İlk takım üyenizi davet ederek başlayın.
                    </p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Role Permissions Info */}
          <Card>
            <CardHeader>
              <CardTitle>Rol İzinleri</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3 text-sm">
                <div className="flex items-start gap-3">
                  <Crown className="h-4 w-4 text-yellow-600 mt-1" />
                  <div>
                    <span className="font-medium">Owner:</span> Tüm yetkilere sahip, rol atayabilir, abonelik yönetebilir
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <Shield className="h-4 w-4 text-blue-600 mt-1" />
                  <div>
                    <span className="font-medium">Admin:</span> Üye davet edebilir, abonelik yönetebilir, veri analizi yapabilir
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <User className="h-4 w-4 text-gray-600 mt-1" />
                  <div>
                    <span className="font-medium">Üye:</span> Dashboard görüntüleyebilir, temel analiz yapabilir
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
