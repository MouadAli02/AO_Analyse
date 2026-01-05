# 🚀 Guide de Déploiement Production

## 📋 Checklist avant déploiement

### Infrastructure

- [ ] PostgreSQL 16 installé et configuré
- [ ] Serveur avec Python 3.11+
- [ ] Accès au dossier `data/` partagé avec watcher
- [ ] Ports ouverts (8000, 5432)
- [ ] SSL/TLS configuré (recommandé)
- [ ] Backups DB configurés

### Configuration

- [ ] `.env` créé avec valeurs production
- [ ] `DATABASE_URL` sécurisée (pas de mots de passe en clair)
- [ ] `SECRET_KEY` généré (cryptographiquement sûr)
- [ ] `CORS_ORIGINS` limité aux domaines autorisés
- [ ] `LOG_LEVEL=INFO` ou `WARNING`
- [ ] `ENVIRONMENT=production`

### Sécurité

- [ ] Firewall configuré
- [ ] PostgreSQL accessible uniquement en local
- [ ] Rate limiting activé
- [ ] HTTPS uniquement (pas de HTTP)
- [ ] Logs sécurisés (pas de données sensibles)

---

## 🐳 Déploiement Docker (recommandé)

### 1. Préparation

```bash
cd backend

# Copier et éditer .env
cp .env.example .env
nano .env
```

**Variables critiques:**
```env
DATABASE_URL=postgresql+asyncpg://user:STRONG_PASSWORD@postgres:5432/ao_system
SECRET_KEY=GENERATE_WITH_openssl_rand_hex_32
ENVIRONMENT=production
LOG_LEVEL=INFO
CORS_ORIGINS=["https://your-domain.com"]
```

### 2. Build et démarrage

```bash
# Build l'image
docker-compose build

# Démarrer les services
docker-compose up -d

# Vérifier les logs
docker-compose logs -f backend
```

### 3. Migrations DB

```bash
# Entrer dans le container
docker-compose exec backend bash

# Appliquer migrations
alembic upgrade head

# Sortir
exit
```

### 4. Vérification

```bash
# Health checks
curl http://localhost:8000/health
curl http://localhost:8000/health/db
curl http://localhost:8000/health/watchdog

# Logs
docker-compose logs -f backend
```

---

## 🔧 Déploiement Manuel

### 1. Installation système

```bash
# Ubuntu/Debian
sudo apt update
sudo apt install -y python3.11 python3.11-venv postgresql-16 libmagic1

# CentOS/RHEL
sudo yum install -y python311 postgresql16 file-libs
```

### 2. PostgreSQL

```bash
# Créer utilisateur et base
sudo -u postgres psql
```

```sql
CREATE DATABASE ao_system;
CREATE USER ao_user WITH PASSWORD 'STRONG_PASSWORD';
GRANT ALL PRIVILEGES ON DATABASE ao_system TO ao_user;
\q
```

### 3. Backend

```bash
cd backend

# Virtual env
python3.11 -m venv venv
source venv/bin/activate

# Dépendances
pip install --upgrade pip
pip install -r requirements.txt

# Configuration
cp .env.example .env
nano .env  # Éditer

# Migrations
alembic upgrade head

# Vérifier
python -c "from app.main import app; print('OK')"
```

### 4. Systemd Service

```bash
sudo nano /etc/systemd/system/ao-backend.service
```

```ini
[Unit]
Description=AO Backend FastAPI
After=network.target postgresql.service

[Service]
Type=simple
User=aouser
WorkingDirectory=/opt/ao-backend/backend
Environment="PATH=/opt/ao-backend/backend/venv/bin"
ExecStart=/opt/ao-backend/backend/venv/bin/uvicorn app.main:app --host 0.0.0.0 --port 8000 --workers 4
Restart=always
RestartSec=10

[Install]
WantedBy=multi-user.target
```

```bash
# Activer et démarrer
sudo systemctl daemon-reload
sudo systemctl enable ao-backend
sudo systemctl start ao-backend

# Vérifier
sudo systemctl status ao-backend
sudo journalctl -u ao-backend -f
```

---

## 🔒 Nginx Reverse Proxy (recommandé)

### Configuration

```bash
sudo nano /etc/nginx/sites-available/ao-backend
```

```nginx
upstream ao_backend {
    server 127.0.0.1:8000;
}

server {
    listen 80;
    server_name api.your-domain.com;
    
    # Redirect to HTTPS
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl http2;
    server_name api.your-domain.com;
    
    # SSL Certificate (Let's Encrypt)
    ssl_certificate /etc/letsencrypt/live/api.your-domain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/api.your-domain.com/privkey.pem;
    
    # SSL Configuration
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers HIGH:!aNULL:!MD5;
    ssl_prefer_server_ciphers on;
    
    # Max upload size (50MB + overhead)
    client_max_body_size 60M;
    
    # Timeouts
    proxy_connect_timeout 60s;
    proxy_send_timeout 60s;
    proxy_read_timeout 60s;
    
    location / {
        proxy_pass http://ao_backend;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
    
    # Health check endpoint (sans auth)
    location /health {
        proxy_pass http://ao_backend/health;
        access_log off;
    }
    
    # Logs
    access_log /var/log/nginx/ao-backend-access.log;
    error_log /var/log/nginx/ao-backend-error.log;
}
```

```bash
# Activer le site
sudo ln -s /etc/nginx/sites-available/ao-backend /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx
```

### SSL avec Let's Encrypt

```bash
# Installer certbot
sudo apt install -y certbot python3-certbot-nginx

# Obtenir certificat
sudo certbot --nginx -d api.your-domain.com

# Auto-renewal (vérifie)
sudo certbot renew --dry-run
```

---

## 📊 Monitoring Production

### 1. Logs

```bash
# Logs applicatifs
tail -f /opt/ao-backend/backend/logs/app.log

# Logs systemd
sudo journalctl -u ao-backend -f

# Logs nginx
tail -f /var/log/nginx/ao-backend-access.log
tail -f /var/log/nginx/ao-backend-error.log

# Logs PostgreSQL
tail -f /var/log/postgresql/postgresql-16-main.log
```

### 2. Métriques (optionnel)

```bash
# Prometheus Node Exporter
sudo apt install -y prometheus-node-exporter

# Postgres Exporter
wget https://github.com/prometheus-community/postgres_exporter/releases/...
```

### 3. Alerting

**Uptime monitoring:**
- UptimeRobot
- Pingdom
- StatusCake

**Endpoints à monitorer:**
- `https://api.your-domain.com/health`
- `https://api.your-domain.com/health/db`
- `https://api.your-domain.com/health/watchdog`

---

## 🔄 Mises à jour

### Workflow

```bash
# 1. Backup DB
pg_dump ao_system > backup_$(date +%Y%m%d_%H%M%S).sql

# 2. Pull nouveau code
cd /opt/ao-backend
git pull origin main

# 3. Activer venv
source backend/venv/bin/activate

# 4. Mettre à jour dépendances
pip install -r backend/requirements.txt

# 5. Migrations DB
cd backend
alembic upgrade head

# 6. Restart service
sudo systemctl restart ao-backend

# 7. Vérifier
curl https://api.your-domain.com/health
sudo systemctl status ao-backend
```

### Rollback

```bash
# 1. Revenir au commit précédent
git checkout <previous_commit>

# 2. Downgrade DB
alembic downgrade -1

# 3. Restart
sudo systemctl restart ao-backend
```

---

## 💾 Backups

### PostgreSQL Automatique

```bash
sudo nano /etc/cron.daily/backup-ao-db
```

```bash
#!/bin/bash
BACKUP_DIR="/backups/ao-system"
DATE=$(date +%Y%m%d_%H%M%S)
FILENAME="ao_system_${DATE}.sql.gz"

mkdir -p $BACKUP_DIR

# Backup
pg_dump -U ao_user ao_system | gzip > "${BACKUP_DIR}/${FILENAME}"

# Garder 30 jours
find $BACKUP_DIR -name "ao_system_*.sql.gz" -mtime +30 -delete

# Copier vers stockage distant (optionnel)
# aws s3 cp "${BACKUP_DIR}/${FILENAME}" s3://your-bucket/backups/
```

```bash
sudo chmod +x /etc/cron.daily/backup-ao-db
```

### Fichiers data/

```bash
# Backup quotidien
rsync -av --delete /opt/ao-backend/data/ /backups/ao-data/
```

---

## 🐛 Troubleshooting Production

### Backend ne démarre pas

```bash
# Vérifier logs
sudo journalctl -u ao-backend -n 100 --no-pager

# Vérifier config
cd /opt/ao-backend/backend
source venv/bin/activate
python -c "from app.config import settings; print(settings.database_url)"

# Tester manuellement
uvicorn app.main:app --host 0.0.0.0 --port 8000
```

### DB connexion failed

```bash
# Vérifier PostgreSQL
sudo systemctl status postgresql
sudo -u postgres psql -l

# Tester connexion
psql -h localhost -U ao_user -d ao_system
```

### Watchdog ne détecte pas

```bash
# Vérifier logs
grep -i watchdog /opt/ao-backend/backend/logs/app.log

# Vérifier filesystem
ls -la /opt/ao-backend/data/output/

# Permissions
sudo chown -R aouser:aouser /opt/ao-backend/data/
```

### Performance lente

```bash
# Vérifier CPU/RAM
htop

# Connexions DB
sudo -u postgres psql -c "SELECT count(*) FROM pg_stat_activity;"

# Slow queries
sudo -u postgres psql -d ao_system -c "SELECT * FROM pg_stat_statements ORDER BY mean_exec_time DESC LIMIT 10;"
```

---

## 📞 Support

### Logs à fournir en cas de problème

1. `backend/logs/app.log` (dernières 100 lignes)
2. `sudo journalctl -u ao-backend -n 100`
3. `/var/log/nginx/ao-backend-error.log`
4. PostgreSQL logs
5. Sortie de `curl https://api.your-domain.com/health`

### Commandes de diagnostic

```bash
# Statut système
systemctl status ao-backend
systemctl status postgresql
systemctl status nginx

# Ports
sudo netstat -tulpn | grep -E ':(8000|5432|80|443)'

# Disque
df -h
du -sh /opt/ao-backend/data/*

# Mémoire
free -h

# Processus
ps aux | grep uvicorn
```

---

## ✅ Validation Déploiement

```bash
# Script de validation
cat > validate.sh << 'EOF'
#!/bin/bash
echo "=== Validation Déploiement AO Backend ==="

# 1. Health global
echo -n "Health global: "
curl -sf http://localhost:8000/health > /dev/null && echo "✅ OK" || echo "❌ FAIL"

# 2. Health DB
echo -n "Health DB: "
curl -sf http://localhost:8000/health/db > /dev/null && echo "✅ OK" || echo "❌ FAIL"

# 3. Health filesystem
echo -n "Health filesystem: "
curl -sf http://localhost:8000/health/filesystem > /dev/null && echo "✅ OK" || echo "❌ FAIL"

# 4. Health Watchdog
echo -n "Health Watchdog: "
curl -sf http://localhost:8000/health/watchdog > /dev/null && echo "✅ OK" || echo "❌ FAIL"

# 5. Docs
echo -n "API Docs: "
curl -sf http://localhost:8000/docs > /dev/null && echo "✅ OK" || echo "❌ FAIL"

echo "=== Fin validation ==="
EOF

chmod +x validate.sh
./validate.sh
```

---

**🎉 Backend déployé avec succès !**
