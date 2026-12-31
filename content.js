// content.js – AlertWatcher DOM Monitor
// Runs on every page the user visits.
// Users configure which CSS selectors to watch via the popup.

(async () => {
  // ── Helpers ──────────────────────────────────────────────────────────────

  const hostname = location.hostname;
  const storageKey = `rules_${hostname}`;

  // Get rules for this hostname
  function getRules() {
    return new Promise((resolve) => {
      chrome.storage.local.get([storageKey, 'globalEnabled'], (result) => {
        resolve({
          rules: result[storageKey] || [],
          enabled: result.globalEnabled !== false
        });
      });
    });
  }

  // Count alerts based on a rule
  function countAlerts(rule) {
    try {
      if (rule.type === 'selector') {
        // Count matching elements
        return document.querySelectorAll(rule.selector).length;
      } else if (rule.type === 'text') {
        // Read text from an element and extract a number
        const el = document.querySelector(rule.selector);
        if (!el) return 0;
        const match = el.textContent.match(/\d+/);
        return match ? parseInt(match[0], 10) : 0;
      } else if (rule.type === 'attribute') {
        // Read a numeric attribute (e.g. data-count="5")
        const el = document.querySelector(rule.selector);
        if (!el) return 0;
        const val = el.getAttribute(rule.attribute || 'data-count');
        return val ? parseInt(val, 10) : 0;
      }
    } catch (e) {}
    return 0;
  }

  // Persist last known counts
  function getLastCounts() {
    return new Promise((resolve) => {
      chrome.storage.local.get([`counts_${hostname}`], (r) => {
        resolve(r[`counts_${hostname}`] || {});
      });
    });
  }

  function saveLastCounts(counts) {
    chrome.storage.local.set({ [`counts_${hostname}`]: counts });
  }

  // ── Main check loop ───────────────────────────────────────────────────────

  async function checkAlerts() {
    const { rules, enabled } = await getRules();
    if (!enabled || rules.length === 0) return;

    const lastCounts = await getLastCounts();
    const newCounts = {};

    for (const rule of rules) {
      const current = countAlerts(rule);
      const prev = lastCounts[rule.id] ?? current; // First run: no alert
      newCounts[rule.id] = current;

      if (current > prev) {
        chrome.runtime.sendMessage({
          type: 'ALERT_TRIGGERED',
          toolName: rule.name || hostname,
          alertCount: current,
          prevCount: prev,
          url: location.href
        });
      }
    }

    saveLastCounts(newCounts);
  }

  // ── Overlay notification in page (bottom-right) ───────────────────────────
  // Also show an in-page toast so team sees it even without OS notifications

  chrome.runtime.onMessage.addListener((msg) => {
    if (msg.type === 'SHOW_IN_PAGE_TOAST') {
      showToast(msg.text);
    }
  });

  function showToast(text) {
    const existing = document.getElementById('aw-toast');
    if (existing) existing.remove();

    const toast = document.createElement('div');
    toast.id = 'aw-toast';

    const style = document.createElement('style');
    style.textContent = `
      @keyframes aw-slide-in {
        from { transform: translateX(110%); opacity: 0; }
        to   { transform: translateX(0);    opacity: 1; }
      }
    `;

    const card = document.createElement('div');
    card.style.cssText = [
      'position: fixed',
      'bottom: 24px',
      'right: 24px',
      'z-index: 2147483647',
      'background: linear-gradient(135deg, #1a0a0a 0%, #2d0f0f 100%)',
      'border: 1px solid #ff4444',
      'border-left: 4px solid #ff2222',
      'color: #fff',
      "font-family: 'Segoe UI', system-ui, sans-serif",
      'font-size: 14px',
      'padding: 14px 18px',
      'border-radius: 8px',
      'box-shadow: 0 8px 32px rgba(255,0,0,0.25), 0 2px 8px rgba(0,0,0,0.5)',
      'max-width: 320px',
      'display: flex',
      'align-items: center',
      'gap: 12px',
      'animation: aw-slide-in 0.3s cubic-bezier(0.22,1,0.36,1)',
    ].join('; ');

    const icon = document.createElement('span');
    icon.style.cssText = 'font-size: 22px; flex-shrink:0;';
    icon.textContent = '🚨';

    const body = document.createElement('div');
    const title = document.createElement('div');
    title.style.cssText = 'font-weight: 700; color:#ff6666; font-size:13px; text-transform:uppercase; letter-spacing:.5px; margin-bottom:3px;';
    title.textContent = 'AlertWatcher';

    const message = document.createElement('div');
    message.textContent = String(text ?? '');

    body.appendChild(title);
    body.appendChild(message);

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.style.cssText = 'background:none; border:none; color:#888; cursor:pointer; font-size:18px; padding:0 0 0 8px; flex-shrink:0; line-height:1;';
    closeBtn.textContent = '×';
    closeBtn.addEventListener('click', () => toast.remove());

    card.appendChild(icon);
    card.appendChild(body);
    card.appendChild(closeBtn);
    toast.appendChild(card);
    toast.appendChild(style);
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 8000);
  }

  // ── MutationObserver for fast detection ──────────────────────────────────

  let debounceTimer;
  const observer = new MutationObserver(() => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(checkAlerts, 500);
  });

  observer.observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    characterData: true
  });

  // ── Polling fallback (every 15 seconds) ──────────────────────────────────

  setInterval(checkAlerts, 15000);

  // Initial check after page load
  setTimeout(checkAlerts, 2000);

})();
