# 🚀 AI CS Dashboard - Production Deployment Rehberi

## 📋 Gereksinimler

### Minimum Sistem Gereksinimleri

- **CPU**: 2 vCPU
- **RAM**: 4GB
- **Disk**: 20GB SSD
- **OS**: Ubuntu 20.04+ / CentOS 7+ / Windows Server 2019+

### Yazılım Gereksinimleri

- Docker & Docker Compose
- Nginx (reverse proxy için)
- SSL sertifikası (Let's Encrypt önerilir)

## 🐳 Docker ile Deployment

### 1. Repository Klonlama

```bash
git clone <repository-url>
cd ai-cs-dashboard-mvp
```

### 2. Environment Variables

```bash
# .env dosyası oluştur
cp .env.example .env

# Değişkenleri düzenle
JWT_SECRET=your-super-secure-jwt-secret-key-here
OPENAI_API_KEY=sk-your-openai-api-key-if-using
DATABASE_URL=sqlite:///./data/data.db
```

### 3. Build ve Çalıştırma

```bash
# Production build
docker-compose -f docker-compose.yml up -d

# Logları kontrol et
docker-compose logs -f

# Durum kontrolü
docker-compose ps
```

### 4. Nginx Reverse Proxy

```nginx
# /etc/nginx/sites-available/ai-cs-dashboard
server {
    listen 80;
    server_name your-domain.com;

    # Frontend
    location / {
        proxy_pass http://localhost:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # API Backend
    location /api/ {
        proxy_pass http://localhost:8000/;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;

        # CORS headers
        add_header 'Access-Control-Allow-Origin' 'https://your-domain.com' always;
        add_header 'Access-Control-Allow-Methods' 'GET, POST, OPTIONS, PUT, DELETE' always;
        add_header 'Access-Control-Allow-Headers' 'DNT,User-Agent,X-Requested-With,If-Modified-Since,Cache-Control,Content-Type,Range,Authorization,X-Workspace-Id' always;
    }
}
```

### 5. SSL Sertifikası (Let's Encrypt)

```bash
# Certbot kurulumu
sudo apt install certbot python3-certbot-nginx

# Sertifika alma
sudo certbot --nginx -d your-domain.com

# Auto-renewal test
sudo certbot renew --dry-run
```

## ☁️ Cloud Deployment Seçenekleri

### 1. Vercel (Frontend) + Railway (Backend)

#### Frontend (Vercel)

```bash
# Vercel CLI kurulumu
npm i -g vercel

# Deploy
cd web
vercel --prod

# Environment variables ayarla:
# NEXT_PUBLIC_API_BASE=https://your-backend.railway.app
```

#### Backend (Railway)

```bash
# Railway CLI kurulumu
npm install -g @railway/cli

# Login ve deploy
railway login
railway init
railway up

# Environment variables:
# JWT_SECRET=your-jwt-secret
# OPENAI_API_KEY=your-openai-key
```

### 2. DigitalOcean App Platform

```yaml
# .do/app.yaml
name: ai-cs-dashboard
services:
  - name: backend
    source_dir: /
    build_command: pip install -r requirements.txt
    run_command: uvicorn main:app --host 0.0.0.0 --port 8080
    instance_count: 1
    instance_size_slug: basic-xxs
    envs:
      - key: JWT_SECRET
        value: your-jwt-secret
      - key: OPENAI_API_KEY
        value: your-openai-key

  - name: frontend
    source_dir: /web
    build_command: npm run build
    run_command: npm start
    instance_count: 1
    instance_size_slug: basic-xxs
    envs:
      - key: NEXT_PUBLIC_API_BASE
        value: ${backend.PUBLIC_URL}
```

### 3. AWS ECS + Fargate

```yaml
# docker-compose.aws.yml
version: "3.8"
services:
  backend:
    image: your-registry/ai-cs-backend:latest
    cpu: 256
    memory: 512
    essential: true
    portMappings:
      - containerPort: 8000
        protocol: tcp
    environment:
      - JWT_SECRET=your-jwt-secret
      - OPENAI_API_KEY=your-openai-key

  frontend:
    image: your-registry/ai-cs-frontend:latest
    cpu: 256
    memory: 512
    essential: true
    portMappings:
      - containerPort: 3000
        protocol: tcp
    environment:
      - NEXT_PUBLIC_API_BASE=https://api.your-domain.com
```

## 🔧 Production Konfigürasyonu

### Backend (main.py)

```python
# Production ayarları
if os.getenv("ENVIRONMENT") == "production":
    app.add_middleware(
        CORSMiddleware,
        allow_origins=["https://your-domain.com"],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    # Security headers
    app.add_middleware(
        SecurityHeadersMiddleware,
        force_https=True,
        hsts_max_age=31536000,
        content_type_nosniff=True,
        x_frame_options="DENY"
    )
```

### Frontend (next.config.js)

```javascript
/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "standalone",
  images: {
    unoptimized: true,
  },
  env: {
    NEXT_PUBLIC_API_BASE: process.env.NEXT_PUBLIC_API_BASE,
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          {
            key: "X-Frame-Options",
            value: "DENY",
          },
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "Referrer-Policy",
            value: "origin-when-cross-origin",
          },
        ],
      },
    ];
  },
};

module.exports = nextConfig;
```

## 📊 Monitoring & Logging

### 1. Health Checks

```bash
# Backend health
curl https://api.your-domain.com/health

# Frontend health
curl https://your-domain.com/api/health
```

### 2. Application Monitoring

```python
# requirements.txt'e ekle
sentry-sdk==1.40.0

# main.py'de
import sentry_sdk
from sentry_sdk.integrations.fastapi import FastApiIntegration

sentry_sdk.init(
    dsn="your-sentry-dsn",
    integrations=[FastApiIntegration()]
)
```

### 3. Database Backup

```bash
# SQLite backup script
#!/bin/bash
DATE=$(date +%Y%m%d_%H%M%S)
cp /app/data/data.db /backups/data_backup_$DATE.db
aws s3 cp /backups/data_backup_$DATE.db s3://your-backup-bucket/
```

## 🔒 Güvenlik Checklist

- [ ] JWT secret güçlü ve rastgele
- [ ] HTTPS zorunlu
- [ ] CORS doğru konfigüre edilmiş
- [ ] Rate limiting aktif
- [ ] SQL injection korunması
- [ ] XSS korunması
- [ ] Environment variables güvenli
- [ ] Regular security updates
- [ ] Database backup aktif
- [ ] Monitoring ve alerting kurulu

## 🚀 Go-Live Checklist

- [ ] Domain ve DNS ayarları
- [ ] SSL sertifikası kurulu
- [ ] Database migrate edildi
- [ ] Environment variables set
- [ ] Health checks başarılı
- [ ] Performance test yapıldı
- [ ] Backup stratejisi aktif
- [ ] Monitoring kurulu
- [ ] Log aggregation aktif
- [ ] Support dokümantasyonu hazır

## 📞 Support

Production sorunları için:

1. Application logs kontrol edin
2. Health endpoints test edin
3. Database bağlantısını kontrol edin
4. Environment variables doğrulayın
5. Network ve DNS ayarlarını kontrol edin

**🎉 Production deployment tamamlandı!**
