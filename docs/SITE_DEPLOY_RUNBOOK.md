# TrigGuard site — deploy runbook

⚠️ **Always open Cursor with the trigguard-site folder ONLY.**  
Do not open the main TrigGuard repo when deploying the website.

---

## 1. Correct structure

You have two separate repos:

| Repo | Purpose |
|------|--------|
| **TrigGuard/** | Core system |
| **trigguard-site/** | Website |

Deployment only concerns **trigguard-site**. This runbook lives inside that repo so Cursor never sees both repos in one workspace.

---

## 2. Workflow (do this exactly)

### Step 1 — Open Cursor with the site repo only

1. **Open Folder**
2. Select: `/Users/mohamed_salem/Desktop/trigguard-site`

Cursor should now see:

- `firebase.json`
- `src/`
- `docs/`
- `openapi.yaml`
- `README.md`

### Step 2 — Open the runbook

Open: **`docs/SITE_DEPLOY_RUNBOOK.md`**

### Step 3 — Paste the audit block into Cursor chat

Copy the block below and paste it into Cursor. Cursor must:

- scan repo
- check hosting config
- validate endpoints
- verify CSP
- verify headers
- detect broken links

**Important: NO FILE MODIFICATIONS. Only audit.** Report findings and, at the end, state whether deploy is safe and give the exact deploy commands.

---

**Paste block 1 — Full audit (report only)**

```
You are auditing the TrigGuard site repo for a safe production deploy. Do NOT modify any files.

1. Scan the repo: confirm structure (firebase.json, src/, docs/, openapi.yaml, README.md) and that the site is self-contained.
2. Check Firebase hosting config: rewrites, headers, and that critical paths (e.g. openapi.yaml, .well-known) are correct.
3. Validate endpoints: ensure documented endpoints (e.g. /execute, /.well-known/trigguard/keys.json, security.txt) are reachable or correctly configured for post-deploy.
4. Verify CSP and security-related headers in config.
5. Verify headers (e.g. X-Frame-Options, security.txt) where configured.
6. Detect broken links in key pages (e.g. from README, main nav, docs).

Report only. At the end, state whether deploy is safe and give the exact Firebase deploy commands to run.
```

---

### Step 4 — Deploy safely (preview first)

**Do not deploy directly to live.** Use a preview channel so the live site stays untouched.

1. **Local preview first** (optional but recommended):

   ```bash
   firebase serve
   ```

   Or: `firebase emulators:start`  
   Open: **http://localhost:5000**  
   If it looks fine locally, it will look the same when deployed.

2. **Deploy to a preview channel** (only when Cursor confirms deploy is safe):

   ```bash
   firebase login
   firebase hosting:channel:deploy preview
   ```

   You get a temporary URL like: `https://trigguardai--preview-abc123.web.app`

   Check on the preview:
   - `/architecture`
   - `/api-reference`
   - `/openapi.yaml`
   - `/.well-known/security.txt`

   If something is wrong, fix the file and run `firebase hosting:channel:deploy preview` again. No impact on production.

3. **When the preview looks good, deploy to production:**

   ```bash
   firebase deploy --only hosting
   ```

   Static hosting overwrites the previous deploy. Updates go global in about 30–60 seconds. No downtime. If something breaks later, fix the file and run the same command again.

### Step 5 — Verify these five URLs (production)

If all load correctly, the site is fully deployed.

| Check | URL |
|-------|-----|
| Homepage | https://trigguardai.com |
| OpenAPI | https://trigguardai.com/openapi.yaml |
| Security | https://trigguardai.com/.well-known/security.txt |
| API reference | https://trigguardai.com/api-reference |
| Architecture | https://trigguardai.com/architecture |

### Step 6 — Run the external audit

Paste the second prompt into Cursor to simulate a real developer evaluation.

---

**Paste block 2 — External audit**

```
Act as an external infrastructure engineer evaluating trigguardai.com.

Audit:
- developer onboarding
- documentation clarity
- API contract quality
- security posture
- protocol credibility
- operational transparency

Score each from 1–10.

List anything that would cause an engineer to distrust this platform.
```

---

## 3. What can break (and how to fix)

- **CSS path issues** — e.g. `/css/style.css` when the real path is `/src/css/style.css`. Fix paths in HTML or rewrites.
- **Firebase rewrites** — If routes like `/architecture` 404, check `firebase.json` and ensure each path has a rewrite (e.g. `"source": "/architecture", "destination": "/src/pages/architecture.html"`). A catch-all `"source": "**", "destination": "/index.html"` can work for SPAs; for static HTML you need explicit rewrites.
- **CSP blocking scripts** — If animations or fonts fail, relax Content-Security-Policy in `firebase.json` headers. Allow `cdnjs.cloudflare.com`, `fonts.googleapis.com`, `fonts.gstatic.com` where needed.

Deploying again overwrites the previous deploy. Fix the file, run `firebase deploy --only hosting`, and the site updates in ~30–60 seconds. No downtime.

---

## 4. Reality check

The website layer is complete. No more pages are needed.

**Mindset:** A slightly ugly site is not a real risk. Engineers care far more about:

- **openapi.yaml**
- **protocol**
- **execute endpoint**
- **keys.json**

…than visual polish.

Credibility is determined by three things:

- **POST /execute**
- **GET /.well-known/trigguard/keys.json**
- **Verification logic**

That’s where engineers will judge the system.

---

## 5. Recommended next move after deployment

1. Commit the site repo.
2. Tag the version (locks the public platform surface):

   ```bash
   git tag v0.1-platform-site
   git push origin v0.1-platform-site
   ```

3. Move focus entirely to: **runtime / protocol / verification**.
