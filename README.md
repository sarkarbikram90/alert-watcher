# 🔔 AlertWatcher – IT Alert Monitor Chrome Extension

A Chrome extension that monitors your web-based IT monitoring tools (Grafana, PagerDuty, Datadog, Zabbix, etc.) and instantly notifies your team via **desktop notifications** and **alert sounds** when new alerts trigger — no more tab-switching!

---

## 📁 Files Overview

```
alert-watcher-extension/
├── manifest.json       # Extension config & permissions
├── background.js       # Service worker: handles notifications & sounds
├── content.js          # Injected into pages: watches DOM for alerts
├── popup.html          # Extension popup UI
├── popup.js            # Popup logic
└── icons/
    ├── icon16.png
    ├── icon48.png
    └── icon128.png
```

---

## 🚀 How to Install (Free – No Publishing Required)

### Method 1: Load Unpacked (Best for Teams – Totally Free)

1. Open Chrome and go to: `chrome://extensions`
2. Enable **"Developer mode"** (top-right toggle)
3. Click **"Load unpacked"**
4. Select the `alert-watcher-extension` folder
5. The extension appears in your toolbar! Pin it for easy access.

> ✅ This is **completely free** and perfect for internal/team use.
> Share the folder via Google Drive, SharePoint, or a network share — teammates follow the same steps.

### Method 2: Publish to Chrome Web Store (Optional – $5 one-time fee)

1. Zip the extension folder: right-click → "Compress/Zip"
2. Go to: https://chrome.google.com/webstore/devconsole
3. Pay the **one-time $5 developer fee**
4. Click "New Item" → upload your ZIP
5. Fill in name, description, screenshots
6. Submit for review (usually 1-3 business days)
7. Once approved, share the store link with your team

> 💡 For internal tools, **Method 1 (unpacked) is recommended** — it's free and instant.

---

## ⚙️ How to Configure for Your Monitoring Tools

### Step 1: Open the tool you want to monitor
Navigate to your monitoring tool (e.g., Grafana at `grafana.yourcompany.com`)

### Step 2: Find the CSS selector for alerts
Right-click on an alert badge/counter → **"Inspect"** → Look at the element's class or ID

Common examples:
- Grafana: `.alert-rule-item.alerting`, `[data-testid="alert-count"]`
- PagerDuty: `.incident-count`, `.badge-danger`
- Datadog: `.alert-count`, `[class*="critical"]`
- Generic: `.badge.badge-danger`, `#critical-count`, `[data-severity="critical"]`

### Step 3: Add a rule in the extension
1. Click the **AlertWatcher icon** in your toolbar
2. Make sure you're on the monitoring tool's page
3. Under "Add Alert Rule":
   - **Rule Name**: e.g., "Grafana Critical Alerts"
   - **Detection Type**: Choose the right type:
     - `Count matching elements` → counts how many elements match
     - `Read number from element text` → reads the number shown (e.g., "5 alerts")
     - `Read number from attribute` → reads a `data-count="5"` attribute
   - **CSS Selector**: Paste your selector
4. Click **"Test Selector"** to verify it works
5. Click **"Add Rule"**

### Step 4: Test it
Click **Settings → "Test Notification"** to confirm notifications work.

---

## 🔍 Detection Methods Explained

| Type | When to use | Example |
|------|-------------|---------|
| Count matching elements | Each alert is its own DOM element | `.alert-row.critical` |
| Read number from element text | A counter shows "5 alerts" | `#alert-badge` |
| Read number from attribute | Element has `data-count="5"` | `[data-badge-count]` |

---

## 🔔 How Alerts Are Triggered

An alert fires when the **count increases** from the last check. For example:
- Last check: 0 critical alerts
- Current check: 1 critical alert → **🔔 ALERT FIRED!**

The extension uses **two detection methods**:
1. **MutationObserver** – reacts immediately when the page DOM changes
2. **Polling** – checks every 15 seconds (configurable) as a fallback

---

## 🛠️ Advanced: Customizing for Specific Tools

### Grafana
```
Selector: .alert-rule-item.alerting
Type: Count matching elements
```

### Zabbix
```
Selector: #problem_count, .filter-severity-critical
Type: Read number from element text
```

### PagerDuty
```
Selector: [data-react-class="IncidentBadge"]
Type: Read number from attribute
Attribute: data-count
```

### ServiceNow / ITSM tools
```
Selector: .badge.badge-important, span.count
Type: Read number from element text
```

---

## 📋 Sharing with Your Team

**Option A: Network share / SharePoint**
- Put the `alert-watcher-extension` folder on a shared drive
- Team members open `chrome://extensions`, enable Developer Mode, Load Unpacked → select the folder

**Option B: USB / Email**
- Zip the folder and share
- Each person unzips and loads unpacked

**Option C: Group Policy (Enterprise)**
- Use Chrome's `ExtensionInstallForcelist` policy for automatic deployment
- Works with Windows Active Directory / Intune

---

## ❓ Troubleshooting

**"No alerts detected" even though alerts are visible**
→ Use F12 → Inspector to find the exact CSS class. Alert classes often change state (e.g., `.status-ok` becomes `.status-critical`)

**Notifications not showing**
→ Check Windows/Mac notification settings — Chrome needs permission to show notifications

**Extension stops working after browser restart**
→ This is normal for Developer Mode. The extension stays installed but you may need to re-enable it. Publishing to the Web Store prevents this.

**Sound doesn't play**
→ The page must be in an active tab at least once for audio context to work. The MutationObserver approach helps with this.
