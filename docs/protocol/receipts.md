# Receipt Format

Every TrigGuard authorization decision produces a signed receipt.

## Receipt Structure

```json
{
  "receipt_id": "tg_rcpt_7f3a9c2b1d4e5f6a",
  "decision": "PERMIT",
  "surface": "deploy.release",
  "action": "promote-to-production",
  "timestamp": "2026-03-13T14:22:00.000Z",
  "expires_at": "2026-03-13T14:32:00.000Z",
  "actor": "ci-bot",
  "context_hash": "sha256:abc123...",
  "policy_id": "default",
  "key_id": "tg_key_2026_03",
  "signature": "ed25519:jK8sPq2R..."
}
```

## Fields

| Field | Type | Description |
|-------|------|-------------|
| `receipt_id` | string | Unique identifier (prefix: `tg_rcpt_`) |
| `decision` | string | `PERMIT`, `BLOCK`, or `SILENCE` |
| `surface` | string | Execution surface |
| `action` | string | Specific action authorized |
| `timestamp` | string | ISO 8601 UTC timestamp |
| `expires_at` | string | Receipt validity window end |
| `actor` | string | Identity that requested authorization |
| `context_hash` | string | SHA-256 hash of request context |
| `policy_id` | string | Policy that produced the decision |
| `reason` | string | (BLOCK only) Reason for denial |
| `message` | string | (BLOCK only) Human-readable message |
| `key_id` | string | Signing key identifier |
| `signature` | string | Ed25519 signature |

## Signature Payload

The signature covers a canonical JSON representation:

```json
{
  "receipt_id": "tg_rcpt_7f3a9c2b1d4e5f6a",
  "decision": "PERMIT",
  "surface": "deploy.release",
  "action": "promote-to-production",
  "timestamp": "2026-03-13T14:22:00.000Z",
  "context_hash": "sha256:abc123..."
}
```

Keys are sorted alphabetically. No whitespace. UTF-8 encoding.

## Receipt IDs

Format: `tg_rcpt_` + 16 hex characters

Example: `tg_rcpt_7f3a9c2b1d4e5f6a`

Receipt IDs are globally unique and can be used to retrieve receipts via the API.

## Expiration

Receipts have a configurable TTL (default: 10 minutes). The `expires_at` field indicates when the receipt is no longer valid for execution.

Verification should check:
1. Signature is valid
2. Current time < `expires_at`

Expired receipts are still valid for audit purposes — they prove authorization happened at a specific time.

## Storage

Store receipts as immutable artifacts:

- S3 with object lock
- GCS with retention policy
- Append-only logs
- Git commits

Keep receipts for as long as you keep deployment records (typically 7+ years for compliance).
