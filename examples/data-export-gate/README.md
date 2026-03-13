# Data Export Gate Example

This example shows how to gate bulk data exports with TrigGuard.

## CLI Usage

```bash
# Install TrigGuard CLI
curl -sSL https://get.trigguard.com | sh

# Configure
export TRIGGUARD_API_KEY="tg_key_..."

# Gate pg_dump
tg exec --surface data.export --action pg-dump \
  --context '{"database": "production", "tables": ["users", "orders"]}' \
  -- pg_dump -h prod-db -d myapp -t users -t orders > export.sql
```

## Python Script

```python
#!/usr/bin/env python3
"""
Data export with TrigGuard authorization
"""

import os
import sys
import json
import requests
import subprocess

TRIGGUARD_API = "https://api.trigguard.com"
API_KEY = os.environ["TRIGGUARD_API_KEY"]

def authorize_export(database: str, tables: list, export_type: str) -> dict:
    """Request authorization for data export"""
    response = requests.post(
        f"{TRIGGUARD_API}/execute",
        headers={"Authorization": f"Bearer {API_KEY}"},
        json={
            "surface": "data.export",
            "action": export_type,
            "context": {
                "database": database,
                "tables": tables,
                "actor": os.environ.get("USER", "unknown")
            }
        }
    )
    return response.json()

def export_data(database: str, tables: list, output_file: str):
    """Export data with TrigGuard authorization"""
    
    # Request authorization
    result = authorize_export(database, tables, "pg-dump")
    
    if result["decision"] != "PERMIT":
        print(f"Export blocked: {result.get('reason', 'Unknown')}")
        print(f"Receipt: {result['receipt_id']}")
        sys.exit(1)
    
    print(f"Export authorized: {result['receipt_id']}")
    
    # Save receipt
    with open(f"{output_file}.receipt.json", "w") as f:
        json.dump(result, f, indent=2)
    
    # Run export
    tables_args = [f"-t {t}" for t in tables]
    cmd = f"pg_dump -h prod-db -d {database} {' '.join(tables_args)} > {output_file}"
    subprocess.run(cmd, shell=True, check=True)
    
    print(f"Export complete: {output_file}")

if __name__ == "__main__":
    export_data(
        database="production",
        tables=["users", "orders"],
        output_file="export.sql"
    )
```

## Policy Configuration

Recommended policies for data exports:

- Require approval for PII tables
- Block exports over row count threshold
- Allow only during business hours
- Restrict to approved destination IPs

## Compliance

Every export produces a signed receipt answering:
- Who authorized the export?
- What data was exported?
- When did it happen?

Store receipts for GDPR/compliance audits.
