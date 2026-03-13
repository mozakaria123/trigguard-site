# Receipt Verification

Verify TrigGuard receipts offline using public keys.

## Verification Steps

1. Parse receipt JSON
2. Extract `key_id` and `signature`
3. Fetch or load public keys
4. Find key matching `key_id`
5. Verify Ed25519 signature
6. Check receipt expiration

## Example: Node.js

```javascript
const crypto = require('crypto');

function verifyReceipt(receipt, publicKeys) {
  // Find the signing key
  const key = publicKeys.keys.find(k => k.key_id === receipt.key_id);
  if (!key) {
    return { valid: false, error: 'Unknown key ID' };
  }
  
  if (key.status === 'revoked') {
    return { valid: false, error: 'Key has been revoked' };
  }

  // Build canonical payload
  const payload = JSON.stringify({
    receipt_id: receipt.receipt_id,
    decision: receipt.decision,
    surface: receipt.surface,
    action: receipt.action,
    timestamp: receipt.timestamp,
    context_hash: receipt.context_hash
  }, Object.keys(receipt).sort());

  // Verify signature
  const signature = Buffer.from(receipt.signature.replace('ed25519:', ''), 'base64');
  const publicKey = crypto.createPublicKey({
    key: Buffer.from(key.public_key, 'base64'),
    format: 'der',
    type: 'spki'
  });

  const valid = crypto.verify(null, Buffer.from(payload), publicKey, signature);
  
  return { valid, key_id: key.key_id, key_status: key.status };
}
```

## Example: Python

```python
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PublicKey
from cryptography.hazmat.primitives.serialization import load_der_public_key
import base64
import json

def verify_receipt(receipt: dict, public_keys: dict) -> dict:
    # Find the signing key
    key = next((k for k in public_keys['keys'] if k['key_id'] == receipt['key_id']), None)
    if not key:
        return {'valid': False, 'error': 'Unknown key ID'}
    
    if key['status'] == 'revoked':
        return {'valid': False, 'error': 'Key has been revoked'}

    # Build canonical payload
    payload_dict = {
        'receipt_id': receipt['receipt_id'],
        'decision': receipt['decision'],
        'surface': receipt['surface'],
        'action': receipt['action'],
        'timestamp': receipt['timestamp'],
        'context_hash': receipt['context_hash']
    }
    payload = json.dumps(payload_dict, sort_keys=True, separators=(',', ':'))

    # Verify signature
    signature = base64.b64decode(receipt['signature'].replace('ed25519:', ''))
    public_key_bytes = base64.b64decode(key['public_key'])
    public_key = load_der_public_key(public_key_bytes)
    
    try:
        public_key.verify(signature, payload.encode())
        return {'valid': True, 'key_id': key['key_id']}
    except Exception:
        return {'valid': False, 'error': 'Invalid signature'}
```

## Example: CLI

```bash
# Verify with TrigGuard CLI
tg verify --receipt receipt.json

# Verify with cached keys
tg verify --keys keys.json --receipt receipt.json

# Output
Receipt ID:    tg_rcpt_7f3a9c2b1d4e5f6a
Decision:      PERMIT
Surface:       deploy.release
Timestamp:     2026-03-13T14:22:00Z
Signature:     VALID (key: tg_key_2026_03)
Status:        ✓ VERIFIED
```

## Canonical JSON

The signature covers a canonical JSON representation:

1. Keys sorted alphabetically
2. No whitespace between elements
3. UTF-8 encoding
4. Only specific fields included (not the full receipt)

```
{"action":"promote-to-production","context_hash":"sha256:abc123...","decision":"PERMIT","receipt_id":"tg_rcpt_7f3a9c2b1d4e5f6a","surface":"deploy.release","timestamp":"2026-03-13T14:22:00.000Z"}
```

## Expiration Check

After verifying the signature, check if the receipt has expired:

```javascript
const now = new Date();
const expiresAt = new Date(receipt.expires_at);

if (now > expiresAt) {
  console.log('Receipt expired - valid for audit but not execution');
}
```

Expired receipts are still cryptographically valid — they prove authorization happened at a specific time. However, they should not be used to authorize new executions.
