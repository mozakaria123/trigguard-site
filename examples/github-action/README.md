# TrigGuard GitHub Action Integration

Request authorization before deployments directly in your GitHub Actions workflow.

## Quick Start

```yaml
name: Deploy to Production

on:
  push:
    branches: [main]

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      
      - name: Request deployment authorization
        id: auth
        run: |
          RESPONSE=$(curl -s -X POST https://api.trigguard.com/execute \
            -H "Authorization: Bearer ${{ secrets.TG_API_KEY }}" \
            -H "Content-Type: application/json" \
            -d '{
              "surface": "deploy.release",
              "action": "promote-to-production",
              "context": {
                "commit": "${{ github.sha }}",
                "branch": "${{ github.ref_name }}",
                "actor": "${{ github.actor }}",
                "repository": "${{ github.repository }}"
              },
              "idempotency_key": "deploy-${{ github.run_id }}"
            }')
          
          DECISION=$(echo $RESPONSE | jq -r '.decision')
          echo "decision=$DECISION" >> $GITHUB_OUTPUT
          echo "receipt=$(echo $RESPONSE | jq -c '.')" >> $GITHUB_OUTPUT
          
          if [ "$DECISION" != "PERMIT" ]; then
            echo "::error::Authorization denied: $DECISION"
            exit 1
          fi
      
      - name: Deploy application
        if: steps.auth.outputs.decision == 'PERMIT'
        run: |
          echo "Deploying with receipt: ${{ steps.auth.outputs.receipt }}"
          # Your deployment commands here
      
      - name: Store receipt
        if: always()
        run: |
          echo '${{ steps.auth.outputs.receipt }}' > deployment-receipt.json
          # Upload to artifact storage or audit system
```

## Environment Setup

1. Create a TrigGuard API key at [trigguardai.com/developers](https://trigguardai.com/developers)
2. Add `TG_API_KEY` to your repository secrets

## Authorization Flow

```
GitHub Actions Workflow
        │
        │  push to main
        ▼
┌─────────────────────┐
│  TrigGuard Check    │
│  POST /execute      │
└─────────────────────┘
        │
        ├── PERMIT → Continue deployment
        ├── BLOCK  → Fail workflow
        └── SILENCE → Fail workflow (fail-closed)
```

## Full Workflow with Matrix Deploy

```yaml
name: Multi-Environment Deploy

on:
  workflow_dispatch:
    inputs:
      environment:
        description: 'Target environment'
        required: true
        type: choice
        options:
          - staging
          - production

jobs:
  authorize:
    runs-on: ubuntu-latest
    outputs:
      decision: ${{ steps.auth.outputs.decision }}
      receipt_id: ${{ steps.auth.outputs.receipt_id }}
    steps:
      - name: Request authorization
        id: auth
        run: |
          RESPONSE=$(curl -s -X POST https://api.trigguard.com/execute \
            -H "Authorization: Bearer ${{ secrets.TG_API_KEY }}" \
            -H "Content-Type: application/json" \
            -d '{
              "surface": "deploy.release",
              "action": "deploy-${{ inputs.environment }}",
              "context": {
                "environment": "${{ inputs.environment }}",
                "triggered_by": "${{ github.actor }}",
                "workflow": "${{ github.workflow }}"
              }
            }')
          
          echo "decision=$(echo $RESPONSE | jq -r '.decision')" >> $GITHUB_OUTPUT
          echo "receipt_id=$(echo $RESPONSE | jq -r '.receipt_id')" >> $GITHUB_OUTPUT

  deploy:
    needs: authorize
    if: needs.authorize.outputs.decision == 'PERMIT'
    runs-on: ubuntu-latest
    environment: ${{ inputs.environment }}
    steps:
      - uses: actions/checkout@v4
      - name: Deploy to ${{ inputs.environment }}
        run: |
          echo "Authorized deployment: ${{ needs.authorize.outputs.receipt_id }}"
          # Deployment logic
```

## Verifying Receipts

After deployment, verify the receipt was legitimately issued:

```bash
# Fetch public keys
curl -s https://api.trigguard.com/.well-known/trigguard/keys.json > keys.json

# Verify receipt signature (using ed25519 verification)
# See: https://trigguardai.com/verify
```

## Decision Types

| Decision | Action | Exit Code |
|----------|--------|-----------|
| PERMIT | Continue workflow | 0 |
| BLOCK | Fail workflow | 1 |
| SILENCE | Fail workflow | 1 |

## Resources

- [Protocol Specification](https://trigguardai.com/docs/protocol/TG-EXECUTION-AUTH-01)
- [Receipt Schema](https://trigguardai.com/docs/protocol/TG-RECEIPT-SCHEMA)
- [Key Discovery](https://trigguardai.com/docs/protocol/TG-KEY-DISCOVERY)
