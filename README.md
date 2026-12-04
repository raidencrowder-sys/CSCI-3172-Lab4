# Lab 4: SecureVault

* *Date Created*: NOV 20, 2026
* *Last Modification Date*: DEC 4, 2026
* *Lab Gitlab URL*: https://git.cs.dal.ca/msullivan/3172-lab4
* *Lab GitHub URL*: https://github.com/raidencrowder-sys/CSCI-3172-Lab4

SecureVault is a React/Vite client and an Express API with PostgreSQL-backed
users, sessions, and shared notes.

## Live

- Frontend (Netlify): https://lab4csci3172.netlify.app
- API (Render): https://securevault-api-eudl.onrender.com

## Authors
* Raiden Crowder (rd649159@dal.ca) - Developer
* Matthew Sullivan (mt318389@dal.ca) - Developer
* Cory Piper (cr212038@dal.ca) - Developer

## Deployment

- **Frontend:** Netlify builds the `Client` folder with `npm run build` and
  publishes `Client/dist`. `Client/public/_redirects` forwards `/auth` and
  `/workspaces` requests to the Render API, so the browser only talks to the
  Netlify site.
- **Backend:** Render web service with root directory `Server`, build command
  `npm install`, start command `npm start` and health check `/health`.
- **Database:** Render PostgreSQL. The Render service needs `DATABASE_URL`
  (the internal URL), `SESSION_SECRET`, `NODE_ENV=production` and
  `TRUST_PROXY_HOPS=1`.

## Run locally

1. Run `npm install` in both `Server` and `Client`.
2. Copy `Server/.env.example` to `Server/.env`. Set `SESSION_SECRET`, set
   `DATABASE_URL` to the database's external URL, and keep `DB_SSL=true`.
3. Run `npm start` in `Server` and `npm run dev` in `Client`, then open
   http://localhost:5173. Vite forwards `/auth` and `/workspaces` requests to
   the API on port 3000.

Run the server tests with `npm test` in `Server`.

## Workspaces and shared notes

Signed-in users can create multiple workspaces or join one with its join code.
Each workspace has a name and a generated join code. Members can create, read,
edit, and delete notes shared within that workspace. Notes have a title and
text content, and show their creator. Opening a workspace navigates to its own
page at `/workspace/<id>`.

## Wireshark

Captured locally on the loopback adapter (filter `tcp.port == 3000 && http`).
The live site uses HTTPS, so its traffic is encrypted.

![Set-Cookie header](docs/wireshark-set-cookie.png)

After login or register, the server sends the session cookie with
`HttpOnly; SameSite=Lax`. Secure is only on in production.

![Cookie header](docs/wireshark-cookie-request.png)

The browser then sends `securevault.sid` with every request. It's a signed
session ID, so the password is never sent again.

Demo accounts: 
Username: FrontDemo1
Password: FrontDemo1PW!

Contribution log: 
| Name: | Contribution Details: | Percent work done: |
| :---: | :---: | :---: |
| Raiden | Created Github Repo, Wrote basic frame for backend/frontend, Created login and register system, Wrote server-side session system, Wrote workspace + note sharing system. | 33.3% |
| Matthew | Switched the database to Render Postgres, set up Render and Netlify deployment, added rate limiting, error handling, caching headers and password rules, did the Wireshark capture and docs, set up GitLab. | 33.3% |
| Cory | Refactored the React home page into smaller components (WorkspaceList, WorkspacePage, useWorkspaceNotes hook, shared api.js helper). | 33.3% |
**Total: 100%**