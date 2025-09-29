"use client";
import { useAuth } from "@/lib/store";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";
import { useRouter } from "next/navigation";
import FileUpload from "@/components/FileUpload";
import toast from "react-hot-toast";

export default function ImportPage() {
  const { token, workspace } = useAuth();
  const router = useRouter();

  // Redirect if not authenticated
  if (!token || !workspace) {
    if (typeof window !== "undefined") {
      router.push("/login");
    }
    return null;
  }

  const handleUploadComplete = (result: { accepted: number }) => {
    toast.success(`🎉 ${result.accepted} ticket başarıyla eklendi!`);
    setTimeout(() => {
      router.push("/dashboard");
    }, 2000);
  };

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
                Veri İçe Aktarımı
              </h1>
              <p className="text-sm text-gray-500">{workspace?.name}</p>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="space-y-6">
          <FileUpload onUploadComplete={handleUploadComplete} />
          
          <Card>
            <CardHeader>
              <CardTitle>Dosya Formatı Rehberi</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <h4 className="font-medium mb-2">CSV Format:</h4>
                <div className="bg-gray-100 p-3 rounded text-sm font-mono">
                  id,channel,subject,body,customer_id<br/>
                  T001,email,"Kargo problemi","Siparişim geç geldi",C123<br/>
                  T002,chat,"Ödeme hatası","Kartımdan iki kez çekim yapıldı",C124
                </div>
              </div>
              
              <div>
                <h4 className="font-medium mb-2">JSON Format:</h4>
                <div className="bg-gray-100 p-3 rounded text-sm font-mono">
                  [<br/>
                  &nbsp;&nbsp;&#123;<br/>
                  &nbsp;&nbsp;&nbsp;&nbsp;"id": "T001",<br/>
                  &nbsp;&nbsp;&nbsp;&nbsp;"channel": "email",<br/>
                  &nbsp;&nbsp;&nbsp;&nbsp;"subject": "Kargo problemi",<br/>
                  &nbsp;&nbsp;&nbsp;&nbsp;"body": "Siparişim geç geldi",<br/>
                  &nbsp;&nbsp;&nbsp;&nbsp;"customer_id": "C123"<br/>
                  &nbsp;&nbsp;&#125;<br/>
                  ]
                </div>
              </div>

              <div className="p-3 bg-blue-50 rounded-md">
                <p className="text-sm text-blue-700">
                  💡 <strong>İpucu:</strong> Dosya yüklendikten sonra AI sistemi otomatik olarak
                  duygu analizi ve konu etiketlemesi yapacaktır.
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
