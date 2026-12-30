// popup.js – AlertWatcher UI Logic

let currentHostname = '';

// ── Tab switching ─────────────────────────────────────────────────────────
document.querySelectorAll('.tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.panel').forEach(p => p.classList.remove('active'));
    tab.classList.add('active');
    document.getElementById(`panel-${tab.dataset.tab}`).classList.add('active');
  });
});

// ── Get current tab's hostname ────────────────────────────────────────────
async function getCurrentHostname() {
  return new Promise((resolve) => {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      try {
        const url = new URL(tabs[0]?.url || '');
        resolve(url.hostname);
      } catch {
        resolve('unknown');
      }
    });
  });
}

// ── Load & render rules ───────────────────────────────────────────────────
async function loadRules() {
  const storageKey = `rules_${currentHostname}`;
  const result = await chrome.storage.local.get([storageKey]);
  const rules = result[storageKey] || [];
  renderRules(rules);
}

function renderRules(rules) {
  const list = document.getElementById('rules-list');
  if (rules.length === 0) {
    list.innerHTML = '<div class="no-rules">No rules yet. Add one below ↓</div>';
    return;
  }
  list.innerHTML = rules.map((rule, i) => `
    <div class="rule-card">
      <div class="rule-card-header">
        <div class="rule-name">${escapeHtml(rule.name)}</div>
        <button class="btn-icon" data-delete="${i}" title="Delete rule">🗑</button>
      </div>
      <div class="rule-meta">${escapeHtml(rule.selector)} · ${escapeHtml(rule.type)}</div>
    </div>
  `).join('');

  list.querySelectorAll('[data-delete]').forEach(btn => {
    btn.addEventListener('click', () => deleteRule(parseInt(btn.dataset.delete)));
  });
}

async function deleteRule(index) {
  const storageKey = `rules_${currentHostname}`;
  const result = await chrome.storage.local.get([storageKey]);
  const rules = result[storageKey] || [];
  rules.splice(index, 1);
  await chrome.storage.local.set({ [storageKey]: rules });
  renderRules(rules);
}

// ── Add rule ──────────────────────────────────────────────────────────────
document.getElementById('btn-add').addEventListener('click', async () => {
  const name = document.getElementById('rule-name').value.trim();
  const type = document.getElementById('rule-type').value;
  const selector = document.getElementById('rule-selector').value.trim();
  const attribute = document.getElementById('rule-attribute').value.trim();

  if (!name || !selector) {
    alert('Please enter a rule name and selector.');
    return;
  }

  const storageKey = `rules_${currentHostname}`;
  const result = await chrome.storage.local.get([storageKey]);
  const rules = result[storageKey] || [];

  rules.push({
    id: Date.now().toString(),
    name, type, selector,
    attribute: attribute || 'data-count'
  });

  await chrome.storage.local.set({ [storageKey]: rules });
  renderRules(rules);

  // Clear form
  document.getElementById('rule-name').value = '';
  document.getElementById('rule-selector').value = '';
  document.getElementById('rule-attribute').value = '';
  document.getElementById('test-result').textContent = '';
});

// ── Show/hide attribute field ─────────────────────────────────────────────
document.getElementById('rule-type').addEventListener('change', (e) => {
  document.getElementById('attr-row').style.display =
    e.target.value === 'attribute' ? 'block' : 'none';
});

// ── Test selector ─────────────────────────────────────────────────────────
document.getElementById('btn-test').addEventListener('click', () => {
  const selector = document.getElementById('rule-selector').value.trim();
  const type = document.getElementById('rule-type').value;
  const attr = document.getElementById('rule-attribute').value.trim() || 'data-count';

  if (!selector) { alert('Enter a selector first.'); return; }

  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    chrome.scripting.executeScript({
      target: { tabId: tabs[0].id },
      func: (sel, typ, at) => {
        try {
          const els = document.querySelectorAll(sel);
          if (typ === 'selector') return { count: els.length, sample: els[0]?.textContent?.slice(0, 50) };
          if (typ === 'text') {
            const t = els[0]?.textContent;
            const m = t?.match(/\d+/);
            return { count: m ? parseInt(m[0]) : 0, sample: t?.slice(0, 50) };
          }
          if (typ === 'attribute') {
            const v = els[0]?.getAttribute(at);
            return { count: v ? parseInt(v) : 0, sample: `${at}="${v}"` };
          }
        } catch(e) { return { error: e.message }; }
      },
      args: [selector, type, attr]
    }, (results) => {
      const res = results?.[0]?.result;
      const el = document.getElementById('test-result');
      if (!res) { el.textContent = '⚠ Could not run on this page.'; el.style.color = '#ffcc00'; return; }
      if (res.error) { el.textContent = `✗ Error: ${res.error}`; el.style.color = '#ff4444'; return; }
      el.style.color = res.count > 0 ? '#22dd66' : '#aaa';
      el.textContent = `✓ Found ${res.count} match(es)${res.sample ? ` · "${res.sample}"` : ''}`;
    });
  });
});

// ── Master toggle ─────────────────────────────────────────────────────────
async function loadMasterToggle() {
  const result = await chrome.storage.local.get(['globalEnabled']);
  const on = result.globalEnabled !== false;
  const toggle = document.getElementById('master-toggle');
  const label = document.getElementById('toggle-label');
  toggle.classList.toggle('on', on);
  label.textContent = on ? 'ON' : 'OFF';
}

document.getElementById('master-toggle').addEventListener('click', async () => {
  const result = await chrome.storage.local.get(['globalEnabled']);
  const on = !(result.globalEnabled !== false);
  await chrome.storage.local.set({ globalEnabled: on });
  document.getElementById('master-toggle').classList.toggle('on', on);
  document.getElementById('toggle-label').textContent = on ? 'ON' : 'OFF';
});

// ── Settings toggles ──────────────────────────────────────────────────────
async function loadSettings() {
  const result = await chrome.storage.local.get(['soundEnabled', 'notifEnabled', 'toastEnabled', 'pollInterval']);
  const settings = {
    sound: result.soundEnabled !== false,
    notif: result.notifEnabled !== false,
    toast: result.toastEnabled !== false,
    poll: result.pollInterval || 15
  };
  document.getElementById('sound-toggle').classList.toggle('on', settings.sound);
  document.getElementById('notif-toggle').classList.toggle('on', settings.notif);
  document.getElementById('toast-toggle').classList.toggle('on', settings.toast);
  document.getElementById('poll-interval').value = settings.poll;
}

['sound', 'notif', 'toast'].forEach(key => {
  document.getElementById(`${key}-toggle`).addEventListener('click', async () => {
    const toggle = document.getElementById(`${key}-toggle`);
    const on = !toggle.classList.contains('on');
    toggle.classList.toggle('on', on);
    await chrome.storage.local.set({ [`${key}Enabled`]: on });
  });
});

document.getElementById('poll-interval').addEventListener('change', async (e) => {
  await chrome.storage.local.set({ pollInterval: parseInt(e.target.value) });
});

// ── Test notification ─────────────────────────────────────────────────────
document.getElementById('btn-test-notif').addEventListener('click', () => {
  chrome.notifications.create({
    type: 'basic',
    iconUrl: 'icons/icon128.png',
    title: '🚨 AlertWatcher Test',
    message: 'Notifications are working correctly! Your team will be alerted.',
    priority: 2
  });
});

// ── History ───────────────────────────────────────────────────────────────
async function loadHistory() {
  const result = await chrome.storage.local.get(['alertHistory']);
  const history = result.alertHistory || [];
  const list = document.getElementById('history-list');
  if (history.length === 0) {
    list.innerHTML = '<div class="no-history">No alerts recorded yet.</div>';
    return;
  }
  list.innerHTML = history.map(item => {
    const date = new Date(item.time);
    const timeStr = date.toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
    return `
      <div class="history-item">
        <div class="history-badge">${escapeHtml(item.alertCount)}</div>
        <div class="history-text">
          <div class="history-tool">${escapeHtml(item.toolName)}</div>
          <div class="history-time">${escapeHtml(timeStr)}</div>
        </div>
      </div>
    `;
  }).join('');
}

document.getElementById('btn-clear-history').addEventListener('click', async () => {
  await chrome.storage.local.set({ alertHistory: [] });
  loadHistory();
});

// ── Utility ───────────────────────────────────────────────────────────────
function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// ── Init ──────────────────────────────────────────────────────────────────
(async () => {
  currentHostname = await getCurrentHostname();
  document.getElementById('current-site').textContent = currentHostname || 'unknown';
  await loadMasterToggle();
  await loadSettings();
  await loadRules();
  await loadHistory();
})();
