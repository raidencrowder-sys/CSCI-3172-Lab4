# SecureVault

SecureVault is a React/Vite client and an Express API with SQLite-backed users
and sessions.

## Deploy API on Render and frontend on Netlify

The Render Blueprint in `render.yaml` deploys the Express API. Netlify builds
and serves the Vite frontend. Netlify proxies `/auth/*` requests to Render so
the frontend can keep using its same-origin session cookie.

### 1. Deploy the API on Render

1. In Render, choose **New + > Blueprint** and select this repository and the
   branch you want to deploy.
2. Confirm the service settings from `render.yaml`:
   - **Root Directory:** repository root (leave blank)
   - **Build Command:** `npm ci --prefix Server`
   - **Start Command:** `npm start --prefix Server`
   - **Health Check Path:** `/health`
3. Set `DEMO_PASSWORD` when prompted by Render. It must include uppercase and
   lowercase letters, a number, and a special character. The Blueprint sets
   `DEMO_USERNAME` to `RenDemo1`; change it if desired. Keep the password in
   Render's environment settings, not in this repository.
4. The Blueprint generates `SESSION_SECRET` and sets production cookie and
   proxy settings. Wait for the first deploy to finish.
5. Open `https://YOUR-SERVICE.onrender.com/health`. Continue when it returns
   `{"status":"ok"}`. Note the service hostname for the next step.

For a manually created Render Web Service instead of a Blueprint, use the same
root directory, build command, start command, health check path, and environment
variables:

- `NODE_ENV=production`
- `TRUST_PROXY_HOPS=1`
- `DATABASE_PATH=/tmp/securevault.db` (or a path on a persistent disk)
- `SESSION_SECRET`: a randomly generated value of at least 32 bytes
- `DEMO_USERNAME` and `DEMO_PASSWORD`: set both to seed a demo account, or
  leave both unset

### 2. Connect Netlify to the Render API

1. In `netlify.toml`, replace `YOUR-RENDER-SERVICE.onrender.com` with the
   hostname from Render. Keep `https://` in the redirect target.
2. Commit and push that change to the branch you intend to deploy.

### 3. Deploy the frontend on Netlify

1. In Netlify, choose **Add new site > Import an existing project** and select
   this repository and the same branch.
2. Use the build settings in `netlify.toml`:
   - **Base directory:** `Client` (not `Client/dist`)
   - **Build command:** `npm run build`
   - **Publish directory:** `dist` (relative to `Client`)
3. Deploy the site. Netlify should rebuild when the redirect hostname is
   updated. Open the Netlify site and test registration, login, and logout.

The `/auth/*` proxy rule is required for the frontend to reach the API. It also
keeps browser requests and the session cookie on the Netlify origin, so no
cross-origin cookie or CORS settings are needed.

The Blueprint uses Render's free plan and stores SQLite at `/tmp/securevault.db`.
Free-service storage is ephemeral: accounts and sessions may be lost when the
service restarts, redeploys, or spins down. Use a paid Render service with a
persistent disk, or a managed database, before relying on this for durable data.

## Run locally

Install dependencies and build the client:

```powershell
npm ci --prefix Server
npm ci --prefix Client
npm run build --prefix Client
```

Copy `Server/.env.example` to `Server/.env`, set `SESSION_SECRET` to a random
value of at least 32 bytes, then start the server:

```powershell
npm start --prefix Server
```

The app is served at `http://localhost:3000`. For frontend development with
Vite, run `npm run dev --prefix Client`; its `/auth` requests proxy to the API
on port 3000.
