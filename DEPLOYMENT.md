# MyWorkForce HRMS — Production deployment (GitHub → cPanel)

## Overview

| Component | Suggested cPanel setup |
|-----------|------------------------|
| **Frontend** | Static site: `public_html` or subdomain (e.g. `app.yourdomain.com`) |
| **Backend API** | Python app (Passenger): subdomain (e.g. `api.yourdomain.com`) |
| **Database** | MySQL database created in cPanel |
| **Media/uploads** | Folder outside `public_html`, served via `/media/` |

---

## 1. Push to GitHub

Do **not** commit `.env` files or `db.sqlite3`.

```bash
git init
git add backend/ frontend/ DEPLOYMENT.md .gitignore
git commit -m "Initial production-ready HRMS"
git remote add origin https://github.com/YOUR_USER/YOUR_REPO.git
git push -u origin main
```

---

## 2. Backend (Django API) on cPanel

### 2.1 Clone on the server

```bash
cd ~
git clone https://github.com/YOUR_USER/YOUR_REPO.git hrms
cd hrms/backend
```

### 2.2 Python application

1. cPanel → **Setup Python App** → Create application  
2. **Python version:** 3.10+  
3. **Application root:** `/home/USERNAME/hrms/backend`  
4. **Application URL:** `api.yourdomain.com` (or subpath)  
5. **Application startup file:** `passenger_wsgi.py`  
6. Note the virtualenv path (e.g. `/home/USERNAME/virtualenv/hrms/3.11/bin/python`)

### 2.3 Install dependencies

In cPanel “Enter to the virtual environment” or SSH:

```bash
source /home/USERNAME/virtualenv/hrms/3.11/bin/activate
cd ~/hrms/backend
pip install -r requirements.txt
```

### 2.4 Environment file

```bash
cp .env.example .env
nano .env
```

**Minimum production values:**

```env
SECRET_KEY=<generate-a-new-secret-key>
DEBUG=False
ALLOWED_HOSTS=api.yourdomain.com,yourdomain.com
CORS_ALLOWED_ORIGINS=https://yourdomain.com,https://www.yourdomain.com
CSRF_TRUSTED_ORIGINS=https://yourdomain.com,https://www.yourdomain.com

DB_ENGINE=mysql
DB_NAME=cpanel_mysql_db
DB_USER=cpanel_mysql_user
DB_PASSWORD=...
DB_HOST=localhost
DB_PORT=3306

SECURE_SSL_REDIRECT=True
CELERY_ENABLED=False
```

Generate `SECRET_KEY`:

```bash
python -c "from django.core.management.utils import get_random_secret_key; print(get_random_secret_key())"
```

### 2.5 Database migrate & admin

```bash
python manage.py migrate
python manage.py collectstatic --noinput
python manage.py createsuperuser
```

Optional seed (dev only — skip on production if you already have data):

```bash
# python manage.py shell < seed_data.py
```

### 2.6 Media files

- Default `MEDIA_ROOT` is the backend project folder (legacy `scanned_forms/` paths).
- For production, set `MEDIA_ROOT=/home/USERNAME/hrms_media` in `.env` and ensure the folder is writable.
- Either set `SERVE_MEDIA=True` in `.env` or configure Apache to alias `/media/` to that folder.

### 2.7 Restart

cPanel → Python App → **Restart** after every `.env` or code change.

### 2.8 Verify API

`https://api.yourdomain.com/api/` should respond (404 on root is OK; test `POST /api/login/`).

---

## 3. Frontend (React) on cPanel

### 3.1 Build locally or on server

On your machine (recommended):

```bash
cd frontend
cp .env.production.example .env.production
# Edit .env.production:
# VITE_API_BASE_URL=https://api.yourdomain.com/api

npm ci
npm run build
```

Upload the contents of `frontend/dist/` to `public_html` (or your app subdomain document root).

### 3.2 SPA routing

`public/.htaccess` is copied into `dist/` on build so Apache serves `index.html` for client routes.

### 3.3 Verify

Open `https://yourdomain.com`, log in, and confirm API calls go to your production API URL (browser DevTools → Network).

---

## 4. Post-deploy checklist

- [ ] `DEBUG=False` on server  
- [ ] New `SECRET_KEY` (not the dev default)  
- [ ] `ALLOWED_HOSTS` includes API hostname  
- [ ] `CORS_ALLOWED_ORIGINS` matches frontend URL(s) exactly (https, no trailing slash)  
- [ ] MySQL migrated; SQLite **not** used in production  
- [ ] `collectstatic` run; admin CSS loads  
- [ ] HTTPS works; cookies secure  
- [ ] File uploads / leave documents open correctly  
- [ ] Payroll hidden (`PAYROLL_ENABLED=false` in `frontend/src/config/featureFlags.ts`) if still WIP  

---

## 5. Optional: Celery (leave auto-escalation)

Requires Redis on the server (often **not** available on basic shared hosting).

```env
CELERY_ENABLED=True
CELERY_BROKER_URL=redis://localhost:6379/0
CELERY_RESULT_BACKEND=redis://localhost:6379/1
```

Then:

```bash
pip install celery redis django-celery-beat
python manage.py migrate django_celery_beat
python manage.py setup_leave_beat
```

Run worker + beat via cron or a process manager (document with your host).

---

## 6. Updating after git pull

**Backend:**

```bash
cd ~/hrms/backend
git pull
source /home/USERNAME/virtualenv/hrms/3.11/bin/activate
pip install -r requirements.txt
python manage.py migrate
python manage.py collectstatic --noinput
# Restart Python app in cPanel
```

**Frontend:**

Rebuild with `.env.production`, upload new `dist/` files.

---

## 7. Troubleshooting

| Issue | Fix |
|-------|-----|
| CORS error in browser | Add exact frontend URL to `CORS_ALLOWED_ORIGINS` |
| 400 Bad Request / DisallowedHost | Add hostname to `ALLOWED_HOSTS` |
| 502 / Passenger error | Check error log in cPanel; verify `passenger_wsgi.py` path |
| Login works locally, not live | Rebuild frontend with correct `VITE_API_BASE_URL` |
| Static/admin unstyled | Run `collectstatic`; check `STATIC_ROOT` |
| Media 404 | Set `MEDIA_ROOT`, permissions, or `SERVE_MEDIA=True` |
