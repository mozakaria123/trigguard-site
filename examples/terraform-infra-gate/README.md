# Terraform Infrastructure Gate Example

This example shows how to gate `terraform apply` with TrigGuard.

## Workflow

```yaml
# .github/workflows/terraform.yml
name: Terraform Apply

on:
  push:
    branches: [main]
    paths:
      - 'terraform/**'
      - '.github/workflows/terraform.yml'

jobs:
  plan:
    runs-on: ubuntu-latest
    outputs:
      changes: ${{ steps.plan.outputs.changes }}
      plan_hash: ${{ steps.plan.outputs.hash }}
    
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
          terraform plan -out=plan.tfplan
          terraform show -json plan.tfplan > plan.json
          echo "changes=$(jq '.resource_changes | length' plan.json)" >> $GITHUB_OUTPUT
          echo "hash=$(sha256sum plan.tfplan | cut -d' ' -f1)" >> $GITHUB_OUTPUT
        working-directory: terraform

      - name: Upload Plan
        uses: actions/upload-artifact@v4
        with:
          name: terraform-plan
          path: |
            terraform/plan.tfplan
            terraform/plan.json

  apply:
    needs: plan
    runs-on: ubuntu-latest
    environment: production
    
    steps:
      - uses: actions/checkout@v4

      - name: Download Plan
        uses: actions/download-artifact@v4
        with:
          name: terraform-plan
          path: terraform

      - name: TrigGuard Authorization
        id: auth
        uses: trigguard/authorize@v1
        with:
          api-key: ${{ secrets.TRIGGUARD_API_KEY }}
          surface: infra.apply
          action: terraform-apply
          context: |
            workspace: production
            plan_hash: ${{ needs.plan.outputs.plan_hash }}
            resource_changes: ${{ needs.plan.outputs.changes }}
            actor: ${{ github.actor }}

      - name: Setup Terraform
        uses: hashicorp/setup-terraform@v3

      - name: Terraform Init
        run: terraform init
        working-directory: terraform

      - name: Terraform Apply
        if: steps.auth.outputs.decision == 'PERMIT'
        run: |
          echo "Apply authorized by: ${{ steps.auth.outputs.receipt_id }}"
          terraform apply -auto-approve plan.tfplan
        working-directory: terraform

      - name: Store Receipt
        uses: actions/upload-artifact@v4
        with:
          name: trigguard-receipt-${{ github.run_id }}
          path: ${{ steps.auth.outputs.receipt_path }}
          retention-days: 365
```

## Setup

1. Get a TrigGuard API key
2. Add `TRIGGUARD_API_KEY` to repository secrets
3. Add AWS/GCP credentials for Terraform
4. Add the workflow to `.github/workflows/`

## Policy Configuration

Recommended policies for infrastructure:

- Block destructive changes without approval
- Limit resource changes per apply
- Require change windows for production
- Block IAM/security changes

## Context

The context includes:
- `plan_hash` — SHA-256 of the plan file
- `resource_changes` — Number of resources changed
- `workspace` — Terraform workspace
- `actor` — GitHub user who triggered the workflow
