# ZenFlow — Setup & Deployment Guide

## Prerequisites

None. ZenFlow is a **static HTML/CSS/JS app** with zero build steps and zero dependencies. Any device with a modern browser can run it.

---

## 1. Local Development

### Basic (no server needed)

```bash
git clone https://github.com/ishmayi/zenflow.git
cd zenflow
open app.html          # macOS
start app.html         # Windows
xdg-open app.html      # Linux
```

This works for everything **except**:
- Service Worker (PWA offline caching)
- Background notifications via SW
- Fullscreen API on some browsers

These require HTTPS — see Local HTTPS below.

---

### Local HTTPS (for full PWA testing)

**Using Python + mkcert:**
```bash
# Install mkcert (one time)
brew install mkcert          # macOS
choco install mkcert         # Windows
sudo apt install mkcert      # Ubuntu

# Create local certificate
mkcert -install
mkcert localhost

# Serve with Python
python3 -c "
import http.server, ssl, os
os.chdir('.')
ctx = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
ctx.load_cert_chain('localhost.pem', 'localhost-key.pem')
httpd = http.server.HTTPServer(('localhost', 8443), http.server.SimpleHTTPRequestHandler)
httpd.socket = ctx.wrap_socket(httpd.socket, server_side=True)
print('https://localhost:8443/app.html')
httpd.serve_forever()
"
```

**Using Node + http-server:**
```bash
npm install -g http-server
http-server -S -C localhost.pem -K localhost-key.pem -p 8443
# Visit https://localhost:8443/app.html
```

---

## 2. Deploy to Production

### Netlify (easiest — free, instant HTTPS, global CDN)

**Drag-and-drop:**
1. Go to [netlify.com/drop](https://app.netlify.com/drop)
2. Drag your `zenflow/` folder onto the page
3. Your site is live in ~10 seconds

**Via CLI:**
```bash
npm install -g netlify-cli
netlify login
netlify deploy --dir=. --prod
```

**Via GitHub (auto-deploy on push):**
1. Push this repo to GitHub
2. Go to [app.netlify.com](https://app.netlify.com) → **Add new site → Import from Git**
3. Select your repo
4. Build command: *(leave empty)*
5. Publish directory: `.`
6. Click **Deploy**

Every push to `main` auto-deploys.

---

### Vercel

```bash
npm install -g vercel
cd zenflow
vercel
# Follow the prompts — no framework, no build command
```

Or connect via the [Vercel dashboard](https://vercel.com/new).

---

### GitHub Pages

1. Push this repo to GitHub
2. Go to **Settings → Pages**
3. Source: **Deploy from a branch**
4. Branch: `main`, folder: `/ (root)`
5. Save
6. Visit `https://yourusername.github.io/zenflow/app.html`

> **Tip:** Add a `404.html` file at the root (already included) so GitHub Pages shows the custom error page.

---

### Cloudflare Pages

1. Go to [dash.cloudflare.com](https://dash.cloudflare.com) → **Pages → Create a project**
2. Connect your GitHub repo
3. Framework preset: **None**
4. Build command: *(leave empty)*
5. Output directory: `/`
6. Deploy

---

### Firebase Hosting

```bash
npm install -g firebase-tools
firebase login
firebase init hosting
# Public directory: .
# Single-page app: No
# Overwrite index.html: No
firebase deploy
```

---

### Self-hosted (any web server)

Copy the entire `zenflow/` folder to your web root:

```bash
# Nginx example
cp -r zenflow/ /var/www/html/zenflow/
# Visit https://yourdomain.com/zenflow/app.html
```

**Nginx config for PWA headers:**
```nginx
server {
    listen 443 ssl;
    root /var/www/html/zenflow;

    # Service Worker scope
    location /sw.js {
        add_header Cache-Control "no-cache";
        add_header Service-Worker-Allowed "/";
    }

    # Cache static assets
    location ~* \.(css|js|png|svg|webp)$ {
        add_header Cache-Control "public, max-age=31536000, immutable";
    }

    # HTML — always revalidate
    location ~* \.html$ {
        add_header Cache-Control "no-cache";
    }
}
```

---

## 3. PWA Installation

Once your app is live on HTTPS:

### Chrome / Edge (Desktop)
- Look for the **install icon** (⊕) in the browser address bar
- Or: `⋮` Menu → **Install ZenFlow**

### Chrome / Samsung Internet (Android)
- Tap the **⋮** menu → **Add to Home Screen** or **Install app**
- The install banner may appear automatically after a few visits

### Safari (iOS)
- Tap the **Share** button (□↑)
- Scroll down and tap **Add to Home Screen**
- Tap **Add**

### Safari (macOS Ventura+)
- **File** → **Add to Dock**

After installation, ZenFlow:
- Opens without browser chrome (address bar, tabs)
- Works fully offline (app shell cached)
- Sends timer notifications when in the background
- Appears in your app switcher like a native app

---

## 4. Service Worker & Offline

The service worker (`sw.js`) is registered automatically when the page loads over HTTPS. It:

1. **Caches** `app.html`, `css/shared.css`, and `manifest.json` on first visit
2. **Serves from cache** if the network is unavailable
3. **Handles timer notifications** via `postMessage` from the main thread

**Cache version:** To force users to get the latest version after a deployment, update the cache name in `sw.js`:

```js
// sw.js line 5
const CACHE_NAME = 'zenflow-v2';  // bump this on each release
```

---

## 5. Notifications Setup

Notifications work when:
1. The app has been visited at least once over HTTPS
2. The user has granted permission (Account → Enable Notifications)

**To test notifications locally:** Use an HTTPS local server (see step 1). Notifications do not work over plain `http://` except on `localhost` in some Chromium browsers.

**What triggers a notification:**
- Pomodoro focus session completes
- Short break completes
- Long break completes (after all cycles)
- Countdown or Stopwatch finishes

Notifications fire via:
1. `Notification` API — when the tab is visible or in the background
2. `ServiceWorker.postMessage` — ensures delivery even in background tabs on some browsers

---

## 6. Customisation

### Change the accent colour
Open `app.html` and find the `const THEMES` array. Add or modify a theme:

```js
{
  id: 'mybrand',
  l: 'My Brand',
  bg: ['#000000', '#0a0a10', '#0f0f18'],   // bg0, bg1, bg2
  ac: '#ff6b35',                              // accent colour (hex)
  orb: ['#8b2200', '#5c1500']               // orb colours
}
```

Then go to **Themes** in the app and select your new theme.

### Add a custom quote
Find `const QUOTES` in `app.html` and add an object:

```js
{t: "Your quote here.", a: "Author Name", c: "focus"},
```

Categories: `focus`, `motivation`, `gratitude`, `growth`, `wisdom`.

### Change default timer durations
Find `let ST = {` and change:

```js
focusMins: 25,   // Pomodoro focus duration
shortMins: 5,    // Short break duration
longMins:  15,   // Long break duration
cycles:    4,    // Sessions before long break
dailyGoal: 4,    // Daily target sessions
```

### Change the storage key
If you want a fresh localStorage state without clearing the browser:

```js
const SK = 'zf_v7';  // change this in app.html
```

---

## 7. Icons

The `icons/` folder contains SVG files used as PWA icons. For production, replace them with proper PNG files:

**Recommended sizes:** 72, 96, 128, 144, 152, 192, 384, 512px

**Free tools to generate icon sets:**
- [PWA Asset Generator](https://github.com/elegantapp/pwa-asset-generator) — `npx pwa-asset-generator icon.png icons/`
- [Favicon.io](https://favicon.io/favicon-converter/)
- [Maskable.app](https://maskable.app/) — for maskable icons (Android adaptive)

---

## 8. Updating

ZenFlow uses no package manager. To update:

```bash
git pull origin main
```

If you have deployed to Netlify/Vercel via GitHub, the deploy triggers automatically on pull.

If you have users with the PWA installed, bump the `CACHE_NAME` in `sw.js` (see step 4) to invalidate their cached version.

---

## 9. Troubleshooting

| Problem | Likely cause | Fix |
|---------|-------------|-----|
| Buttons don't work | JS syntax error from an edit | Open browser console (F12), look for red errors |
| SW not registering | Not on HTTPS | Deploy to a host or use mkcert locally |
| Notifications not firing | Permission not granted | Account → Enable Notifications |
| Data lost after clearing browser | localStorage cleared | Use Export Data before clearing |
| App not installing | Browser doesn't support PWA | Use Chrome, Edge, or Samsung Internet |
| Offline not working | SW not registered | Check that `sw.js` is accessible at `/sw.js` |
| Themes not changing | CSS custom properties not supported | Use a modern browser (Chrome 60+, FF 55+, Safari 12+) |

---

## Browser Support

| Browser | Version | Notes |
|---------|---------|-------|
| Chrome | 80+ | Full support including PWA install |
| Edge | 80+ | Full support including PWA install |
| Firefox | 75+ | Full support, no PWA install prompt |
| Safari | 14+ | PWA via Add to Home Screen |
| Samsung Internet | 12+ | Full support |

**Not supported:** Internet Explorer (any version).

---

## License

MIT © 2024–2026 Ishmayi

Free to use, modify, and distribute. Attribution appreciated but not required.
