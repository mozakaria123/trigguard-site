# Terraform Integration

Gate Terraform apply with TrigGuard authorization.

## Overview

Add TrigGuard to your Terraform CI/CD pipeline to authorize `terraform apply` before it executes. Block destructive changes, enforce change windows, and create audit trails.

## CI/CD Integration

### GitHub Actions

```yaml
name: Terraform Apply

on:
  push:
    branches: [main]
    paths:
      - 'terraform/**'

jobs:
  apply:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - name: Setup Terraform
        uses: hashicorp/setup-terraform@v3

      - name: Terraform Init
        run: terraform init
        working-directory: terraform

      - name: Terraform Plan
        id: plan
        run: |
          terraform plan -out=plan.tfplan -json > plan.json
          echo "changes=$(jq '.resource_changes | length' plan.json)" >> $GITHUB_OUTPUT
          echo "hash=$(sha256sum plan.tfplan | cut -d' ' -f1)" >> $GITHUB_OUTPUT
        working-directory: terraform

      - name: TrigGuard Authorization
        id: auth
        uses: trigguard/authorize@v1
        with:
          api-key: ${{ secrets.TRIGGUARD_API_KEY }}
          surface: infra.apply
          action: terraform-apply
          context: |
            workspace: production
            plan_hash: ${{ steps.plan.outputs.hash }}
            resource_changes: ${{ steps.plan.outputs.changes }}
            actor: ${{ github.actor }}

      - name: Terraform Apply
        if: steps.auth.outputs.decision == 'PERMIT'
        run: |
          echo "Authorized by receipt: ${{ steps.auth.outputs.receipt_id }}"
          terraform apply -auto-approve plan.tfplan
        working-directory: terraform

      - name: Store Receipt
        uses: actions/upload-artifact@v4
        with:
          name: terraform-receipt-${{ github.run_id }}
          path: ${{ steps.auth.outputs.receipt_path }}
```

### GitLab CI

```yaml
stages:
  - plan
  - authorize
  - apply

terraform-plan:
  stage: plan
  script:
    - terraform init
    - terraform plan -out=plan.tfplan
    - terraform show -json plan.tfplan > plan.json
  artifacts:
    paths:
      - plan.tfplan
      - plan.json

trigguard-authorize:
  stage: authorize
  script:
    - |
      CHANGES=$(jq '.resource_changes | length' plan.json)
      HASH=$(sha256sum plan.tfplan | cut -d' ' -f1)
      
      RESPONSE=$(curl -s -X POST https://api.trigguard.com/execute \
        -H "Authorization: Bearer $TRIGGUARD_API_KEY" \
        -H "Content-Type: application/json" \
        -d "{
          \"surface\": \"infra.apply\",
          \"action\": \"terraform-apply\",
          \"context\": {
            \"workspace\": \"production\",
            \"plan_hash\": \"$HASH\",
            \"resource_changes\": $CHANGES
          }
        }")
      
      DECISION=$(echo $RESPONSE | jq -r '.decision')
      echo "TrigGuard decision: $DECISION"
      
      if [ "$DECISION" != "PERMIT" ]; then
        echo "Authorization denied"
        exit 1
      fi
      
      echo $RESPONSE > receipt.json
  artifacts:
    paths:
      - receipt.json

terraform-apply:
  stage: apply
  script:
    - terraform apply -auto-approve plan.tfplan
  dependencies:
    - terraform-plan
    - trigguard-authorize
```

## CLI Wrapper

Use the TrigGuard CLI to wrap terraform commands:

```bash
# Install CLI
curl -sSL https://get.trigguard.com | sh

# Configure
export TRIGGUARD_API_KEY="tg_key_..."

# Wrap terraform apply
tg exec --surface infra.apply --action terraform-apply \
  --context '{"workspace": "production"}' \
  -- terraform apply plan.tfplan
```

## Policy Examples

### Block Destructive Changes

Block applies that delete resources without explicit approval:

```json
{
  "surface": "infra.apply",
  "rules": [
    {
      "condition": "context.deletes > 0",
      "action": "BLOCK",
      "reason": "Destructive changes require approval"
    }
  ]
}
```

### Change Windows

Only allow applies during maintenance windows:

```json
{
  "surface": "infra.apply",
  "rules": [
    {
      "condition": "!is_maintenance_window()",
      "action": "BLOCK",
      "reason": "Applies only allowed during maintenance windows"
    }
  ]
}
```

### Resource Limits

Block applies that change too many resources:

```json
{
  "surface": "infra.apply",
  "rules": [
    {
      "condition": "context.resource_changes > 50",
      "action": "BLOCK",
      "reason": "Large change — requires manual review"
    }
  ]
}
```

## Plan Context

Include relevant plan information in the authorization context:

| Field | Description |
|-------|-------------|
| `workspace` | Terraform workspace name |
| `plan_hash` | SHA-256 of the plan file |
| `resource_changes` | Number of resources changed |
| `creates` | Number of resources created |
| `updates` | Number of resources updated |
| `deletes` | Number of resources deleted |
| `drift` | Whether drift was detected |

## Best Practices

1. **Hash the plan file**: Include `plan_hash` in context to prove the apply matches the plan
2. **Store receipts**: Keep receipts with your Terraform state history
3. **Use workspaces**: Different policies for production vs staging
4. **Include resource counts**: Block large changes automatically
