(() => {
  "use strict";
  if (window.__dawgcordWebErrorReporter || !window.GLOBAL_ENV) return;
  window.__dawgcordWebErrorReporter = true;

  const env = window.GLOBAL_ENV;
  const apiBase = String(env.API_ENDPOINT || `${location.origin}/api`).replace(/\/+$/, "");
  const reportUrl = `${apiBase}/app-errors`;
  const startedAt = Date.now();
  const sent = new Map();
  const breadcrumbs = [];
  let reportWindowStarted = startedAt;
  let reportsThisWindow = 0;
  const MAX_REPORTS_PER_WINDOW = 24;
  const REPORT_WINDOW_MS = 10 * 60 * 1000;
  const DEDUPE_MS = 5 * 60 * 1000;
  const MAX_DETAILS = 60 * 1024;

  const redact = (input) => String(input ?? "")
    .replace(/\b([\w.-]*(?:token|password|secret|authorization|cookie|ticket|api[_ -]?key)[\w.-]*)\s*([=:])\s*([^\s,;]+)/gi, "$1$2[redacted]")
    .replace(/\b[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{6,}\.[A-Za-z0-9_-]{16,}\b/g, "[redacted-token]")
    .replace(/([?&](?:token|code|state|ticket|password|secret|key)=)[^&#\s]*/gi, "$1[redacted]")
    .slice(0, MAX_DETAILS);

  const safeUrl = (value) => {
    try {
      const parsed = new URL(String(value), location.href);
      return `${parsed.origin}${parsed.pathname}`.slice(0, 1000);
    } catch {
      return String(value ?? "").split(/[?#]/, 1)[0].slice(0, 1000);
    }
  };

  const remember = (line) => {
    breadcrumbs.push(`${new Date().toISOString()} ${redact(line).replace(/[\r\n]+/g, " ").slice(0, 600)}`);
    if (breadcrumbs.length > 30) breadcrumbs.splice(0, breadcrumbs.length - 30);
  };

  const describe = (value) => {
    try {
      if (value && typeof value === "object" && typeof value.stack === "string") {
        return redact(`${value.name || "Error"}: ${value.message || ""}\n${value.stack}`);
      }
      if (typeof value === "string") return redact(value);
      const json = JSON.stringify(value, (key, field) => {
        if (/(token|password|secret|authorization|cookie|ticket|api[_ -]?key)/i.test(key)) return "[redacted]";
        if (typeof field === "string") return redact(field).slice(0, 2000);
        if (typeof field === "function") return `[Function ${field.name || "anonymous"}]`;
        return field;
      });
      return redact(json === undefined ? String(value) : json);
    } catch {
      return redact(String(value));
    }
  };

  const browserName = (() => {
    const ua = navigator.userAgent || "unknown browser";
    if (/Firefox\//i.test(ua)) return `Firefox ${ua.match(/Firefox\/([\d.]+)/i)?.[1] || ""}`.trim();
    if (/Edg\//i.test(ua)) return `Edge ${ua.match(/Edg\/([\d.]+)/i)?.[1] || ""}`.trim();
    if (/Chrome\//i.test(ua)) return `Chrome ${ua.match(/Chrome\/([\d.]+)/i)?.[1] || ""}`.trim();
    if (/Safari\//i.test(ua)) return `Safari ${ua.match(/Version\/([\d.]+)/i)?.[1] || ""}`.trim();
    return ua.slice(0, 120);
  })();

  function report(level, message, details, dedupeKey) {
    const now = Date.now();
    if (now - reportWindowStarted >= REPORT_WINDOW_MS) {
      reportWindowStarted = now;
      reportsThisWindow = 0;
    }
    if (reportsThisWindow >= MAX_REPORTS_PER_WINDOW) return;

    const safeMessage = redact(message || "Browser error").slice(0, 1800);
    const key = dedupeKey || `${level}:${safeMessage}`;
    const previouslySent = sent.get(key) || 0;
    if (now - previouslySent < DEDUPE_MS) return;
    sent.set(key, now);
    if (sent.size > 300) {
      for (const [entry, timestamp] of sent) if (now - timestamp >= DEDUPE_MS) sent.delete(entry);
    }
    reportsThisWindow++;

    let token = null;
    try {
      const stored = localStorage.getItem("token");
      token = stored && stored.startsWith('"') ? JSON.parse(stored) : stored;
    } catch { /* storage may be disabled */ }
    const version = env.BUILD_NUMBER || env.VERSION_HASH || env.RELEASE_CHANNEL || "unknown";
    const desktop = window.DawgcordDesktop && window.DawgcordDesktop.isDesktop ? window.DawgcordDesktop : null;
    const body = {
      platform: desktop ? "desktop" : "web",
      level: level === "crash" ? "crash" : level === "warning" ? "warning" : "error",
      message: safeMessage,
      details: redact([
        `URL: ${safeUrl(location.href)}`,
        `Browser: ${browserName}`,
        `OS: ${navigator.platform || "unknown"}`,
        `Visibility: ${document.visibilityState || "unknown"}`,
        details ? `Details:\n${details}` : "",
        breadcrumbs.length ? `Recent connection diagnostics:\n${breadcrumbs.slice(-20).join("\n")}` : "",
      ].filter(Boolean).join("\n\n")),
      app_version: desktop ? `Dawgcord Desktop ${String(desktop.version || "unknown").slice(0, 30)} (web ${String(version).slice(0, 40)})` : `Dawgcord Web ${String(version).slice(0, 70)}`,
      device: browserName,
      os: String((desktop && desktop.platform) || navigator.platform || "unknown").slice(0, 120),
      occurred_at: new Date().toISOString(),
    };
    const headers = { "content-type": "application/json" };
    if (token) headers.authorization = token;
    let payload = JSON.stringify(body);
    if (payload.length > 60_000) {
      body.details = body.details.slice(0, Math.max(2000, body.details.length - (payload.length - 58_000)));
      payload = JSON.stringify(body);
    }
    const send = (keepalive) =>
      fetch(reportUrl, { method: "POST", headers, body: payload, mode: "cors", credentials: "omit", keepalive });
    try {
      void send(payload.length < 60_000).catch(() => send(false).catch(() => {}));
    } catch { /* reporting must never affect the app */ }
  }

  // The client sends handled exceptions, crash screens and diagnostic messages to window.DiscordSentry, which this
  // instance doesn't load. A small stand-in forwards them to the app-errors feed instead of dropping them.
  if (!window.DiscordSentry) {
    const makeScope = () => {
      const scope = {
        tags: {},
        extra: {},
        level: "",
        processors: [],
        setUser() { return scope; },
        setTags(tags) { Object.assign(scope.tags, tags || {}); return scope; },
        setTag(key, value) { scope.tags[key] = value; return scope; },
        setExtras(extra) { Object.assign(scope.extra, extra || {}); return scope; },
        setExtra(key, value) { scope.extra[key] = value; return scope; },
        setLevel(level) { scope.level = level; return scope; },
        setFingerprint() { return scope; },
        setContext() { return scope; },
        addEventProcessor(processor) { scope.processors.push(processor); return scope; },
        addBreadcrumb(crumb) { remember(`breadcrumb ${describe(crumb).slice(0, 300)}`); return scope; },
        clear() { return scope; },
      };
      return scope;
    };
    const globalScope = makeScope();
    let activeScope = globalScope;
    let eventCounter = 0;
    const context = (scope) => {
      const extra = { ...scope.extra };
      const lines = [];
      if (Object.keys(scope.tags).length) lines.push(`Tags: ${describe(scope.tags)}`);
      if (extra.currentAction) lines.push(`Current action: ${describe(extra.currentAction)}`);
      if (extra.lastFewActions) lines.push(`Last actions: ${describe(extra.lastFewActions).slice(0, 1500)}`);
      delete extra.currentAction;
      delete extra.lastFewActions;
      if (Object.keys(extra).length) lines.push(`Extra: ${describe(extra).slice(0, 4000)}`);
      return lines.join("\n");
    };
    window.DiscordSentry = {
      getCurrentScope: () => activeScope,
      getIsolationScope: () => globalScope,
      getClient: () => undefined,
      withScope(callback) {
        const previous = activeScope;
        activeScope = makeScope();
        try {
          return callback(activeScope);
        } finally {
          activeScope = previous;
        }
      },
      captureException(error) {
        try {
          const scope = activeScope;
          const crash = scope.tags.crash === "true" || scope.level === "fatal";
          const message = error?.message || (typeof error === "string" ? error : "Handled exception");
          report(crash ? "crash" : "error", `${crash ? "Client crash" : "Client exception"}: ${message}`, [describe(error), context(scope)].filter(Boolean).join("\n\n"), `sentry:${crash}:${message}`);
        } catch { /* never throw from the error path */ }
        return `dawgcord-${++eventCounter}`;
      },
      captureMessage(message, level) {
        try {
          if (["info", "log", "debug"].includes(level)) return `dawgcord-${++eventCounter}`;
          const text = typeof message === "string" ? message : describe(message);
          const severity = level === "fatal" ? "crash" : level === "error" ? "error" : "warning";
          report(severity, `Client message: ${text.slice(0, 1500)}`, context(activeScope), `sentry-message:${text.slice(0, 200)}`);
        } catch { /* never throw from the error path */ }
        return `dawgcord-${++eventCounter}`;
      },
      addBreadcrumb(crumb) {
        remember(`breadcrumb ${describe(crumb).slice(0, 300)}`);
      },
    };
  }

  // Browser-level exceptions, rejected promises, and missing JS/CSS frame resources.
  window.addEventListener("error", (event) => {
    if (event.target && event.target !== window) {
      const target = event.target;
      const tag = String(target.tagName || "").toUpperCase();
      if (!["SCRIPT", "LINK", "IFRAME"].includes(tag)) return;
      const resource = safeUrl(target.src || target.href || "");
      const message = `Web resource failed to load (${tag})`;
      remember(`${message}: ${resource}`);
      report("error", message, `Resource: ${resource}`, `resource:${tag}:${resource}`);
      return;
    }
    const message = event.message || event.error?.message || "Uncaught browser error";
    if (/^ResizeObserver loop/.test(message)) return;
    const source = event.filename ? safeUrl(event.filename) : "unknown source";
    const details = [`Source: ${source}`, `Line: ${event.lineno || 0}`, `Column: ${event.colno || 0}`, describe(event.error)].filter(Boolean).join("\n");
    remember(`window.error ${message} at ${source}:${event.lineno || 0}:${event.colno || 0}`);
    report("error", message, details, `window-error:${message}:${source}:${event.lineno || 0}`);
  }, true);

  window.addEventListener("unhandledrejection", (event) => {
    const reason = describe(event.reason);
    const message = event.reason?.message || (typeof event.reason === "string" ? event.reason : "Unhandled promise rejection");
    remember(`unhandledrejection ${message}`);
    report("error", `Unhandled promise rejection: ${message}`, reason, `rejection:${message}`);
  });

  // Capture console errors; only send warning logs that look like actionable failures.
  for (const [method, level] of [["error", "error"], ["warn", "warning"]]) {
    const original = console[method];
    if (typeof original !== "function") continue;
    console[method] = function (...args) {
      try { original.apply(this, args); } catch { /* preserve app even if a logger is broken */ }
      const text = args.map(describe).join(" ").slice(0, 6000);
      if (level === "warning" && !/(fail|error|exception|voice|webrtc|iceconnection|websocket|reconnect|network|fetch|timeout|denied|closed)/i.test(text)) return;
      remember(`console.${method}: ${text.slice(0, 500)}`);
      report(level, `console.${method}: ${text.slice(0, 1600)}`, text, `console:${level}:${text.slice(0, 250)}`);
    };
  }

  // Keep breadcrumbs from voice/gateway sockets, and report unexpected disconnects.
  let gatewayEndpointHost = "";
  try { gatewayEndpointHost = new URL(String(env.GATEWAY_ENDPOINT || ""), location.href).host.toLowerCase(); } catch { /* ignore malformed config */ }
  try {
    const OriginalWebSocket = window.WebSocket;
    window.WebSocket = new Proxy(OriginalWebSocket, {
      construct(target, args, newTarget) {
        const socket = Reflect.construct(target, args, newTarget);
        let url = "";
        try { url = String(args[0] instanceof URL ? args[0].href : args[0]); } catch { /* ignore */ }
        const parsedUrl = (() => { try { return new URL(url, location.href); } catch { return null; } })();
        const pathname = parsedUrl?.pathname.toLowerCase() || url.toLowerCase();
        const endpointHost = parsedUrl?.host.toLowerCase() || "";
        const kind = pathname.includes("/voice") ? "voice" : (pathname.includes("/gateway") || (!!gatewayEndpointHost && endpointHost === gatewayEndpointHost)) ? "gateway" : "";
        if (!kind) return socket;
        const openedAt = Date.now();
        remember(`${kind} websocket created ${safeUrl(url)}`);
        socket.addEventListener("open", () => remember(`${kind} websocket opened ${safeUrl(url)}`), { once: true });
        socket.addEventListener("error", () => {
          remember(`${kind} websocket error ${safeUrl(url)}`);
          report("warning", `${kind} WebSocket reported a network error`, `Endpoint: ${safeUrl(url)}\nReady state: ${socket.readyState}`, `ws-error:${kind}:${safeUrl(url)}`);
        });
        socket.addEventListener("close", (event) => {
          const age = Date.now() - openedAt;
          const reason = redact(event.reason || "(no close reason)").slice(0, 300);
          const line = `${kind} websocket closed code=${event.code} clean=${event.wasClean} age_ms=${age} reason=${reason}`;
          remember(line);
          const abnormal = ![1000].includes(event.code) && (event.code !== 1001 || (age > 10_000 && document.visibilityState === "visible"));
          const importantCode = [1001, 1006, 1011, 4000, 4004, 4006, 4011, 4014, 4015].includes(event.code);
          if (abnormal && importantCode) {
            const level = [1006, 1011, 4006, 4011, 4014, 4015].includes(event.code) ? "error" : "warning";
            report(level, `${kind} WebSocket closed (${event.code})`, `Endpoint: ${safeUrl(url)}\nClose reason: ${reason}\nWas clean: ${event.wasClean}\nConnection age: ${age} ms`, `ws-close:${kind}:${event.code}:${reason}`);
          }
        });
        return socket;
      },
    });
  } catch { /* a browser may forbid wrapping its WebSocket constructor */ }

  // ICE failure is much more diagnostic than an ordinary temporary disconnected state.
  try {
    const OriginalPeerConnection = window.RTCPeerConnection;
    if (typeof OriginalPeerConnection === "function") {
      window.RTCPeerConnection = new Proxy(OriginalPeerConnection, {
        construct(target, args, newTarget) {
          const pc = Reflect.construct(target, args, newTarget);
          const inspect = () => {
            const state = `${pc.connectionState || "unknown"}/${pc.iceConnectionState || "unknown"}/${pc.signalingState || "unknown"}`;
            if (pc.connectionState === "failed" || pc.iceConnectionState === "failed") {
              remember(`RTCPeerConnection failed ${state}`);
              report("error", "WebRTC peer connection failed", `Connection/ICE/signaling state: ${state}`, `rtc-failed:${state}`);
            }
          };
          pc.addEventListener("connectionstatechange", inspect);
          pc.addEventListener("iceconnectionstatechange", inspect);
          return pc;
        },
      });
    }
  } catch { /* report collection must remain non-invasive */ }

  remember(`web error reporter active; API ${safeUrl(reportUrl)}`);
})();
