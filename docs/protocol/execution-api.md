# Execution API

TrigGuard exposes a single execution authorization endpoint. All authorization requests go through this endpoint.

## POST /execute

Request authorization for an irreversible action.

### Request

```http
POST https://api.trigguard.com/execute
Authorization: Bearer <api_key>
Content-Type: application/json
```

### Request Body

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `surface` | string | Yes | Execution surface (e.g., `deploy.release`, `infra.apply`) |
| `action` | string | Yes | Specific action being authorized |
| `context` | object | No | Additional context about the action |
| `idempotency_key` | string | No | Unique key to prevent duplicate authorizations |

### Example Request

```json
{
  "surface": "deploy.release",
  "action": "promote-to-production",
  "context": {
    "commit": "a1b2c3d4",
    "branch": "main",
    "environment": "production",
    "actor": "ci-bot"
  },
  "idempotency_key": "deploy-2026-03-13-001"
}
```

### Response

#### PERMIT (200 OK)

```json
{
  "decision": "PERMIT",
  "receipt_id": "tg_rcpt_7f3a9c2b1d4e5f6a",
  "timestamp": "2026-03-13T14:22:00.000Z",
  "expires_at": "2026-03-13T14:32:00.000Z",
  "signature": "ed25519:base64...",
  "key_id": "tg_key_2026_03"
}
```

#### BLOCK (403 Forbidden)

```json
{
  "decision": "BLOCK",
  "reason": "policy_violation",
  "policy_id": "prod-deploy-hours",
  "message": "Production deploys blocked outside business hours",
  "receipt_id": "tg_rcpt_8e4b2a1c3d5f6e7a",
  "signature": "ed25519:base64..."
}
```

#### SILENCE (503 Service Unavailable)

```json
{
  "decision": "SILENCE",
  "reason": "insufficient_context",
  "message": "Unable to evaluate request. Fail-closed.",
  "receipt_id": "tg_rcpt_9f5c3b2a1d4e6f7a"
}
```

### Error Responses

| Status | Description |
|--------|-------------|
| 400 | Invalid request body |
| 401 | Invalid or missing API key |
| 429 | Rate limit exceeded |
| 500 | Internal server error |

## GET /receipts/{receipt_id}

Retrieve a previously issued receipt.

```http
GET https://api.trigguard.com/receipts/tg_rcpt_7f3a9c2b1d4e5f6a
Authorization: Bearer <api_key>
```

### Response

Returns the full receipt object as originally issued.

## GET /health

Service health check. No authentication required.

```http
GET https://api.trigguard.com/health
```

### Response

```json
{
  "status": "healthy",
  "version": "1.0.0",
  "timestamp": "2026-03-13T14:22:00.000Z"
}
```
