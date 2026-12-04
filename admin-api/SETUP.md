# Private Admin API — Manual Setup & Deployment Guide

This guide walks through deploying `admin-api/` on Cloudflare Workers behind **Cloudflare Access** with a scoped **GitHub App**.

> **Security note:** Never paste private keys, installation tokens, or secrets into chat, Git commits, or `wrangler.toml`. Always set them directly on your machine using `wrangler secret put`.

---

## 1. Prerequisites

- A Cloudflare account managing your domain (e.g., `yourdomain.in`) with **Zero Trust (Cloudflare Access)** enabled (included on Cloudflare's free tier).
- The project repository hosted on GitHub with `main` as the production branch.
- Node.js 22+ and Wrangler authenticated locally (`npx wrangler login`).

---

## 2. Create & Install the GitHub App

1. Open **GitHub → Settings → Developer settings → GitHub Apps → New GitHub App**.
2. Fill in:
   - **GitHub App name:** e.g., `Daily Edition Admin Publisher`
   - **Homepage URL:** your private admin URL (e.g., `https://admin.yourdomain.in`)
   - **Webhook:** Uncheck **Active** (the Worker does not need GitHub webhooks).
3. Under **Repository permissions**, grant **only**:
   - **Contents:** `Read and write`
   - Leave all other permissions as `No access`.
4. Under **Where can this GitHub App be installed?**, choose **Only on this account**.
5. Click **Create GitHub App**.
6. Note the numeric **App ID** shown at the top of the app settings page.
7. Scroll to **Private keys** and click **Generate a private key**. Save the downloaded `.pem` file securely on your computer (both PKCS#1 `BEGIN RSA PRIVATE KEY` and PKCS#8 `BEGIN PRIVATE KEY` formats are supported directly by `admin-api`).
8. Click **Install App** in the left sidebar → install it on **Only select repositories** → pick **only** this repository.
9. After installation, inspect the browser URL (`https://github.com/settings/installations/<INSTALLATION_ID>`) and record the numeric **Installation ID**.

> **Why not a Personal Access Token (PAT)?** A GitHub App issues short-lived (~1 hour) tokens scoped strictly to `contents: write` on a single repository and is not tied to your personal GitHub account permissions.

---

## 3. Configure Cloudflare Access (Zero Trust)

1. Open **Cloudflare Dashboard → Zero Trust → Access → Applications → Add an application → Self-hosted**.
2. Configure the application:
   - **Application name:** `The Daily Edition Admin API`
   - **Subdomain / Domain:** e.g., `admin-api.yourdomain.in` (same custom domain you will attach to the Worker).
   - **Session Duration:** `24 hours` (or shorter if preferred).
3. Create an **Allow** policy:
   - **Policy name:** `Owner Allowlist`
   - **Action:** `Allow`
   - **Include → Emails:** add your exact owner email address(es).
4. Choose your preferred login method (Google, GitHub, One-Time PIN, or Passkey).
5. Save the application and record:
   - **Team domain:** `https://<your-team-name>.cloudflareaccess.com` (found under Zero Trust → Settings → Custom Pages / Team Domain).
   - **Application Audience (AUD) Tag:** shown in the application overview (`ACCESS_AUD`).

---

## 4. Configure Cloudflare Rate Limiting (Recommended Defense-in-Depth)

Cloudflare Workers share no single-instance counter across PoPs without Durable Objects. Add a **Cloudflare WAF Rate Limiting Rule** on your zone for `admin-api.yourdomain.in`:

- **Match:** `Hostname equals admin-api.yourdomain.in`
- **Limit:** e.g., `60 requests per 1 minute` per IP (stricter rule: `20 POST requests per 1 minute` on `/api/images` and `/api/products`).
- **Action:** `Block` for 60 seconds.

---

## 5. Configure `admin-api/wrangler.toml` (Non-Secret Vars & Custom Route)

In [admin-api/wrangler.toml](file:///d:/monarch/deals/admin-api/wrangler.toml):

1. Keep `workers_dev = false` and `preview_urls = false` so no public `*.workers.dev` URL is exposed.
2. Attach your private custom domain route:

```toml
routes = [
  { pattern = "admin-api.yourdomain.in/*", zone_name = "yourdomain.in" }
]
```

3. Fill in the non-secret `[vars]` values:
   - `GITHUB_REPO_OWNER` — your GitHub username or org
   - `GITHUB_REPO_NAME` — your repository name
   - `GITHUB_BRANCH` — `main`
   - `ADMIN_ORIGIN` — exact future admin frontend origin (e.g., `https://admin.yourdomain.in`, no trailing slash, never `*`)
   - `ACCESS_TEAM_DOMAIN` — `https://<your-team-name>.cloudflareaccess.com`
   - `ACCESS_AUD` — your Cloudflare Access Application AUD tag

---

## 6. Set Encrypted Worker Secrets

From `d:\monarch\deals\admin-api`, run each command locally (Wrangler prompts securely without saving to disk):

```bash
cd admin-api
npm install

npx wrangler secret put ADMIN_EMAIL_ALLOWLIST
# Enter comma-separated owner email(s), e.g.: you@yourdomain.in

npx wrangler secret put GITHUB_APP_ID
# Enter the numeric GitHub App ID

npx wrangler secret put GITHUB_INSTALLATION_ID
# Enter the numeric Installation ID

# Pipe the downloaded .pem file directly into Wrangler (PowerShell):
Get-Content -Raw C:\path\to\your-app.private-key.pem | npx wrangler secret put GITHUB_APP_PRIVATE_KEY
```

---

## 7. Deploy & Verify

1. Run local checks first:
   ```bash
   cd admin-api
   npm run typecheck
   npm test
   ```
2. Deploy the Worker:
   ```bash
   npx wrangler deploy
   ```
3. Verify unauthenticated access is rejected (`401` / Access login redirect):
   ```bash
   curl -i https://admin-api.yourdomain.in/api/health
   ```
4. Verify authenticated access through your browser after logging in via Cloudflare Access:
   - Open `https://admin-api.yourdomain.in/api/health` → expect `200 OK` with `{ "status": "ok", "service": "daily-edition-admin-api", "version": "0.1.0" }`.
   - Open `https://admin-api.yourdomain.in/api/catalog` → expect `200 OK` with `headSha`, `products`, `categories`, `stores`, `budgets`, `images`, `guides`, and `comparisons`.
5. Confirm `workers.dev` is disabled in **Cloudflare Dashboard → Workers & Pages → daily-edition-admin-api → Settings → Domains & Routes**.
