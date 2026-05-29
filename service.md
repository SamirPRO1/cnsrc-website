# CNSRC Website — Service Configuration & Deployment Guide

## Stack

| Component | Version / Detail |
|-----------|-----------------|
| Framework | Next.js 16.2.4 (Turbopack) |
| Runtime   | Node.js v20.20.2 (via NVM) |
| Package manager | pnpm v10.33.2 |
| Process manager | PM2 |
| Reverse proxy | Nginx |
| Server | Ubuntu — `ubuntu@150.136.32.39` |

---

## Directory

```
/home/ubuntu/cnsrc-website/
```

---

## Environment

File: `/home/ubuntu/cnsrc-website/.env.production`

```
NODE_ENV=production
SESSION_SECRET=<secret>
ADMIN_GUIDS=76561199141189138
```

> `SESSION_SECRET` is a 64-char hex string used for JWT signing.  
> `ADMIN_GUIDS` is the Steam64 ID of the admin account.

---

## PM2 Process Manager

### Config file

`/home/ubuntu/cnsrc-website/ecosystem.config.js`

```js
module.exports = {
  apps: [{
    name: "cnsrc-website",
    script: "node_modules/.bin/next",
    args: "start --port 3000",
    cwd: "/home/ubuntu/cnsrc-website",
    env_file: ".env.production",
    env: { NODE_ENV: "production", PORT: 3000 },
    instances: 1,
    autorestart: true,
    watch: false,
    max_memory_restart: "512M",
  }],
};
```

### Common PM2 commands

```bash
# Start (first time or after reboot if startup wasn't set)
pm2 start /home/ubuntu/cnsrc-website/ecosystem.config.js

# Restart after a new build
pm2 restart cnsrc-website

# Restart and reload env variables
pm2 restart cnsrc-website --update-env

# View logs
pm2 logs cnsrc-website

# Monitor processes
pm2 monit

# Check status
pm2 list
```

### Auto-start on system reboot

Run once to register the systemd service:

```bash
sudo env PATH=$PATH:/home/ubuntu/.nvm/versions/node/v20.20.2/bin \
  /home/ubuntu/.nvm/versions/node/v20.20.2/lib/node_modules/pm2/bin/pm2 \
  startup systemd -u ubuntu --hp /home/ubuntu

# Save the current process list
pm2 save
```

---

## Nginx Reverse Proxy

### Config file

`/etc/nginx/sites-available/cnsrc-website`  
Symlinked to: `/etc/nginx/sites-enabled/cnsrc-website`

```nginx
server {
    listen 80;
    server_name 150.136.32.39 _;

    set_real_ip_from 127.0.0.1;
    real_ip_header X-Forwarded-For;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host              $host;
        proxy_set_header X-Real-IP         $remote_addr;
        proxy_set_header X-Forwarded-For   $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header Upgrade           $http_upgrade;
        proxy_set_header Connection        "upgrade";
        proxy_read_timeout  60s;
        proxy_send_timeout  60s;
    }
}
```

### Nginx commands

```bash
# Test config
sudo nginx -t

# Reload config (no downtime)
sudo systemctl reload nginx

# Restart nginx
sudo systemctl restart nginx

# Enable site (if symlink missing)
sudo ln -s /etc/nginx/sites-available/cnsrc-website /etc/nginx/sites-enabled/cnsrc-website
```

> Nginx proxies port 80 → `localhost:3000` and forwards `X-Forwarded-Proto` so Steam OAuth redirects work correctly behind the proxy.

---

## Full Deploy / Update Procedure

```bash
cd /home/ubuntu/cnsrc-website

# 1. Pull latest code
git pull origin main

# 2. Install / sync dependencies
pnpm install

# 3. Build for production
pnpm build

# 4. Restart the service
pm2 restart cnsrc-website
```

---

## Git Repository

Remote: `https://github.com/SamirPRO1/cnsrc-website.git`  
Branch: `main`

---

## Auth Notes

- **Steam OpenID** is used for login. The `SESSION_SECRET` in `.env.production` signs the JWT cookie (`cnsrc_session`).
- Middleware at `middleware.ts` (deprecated name — Next.js calls it `proxy`) guards `/admin/*` and `/api/admin/*` routes.
- Admin access is determined by matching the Steam64 GUID against `ADMIN_GUIDS`.
- The session cookie uses `secure: false` because the site runs on HTTP (no TLS). If HTTPS is added in the future, change this back to `secure: true` in `app/api/auth/steam/callback/route.ts`.

---

## Notes

- `next.config.ts` is intentionally minimal — no extra config needed currently.
- `data/` directory holds all race/qualifying JSON files; adding new files there and rebuilding updates the static pages.
- The `app/api/auth/steam/route.ts` reads `x-forwarded-proto` from nginx headers (rather than inferring from the request URL) so the Steam OAuth `realm` is always `http://` or `https://` correctly.
