/* WhySpeedTest 0.1.0 dashboard bridge.
   The original engine (app-2.5.4.js) still owns the test. This script
   only mirrors what the engine writes into its hidden SVG into the
   new HTML dashboard. It never changes measurement logic.
   Restart just refreshes the page: the engine reloads to a clean state
   and the user presses Start again. No in-place engine restarts. */

(function () {
  "use strict";

  var $ = function (id) { return document.getElementById(id); };

  /* Theme: dark default, light toggle. */

  function getCookie(name) {
    var m = document.cookie.match("(^|;)\\s*" + name + "\\s*=\\s*([^;]+)");
    return m ? m.pop() : "";
  }

  function setTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    try { localStorage.setItem("why-theme", theme); } catch (e) { /* private mode */ }
    document.cookie = "mode=" + theme + "; path=/; max-age=" + 60 * 60 * 24 * 365;
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) { meta.setAttribute("content", theme === "light" ? "#f1f5f9" : "#0b1220"); }
    var btn = $("themeBtn");
    if (btn) {
      var toLight = theme === "dark";
      btn.setAttribute("aria-label", toLight ? "Switch to light theme" : "Switch to dark theme");
      btn.setAttribute("title", toLight ? "Switch to light theme" : "Switch to dark theme");
      var sun = btn.querySelector(".icon-sun");
      var moon = btn.querySelector(".icon-moon");
      if (sun) { sun.style.display = toLight ? "" : "none"; }
      if (moon) { moon.style.display = toLight ? "none" : ""; }
    }
  }

  var savedTheme = getCookie("mode");
  if (savedTheme !== "light" && savedTheme !== "dark") {
    try { savedTheme = localStorage.getItem("why-theme") || ""; } catch (e) { savedTheme = ""; }
  }
  if (savedTheme !== "light" && savedTheme !== "dark") { savedTheme = "dark"; }
  document.documentElement.setAttribute("data-theme", savedTheme);

  
  function textOf(el) {
    return el ? (el.textContent || "").trim() : "";
  }

  function numOf(el) {
    var t = textOf(el);
    if (!t) { return null; }
    var n = parseFloat(t.replace(/[^0-9.]/g, ""));
    return isNaN(n) ? null : n;
  }

  function isIP(s) {
    return /^(?:\d{1,3}\.){3}\d{1,3}$/.test(s) ||
      /^[0-9a-fA-F:]+$/.test(s) && s.indexOf(":") !== -1;
  }

  var lastIPFetch = 0;
  function pullIPFromServer() {
    if (Date.now() - lastIPFetch < 3000) { return; }
    lastIPFetch = Date.now();
    fetch("/get-ip", { method: "POST", body: "r=n" })
      .then(function (r) { return r.text(); })
      .then(function (t) {
        var ip = t.trim();
        if (ip && isIP(ip) && engine && engine.yourIP) {
          engine.yourIP.textContent = ip;
        }
      })
      .catch(function () {});
  }

  /* Client info from the local browser only. */

  function parseUA(ua) {
    var os = "Unavailable";
    var browser = "Unavailable";
    var platform = "Unavailable";
    var m;
    if (/Windows NT/.test(ua)) {
      os = "Windows";
      if ((m = /Windows NT (\d+\.\d+)/.exec(ua))) {
        if (m[1] === "5.1") { os = "Windows XP"; }
        else if (m[1] === "6.0") { os = "Windows Vista"; }
        else if (m[1] === "6.1") { os = "Windows 7"; }
        else if (m[1] === "6.2") { os = "Windows 8"; }
        else if (m[1] === "6.3") { os = "Windows 8.1"; }
        else if (m[1] === "10.0") { os = "Windows 10/11"; }
      }
    }
    else if (/Android/.test(ua)) {
      // Chrome (and Chromium-based browsers) freeze the reported Android
      // version at "Android 10" regardless of the real OS, so a "10" from
      // the UA is untrustworthy. Firefox and Samsung Internet report the real
      // version; keep it. The exact version for Chrome is available only via
      // navigator.userAgentData.platformVersion (secure context / HTTPS),
      // refined asynchronously in fillClientInfo().
      os = "Android";
      if ((m = /Android (\d+(?:\.\d+)?)/.exec(ua)) && m[1] !== "10") {
        os = "Android " + m[1];
      }
    }
    else if (/iPhone|iPad|iPod/.test(ua)) {
      os = "iOS";
      if ((m = /OS (\d+)/.exec(ua))) { os = "iOS " + m[1]; }
    }
    else if (/Mac OS X/.test(ua)) {
      os = "macOS";
      if ((m = /Mac OS X (\d+)_(\d+)(?:_(\d+))?/.exec(ua))) {
        os = "macOS " + m[1] + "." + m[2] + (m[3] ? "." + m[3] : "");
      }
    }
    else if (/Linux/.test(ua)) { os = "Linux"; }

    if (/Edg\//.test(ua)) {
      browser = "Microsoft Edge";
      if ((m = /Edg\/(\d+\.\d+)/.exec(ua))) { browser += " " + m[1]; }
    }
    else if (/OPR\//.test(ua)) {
      browser = "Opera";
      if ((m = /OPR\/(\d+\.\d+)/.exec(ua))) { browser += " " + m[1]; }
    }
    else if (/Chrome\//.test(ua)) {
      browser = "Google Chrome";
      if ((m = /Chrome\/(\d+\.\d+)/.exec(ua))) { browser += " " + m[1]; }
    }
    else if (/Firefox\//.test(ua)) {
      browser = "Mozilla Firefox";
      if ((m = /Firefox\/(\d+\.\d+)/.exec(ua))) { browser += " " + m[1]; }
    }
    else if (/Safari\//.test(ua)) {
      browser = "Apple Safari";
      if ((m = /Version\/(\d+\.\d+)/.exec(ua))) { browser += " " + m[1]; }
    }

    if (navigator.userAgentData && navigator.userAgentData.platform) {
      platform = navigator.userAgentData.platform;
    } else if (/Win/.test(navigator.platform || "")) { platform = "Windows"; }
    else if (/Mac/.test(navigator.platform || "")) { platform = "macOS"; }
    else if (/Linux/.test(navigator.platform || "")) { platform = "Linux"; }
    else if (/Android/.test(ua)) { platform = "Android"; }
    else if (/iPhone|iPad|iPod/.test(ua)) { platform = "iOS"; }
    return { os: os, browser: browser, platform: platform };
  }

  function fillClientInfo() {
    var info = parseUA(navigator.userAgent || "");
    var osEl = $("clientOs");
    var brEl = $("clientBrowser");
    if (osEl) { osEl.textContent = info.os; }
    if (brEl) { brEl.textContent = info.browser; }
    /* Chrome freezes the Android version in the UA string at "Android 10",
       and Windows 11 shares the "Windows NT 10.0" UA with Windows 10; use
       client hints (platformVersion) to get the real versions when available
       (secure context / HTTPS only). */
    if (osEl && navigator.userAgentData && navigator.userAgentData.getHighEntropyValues) {
      navigator.userAgentData.getHighEntropyValues(["platformVersion"]).then(function (h) {
        if (!h || !h.platformVersion) { return; }
        var v = parseInt(h.platformVersion, 10);
        if (isNaN(v)) { return; }
        if (/^Android/.test(info.os)) { osEl.textContent = "Android " + v; }
        else if (info.os === "Windows 10/11") { osEl.textContent = (v >= 13) ? "Windows 11" : "Windows 10"; }
      }).catch(function () {});
    }
  }

  /* Dashboard state. */

  var engine = null;
  var phase = "idle"; /* idle, starting, ping, download, upload, done, error */
  var testStarted = false;
  var dlDone = false;
  var ulDone = false;
  var lastDl = null;
  var lastUl = null;
  var lastPing = null;
  var lastJitter = null;
  var lastLoss = null; /* packet loss estimate in percent, null until the ping phase reports */

  function setText(id, value) {
    var el = $(id);
    if (el && el.textContent !== value) { el.textContent = value; }
  }

  function setPhase(next) {
    if (next === phase) { return; }
    phase = next;
    /* The engine eases the gauge back to zero after a test. Capture
       the final offset now, before the easing ticks, so the gauge
       keeps showing the measured speed. */
    if ((next === "done" || next === "error") && engine && engine.gaugeBlue) {
      var off = parseFloat(engine.gaugeBlue.style.strokeDashoffset);
      if (!isNaN(off) && off < 681) { frozenOffset = off; }
    }
    var pill = $("statusPill");
    var pillText = $("statusPillText");
    var pillIconOk = $("statusIconOk");
    var pillIconBusy = $("statusIconBusy");
    var pillIconErr = $("statusIconErr");
    var startBtn = $("startBtn");
    var startLabel = $("startBtnLabel");
    var gaugeErr = $("gaugeError");
    if (!pill) { return; }
    pill.classList.remove("is-ok", "is-busy", "is-error");
    if (pillIconOk) { pillIconOk.style.display = "none"; }
    if (pillIconBusy) { pillIconBusy.style.display = "none"; }
    if (pillIconErr) { pillIconErr.style.display = "none"; }
    if (phase === "done") {
      pill.classList.add("is-ok");
      if (pillIconOk) { pillIconOk.style.display = ""; }
      if (pillText) { pillText.textContent = "Test Complete"; }
      if (startBtn) { startBtn.disabled = false; }
      if (startLabel) { startLabel.textContent = "Restart Test"; }
    } else if (phase === "error") {
      pill.classList.add("is-error");
      if (pillIconErr) { pillIconErr.style.display = ""; }
      if (pillText) { pillText.textContent = "Error"; }
      if (startBtn) { startBtn.disabled = false; }
      if (startLabel) { startLabel.textContent = "Try Again"; }
      if (gaugeErr) { gaugeErr.textContent = "Check your network connection status."; }
    } else if (phase === "idle") {
      pill.classList.add("is-ok");
      if (pillIconOk) { pillIconOk.style.display = ""; }
      if (pillText) { pillText.textContent = "System Ready"; }
      if (startBtn) { startBtn.disabled = false; }
      if (startLabel) { startLabel.textContent = "Start Test"; }
      if (gaugeErr) { gaugeErr.textContent = ""; }
    } else {
      pill.classList.add("is-busy");
      if (pillIconBusy) { pillIconBusy.style.display = ""; }
      if (pillText) { pillText.textContent = "Testing"; }
      if (startBtn) { startBtn.disabled = true; }
      if (startLabel) { startLabel.textContent = "Testing..."; }
      if (gaugeErr) { gaugeErr.textContent = ""; }
    }
    updatePhasePills();
  }

  function updatePhasePills() {
    setPill("dlPill", "Download", dlDone, phase === "download");
    setPill("ulPill", "Upload", ulDone, phase === "upload");
    var dlCard = $("dlCard");
    var ulCard = $("ulCard");
    if (dlCard) { dlCard.classList.toggle("is-live", phase === "download"); }
    if (ulCard) { ulCard.classList.toggle("is-live", phase === "upload"); }
  }

  function setPill(id, name, done, active) {
    var pill = $(id);
    if (!pill) { return; }
    pill.classList.remove("is-active", "is-done");
    var state = pill.querySelector(".pill-state");
    var iconDone = pill.querySelector(".pill-icon-done");
    var iconActive = pill.querySelector(".pill-icon-active");
    var iconIdle = pill.querySelector(".pill-icon-idle");
    if (iconDone) { iconDone.style.display = "none"; }
    if (iconActive) { iconActive.style.display = "none"; }
    if (iconIdle) { iconIdle.style.display = "none"; }
    if (done) {
      pill.classList.add("is-done");
      if (iconDone) { iconDone.style.display = ""; }
      if (state) { state.textContent = "done"; }
    } else if (active) {
      pill.classList.add("is-active");
      if (iconActive) { iconActive.style.display = ""; }
      if (state) { state.textContent = "testing"; }
    } else {
      if (iconIdle) { iconIdle.style.display = ""; }
      if (state) { state.textContent = "idle"; }
    }
  }

  /* Gauge. */

  var gaugePath = null;
  var gaugeArc = null;
  var gaugeMarker = null;
  var gaugeTotal = null; /* actual arc length; both arc dash and marker derive from it */
  var frozenOffset = null;

  /* Same log scale table as the engine's getNonlinearDegree, so the
     completed gauge matches the final result exactly. */
  var GAUGE_SCALE = [
    { degree: 680, value: 0 },
    { degree: 570, value: 0.5 },
    { degree: 460, value: 1 },
    { degree: 337, value: 10 },
    { degree: 220, value: 100 },
    { degree: 115, value: 500 },
    { degree: 0, value: 1000 }
  ];

  function degreeFor(mbps) {
    if (!mbps || mbps <= 0 || isNaN(mbps)) { return 681; }
    var i = 0;
    while (i < GAUGE_SCALE.length) {
      if (mbps > GAUGE_SCALE[i].value) { i++; }
      else {
        return GAUGE_SCALE[i - 1].degree + (mbps - GAUGE_SCALE[i - 1].value) *
          (GAUGE_SCALE[i].degree - GAUGE_SCALE[i - 1].degree) /
          (GAUGE_SCALE[i].value - GAUGE_SCALE[i - 1].value);
      }
    }
    return 0;
  }

  function updateGauge() {
    if (!engine || !gaugeArc || !gaugePath) { return; }
    var offset = parseFloat(engine.gaugeBlue.style.strokeDashoffset);
    if (isNaN(offset)) { offset = 681; }
    if (offset < 0) { offset = 0; }
    if (offset > 681) { offset = 681; }
    if (offset < 681 && phase !== "done" && phase !== "error") { frozenOffset = offset; }
    /* After a test the engine eases the gauge back to zero. Return the
       gauge to its normal idle state (empty arc); the centre text already
       says "Test completed". The error state keeps the last measured value. */
    if (phase === "done") {
      offset = 681;
    } else if (phase === "error" && frozenOffset !== null) {
      offset = frozenOffset;
    }
    if (!gaugeTotal) { gaugeTotal = gaugePath.getTotalLength(); }
    /* Fraction of the whole arc that should be painted. Both the blue
       arc and the circular bullet are driven from this ONE value, so
       they can never drift apart, regardless of how a browser maps
       stroke-dashoffset vs getPointAtLength (pathLength quirks). */
    var f = (681 - offset) / 681;
    if (f < 0) { f = 0; }
    if (f > 1) { f = 1; }
    gaugeArc.setAttribute("stroke-dasharray", String(gaugeTotal));
    gaugeArc.setAttribute("stroke-dashoffset", String(gaugeTotal * (1 - f)));
    if (!gaugeMarker) { return; }
    if (f <= 0) {
      gaugeMarker.style.display = "none";
      return;
    }
    var pt = gaugePath.getPointAtLength(f * gaugeTotal);
    gaugeMarker.setAttribute("cx", pt.x.toFixed(1));
    gaugeMarker.setAttribute("cy", pt.y.toFixed(1));
    gaugeMarker.style.display = "";
  }

  /* Graphs: clone the engine polygon points. */

  function updateGraph(which) {
    var src = which === "dl" ? engine.graphDl : engine.graphUl;
    var poly = $(which === "dl" ? "dlChartArea" : "ulChartArea");
    var line = $(which === "dl" ? "dlChartLine" : "ulChartLine");
    var empty = $(which === "dl" ? "dlChartEmpty" : "ulChartEmpty");
    if (!src || !poly) { return; }
    var node = src.querySelector("polygon");
    if (!node) { return; }
    var points = (node.getAttribute("points") || "").trim();
    if (!points) { return; }
    poly.setAttribute("points", points);
    if (line) {
      var pts = points.split(/\s+/).filter(function (p) { return p; });
      var top = pts.filter(function (p) {
        var parts = p.split(",");
        return parts[1] !== "50" || (parts[0] !== "0" && parts[0] !== "130");
      });
      line.setAttribute("points", top.join(" "));
    }
    if (empty) { empty.style.display = "none"; }
  }

  /* Latency and packet loss estimate. */

  function updateLatency() {
    var ping = numOf(engine.pingResult);
    var jitter = numOf(engine.jitterDesk);
    if (ping !== null) { lastPing = ping; }
    if (jitter !== null) { lastJitter = jitter; }
    setText("pingValue", lastPing === null ? "---" : String(Math.round(lastPing)));
    setText("jitterValue", lastJitter === null ? "---" : lastJitter.toFixed(1));
    var pingEl = $("pingValue");
    var jitterEl = $("jitterValue");
    if (pingEl) { pingEl.classList.toggle("is-empty", lastPing === null); }
    if (jitterEl) { jitterEl.classList.toggle("is-empty", lastJitter === null); }

    var sent = window.ostPingSent || 0;
    var failed = window.ostPingFailed || 0;
    if (sent > 0) {
      var loss = (failed / sent) * 100;
      lastLoss = loss;
      setText("lossValue", loss.toFixed(1));
      var lossEl = $("lossValue");
      if (lossEl) { lossEl.classList.remove("is-empty"); }
    }

    var quality = $("qualityLine");
    if (quality && lastPing !== null) {
      quality.classList.remove("is-ok", "is-fair", "is-unstable");
      var qText = $("qualityText");
      var qOk = $("qualityIconOk");
      var qFair = $("qualityIconFair");
      var qUnstable = $("qualityIconUnstable");
      if (qOk) { qOk.style.display = "none"; }
      if (qFair) { qFair.style.display = "none"; }
      if (qUnstable) { qUnstable.style.display = "none"; }
      /* Connection quality thresholds. All three conditions must hold
         for a tier. Packet loss counts: a loss estimate of 5% or more
         can never be "Good", and 10% or more is "Unstable". Loss is
         estimated from failed HTTP ping requests, so with the usual
         10 probes one failed probe already means 10%.
         Good: ping < 50 ms, jitter < 10 ms, loss < 5%.
         Fair: ping < 100 ms, jitter < 30 ms, loss < 10%.
         Unstable: anything else. */
      if (lastPing < 50 && (lastJitter === null || lastJitter < 10) && (lastLoss === null || lastLoss < 5)) {
        quality.classList.add("is-ok");
        if (qOk) { qOk.style.display = ""; }
        if (qText) { qText.textContent = "Good connection"; }
      } else if (lastPing < 100 && (lastJitter === null || lastJitter < 30) && (lastLoss === null || lastLoss < 10)) {
        quality.classList.add("is-fair");
        if (qFair) { qFair.style.display = ""; }
        if (qText) { qText.textContent = "Fair connection"; }
      } else {
        quality.classList.add("is-unstable");
        if (qUnstable) { qUnstable.style.display = ""; }
        if (qText) { qText.textContent = "Unstable connection"; }
      }
    }
  }

  /* Client IP. */

  function updateIP() {
    var raw = textOf(engine.yourIP);
    var ipEl = $("clientIp");
    var copyBtn = $("copyIpBtn");
    var done = $("copyDone");
    if (!ipEl) { return; }
    if (raw && isIP(raw)) {
      ipEl.textContent = raw;
      ipEl.classList.remove("is-muted");
      if (copyBtn) { copyBtn.classList.add("is-visible"); }
    } else {
      pullIPFromServer();
      ipEl.textContent = "Unavailable";
      ipEl.classList.add("is-muted");
      if (copyBtn) { copyBtn.classList.remove("is-visible"); }
      if (done) { done.style.display = "none"; }
    }
  }

  /* Sync from engine state. */

  function sync() {
    if (!engine) { return; }
    var status = textOf(engine.status);
    var speedText = textOf(engine.speed);
    var gaugeValue = $("gaugeValue");
    var gaugeUnit = $("gaugeUnit");

    if (status === "All done") {
      setPhase("done");
    } else if (status === "Check your network connection status.") {
      setPhase("error");
    } else if (status === "Milliseconds") {
      setPhase("ping");
    } else if (status === "Testing download speed.." || status === "Mbps download") {
      setPhase("download");
    } else if (status === "Testing upload speed.." || status === "Mbps upload") {
      setPhase("upload");
    } else if (status === "Automatic Test Starts in ..." || status === "Fetching Server Info.." || status === "Initializing..") {
      setPhase(testStarted ? "starting" : "idle");
    } else if (status === "") {
      if (!testStarted) { setPhase("idle"); }
    }

    if (speedText === "Network Error") {
      if (gaugeValue) {
        gaugeValue.textContent = "Network Error";
        gaugeValue.classList.add("is-error");
        gaugeValue.classList.remove("is-completed");
      }
      setPhase("error");
    } else if (gaugeValue && phase !== "done" && phase !== "error") {
      /* While a test runs the centre follows the live speed. Once it
         is done the value stays at the final speed; the engine eases
         its own number down to zero afterwards and that must not
         overwrite the result. */
      gaugeValue.classList.remove("is-error", "is-completed");
      var n = parseFloat(speedText);
      if (!isNaN(n)) {
        gaugeValue.textContent = n % 1 === 0 ? String(n) : n.toFixed(1);
      } else if (speedText && speedText !== "..." && speedText.indexOf("OpenSpeedTest") === -1) {
        gaugeValue.textContent = speedText;
      } else if (speedText.indexOf("OpenSpeedTest") !== -1) {
        /* After a test the engine replaces the centre text with its
           own "OpenSpeedTest" link. The dashboard keeps the last
           measured speed instead. */
      } else {
        /* The engine writes "..." while idle; the dashboard shows the
           idle placeholder instead. */
        gaugeValue.textContent = "---";
      }
    }

    if (gaugeUnit) {
      if (phase === "ping") { gaugeUnit.textContent = "ms · Ping"; }
      else if (phase === "download") { gaugeUnit.textContent = "Mbps · Download"; }
      else if (phase === "upload") { gaugeUnit.textContent = "Mbps · Upload"; }
      else if (phase === "starting") { gaugeUnit.textContent = "Starting"; }
      else { gaugeUnit.textContent = "Mbps"; }
    }

    var dl = numOf(engine.downResult);
    var ul = numOf(engine.upResult);
    if (dl !== null) { lastDl = dl; dlDone = true; }
    if (ul !== null) { lastUl = ul; ulDone = true; }

    var live = parseFloat(speedText);
    var dlShown = null;
    var ulShown = null;
    if (phase === "download" && !isNaN(live)) { dlShown = live; }
    else if (lastDl !== null) { dlShown = lastDl; }
    if (phase === "upload" && !isNaN(live)) { ulShown = live; }
    else if (lastUl !== null) { ulShown = lastUl; }
    /* Completed: show "Test completed" in the centre instead of the last
       speed; the gauge arc is already reset to its normal idle state. */
    if (phase === "done") {
      if (gaugeValue) {
        gaugeValue.textContent = "Test Completed";
        gaugeValue.classList.remove("is-error");
        gaugeValue.classList.add("is-completed");
      }
      if (gaugeUnit) { gaugeUnit.textContent = ""; }
    }

    setText("dlValue", dlShown === null ? "---" : dlShown.toFixed(1));
    setText("ulValue", ulShown === null ? "---" : ulShown.toFixed(1));
    var dlEl = $("dlValue");
    var ulEl = $("ulValue");
    if (dlEl) { dlEl.classList.toggle("is-empty", dlShown === null); }
    if (ulEl) { ulEl.classList.toggle("is-empty", ulShown === null); }

    updateGauge();
    updateLatency();
    updateIP();
    updatePhasePills();
  }

  /* Start / restart. */

  function onStart() {
    if (phase !== "idle" && phase !== "done" && phase !== "error") { return; }
    /* Restart = plain page refresh. The reloaded engine starts from a
       clean state, so no in-place restart logic (and no risk of the
       engine opening its logo link in a new tab). */
    if (phase === "done" || phase === "error") {
      location.reload();
      return;
    }
    var btn = engine.startBtn;
    if (!btn) { return; }
    /* SVG elements have no .click() in this engine's browsers, so the
       engine's own click listener is triggered with a dispatched event. */
    try {
      btn.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, view: window }));
    } catch (e) { return; }
    testStarted = true;
    frozenOffset = null;
    setPhase("starting");
  }

  /* Wire up. */

  function bind() {
    var startBtn = $("startBtn");
    if (startBtn) { startBtn.addEventListener("click", onStart); }

    var themeBtn = $("themeBtn");
    if (themeBtn) {
      themeBtn.addEventListener("click", function () {
        var current = document.documentElement.getAttribute("data-theme") || "dark";
        setTheme(current === "dark" ? "light" : "dark");
      });
    }

    var copyBtn = $("copyIpBtn");
    if (copyBtn) {
      copyBtn.addEventListener("click", function () {
        var ip = textOf($("clientIp"));
        if (!isIP(ip)) { return; }
        var done = $("copyDone");
        var showDone = function () {
          if (done) {
            done.style.display = "";
            setTimeout(function () { done.style.display = "none"; }, 2000);
          }
        };
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(ip).then(showDone, function () { /* clipboard unavailable */ });
        } else {
          var ta = document.createElement("textarea");
          ta.value = ip;
          document.body.appendChild(ta);
          ta.select();
          try { document.execCommand("copy"); showDone(); } catch (e) { /* copy unavailable */ }
          document.body.removeChild(ta);
        }
      });
    }

    fillClientInfo();
    setTheme(savedTheme);
    setPhase("idle");
  }

  function observe() {
    if (!engine) { return; }
    var targets = [
      engine.speed, engine.status, engine.downResult, engine.upResult,
      engine.pingResult, engine.jitterDesk, engine.yourIP
    ];
    var observer = new MutationObserver(function () { sync(); });
    targets.forEach(function (el) {
      if (el) {
        observer.observe(el, { childList: true, characterData: true, subtree: true });
      }
    });
    if (engine.gaugeBlue) {
      observer.observe(engine.gaugeBlue, { attributes: true, attributeFilter: ["style"] });
    }
    [engine.graphDl, engine.graphUl].forEach(function (el) {
      if (!el) { return; }
      new MutationObserver(function () {
        updateGraph(el === engine.graphDl ? "dl" : "ul");
        sync();
      }).observe(el, { childList: true, subtree: true });
    });
    /* Fallback interval while a test runs, in case a mutation is missed. */
    setInterval(function () {
      if (phase !== "idle" && phase !== "done") { sync(); }
    }, 500);
  }

  function findEngine() {
    var speed = document.getElementById("oDoLiveSpeed");
    if (!speed) { return false; }
    engine = {
      speed: speed,
      status: document.getElementById("oDoLiveStatus"),
      downResult: document.getElementById("downResult"),
      upResult: document.getElementById("upRestxt"),
      pingResult: document.getElementById("pingResult"),
      jitterDesk: document.getElementById("jitterDesk"),
      yourIP: document.getElementById("YourIP"),
      gaugeBlue: document.getElementById("mainGaugeBlue-Desk"),
      graphDl: document.getElementById("graphc1"),
      graphUl: document.getElementById("graphc2"),
      startBtn: document.getElementById("startButtonDesk")
    };
    return true;
  }

  function init() {
    gaugePath = $("gaugePath");
    gaugeArc = $("gaugeArc");
    gaugeMarker = $("gaugeMarker");
    /* Drop the pathLength hint so stroke-dashoffset and getPointAtLength
       both run in the same (real) length units on every browser. */
    if (gaugePath) {
      gaugeTotal = gaugePath.getTotalLength();
      gaugePath.removeAttribute("pathLength");
    }
    if (gaugeArc) { gaugeArc.removeAttribute("pathLength"); }
    bind();
    var tries = 0;
    var timer = setInterval(function () {
      tries++;
      if (findEngine()) {
        clearInterval(timer);
        observe();
        sync();
      } else if (tries > 50) {
        clearInterval(timer);
      }
    }, 200);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
