# TG-RECEIPT-SCHEMA

## Execution Receipt Schema Specification

**Status:** Draft Standard  
**Version:** 1.0.0  
**Date:** 2026-03-13  
**Extends:** TG-EXECUTION-AUTH-01

---

## Abstract

This document specifies the schema for TrigGuard Execution Receipts. Receipts are cryptographically signed records of authorization decisions that can be stored, transmitted, and verified independently of the TrigGuard service.

---

## 1. Overview

An Execution Receipt is a self-contained, tamper-evident record of an authorization decision. Receipts serve as:

- **Proof of authorization:** Evidence that execution was approved
- **Audit trail:** Immutable record for compliance
- **Verification artifact:** Can be verified offline

---

## 2. Receipt Structure

### 2.1 Schema (JSON Schema Draft-07)

```json
{
  "$schema": "http://json-schema.org/draft-07/schema#",
  "$id": "https://trigguardai.com/schemas/receipt.json",
  "title": "TrigGuard Execution Receipt",
  "type": "object",
  "required": [
    "receipt_id",
    "decision",
    "timestamp",
    "surface",
    "signature",
    "key_id"
  ],
  "properties": {
    "receipt_id": {
      "type": "string",
      "pattern": "^rcpt_[a-f0-9]+$",
      "description": "Unique receipt identifier"
    },
    "decision": {
      "type": "string",
      "enum": ["PERMIT", "BLOCK", "SILENCE"],
      "description": "Authorization decision"
    },
    "timestamp": {
      "type": "string",
      "format": "date-time",
      "description": "ISO 8601 timestamp of decision"
    },
    "expires_at": {
      "type": "string",
      "format": "date-time",
      "description": "Optional expiration timestamp"
    },
    "surface": {
      "type": "string",
      "pattern": "^[a-z]+\\.[a-z]+$",
      "description": "Execution surface identifier"
    },
    "context_hash": {
      "type": "string",
      "pattern": "^sha256:[a-f0-9]{64}$",
      "description": "SHA-256 hash of request context"
    },
    "signature": {
      "type": "string",
      "pattern": "^ed25519:[a-f0-9]+$",
      "description": "Ed25519 signature of receipt payload"
    },
    "key_id": {
      "type": "string",
      "pattern": "^tg_[a-z]+_[0-9]+$",
      "description": "Signing key identifier"
    }
  }
}
```

---

## 3. Field Definitions

### 3.1 receipt_id

| Property | Value |
| -------- | ----- |
| Type | string |
| Format | `rcpt_<hexadecimal>` |
| Length | 6-32 hex characters |
| Example | `rcpt_92a71f3b` |

The receipt ID is a globally unique identifier assigned at receipt creation. IDs are generated using cryptographically secure random bytes.

### 3.2 decision

| Property | Value |
| -------- | ----- |
| Type | enum |
| Values | PERMIT, BLOCK, SILENCE |

**Decision semantics:**

| Value | Meaning | Action |
| ----- | ------- | ------ |
| PERMIT | Authorization granted | Proceed with execution |
| BLOCK | Authorization denied | Abort execution |
| SILENCE | Evaluation not possible | Abort (fail-closed) |

### 3.3 timestamp

| Property | Value |
| -------- | ----- |
| Type | string |
| Format | ISO 8601 |
| Timezone | UTC (denoted by Z suffix) |
| Example | `2026-03-13T14:22:00.000Z` |

The timestamp records when the authorization decision was made. This value is included in the signature payload.

### 3.4 expires_at

| Property | Value |
| -------- | ----- |
| Type | string (optional) |
| Format | ISO 8601 |
| Default | None (receipt does not expire) |

When present, indicates receipt validity period. Consuming systems SHOULD reject expired receipts.

### 3.5 surface

| Property | Value |
| -------- | ----- |
| Type | string |
| Format | `<domain>.<action>` |
| Example | `deploy.release` |

See TG-EXECUTION-AUTH-01 Section 4 for surface definitions.

### 3.6 context_hash

| Property | Value |
| -------- | ----- |
| Type | string |
| Format | `sha256:<64 hex chars>` |
| Algorithm | SHA-256 |
| Input | Canonical JSON of request context |

The context hash links the receipt to the original request without exposing context details.

**Canonicalization:**
1. Serialize context as JSON
2. Sort keys alphabetically
3. Remove whitespace
4. Encode as UTF-8
5. Compute SHA-256

### 3.7 signature

| Property | Value |
| -------- | ----- |
| Type | string |
| Format | `ed25519:<hex signature>` |
| Algorithm | Ed25519 |

See Section 4 for signature computation.

### 3.8 key_id

| Property | Value |
| -------- | ----- |
| Type | string |
| Format | `tg_<environment>_<sequence>` |
| Example | `tg_prod_01` |

References the signing key in `/.well-known/trigguard/keys.json`.

---

## 4. Signature Computation

### 4.1 Payload Construction

The signature is computed over a canonical JSON payload:

```json
{
  "receipt_id": "<receipt_id>",
  "decision": "<decision>",
  "timestamp": "<timestamp>",
  "surface": "<surface>",
  "context_hash": "<context_hash>"
}
```

### 4.2 Canonicalization Rules

1. Keys MUST be sorted alphabetically
2. No whitespace between tokens
3. Unicode characters MUST NOT be escaped
4. Numbers MUST NOT have trailing zeros
5. Encoding MUST be UTF-8

### 4.3 Canonical Payload Example

Receipt:
```json
{
  "receipt_id": "rcpt_92a71f",
  "decision": "PERMIT",
  "timestamp": "2026-03-13T14:22:00.000Z",
  "surface": "deploy.release",
  "context_hash": "sha256:e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
}
```

Canonical payload (single line, sorted keys):
```
{"context_hash":"sha256:e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855","decision":"PERMIT","receipt_id":"rcpt_92a71f","surface":"deploy.release","timestamp":"2026-03-13T14:22:00.000Z"}
```

### 4.4 Signature Algorithm

1. Construct canonical payload (UTF-8 bytes)
2. Sign with Ed25519 private key
3. Encode signature as hexadecimal
4. Prepend `ed25519:` prefix

---

## 5. Receipt Processing

### 5.1 Creation (Server)

```
1. Generate receipt_id
2. Record timestamp (UTC)
3. Hash request context
4. Construct canonical payload
5. Sign with Ed25519
6. Return complete receipt
```

### 5.2 Verification (Client)

```
1. Parse receipt JSON
2. Validate required fields
3. Construct canonical payload
4. Fetch public key by key_id
5. Verify Ed25519 signature
6. Check expiration (if present)
7. Accept or reject receipt
```

### 5.3 Storage

Receipts SHOULD be stored:
- In deployment records
- In CI/CD logs
- In audit systems

Receipts MUST NOT be modified after creation.

---

## 6. Examples

### 6.1 PERMIT Receipt

```json
{
  "receipt_id": "rcpt_7f3a9c2b1d4e",
  "decision": "PERMIT",
  "timestamp": "2026-03-13T14:22:00.000Z",
  "expires_at": "2026-03-13T14:32:00.000Z",
  "surface": "deploy.release",
  "context_hash": "sha256:e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
  "signature": "ed25519:af39c8e7b2d1f4a6c9d2e5f8a1b4c7d0e3f6a9b2c5d8e1f4a7b0c3d6e9f2a5b8c1d4e7f0a3b6c9d2e5f8a1b4c7d0e3f6",
  "key_id": "tg_prod_01"
}
```

### 6.2 BLOCK Receipt

```json
{
  "receipt_id": "rcpt_5e2b8d1a",
  "decision": "BLOCK",
  "timestamp": "2026-03-13T15:45:00.000Z",
  "surface": "infra.apply",
  "context_hash": "sha256:d7a8fbb307d7809469ca9abcb0082e4f8d5651e46d3cdb762d02d0bf37c9e592",
  "signature": "ed25519:1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f9a0b1c2d3e4f5a6b7c8d9e0f1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f",
  "key_id": "tg_prod_01"
}
```

---

## 7. Security Considerations

### 7.1 Receipt Confidentiality

Receipts do not expose request context. The `context_hash` allows verification that a receipt corresponds to a specific request without revealing details.

### 7.2 Replay Prevention

Systems SHOULD:
- Track processed receipt IDs
- Reject duplicate receipts
- Use expiration times for time-sensitive operations

### 7.3 Key Compromise

If a signing key is compromised:
- Key is immediately rotated
- Compromised key is added to revocation list
- Receipts signed by compromised key MAY be rejected

---

## 8. Conformance

Implementations MUST:
- Accept all required fields
- Reject receipts with invalid signatures
- Support Ed25519 verification
- Handle missing optional fields gracefully

Implementations SHOULD:
- Cache public keys
- Validate receipt schema before verification
- Log verification results for audit

---

*Copyright © 2026 TrigGuard AI Limited. UK Company No. 16597262.*
