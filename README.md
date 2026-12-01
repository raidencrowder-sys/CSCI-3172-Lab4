# SecureVault

SecureVault is a React/Vite client and an Express API with SQLite-backed users
and sessions.

## Deploy on Render

The repository includes a Render Blueprint in `render.yaml`. In Render, create a
new Blueprint and select this repository. The Blueprint installs both
applications, builds the client, and starts the server from the repository root.

For an existing manually configured Render web service, use:

- **Root Directory:** leave blank (repository root)
- **Build Command:** `npm ci --prefix Server && npm ci --include=dev --prefix Client && npm run build --prefix Client`
- **Start Command:** `npm start --prefix Server`
- **Health Check Path:** `/health`

The Express server serves the built client and API from the same origin. The
Blueprint generates `SESSION_SECRET` and enables secure cookies behind Render's
proxy.

For a manually configured Render service, provide `SESSION_SECRET` as an
environment variable or add a Secret File named `SESSION_SECRET`. Render
mounts that file at `/etc/secrets/SESSION_SECRET`; the server reads it when the
environment variable is unset.

Set `DEMO_USERNAME` and `DEMO_PASSWORD` in the Render environment. The server
creates this account on startup if it does not already exist, hashing the
password with the same scrypt settings used for registration. Do not put the
demo password in this repository. Teammates should use the same Render URL and
the configured demo credentials. The seeder does not change an existing
account's password.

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
