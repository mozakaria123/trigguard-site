# TrigGuard Website

Infrastructure-grade website for TrigGuard — execution authorization for irreversible actions.

## Structure

```
trigguard-site/
├── src/
│   ├── pages/          # Core site pages
│   ├── seo/            # SEO landing pages
│   ├── components/     # Reusable HTML components
│   ├── styles/         # CSS
│   ├── js/             # JavaScript
│   └── metadata/       # SEO schemas
├── public/             # Static assets
├── docs/               # Protocol documentation
│   ├── protocol/       # API, receipts, verification
│   └── integrations/   # GitHub, Terraform, CI/CD
├── examples/           # Integration examples
└── scripts/            # Build scripts
```

## Development

```bash
# Serve locally
npx serve src/pages

# Or with Python
cd src/pages && python -m http.server 8000
```

## Deployment

Site deploys to Firebase Hosting.

```bash
# Install Firebase CLI
npm install -g firebase-tools

# Login
firebase login

# Deploy
firebase deploy --only hosting
```

## Pages

### Core Pages
- `/` — Homepage
- `/protocol` — Protocol specification
- `/surfaces` — Execution surfaces
- `/verify` — Receipt verification
- `/developers` — Integration guide
- `/contact` — Contact form

### SEO Landing Pages
- `/deployment-authorization`
- `/infrastructure-change-approval`
- `/ci-cd-governance`
- `/signed-execution-receipts`
- `/data-export-authorization`

## Key Messaging

TrigGuard is a deterministic execution authorization layer for irreversible system actions.

**Core surfaces:**
- `deploy.release`
- `infra.apply`
- `artifact.publish`
- `data.export`
- `database.migrate`
- `secrets.access`
- `production.write`

**Key capabilities:**
- `POST /execute` — authorization endpoint
- Signed receipts (Ed25519)
- Offline verification
- `GET /.well-known/trigguard/keys.json`
- GitHub Actions / CI integration

## SEO

- Sitemap: `/sitemap.xml`
- Robots: `/robots.txt`
- Schema: `/src/metadata/schema.json`

## License

Copyright © 2026 TrigGuard AI Limited. All rights reserved.
