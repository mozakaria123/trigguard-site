// Endpoint is set at deploy time via <meta name="tg-endpoint">; no URL is stored in repo.
// Read from <meta name="tg-endpoint" content="..."> injected at deploy time
const endpointFromMeta = document.querySelector('meta[name="tg-endpoint"]')?.content?.trim() || '';
const ENDPOINT = endpointFromMeta && !endpointFromMeta.startsWith('__') ? endpointFromMeta : '';

const form = document.querySelector('#waitlistForm');
const modal = document.getElementById('successModal');
const modalOk = document.getElementById('modalOk');
const msg = document.getElementById('formMsg');
const sourceSelect = document.getElementById('source');
const sourceOther = document.getElementById('sourceOther');

function getValues(name) {
  return Array.from(document.querySelectorAll(`[name="${name}"]:checked`)).map(i => i.value);
}
function val(name) {
  const el = document.querySelector(`[name="${name}"]`);
  return el ? el.value.trim() : '';
}
function mergeWithOther(list, otherVal) {
  const arr = Array.isArray(list) ? [...list] : [];
  if (otherVal) arr.push(otherVal);
  return arr;
}

function checkRateLimit(email) {
  try {
    const lastSubmit = localStorage.getItem(`waitlist_${email}`);
    if (lastSubmit) {
      const diff = Date.now() - parseInt(lastSubmit, 10);
      if (diff < 15000) return false; // 15s client-side throttle
    }
  } catch (err) {
    // localStorage blocked (iOS Safari private mode, etc.)
    console.log('Rate limit check skipped: localStorage unavailable');
  }
  return true;
}
function setRateLimit(email) {
  try {
    localStorage.setItem(`waitlist_${email}`, Date.now().toString());
  } catch (err) {
    // localStorage blocked - skip rate limiting
    console.log('Rate limit not set: localStorage unavailable');
  }
}

// Show/hide "Other" source field
sourceSelect?.addEventListener('change', () => {
  if (sourceSelect.value === 'Other') {
    sourceOther.style.display = 'block';
  } else {
    sourceOther.style.display = 'none';
    sourceOther.value = '';
  }
});

form?.addEventListener('submit', async (e) => {
  e.preventDefault();
  msg.textContent = '';
  msg.className = 'form-msg';

  // Honeypot
  if (document.querySelector('[name="website"]')?.value) {
    msg.textContent = 'Thank you! We will be in touch soon.';
    msg.className = 'form-msg success';
    setTimeout(() => form.reset(), 2000);
    return;
  }

  const email = val('email');
  const firstName = val('firstName');
  const consent = document.querySelector('[name="consent"]')?.checked;

  if (!firstName || !email || !consent) {
    msg.textContent = 'Please complete all required fields and accept the consent';
    msg.className = 'form-msg error';
    return;
  }

  if (!checkRateLimit(email)) {
    msg.textContent = 'Please wait a moment before submitting again';
    msg.className = 'form-msg error';
    return;
  }

  // 1. Build Payload
  const payload = {
    firstName,
    email,
    country: val('country'),

    identify: mergeWithOther(getValues('identify'), val('identifyOther')),
    helpMost: val('helpMost'),

    priorities: getValues('priorities'),
    platforms: getValues('platforms'),
    a11y: getValues('a11y'),

    source: val('sourceOther') || val('source') || '',

    biggestChallenge: val('biggestChallenge'),
    supportAreas: mergeWithOther(getValues('supportAreas'), val('supportAreasOther')),
    dreamFeature: val('dreamFeature'),

    notes: val('notes'),

    consent: consent ? 'Yes' : 'No',
    optIn: document.querySelector('[name="optIn"]')?.checked ? 'Yes' : 'No'
  };

  const btn = form.querySelector('button[type="submit"]');
  const original = btn.textContent;
  btn.disabled = true;
  btn.textContent = 'Sending…';

  // 2. Convert payload to URL-encoded format for Apps Script
  const formBody = new URLSearchParams();
  for (const key in payload) {
    // Convert arrays to comma-separated strings for Apps Script
    const value = Array.isArray(payload[key]) ? payload[key].join(',') : payload[key];
    formBody.append(key, value);
  }

  try {
    if (!ENDPOINT) {
      throw new Error('Form endpoint is not configured.');
    }

    // 3. Send request using CORS and URL-encoded data
    const res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: formBody,
      mode: 'cors'
    });

    // Check for HTTP errors (4xx or 5xx)
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}: ${res.statusText}`);
    }

    // 4. CRITICAL FIX: Read the response as text and check content
    const responseText = await res.text();
    let data = {};

    if (responseText.length > 0 && responseText.trim().startsWith('{')) {
        // Response is valid JSON (e.g., {"ok": true}), try to parse it
        try {
            data = JSON.parse(responseText);
        } catch (e) {
            throw new Error('Received malformed JSON response.');
        }
    } else if (responseText.trim().toLowerCase() === 'success') {
        // Handle the rogue plain text "Success" response (treat as success)
        data = { ok: true };
    } else {
        // Treat any other non-JSON, non-empty response as an unexpected format
        throw new Error('Unexpected server response format.');
    }


    if (data.ok) {
      // Success path
      form.reset();
      sourceOther.style.display = 'none';
      setRateLimit(email);
      modal.classList.add('open');
    } else {
      // Apps Script returned {ok: false, error: "..."}
      throw new Error(data.error || 'Submission failed');
    }

  } catch (err) {
    console.error('Form submission error:', err);
    // Display specific Apps Script error or generic network error
    msg.textContent = err.message || 'Network error. Please try again.';
    msg.className = 'form-msg error';
  } finally {
    btn.disabled = false;
    btn.textContent = original;
  }
});

modalOk?.addEventListener('click', () => modal.classList.remove('open'));
modal?.addEventListener('click', (e) => {
  if (e.target === modal) modal.classList.remove('open');
});