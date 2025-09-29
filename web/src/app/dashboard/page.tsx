"use client";
import { useEffect, useState } from "react";
import { api, setAuth } from "@/lib/api";
import { useAuth } from "@/lib/store";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid } from "recharts";
import { LogOut, RefreshCw, TrendingUp, MessageSquare, AlertTriangle, Upload, List, Download, Users } from "lucide-react";
import { useRouter } from "next/navigation";

type OverviewData = {
  total_tickets: number;
  sentiment_counts: Record<string, number>;
  top_topics: { topic: string; count: number }[];
  sample_issues: string[];
};

const COLORS = {
  positive: "#22c55e",
  neutral: "#64748b", 
  negative: "#ef4444"
};

export default function DashboardPage() {
  const { token, workspace } = useAuth();
  const [data, setData] = useState<OverviewData>();
  const [error, setError] = useState<string>();
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  const fetchData = async () => {
    if (!token || !workspace) return;
    
    setLoading(true);
    try {
      setAuth(token, workspace.id);
      const response = await api.get<OverviewData>("/analytics/overview");
      setData(response.data);
      setError(undefined);
    } catch (e: any) {
      setError(e?.response?.data?.detail || "Veri alınamadı");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [token, workspace]);

  const handleSummary = async () => {
    try {
      const response = await api.get("/analytics/summary");
      alert(response.data.summary);
    } catch (e: any) {
      alert(e?.response?.data?.detail || "Özet alınamadı");
    }
  };

  const handleLogout = () => {
    useAuth.getState().clear();
    window.location.href = "/login";
  };

  const handleExportCSV = async () => {
    try {
      const response = await api.get("/export/csv", {
        responseType: 'blob'
      });
      
      const blob = new Blob([response.data], { type: 'text/csv' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `tickets_${new Date().toISOString().split('T')[0]}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (e: any) {
      alert(e?.response?.data?.detail || "CSV export failed");
    }
  };

  const handleExportPDF = async () => {
    try {
      const response = await api.get("/export/pdf", {
        responseType: 'blob'
      });
      
      const blob = new Blob([response.data], { type: 'application/pdf' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `ticket_raporu_${new Date().toISOString().split('T')[0]}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (e: any) {
      alert(e?.response?.data?.detail || "PDF export failed");
    }
  };

  // Redirect if not authenticated
  if (!token || !workspace) {
    if (typeof window !== "undefined") {
      window.location.href = "/login";
    }
    return null;
  }

  const sentimentData = Object.entries(data?.sentiment_counts || {}).map(([name, value]) => ({
    name: name === "positive" ? "Pozitif" : name === "negative" ? "Negatif" : "Nötr",
    value,
    color: COLORS[name as keyof typeof COLORS] || "#64748b"
  }));

  const topicData = (data?.top_topics || []).map((topic) => ({
    name: topic.topic,
    count: topic.count
  }));

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div>
              <h1 className="text-xl font-semibold text-gray-900">
                AI CS Dashboard
              </h1>
              <p className="text-sm text-gray-500">{workspace?.name}</p>
            </div>
            <div className="flex items-center gap-2">
              <Button 
                variant="outline" 
                size="sm" 
                onClick={() => router.push('/tickets')}
              >
                <List className="h-4 w-4" />
                Ticket Listesi
              </Button>
              <Button 
                variant="outline" 
                size="sm" 
                onClick={() => router.push('/import')}
              >
                <Upload className="h-4 w-4" />
                İçe Aktar
              </Button>
              <Button 
                variant="outline" 
                size="sm" 
                onClick={() => router.push('/team')}
              >
                <Users className="h-4 w-4" />
                Takım
              </Button>
              <Button 
                variant="outline" 
                size="sm" 
                onClick={fetchData}
                disabled={loading}
              >
                <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
                Yenile
              </Button>
              <Button variant="outline" size="sm" onClick={handleSummary}>
                <TrendingUp className="h-4 w-4" />
                Özet
              </Button>
              <div className="flex items-center border border-gray-200 rounded-md">
                <Button variant="ghost" size="sm" onClick={handleExportCSV}>
                  <Download className="h-4 w-4" />
                  CSV
                </Button>
                <div className="w-px h-4 bg-gray-200"></div>
                <Button variant="ghost" size="sm" onClick={handleExportPDF}>
                  <Download className="h-4 w-4" />
                  PDF
                </Button>
              </div>
              <Button variant="outline" size="sm" onClick={handleLogout}>
                <LogOut className="h-4 w-4" />
                Çıkış
              </Button>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-md">
            <div className="flex">
              <AlertTriangle className="h-5 w-5 text-red-400" />
              <p className="ml-2 text-sm text-red-700">{error}</p>
            </div>
          </div>
        )}

        {/* KPI Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center">
                <MessageSquare className="h-8 w-8 text-blue-600" />
                <div className="ml-4">
                  <p className="text-sm font-medium text-gray-500">Toplam Ticket</p>
                  <p className="text-2xl font-bold text-gray-900">
                    {data?.total_tickets ?? "-"}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <div className="flex items-center">
                <div className="h-8 w-8 bg-green-100 rounded-full flex items-center justify-center">
                  <div className="h-4 w-4 bg-green-600 rounded-full"></div>
                </div>
                <div className="ml-4">
                  <p className="text-sm font-medium text-gray-500">Pozitif</p>
                  <p className="text-2xl font-bold text-green-600">
                    {data?.sentiment_counts?.positive ?? 0}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <div className="flex items-center">
                <div className="h-8 w-8 bg-red-100 rounded-full flex items-center justify-center">
                  <div className="h-4 w-4 bg-red-600 rounded-full"></div>
                </div>
                <div className="ml-4">
                  <p className="text-sm font-medium text-gray-500">Negatif</p>
                  <p className="text-2xl font-bold text-red-600">
                    {data?.sentiment_counts?.negative ?? 0}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <div className="flex items-center">
                <div className="h-8 w-8 bg-gray-100 rounded-full flex items-center justify-center">
                  <div className="h-4 w-4 bg-gray-600 rounded-full"></div>
                </div>
                <div className="ml-4">
                  <p className="text-sm font-medium text-gray-500">Nötr</p>
                  <p className="text-2xl font-bold text-gray-600">
                    {data?.sentiment_counts?.neutral ?? 0}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Sentiment Chart */}
          <Card>
            <CardHeader>
              <CardTitle>Duygu Dağılımı</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={sentimentData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      outerRadius={80}
                      label
                    >
                      {sentimentData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          {/* Topics Chart */}
          <Card>
            <CardHeader>
              <CardTitle>En Çok Konuşulan Konular</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={topicData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="name" />
                    <YAxis />
                    <Tooltip />
                    <Bar dataKey="count" fill="#3b82f6" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Sample Issues */}
        <Card className="mt-8">
          <CardHeader>
            <CardTitle>Örnek Sorun Bildirimleri</CardTitle>
          </CardHeader>
          <CardContent>
            {data?.sample_issues?.length ? (
              <ul className="space-y-3">
                {data.sample_issues.map((issue, index) => (
                  <li key={index} className="p-3 bg-gray-50 rounded-md text-sm">
                    {issue}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-gray-500 text-center py-8">
                Henüz örnek sorun bildirimi yok
              </p>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
