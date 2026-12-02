# SecureVault

SecureVault is a React/Vite client and an Express API with PostgreSQL-backed
users, sessions, and shared notes.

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

The app requires PostgreSQL for users, sessions, and notes. The Blueprint does
not provision a database, so set `DATABASE_URL` on the Render service to a
PostgreSQL connection string before deploying. Keep the database persistent if
you need notes and accounts to survive restarts.

## Run locally

Install dependencies and build the client:

```powershell
npm ci --prefix Server
npm ci --prefix Client
npm run build --prefix Client
```

Copy `Server/.env.example` to `Server/.env`, set `DATABASE_URL` to a PostgreSQL
connection string, and set `SESSION_SECRET` to a random value of at least 32
bytes. Set `DB_SSL=true` when the database requires SSL, then start the server:

```powershell
npm start --prefix Server
```

The app is served at `http://localhost:3000`. For frontend development with
Vite, run `npm run dev --prefix Client`; its `/auth` and `/workspaces` requests
proxy to the API on port 3000.

## Workspaces and shared notes

Signed-in users can create multiple workspaces or join one with its join code.
Each workspace has a name and a generated join code. Members can create, read,
edit, and delete notes shared within that workspace. Notes have a title and
text content, and show their creator. Opening a workspace navigates to its own
page at `/workspace/<id>`.

Demo accounts: 
Username: FrontDemo1
Password: FrontDemo1PW!