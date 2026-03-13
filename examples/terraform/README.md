# TrigGuard Terraform Integration

Request authorization before applying infrastructure changes.

## Quick Start

### Using a null_resource with local-exec

```hcl
variable "tg_api_key" {
  description = "TrigGuard API key"
  type        = string
  sensitive   = true
}

resource "null_resource" "trigguard_auth" {
  triggers = {
    # Re-authorize when plan changes
    plan_hash = sha256(jsonencode(local.infrastructure_config))
  }

  provisioner "local-exec" {
    command = <<-EOT
      RESPONSE=$(curl -s -X POST https://api.trigguard.com/execute \
        -H "Authorization: Bearer ${var.tg_api_key}" \
        -H "Content-Type: application/json" \
        -d '{
          "surface": "infra.apply",
          "action": "terraform-apply",
          "context": {
            "workspace": "${terraform.workspace}",
            "module": "${path.module}",
            "plan_hash": "${sha256(jsonencode(local.infrastructure_config))}"
          }
        }')
      
      DECISION=$(echo $RESPONSE | jq -r '.decision')
      
      if [ "$DECISION" != "PERMIT" ]; then
        echo "TrigGuard authorization denied: $DECISION" >&2
        exit 1
      fi
      
      echo $RESPONSE > trigguard-receipt.json
    EOT
  }
}

# Your resources depend on authorization
resource "aws_instance" "app" {
  depends_on = [null_resource.trigguard_auth]
  
  ami           = var.ami_id
  instance_type = var.instance_type
  
  tags = {
    Name = "app-server"
  }
}
```

## Pre-Apply Script

For CI/CD pipelines, authorize before `terraform apply`:

```bash
#!/bin/bash
# scripts/authorize-apply.sh

set -e

TG_API_KEY="${TG_API_KEY:?TG_API_KEY environment variable required}"
WORKSPACE="${TF_WORKSPACE:-default}"

# Get plan summary
PLAN_SUMMARY=$(terraform show -json tfplan | jq -c '{
  add: [.resource_changes[] | select(.change.actions | contains(["create"])) | .address],
  change: [.resource_changes[] | select(.change.actions | contains(["update"])) | .address],
  destroy: [.resource_changes[] | select(.change.actions | contains(["delete"])) | .address]
}')

# Request authorization
RESPONSE=$(curl -s -X POST https://api.trigguard.com/execute \
  -H "Authorization: Bearer $TG_API_KEY" \
  -H "Content-Type: application/json" \
  -d "{
    \"surface\": \"infra.apply\",
    \"action\": \"terraform-apply\",
    \"context\": {
      \"workspace\": \"$WORKSPACE\",
      \"changes\": $PLAN_SUMMARY
    }
  }")

DECISION=$(echo $RESPONSE | jq -r '.decision')
RECEIPT_ID=$(echo $RESPONSE | jq -r '.receipt_id')

echo "TrigGuard Decision: $DECISION"
echo "Receipt ID: $RECEIPT_ID"

if [ "$DECISION" != "PERMIT" ]; then
  echo "Authorization denied. Aborting apply."
  exit 1
fi

# Store receipt
echo $RESPONSE > .trigguard-receipt.json

# Proceed with apply
terraform apply -auto-approve tfplan
```

## Usage in CI/CD

```yaml
# .github/workflows/terraform.yml
name: Terraform Apply

on:
  push:
    branches: [main]
    paths: ['infrastructure/**']

jobs:
  apply:
    runs-on: ubuntu-latest
    defaults:
      run:
        working-directory: infrastructure
    
    steps:
      - uses: actions/checkout@v4
      
      - uses: hashicorp/setup-terraform@v3
      
      - name: Terraform Init
        run: terraform init
      
      - name: Terraform Plan
        run: terraform plan -out=tfplan
      
      - name: Authorize Apply
        env:
          TG_API_KEY: ${{ secrets.TG_API_KEY }}
        run: |
          RESPONSE=$(curl -s -X POST https://api.trigguard.com/execute \
            -H "Authorization: Bearer $TG_API_KEY" \
            -H "Content-Type: application/json" \
            -d '{
              "surface": "infra.apply",
              "action": "terraform-apply",
              "context": {
                "repository": "${{ github.repository }}",
                "commit": "${{ github.sha }}",
                "actor": "${{ github.actor }}"
              }
            }')
          
          DECISION=$(echo $RESPONSE | jq -r '.decision')
          if [ "$DECISION" != "PERMIT" ]; then
            echo "::error::TrigGuard denied: $DECISION"
            exit 1
          fi
      
      - name: Terraform Apply
        run: terraform apply -auto-approve tfplan
```

## Authorization Flow

```
terraform plan
       │
       ▼
┌─────────────────────┐
│  TrigGuard Check    │
│  surface: infra.apply
└─────────────────────┘
       │
       ├── PERMIT → terraform apply
       ├── BLOCK  → abort
       └── SILENCE → abort (fail-closed)
```

## Custom Provider (Advanced)

For deeper integration, use a custom Terraform provider:

```hcl
terraform {
  required_providers {
    trigguard = {
      source  = "trigguard/trigguard"
      version = "~> 1.0"
    }
  }
}

provider "trigguard" {
  api_key = var.tg_api_key
}

data "trigguard_authorization" "infra" {
  surface = "infra.apply"
  action  = "terraform-apply"
  
  context = {
    workspace = terraform.workspace
    module    = path.module
  }
}

# Fail if not authorized
resource "null_resource" "check_auth" {
  count = data.trigguard_authorization.infra.decision == "PERMIT" ? 0 : 1
  
  provisioner "local-exec" {
    command = "echo 'Not authorized' && exit 1"
  }
}
```

## Surfaces for Infrastructure

| Surface | Use Case |
|---------|----------|
| `infra.apply` | Terraform/Pulumi apply |
| `infra.destroy` | Resource destruction |
| `infra.import` | State imports |
| `database.migrate` | Schema changes |

## Resources

- [Protocol Specification](https://trigguardai.com/docs/protocol/TG-EXECUTION-AUTH-01)
- [Surfaces Documentation](https://trigguardai.com/surfaces)
