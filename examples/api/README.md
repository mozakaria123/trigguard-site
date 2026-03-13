# TrigGuard API Examples

Direct API integration examples using curl and common languages.

## Authentication

All requests require a Bearer token:

```bash
Authorization: Bearer $TG_API_KEY
```

Get your API key at [trigguardai.com/developers](https://trigguardai.com/developers)

---

## POST /execute

Request authorization for an action.

### Basic Request

```bash
curl -X POST https://api.trigguard.com/execute \
  -H "Authorization: Bearer $TG_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "surface": "deploy.release",
    "action": "promote-to-production",
    "context": {
      "commit": "a1b2c3d4",
      "environment": "production"
    }
  }'
```

### Response: PERMIT

```json
{
  "decision": "PERMIT",
  "receipt_id": "rcpt_7f3a9c2b1d4e5f6a",
  "timestamp": "2026-03-13T14:22:00.000Z",
  "expires_at": "2026-03-13T14:32:00.000Z",
  "surface": "deploy.release",
  "context_hash": "sha256:e3b0c442...",
  "signature": "ed25519:af39c8e7b2d1f4a6...",
  "key_id": "tg_prod_01"
}
```

### Response: BLOCK

```json
{
  "decision": "BLOCK",
  "receipt_id": "rcpt_5e2b8d1a",
  "reason": "policy_violation",
  "policy_id": "prod-deploy-hours",
  "message": "Production deploys blocked outside business hours",
  "timestamp": "2026-03-13T02:15:00.000Z",
  "signature": "ed25519:1a2b3c4d...",
  "key_id": "tg_prod_01"
}
```

### Response: SILENCE

```json
{
  "decision": "SILENCE",
  "receipt_id": "rcpt_9d8e7f6a",
  "reason": "evaluation_failed",
  "message": "Insufficient context for policy evaluation",
  "timestamp": "2026-03-13T14:22:00.000Z"
}
```

---

## Authorization Surfaces

### Deploy

```bash
curl -X POST https://api.trigguard.com/execute \
  -H "Authorization: Bearer $TG_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "surface": "deploy.release",
    "action": "production-deploy",
    "context": {
      "version": "2.1.0",
      "commit": "abc123",
      "deployer": "ci-bot"
    }
  }'
```

### Infrastructure

```bash
curl -X POST https://api.trigguard.com/execute \
  -H "Authorization: Bearer $TG_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "surface": "infra.apply",
    "action": "terraform-apply",
    "context": {
      "workspace": "production",
      "changes": {
        "add": ["aws_instance.app"],
        "modify": ["aws_security_group.web"],
        "destroy": []
      }
    }
  }'
```

### Database Migration

```bash
curl -X POST https://api.trigguard.com/execute \
  -H "Authorization: Bearer $TG_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "surface": "database.migrate",
    "action": "schema-migration",
    "context": {
      "migration_id": "20260313_add_users_table",
      "database": "production",
      "destructive": false
    }
  }'
```

### Secrets Access

```bash
curl -X POST https://api.trigguard.com/execute \
  -H "Authorization: Bearer $TG_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "surface": "secrets.access",
    "action": "decrypt",
    "context": {
      "secret_id": "prod/database/password",
      "accessor": "deploy-pipeline",
      "purpose": "database-connection"
    }
  }'
```

### Data Export

```bash
curl -X POST https://api.trigguard.com/execute \
  -H "Authorization: Bearer $TG_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "surface": "data.export",
    "action": "bulk-export",
    "context": {
      "table": "users",
      "row_count": 50000,
      "destination": "s3://exports/users.csv",
      "requester": "analytics-team"
    }
  }'
```

---

## Key Discovery

Fetch public keys for receipt verification:

```bash
curl https://api.trigguard.com/.well-known/trigguard/keys.json
```

Response:

```json
{
  "keys": [
    {
      "key_id": "tg_prod_01",
      "algorithm": "Ed25519",
      "public_key": "MCowBQYDK2VwAyEA...",
      "status": "active",
      "created_at": "2026-03-01T00:00:00Z",
      "expires_at": "2026-06-01T00:00:00Z"
    }
  ],
  "issuer": "https://api.trigguard.com",
  "documentation": "https://trigguardai.com/protocol"
}
```

---

## Idempotency

Prevent duplicate authorizations with idempotency keys:

```bash
curl -X POST https://api.trigguard.com/execute \
  -H "Authorization: Bearer $TG_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "surface": "deploy.release",
    "action": "production-deploy",
    "context": { "version": "2.1.0" },
    "idempotency_key": "deploy-2026-03-13-v2.1.0"
  }'
```

Same request with same key returns cached response.

---

## Language Examples

### Python

```python
import requests
import os

def request_authorization(surface, action, context):
    response = requests.post(
        "https://api.trigguard.com/execute",
        headers={
            "Authorization": f"Bearer {os.environ['TG_API_KEY']}",
            "Content-Type": "application/json"
        },
        json={
            "surface": surface,
            "action": action,
            "context": context
        }
    )
    
    result = response.json()
    
    if result["decision"] != "PERMIT":
        raise Exception(f"Authorization denied: {result['decision']}")
    
    return result

# Usage
receipt = request_authorization(
    surface="deploy.release",
    action="production-deploy",
    context={"version": "2.1.0", "commit": "abc123"}
)
print(f"Authorized: {receipt['receipt_id']}")
```

### Node.js

```javascript
const https = require('https');

async function requestAuthorization(surface, action, context) {
  const response = await fetch('https://api.trigguard.com/execute', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${process.env.TG_API_KEY}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ surface, action, context })
  });
  
  const result = await response.json();
  
  if (result.decision !== 'PERMIT') {
    throw new Error(`Authorization denied: ${result.decision}`);
  }
  
  return result;
}

// Usage
const receipt = await requestAuthorization(
  'deploy.release',
  'production-deploy',
  { version: '2.1.0', commit: 'abc123' }
);
console.log(`Authorized: ${receipt.receipt_id}`);
```

### Go

```go
package main

import (
    "bytes"
    "encoding/json"
    "fmt"
    "net/http"
    "os"
)

type AuthRequest struct {
    Surface string                 `json:"surface"`
    Action  string                 `json:"action"`
    Context map[string]interface{} `json:"context"`
}

type AuthResponse struct {
    Decision  string `json:"decision"`
    ReceiptID string `json:"receipt_id"`
    Signature string `json:"signature"`
}

func RequestAuthorization(surface, action string, context map[string]interface{}) (*AuthResponse, error) {
    reqBody, _ := json.Marshal(AuthRequest{
        Surface: surface,
        Action:  action,
        Context: context,
    })

    req, _ := http.NewRequest("POST", "https://api.trigguard.com/execute", bytes.NewBuffer(reqBody))
    req.Header.Set("Authorization", "Bearer "+os.Getenv("TG_API_KEY"))
    req.Header.Set("Content-Type", "application/json")

    resp, err := http.DefaultClient.Do(req)
    if err != nil {
        return nil, err
    }
    defer resp.Body.Close()

    var result AuthResponse
    json.NewDecoder(resp.Body).Decode(&result)

    if result.Decision != "PERMIT" {
        return nil, fmt.Errorf("authorization denied: %s", result.Decision)
    }

    return &result, nil
}
```

---

## Error Codes

| HTTP Status | Code | Description |
|-------------|------|-------------|
| 400 | `invalid_request` | Malformed request body |
| 401 | `unauthorized` | Invalid or missing API key |
| 403 | `blocked` | Authorization denied (BLOCK decision) |
| 429 | `rate_limited` | Too many requests |
| 500 | `internal_error` | Server error |
| 503 | `silence` | Evaluation not possible |

---

## Resources

- [Protocol Specification](https://trigguardai.com/docs/protocol/TG-EXECUTION-AUTH-01)
- [Receipt Schema](https://trigguardai.com/docs/protocol/TG-RECEIPT-SCHEMA)
- [Key Discovery](https://trigguardai.com/docs/protocol/TG-KEY-DISCOVERY)
- [Verify Receipts](https://trigguardai.com/verify)
