# Key Discovery

TrigGuard publishes signing keys at a well-known URL for offline receipt verification.

## Endpoint

```
GET https://api.trigguard.com/.well-known/trigguard/keys.json
```

No authentication required. This endpoint is public.

## Response Format

```json
{
  "keys": [
    {
      "key_id": "tg_key_2026_03",
      "algorithm": "Ed25519",
      "public_key": "MCowBQYDK2VwAyEA...",
      "created_at": "2026-03-01T00:00:00Z",
      "expires_at": "2026-06-01T00:00:00Z",
      "status": "active"
    },
    {
      "key_id": "tg_key_2026_01",
      "algorithm": "Ed25519",
      "public_key": "MCowBQYDK2VwAyEA...",
      "created_at": "2026-01-01T00:00:00Z",
      "expires_at": "2026-04-01T00:00:00Z",
      "status": "deprecated"
    }
  ],
  "issuer": "https://api.trigguard.com",
  "updated_at": "2026-03-01T00:00:00Z"
}
```

## Key Properties

| Field | Type | Description |
|-------|------|-------------|
| `key_id` | string | Unique identifier for the key |
| `algorithm` | string | Always `Ed25519` |
| `public_key` | string | Base64-encoded public key (SPKI format) |
| `created_at` | string | ISO 8601 timestamp of key creation |
| `expires_at` | string | ISO 8601 timestamp of key expiration |
| `status` | string | `active`, `deprecated`, or `revoked` |

## Key Lifecycle

1. **Active**: Current signing key. Used for new receipts.
2. **Deprecated**: Previous key. Still valid for verification but not used for new signatures.
3. **Revoked**: Key compromised. Receipts signed with this key should not be trusted.

## Key Rotation

Keys rotate quarterly. Deprecated keys remain available for 90 days after rotation.

| Month | Active Key | Deprecated Key |
|-------|-----------|----------------|
| Jan-Mar | `tg_key_2026_01` | `tg_key_2025_10` |
| Apr-Jun | `tg_key_2026_04` | `tg_key_2026_01` |
| Jul-Sep | `tg_key_2026_07` | `tg_key_2026_04` |
| Oct-Dec | `tg_key_2026_10` | `tg_key_2026_07` |

## Caching

Cache the keys endpoint for up to 1 hour. Check `Cache-Control` headers for exact TTL.

```bash
curl -I https://api.trigguard.com/.well-known/trigguard/keys.json

Cache-Control: public, max-age=3600
```

## Offline Verification

For air-gapped environments, download and store keys locally:

```bash
# Download keys
curl -o keys.json https://api.trigguard.com/.well-known/trigguard/keys.json

# Verify receipts offline
tg verify --keys keys.json --receipt receipt.json
```
