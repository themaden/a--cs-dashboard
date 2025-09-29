# 🤖 AI Customer Success Dashboard

Yapay zeka destekli müşteri destek analiz platformu - Tam özellikli SaaS MVP

## ✨ Özellikler

### 🔐 **Authentication & Multi-Tenancy**

- JWT tabanlı güvenli giriş sistemi
- Workspace bazlı çok-kiracılı mimari
- Rol tabanlı erişim kontrolü (Owner, Admin, Member)

### 🎯 **AI-Powered Analytics**

- **3 AI Sağlayıcısı**: Rule-based, Hugging Face, OpenAI
- **Duygu Analizi**: Otomatik pozitif/negatif/nötr etiketleme
- **Konu Etiketleme**: Türkçe destekli akıllı kategorizasyon
- **Cache Sistemi**: Performans ve maliyet optimizasyonu

### 📊 **Dashboard & Reporting**

- Gerçek zamanlı KPI'lar ve metrikler
- İnteraktif pie ve bar chart'lar (Recharts)
- Filtreleme ve pagination sistemi
- PDF/CSV export fonksiyonları

### 💼 **SaaS Features**

- **Subscription Management**: FREE & PRO planları
- **File Upload**: Drag & drop CSV/JSON import
- **Team Management**: Üye davet etme ve rol yönetimi
- **Toast Notifications**: Kullanıcı dostu bildirimler

### 🔧 **Technical Stack**

- **Backend**: FastAPI + SQLModel + SQLite
- **Frontend**: Next.js 15 + TypeScript + Tailwind CSS
- **AI/ML**: Transformers, OpenAI API
- **Deployment**: Docker + Docker Compose

## 🚀 Hızlı Başlangıç

### Gereksinimler

- Python 3.11+
- Node.js 18+
- npm/yarn

### 1. Backend Kurulumu

```bash
# Repository klonlama
git clone <repository-url>
cd ai-cs-dashboard-mvp

# Python dependencies
pip install -r requirements.txt

# Backend başlatma
python -m uvicorn main:app --reload --host 127.0.0.1 --port 8000
```

### 2. Frontend Kurulumu

```bash
# Frontend dizinine geçme
cd web

# Node dependencies
npm install

# Frontend başlatma
npm run dev
```

### 3. Erişim

- **Frontend**: http://localhost:3000
- **Backend API**: http://127.0.0.1:8000
- **API Docs**: http://127.0.0.1:8000/docs

## 📱 Kullanım

### İlk Adımlar

1. **Kayıt Ol**: http://localhost:3000 → "Kayıt Ol" butonu
2. **Demo Workspace**: Otomatik oluşturulur
3. **Veri İçe Aktarımı**: Dashboard → "İçe Aktar" → CSV/JSON yükle
4. **Analytics**: Gerçek zamanlı analiz sonuçlarını görüntüle

### AI Konfigürasyonu

```bash
# OpenAI kullanmak için
export OPENAI_API_KEY="sk-your-key-here"

# Dashboard'da AI ayarları → OpenAI seç → Reanalyze
```

### Örnek Veri Formatı

```csv
id,channel,subject,body,customer_id
T001,email,"Kargo problemi","Siparişim 5 gündür teslim edilmedi",C123
T002,chat,"Ödeme hatası","Kartımdan iki kez çekim yapıldı",C124
```

## 🏗️ Proje Yapısı

```
ai-cs-dashboard-mvp/
├── main.py                 # FastAPI backend
├── requirements.txt        # Python dependencies
├── sample_tickets.json     # Örnek veri
├── data.db                 # SQLite database
├── Dockerfile             # Backend container
├── docker-compose.yml     # Full stack deployment
├── DEPLOYMENT.md          # Production deployment rehberi
├── web/                   # Next.js frontend
│   ├── src/
│   │   ├── app/           # Next.js App Router
│   │   ├── components/    # React components
│   │   └── lib/          # Utilities & store
│   ├── Dockerfile        # Frontend container
│   └── package.json      # Node dependencies
└── README.md
```

## 🔧 API Endpoints

### Authentication

- `POST /auth/signup` - Kullanıcı kayıt
- `POST /auth/login` - Kullanıcı giriş

### Analytics

- `GET /analytics/overview` - Dashboard metrikleri
- `GET /analytics/summary` - Özet rapor
- `POST /ai/reanalyze` - AI ile yeniden analiz

### Data Management

- `POST /tickets/ingest` - Ticket ekleme
- `POST /connectors/import` - Dosya import (PRO)
- `GET /export/csv` - CSV export
- `GET /export/pdf` - PDF rapor

### Team & Billing

- `GET /workspaces/members` - Takım üyeleri
- `POST /workspaces/invite` - Üye davet etme
- `POST /billing/checkout` - Plan yükseltme

## 🐳 Docker Deployment

```bash
# Full stack başlatma
docker-compose up -d

# Logları izleme
docker-compose logs -f

# Durdurma
docker-compose down
```

## 🌍 Production Deployment

Detaylı production deployment rehberi için: [DEPLOYMENT.md](./DEPLOYMENT.md)

### Hızlı Cloud Deploy

- **Frontend**: Vercel/Netlify
- **Backend**: Railway/Render/DigitalOcean
- **Database**: Postgres/MySQL (production için önerilir)

## 🔒 Güvenlik

- JWT tabanlı authentication
- CORS konfigürasyonu
- Rate limiting
- SQL injection korunması
- XSS korunması
- Environment variables

## 📈 Performance

- SQLite (development) / PostgreSQL (production)
- Redis cache (opsiyonel)
- CDN entegrasyonu
- Image optimization
- Code splitting

## 🤝 Katkıda Bulunma

1. Fork this repository
2. Create feature branch (`git checkout -b feature/amazing-feature`)
3. Commit changes (`git commit -m 'Add amazing feature'`)
4. Push to branch (`git push origin feature/amazing-feature`)
5. Open Pull Request

## 📄 Lisans

Bu proje MIT lisansı altında lisanslanmıştır. Detaylar için [LICENSE](LICENSE) dosyasına bakın.

## 📞 Destek

- **Issues**: GitHub Issues
- **Discussions**: GitHub Discussions
- **Email**: support@example.com

---

**🎉 AI Customer Success Dashboard ile müşteri deneyiminizi bir üst seviyeye taşıyın!**
