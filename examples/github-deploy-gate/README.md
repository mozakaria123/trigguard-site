# GitHub Deploy Gate Example

This example shows how to gate production deployments with TrigGuard.

## Workflow

```yaml
# .github/workflows/deploy.yml
name: Deploy to Production

on:
  push:
    branches: [main]

jobs:
  deploy:
    runs-on: ubuntu-latest
    environment: production
    
    steps:
      - uses: actions/checkout@v4

      - name: Build
        run: npm run build

      - name: TrigGuard Authorization
        id: auth
        uses: trigguard/authorize@v1
        with:
          api-key: ${{ secrets.TRIGGUARD_API_KEY }}
          surface: deploy.release
          action: deploy-production
          context: |
            commit: ${{ github.sha }}
            branch: ${{ github.ref_name }}
            actor: ${{ github.actor }}
            repository: ${{ github.repository }}

      - name: Deploy
        if: steps.auth.outputs.decision == 'PERMIT'
        run: |
          echo "Deployment authorized"
          echo "Receipt: ${{ steps.auth.outputs.receipt_id }}"
          ./deploy.sh production

      - name: Store Receipt
        if: always()
        uses: actions/upload-artifact@v4
        with:
          name: trigguard-receipt-${{ github.run_id }}
          path: ${{ steps.auth.outputs.receipt_path }}
          retention-days: 365
```

## Setup

1. Get a TrigGuard API key
2. Add `TRIGGUARD_API_KEY` to repository secrets
3. Add the workflow to `.github/workflows/`
4. Push to main branch

## Policy Configuration

Configure policies in TrigGuard to control when deploys are allowed:

- Business hours only
- Main branch only
- Require approval for certain actors
- Rate limit deploys

## Receipts

Every deploy produces a signed receipt. Store it as a workflow artifact for compliance and auditing.
