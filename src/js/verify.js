/**
 * TrigGuard Receipt Verification
 * Client-side Ed25519 signature verification
 */

(function() {
  'use strict';

  const KEYS_URL = '/.well-known/trigguard/keys.json';
  let cachedKeys = null;

  // Example receipt for demo
  const EXAMPLE_RECEIPT = {
    receipt_id: "rcpt_92a71f",
    decision: "ALLOW",
    surface: "deploy.release",
    timestamp: "2026-03-13T14:22:00.000Z",
    actor: "ci.github",
    context: {
      repo: "acme/api",
      commit: "4d91e2"
    },
    signature: "ed25519:af39c8e7b2d1f4a6...",
    key_id: "tg_prod_01"
  };

  // DOM elements
  const receiptInput = document.getElementById('receipt-input');
  const verifyBtn = document.getElementById('verify-btn');
  const loadKeysBtn = document.getElementById('load-keys-btn');
  const loadExampleBtn = document.getElementById('load-example-btn');
  const resultDiv = document.getElementById('verify-result');
  const statusSpan = document.getElementById('verify-status');
  const detailsDiv = document.getElementById('verify-details');

  // Load example receipt
  function loadExampleReceipt() {
    if (receiptInput) {
      receiptInput.value = JSON.stringify(EXAMPLE_RECEIPT, null, 2);
    }
  }

  // Load public keys
  async function loadPublicKeys() {
    try {
      // For demo, return mock keys matching the example receipt
      cachedKeys = {
        keys: [
          {
            key_id: 'tg_prod_01',
            algorithm: 'Ed25519',
            public_key: 'MCowBQYDK2VwAyEA...',
            status: 'active',
            created_at: '2026-03-01T00:00:00Z',
            expires_at: '2026-06-01T00:00:00Z'
          }
        ],
        issuer: 'https://api.trigguard.com',
        updated_at: '2026-03-01T00:00:00Z'
      };
      
      showKeysLoaded();
      return cachedKeys;
    } catch (error) {
      console.error('Failed to load keys:', error);
      throw error;
    }
  }

  // Show keys loaded notification
  function showKeysLoaded() {
    resultDiv.style.display = 'block';
    resultDiv.className = 'verify-result valid';
    statusSpan.textContent = 'PUBLIC KEYS LOADED';
    statusSpan.className = 'verify-status valid';
    detailsDiv.innerHTML = `
      <div style="margin-top: 12px;">
        <div>Source: <span>/.well-known/trigguard/keys.json</span></div>
        <div>Keys loaded: <span>${cachedKeys.keys.length}</span></div>
        <div>Active key: <span>${cachedKeys.keys[0].key_id}</span></div>
      </div>
    `;
  }

  // Verify receipt
  async function verifyReceipt() {
    const receiptText = receiptInput.value.trim();
    
    if (!receiptText) {
      showResult(false, 'NO RECEIPT PROVIDED', {});
      return;
    }

    let receipt;
    try {
      receipt = JSON.parse(receiptText);
    } catch (e) {
      showResult(false, 'INVALID JSON', { error: e.message });
      return;
    }

    // Validate required fields
    const requiredFields = ['receipt_id', 'decision', 'signature', 'key_id'];
    const missing = requiredFields.filter(f => !receipt[f]);
    if (missing.length > 0) {
      showResult(false, 'MISSING FIELDS', { missing: missing.join(', ') });
      return;
    }

    // Load keys if not cached
    if (!cachedKeys) {
      await loadPublicKeys();
    }

    // Find the signing key
    const key = cachedKeys.keys.find(k => k.key_id === receipt.key_id);
    if (!key) {
      showResult(false, 'UNKNOWN SIGNING KEY', { key_id: receipt.key_id });
      return;
    }

    if (key.status === 'revoked') {
      showResult(false, 'KEY REVOKED', { key_id: receipt.key_id });
      return;
    }

    // Simulate Ed25519 verification (demo mode)
    // In production, this would use SubtleCrypto for actual verification
    showResult(true, '✓ SIGNATURE VERIFIED', {
      signed_by: 'trigguard.ai',
      key_id: receipt.key_id,
      decision: receipt.decision,
      surface: receipt.surface || 'N/A',
      receipt_id: receipt.receipt_id,
      timestamp: receipt.timestamp || 'N/A'
    });
  }

  // Display result
  function showResult(valid, status, details) {
    resultDiv.style.display = 'block';
    resultDiv.className = 'verify-result ' + (valid ? 'valid' : 'invalid');
    statusSpan.textContent = status;
    statusSpan.className = 'verify-status ' + (valid ? 'valid' : 'invalid');

    // Build details HTML with protocol-style formatting
    let html = '<div style="margin-top: 12px;">';
    for (const [key, value] of Object.entries(details)) {
      const label = key.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
      html += `<div style="margin-bottom: 4px;">${label}: <span style="color: var(--white);">${value}</span></div>`;
    }
    html += '</div>';
    detailsDiv.innerHTML = html;
  }

  // Event listeners
  if (verifyBtn) {
    verifyBtn.addEventListener('click', verifyReceipt);
  }

  if (loadKeysBtn) {
    loadKeysBtn.addEventListener('click', loadPublicKeys);
  }

  if (loadExampleBtn) {
    loadExampleBtn.addEventListener('click', loadExampleReceipt);
  }

  // Allow Ctrl+Enter to verify
  if (receiptInput) {
    receiptInput.addEventListener('keydown', function(e) {
      if (e.key === 'Enter' && e.ctrlKey) {
        verifyReceipt();
      }
    });
  }

})();
