# GitHub Action Integration

Add TrigGuard authorization to GitHub Actions workflows.

## Installation

```yaml
- name: TrigGuard Authorization
  uses: trigguard/authorize@v1
  with:
    api-key: ${{ secrets.TRIGGUARD_API_KEY }}
    surface: deploy.release
    action: promote-to-production
```

## Inputs

| Input | Required | Description |
|-------|----------|-------------|
| `api-key` | Yes | TrigGuard API key |
| `surface` | Yes | Execution surface |
| `action` | Yes | Specific action |
| `context` | No | YAML/JSON context object |
| `fail-on-block` | No | Exit with error on BLOCK (default: true) |
| `timeout` | No | Request timeout in seconds (default: 30) |

## Outputs

| Output | Description |
|--------|-------------|
| `decision` | PERMIT, BLOCK, or SILENCE |
| `receipt_id` | Receipt identifier |
| `receipt_path` | Path to receipt JSON file |
| `reason` | (BLOCK only) Reason for denial |

## Examples

### Basic Deploy Gate

```yaml
name: Deploy

on:
  push:
    branches: [main]

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - name: TrigGuard Authorization
        id: auth
        uses: trigguard/authorize@v1
        with:
          api-key: ${{ secrets.TRIGGUARD_API_KEY }}
          surface: deploy.release
          action: deploy-production

      - name: Deploy
        if: steps.auth.outputs.decision == 'PERMIT'
        run: ./deploy.sh
```

### With Context

```yaml
- name: TrigGuard Authorization
  uses: trigguard/authorize@v1
  with:
    api-key: ${{ secrets.TRIGGUARD_API_KEY }}
    surface: deploy.release
    action: promote-to-production
    context: |
      commit: ${{ github.sha }}
      branch: ${{ github.ref_name }}
      actor: ${{ github.actor }}
      environment: production
```

### Store Receipt as Artifact

```yaml
- name: TrigGuard Authorization
  id: auth
  uses: trigguard/authorize@v1
  with:
    api-key: ${{ secrets.TRIGGUARD_API_KEY }}
    surface: deploy.release
    action: deploy-production

- name: Store Receipt
  uses: actions/upload-artifact@v4
  with:
    name: trigguard-receipt-${{ github.run_id }}
    path: ${{ steps.auth.outputs.receipt_path }}
    retention-days: 90
```

### Continue on BLOCK

```yaml
- name: TrigGuard Authorization
  id: auth
  uses: trigguard/authorize@v1
  with:
    api-key: ${{ secrets.TRIGGUARD_API_KEY }}
    surface: deploy.release
    action: deploy-production
    fail-on-block: false

- name: Handle Block
  if: steps.auth.outputs.decision == 'BLOCK'
  run: |
    echo "Deployment blocked: ${{ steps.auth.outputs.reason }}"
    # Notify team, create ticket, etc.
```

### Matrix Builds

```yaml
jobs:
  deploy:
    strategy:
      matrix:
        environment: [staging, production]
    steps:
      - name: TrigGuard Authorization
        uses: trigguard/authorize@v1
        with:
          api-key: ${{ secrets.TRIGGUARD_API_KEY }}
          surface: deploy.release
          action: deploy-${{ matrix.environment }}
          context: |
            environment: ${{ matrix.environment }}
```

## OIDC Authentication (coming soon)

Use GitHub's OIDC provider instead of static API keys:

```yaml
- name: TrigGuard Authorization
  uses: trigguard/authorize@v1
  with:
    use-oidc: true
    surface: deploy.release
    action: deploy-production
```

## Troubleshooting

### Action times out

Increase the timeout:

```yaml
with:
  timeout: 60
```

### BLOCK but no reason

Check if the API key has permission to view policy details.

### Receipt not saved

Ensure the workflow has write permissions:

```yaml
permissions:
  contents: read
  actions: write
```
