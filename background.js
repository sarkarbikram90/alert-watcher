// background.js – AlertWatcher Service Worker

// Play alert sound by injecting into the active tab or a known tab
async function playAlertSound(tabId) {
  try {
    await chrome.scripting.executeScript({
      target: { tabId },
      func: () => {
        // Generate a beep using Web Audio API
        const ctx = new (window.AudioContext || window.webkitAudioContext)();
        const playBeep = (freq, start, duration, volume = 0.4) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.frequency.value = freq;
          osc.type = 'sine';
          gain.gain.setValueAtTime(volume, ctx.currentTime + start);
          gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + start + duration);
          osc.start(ctx.currentTime + start);
          osc.stop(ctx.currentTime + start + duration + 0.05);
        };
        // Three-tone urgent alert
        playBeep(880, 0,    0.15);
        playBeep(660, 0.18, 0.15);
        playBeep(880, 0.36, 0.25);
      }
    });
  } catch (e) {
    console.warn('AlertWatcher: could not play sound', e);
  }
}

// Show Chrome system notification
function showNotification(title, message, alertCount) {
  chrome.notifications.create({
    type: 'basic',
    iconUrl: 'icons/icon128.png',
    title: `🚨 ${title}`,
    message: message,
    priority: 2,
    requireInteraction: true,
    buttons: [{ title: 'Acknowledge' }]
  });
}

// Listen for messages from content scripts
chrome.runtime.onMessage.addListener((msg, sender) => {
  if (msg.type === 'ALERT_TRIGGERED') {
    const { toolName, alertCount, prevCount, url } = msg;
    const title = `${toolName} – New Alert!`;
    const message = `${alertCount} critical alert${alertCount !== 1 ? 's' : ''} detected (was ${prevCount}). Click to view.`;

    showNotification(title, message, alertCount);

    if (sender.tab?.id) {
      playAlertSound(sender.tab.id);
    }

    // Log to storage for history
    chrome.storage.local.get(['alertHistory'], (result) => {
      const history = result.alertHistory || [];
      history.unshift({
        time: new Date().toISOString(),
        toolName,
        alertCount,
        url
      });
      // Keep last 50 entries
      chrome.storage.local.set({ alertHistory: history.slice(0, 50) });
    });
  }
});

// Open tab when notification clicked
chrome.notifications.onClicked.addListener(() => {
  chrome.storage.local.get(['alertHistory'], (result) => {
    const latest = result.alertHistory?.[0];
    if (latest?.url) {
      chrome.tabs.create({ url: latest.url });
    }
  });
});
