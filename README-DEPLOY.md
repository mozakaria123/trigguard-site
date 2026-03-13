# Deploy — TrigGuard site

**One repo only.** Open Cursor with **trigguard-site** as the folder. Do not open the main TrigGuard repo.

**Runbook:** [docs/SITE_DEPLOY_RUNBOOK.md](docs/SITE_DEPLOY_RUNBOOK.md)

Follow the steps there in order. Two paste blocks (audit, then external audit) live inside the runbook.

**Deploy (preview first):** `firebase hosting:channel:deploy preview` → check preview URL → then `firebase deploy --only hosting`. See runbook for full sequence.

**Post-deploy:** Verify the five URLs listed in the runbook, then run the external-audit prompt.
