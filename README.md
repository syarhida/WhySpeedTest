# WhySpeedTest

Enterprise network diagnostics dashboard, based on OpenSpeedTest 2.5.4.
Self hosted, no CDN, no external requests for the frontend.
Not affiliated with or endorsed by OpenSpeedTest.

## Screenshots

<p align="center">
  <img src="assets/images/dark-mode.jpeg" alt="Dark mode" width="49%">
  <img src="assets/images/light-mode.jpeg" alt="Light mode" width="49%">
</p>

## What changed vs OpenSpeedTest

- New dashboard layout: two column desktop view, gauge on the left,
  Download, Upload, Latency, and Client Information cards on the right.
- Dark navy theme by default, with a working light theme toggle.
  Theme choice is stored in the browser.
- New HTML shell plus a thin bridge script (`assets/js/dashboard.js`).
  The original speed test engine (`assets/js/app-2.5.4.js`) still runs
  and still drives the test. The original SVG UI is kept in the page
  but hidden, so the engine keeps its exact element IDs and listeners.
- Packet Loss is shown as an estimate, labelled "Packet Loss (est.)".
  It counts failed HTTP ping requests. It is not ICMP packet loss,
  because a browser cannot send ICMP ping.
- Header logo is text only: "WhySpeedTest", subtitle
  "Network Diagnostics". No PNG logo file is used.
- Fonts (Inter) are stored locally in `assets/fonts/`; the UI icons are inline
  SVG symbols inside `index.html`. Nothing is loaded from a CDN.

## Important files

| File | Purpose |
| --- | --- |
| `index.html` | Dashboard page, server config, loads engine and bridge |
| `assets/js/app-2.5.4.js` | Speed test engine (unminified in 0.1.0, only packet loss counting was added) |
| `assets/js/dashboard.js` | Bridge: mirrors engine state into the dashboard, theme toggle |
| `assets/css/dashboard.css` | Dashboard styles, dark theme base, light theme overrides |
| `assets/css/app.css` | Original styles for the hidden SVG UI |
| `assets/images/app.svg` | Original SVG UI, kept hidden so the engine keeps working |
| `assets/fonts/inter-latin-*.woff2` | Inter font, weights 400, 500, 600, 700 |

Do not edit `app-2.5.4.js` except for the packet loss counting lines,
which are marked with a comment. Do not edit the server config unless
you mean to change the test server (see below).

## Deploy with Docker

The release is a static website. It runs unchanged in the official
OpenSpeedTest container, or any static web server.

### 1. Back up the current install

```sh
docker cp openspeedtest:/usr/share/nginx/html/. openspeedtest-backup-YYYY-MM-DD
```

Keep the backup until the new version is verified. It is your
rollback.

### 2. Copy the zip into the container

Unzip the release on the host, then copy the whole tree into the
container webroot (overwrite when asked):

```sh
unzip whyspeedtest-0.1.0.zip -d /tmp/whyspeedtest
docker cp /tmp/whyspeedtest/. openspeedtest:/usr/share/nginx/html/
```

The zip contains the full file tree, so a plain overwrite is enough.
The payload files `downloading` and `upload` are intentionally not in
the zip; the container entry point regenerates them.

### 3. Remove unused files (optional)

Files dropped in this release are not referenced anymore. Remove them
so they do not sit in the volume forever:

```sh
docker exec openspeedtest rm -f   /usr/share/nginx/html/assets/js/app-2.5.4.min.js   /usr/share/nginx/html/assets/js/darkmode.js   /usr/share/nginx/html/assets/css/darkmode.css
docker exec openspeedtest rm -rf /usr/share/nginx/html/assets/images/icons
```

### 4. Reload nginx

nginx caches open file handles for ~30s, so without a reload it can
keep serving the old files right after the copy:

```sh
docker exec openspeedtest nginx -s reload
```

### 5. Verify

```sh
curl -s http://localhost:3000/ | grep -o "<title>[^<]*</title>"
curl -s http://localhost:3000/assets/js/dashboard.js | head -c 120
```

The title must be `WhySpeedTest`. Then open the page in a browser and
check:

1. The dashboard loads with the gauge and empty cards.
2. Browser console shows no errors.
3. Press Start Test. Download, upload, ping, jitter, and packet loss
   estimate show real numbers when the test finishes.
4. The theme toggle (sun/moon icon, top right) switches light/dark.
5. The Client Information card shows the IP (or "Unavailable" if the
   server cannot return it).

Hard refresh the browser after deploy (Ctrl+Shift+R) so cached files
are not used.

### 6. Rollback

Restore the backup from step 1:

```sh
docker cp openspeedtest-backup-YYYY-MM-DD/. openspeedtest:/usr/share/nginx/html/
docker exec openspeedtest nginx -s reload
```
## Change the test server

Edit `openSpeedTestServerList` near the top of `index.html`:

```js
var openSpeedTestServerList = [
  {"ServerName":"Home", "Download":"downloading", "Upload":"upload", "ServerIcon":"DefaultIcon"}
];
```

Change `ServerName`, `Download`, and `Upload` to your server. The
dashboard shows the server location as "Local" in the gauge card.
If the server moves, update the text "Test server: Local" in
`index.html` as well. Do not change anything else in that config
block unless you know what it does.

## Offline note

The frontend is fully offline: fonts, icons, styles, and scripts are
all local, and the page makes no request to any CDN. The speed test
itself still needs the configured test server to be reachable. If
the server is down, the page will still load, but pressing Start
will show a network error. That is expected.
