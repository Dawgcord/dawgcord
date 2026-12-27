(() => {
  const params = new URLSearchParams(location.search);
  const applicationId = location.hostname.split(".")[0];
  const instanceId = params.get("instance_id") ?? "";
  const ticket = params.get("discord_proxy_ticket") ?? "";
  const frameId = params.get("frame_id");
  const clientId = crypto.randomUUID();
  const api = `/.proxy/api/instances/${encodeURIComponent(instanceId)}`;
  const lang = (params.get("locale") || navigator.language || "en").toLowerCase().startsWith("hu") ? "hu" : "en";

  const SHARED = {
    en: {
      connecting: "Connecting…",
      reconnecting: "Reconnecting…",
      lost: "Lost the connection.",
      ended: "This activity has ended.",
      unauthorized: "This session is not authorized. Reopen the activity from the voice channel.",
      openFromCall: "Open this activity from a voice channel or a call to play.",
      unreachable: "Could not reach the server.",
      failed: "Something went wrong ({status}).",
      slowDown: "Slow down a little.",
      you: "you",
      and: "and",
      others: "{count} others",
      start: "Start",
      startGame: "Start game",
      newGame: "New game",
      playAgain: "Play again",
      join: "Join",
      leave: "Leave",
      sit: "Take seat",
      stand: "Stand up",
      waiting: "Waiting for players…",
      waitingHost: "Waiting for {name} to start…",
      host: "Host",
      players: "Players",
      spectators: "Watching",
      spectating: "You are watching",
      yourTurn: "Your turn",
      turnOf: "{name}'s turn",
      wins: "{name} wins!",
      youWin: "You win!",
      draw: "It's a draw",
      settings: "Settings",
      rounds: "Rounds",
      seconds: "{n}s",
      minPlayers: "Needs at least {n} players",
      copy: "Copy",
      copied: "Copied",
      download: "Download",
      cancel: "Cancel",
      ok: "OK",
      score: "Score",
      points: "{n} pts",
      kick: "Remove",
      sendToChat: "Send to chat",
      sentToChat: "Sent to the chat",
      saveImage: "Save image",
      not_your_turn: "It's not your turn.",
      host_only: "Only the host can do that.",
      invalid_action: "That move isn't allowed.",
      not_in_activity: "Join the activity first.",
      need_players: "Not enough players.",
      game_running: "A game is already running.",
    },
    hu: {
      connecting: "Kapcsolódás…",
      reconnecting: "Újrakapcsolódás…",
      lost: "Megszakadt a kapcsolat.",
      ended: "Ez az activity véget ért.",
      unauthorized: "Ez a munkamenet nincs engedélyezve. Nyisd meg újra a hangcsatornából.",
      openFromCall: "Hangcsatornából vagy hívásból nyisd meg a játékhoz.",
      unreachable: "Nem érhető el a szerver.",
      failed: "Hiba történt ({status}).",
      slowDown: "Lassíts egy kicsit.",
      you: "te",
      and: "és",
      others: "{count} másik",
      start: "Indítás",
      startGame: "Játék indítása",
      newGame: "Új játék",
      playAgain: "Még egyet",
      join: "Csatlakozás",
      leave: "Kilépés",
      sit: "Leülök",
      stand: "Felállok",
      waiting: "Játékosokra várunk…",
      waitingHost: "Várunk, hogy {name} elindítsa…",
      host: "Házigazda",
      players: "Játékosok",
      spectators: "Nézők",
      spectating: "Nézőként vagy itt",
      yourTurn: "Te jössz",
      turnOf: "{name} jön",
      wins: "{name} nyert!",
      youWin: "Nyertél!",
      draw: "Döntetlen",
      settings: "Beállítások",
      rounds: "Körök",
      seconds: "{n} mp",
      minPlayers: "Legalább {n} játékos kell",
      copy: "Másolás",
      copied: "Másolva",
      download: "Letöltés",
      cancel: "Mégse",
      ok: "OK",
      score: "Pont",
      points: "{n} pont",
      kick: "Eltávolítás",
      sendToChat: "Küldés a chatbe",
      sentToChat: "Elküldve a chatbe",
      saveImage: "Kép mentése",
      not_your_turn: "Nem te jössz.",
      host_only: "Ezt csak a házigazda teheti meg.",
      invalid_action: "Ez a lépés nem szabályos.",
      not_in_activity: "Előbb csatlakozz az activityhez.",
      need_players: "Nincs elég játékos.",
      game_running: "Már fut egy játék.",
    },
  };

  const h = (tag, attrs, ...children) => {
    const el = tag instanceof Element ? tag : document.createElement(tag);
    for (const [key, value] of Object.entries(attrs ?? {})) {
      if (value === undefined || value === null || value === false) continue;
      if (key.startsWith("on") && typeof value === "function") el.addEventListener(key.slice(2).toLowerCase(), value);
      else if (key === "class") el.className = value;
      else if (key === "style" && typeof value === "object") for (const [prop, v] of Object.entries(value)) prop.startsWith("--") ? el.style.setProperty(prop, String(v)) : (el.style[prop] = v);
      else if (key === "dataset") Object.assign(el.dataset, value);
      else if (key in el && typeof value !== "string") el[key] = value;
      else el.setAttribute(key, value === true ? "" : String(value));
    }
    const add = (child) => {
      if (child === null || child === undefined || child === false) return;
      if (Array.isArray(child)) return child.forEach(add);
      el.append(child instanceof Node ? child : document.createTextNode(String(child)));
    };
    children.forEach(add);
    return el;
  };

  const svg = (markup) => {
    const span = document.createElement("span");
    span.className = "icon";
    span.innerHTML = markup;
    return span;
  };

  const redact = (value) =>
    String(value ?? "")
      .replace(/\b([\w.-]*(?:token|password|secret|authorization|cookie|ticket|api[_ -]?key)[\w.-]*)\s*([=:])\s*([^\s,;]+)/gi, "$1$2[redacted]")
      .replace(/\b[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{6,}\.[A-Za-z0-9_-]{16,}\b/g, "[redacted-token]")
      .slice(0, 16000);

  let audio;
  const beep = (kind = "tick") => {
    try {
      audio ??= new AudioContext();
      const tones = { tick: [880, 0.05], turn: [660, 0.12], good: [990, 0.15], bad: [220, 0.2], win: [1320, 0.3] };
      const [freq, length] = tones[kind] ?? tones.tick;
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.frequency.value = freq;
      osc.type = kind === "bad" ? "sawtooth" : "sine";
      gain.gain.setValueAtTime(0.06, audio.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + length);
      osc.connect(gain).connect(audio.destination);
      osc.start();
      osc.stop(audio.currentTime + length);
    } catch {}
  };

  const start = (options) => {
    const dictionary = { ...SHARED[lang], ...(options.strings?.en ?? {}), ...(options.strings?.[lang] ?? {}) };
    const t = (key, vars) => {
      let text = dictionary[key] ?? options.strings?.en?.[key] ?? SHARED.en[key] ?? key;
      for (const [name, value] of Object.entries(vars ?? {})) text = text.replaceAll(`{${name}}`, String(value));
      return text;
    };
    document.documentElement.lang = lang;
    if (options.title) document.title = t(options.title);

    const listeners = new Map();
    const noticeEl = document.getElementById("notice") ?? document.body.appendChild(h("div", { class: "notice", id: "notice", role: "status", hidden: true }));
    const toastsEl = document.body.appendChild(h("div", { class: "toasts", "aria-live": "polite" }));
    const peopleEl = document.getElementById("people");

    const room = {
      lang,
      t,
      h,
      svg,
      beep,
      me: null,
      people: [],
      state: null,
      meta: {},
      ended: false,
      skew: 0,
      instanceId,
      clientId,
      on(event, fn) {
        if (!listeners.has(event)) listeners.set(event, new Set());
        listeners.get(event).add(fn);
        if (!["state", "ready", "ended", "hello", "people"].includes(event)) source?.addEventListener(event, wrap(event));
        return room;
      },
      now: () => Date.now() + room.skew,
      remaining: (deadline) => Math.max(0, Math.ceil(((deadline ?? 0) - room.now()) / 1000)),
      person: (id) => room.people.find((p) => p.id === id) ?? room.known.get(id) ?? { id, name: "?", avatar: "" },
      known: new Map(),
      name: (id) => (id === room.me ? `${room.person(id).name} (${t("you")})` : room.person(id).name),
      avatar: (id, size = 28) =>
        h("img", { class: "avatar", src: room.person(id).avatar || "", alt: "", title: room.person(id).name, style: { width: `${size}px`, height: `${size}px` } }),
      notice(text) {
        noticeEl.hidden = !text;
        noticeEl.textContent = text ?? "";
      },
      toast(text, kind = "info", ms = 2600) {
        const el = h("div", { class: `toast ${kind}` }, text);
        toastsEl.append(el);
        setTimeout(() => el.classList.add("leaving"), ms);
        setTimeout(() => el.remove(), ms + 300);
      },
      async send(type, payload = {}, { quiet = false } = {}) {
        const result = await request("/action", { method: "POST", json: { type, ...payload }, quiet });
        return result.ok;
      },
      async upload(blob) {
        const result = await request("/blobs", { method: "POST", body: blob, type: blob.type || "application/octet-stream" });
        if (!result.ok) return null;
        return (await result.response.json()).id;
      },
      async share(blob, caption = "") {
        const result = await request(`/share?caption=${encodeURIComponent(caption)}`, { method: "POST", body: blob, type: "image/png" });
        if (result.ok) room.toast(t("sentToChat"), "good");
        return result.ok;
      },
      api: (path, opts = {}) => request(path, { method: opts.method ?? "POST", json: opts.json, body: opts.body, type: opts.type, quiet: opts.quiet }),
      url: (path) => `${api}${path}${path.includes("?") ? "&" : "?"}ticket=${encodeURIComponent(ticket)}&client=${clientId}`,
      blobUrl: (id) => `${api}/blobs/${encodeURIComponent(id)}?ticket=${encodeURIComponent(ticket)}&client=${clientId}`,
      diagnose,
    };

    const emit = (event, ...args) => {
      for (const fn of listeners.get(event) ?? []) {
        try {
          fn(...args);
        } catch (error) {
          console.error(error);
        }
      }
    };

    const request = async (path, { method, json, body, type, quiet }) => {
      try {
        const headers = { "x-proxy-ticket": ticket, "x-client-id": clientId };
        if (json || type) headers["content-type"] = json ? "application/json" : type;
        const response = await fetch(`${api}${path}`, { method, headers, body: json ? JSON.stringify(json) : body });
        if (!response.ok && quiet) return { ok: false, response };
        if (!response.ok) {
          let message = "";
          try {
            message = (await response.json()).message ?? "";
          } catch {}
          if (response.status === 401 || response.status === 403) room.notice(t("unauthorized"));
          else if (response.status === 429) room.toast(t("slowDown"), "warn");
          else if (response.status === 400 && message) room.toast(dictionary[message] ?? SHARED.en[message] ?? message, "warn");
          else room.toast(message || t("failed", { status: response.status }), "error");
          if (response.status >= 500 && path !== "/diagnostics") diagnose(`Request ${path} failed with HTTP ${response.status}`, message);
          return { ok: false, response };
        }
        return { ok: true, response };
      } catch (error) {
        room.toast(t("unreachable"), "error");
        return { ok: false, error };
      }
    };

    const diagnosticKeys = new Map();
    let diagnosticsSent = 0;
    function diagnose(message, details = "", level = "error") {
      if (!instanceId || !ticket || diagnosticsSent >= 12) return;
      const safe = redact(`${options.name ?? "Activity"}: ${message}`).slice(0, 1800);
      const key = `${level}:${safe}`;
      if (Date.now() - (diagnosticKeys.get(key) ?? 0) < 300_000) return;
      diagnosticKeys.set(key, Date.now());
      diagnosticsSent++;
      void request("/diagnostics", { method: "POST", json: { level, message: safe, details: redact(details), occurred_at: new Date().toISOString() } });
    }
    addEventListener("error", (event) => diagnose(event.message || "Uncaught error", event.error?.stack || ""));
    addEventListener("unhandledrejection", (event) => diagnose(`Unhandled rejection: ${event.reason?.message || event.reason}`, event.reason?.stack || ""));

    const renderPeople = () => {
      if (!peopleEl) return;
      peopleEl.replaceChildren();
      if (!room.people.length) return;
      const names = room.people.map((p) => p.name);
      peopleEl.title = names.join(", ");
      peopleEl.append(
        h("div", { class: "avatars" }, room.people.slice(0, 5).map((p) => room.avatar(p.id))),
        h("span", { class: "count" }, names.length <= 2 ? names.join(` ${t("and")} `) : `${names[0]} ${t("and")} ${t("others", { count: names.length - 1 })}`),
      );
    };

    const apply = (data) => {
      room.skew = (data.now ?? Date.now()) - Date.now();
      room.people = data.people ?? room.people;
      for (const p of room.people) room.known.set(p.id, p);
      room.state = data.state;
      renderPeople();
      emit("state", room.state, room);
    };

    const wrap = (event) => (message) => emit(event, JSON.parse(message.data), room);
    let source = null;
    const connect = () => {
      if (!instanceId || !ticket) {
        room.notice(t("openFromCall"));
        return;
      }
      room.notice(t("connecting"));
      source = new EventSource(`${api}/events?ticket=${encodeURIComponent(ticket)}&client=${clientId}`);
      let lastVersion = -1;
      source.addEventListener("hello", (message) => {
        const data = JSON.parse(message.data);
        room.me = data.you;
        room.meta = data.meta ?? {};
        lastVersion = data.v;
        room.notice(null);
        apply(data);
        emit("hello", data, room);
        emit("ready", room);
      });
      source.addEventListener("state", (message) => {
        const data = JSON.parse(message.data);
        if (data.v <= lastVersion) return;
        lastVersion = data.v;
        apply(data);
      });
      source.addEventListener("ended", () => {
        room.ended = true;
        source.close();
        room.notice(t("ended"));
        emit("ended", room);
      });
      source.addEventListener("error", () => {
        if (room.ended) return;
        const closed = source.readyState === EventSource.CLOSED;
        room.notice(closed ? t("lost") : t("reconnecting"));
        if (closed) diagnose("Event stream closed", "", "warning");
      });
      source.addEventListener("open", () => room.me && room.notice(null));
      source.addEventListener("people", (message) => {
        const people = JSON.parse(message.data);
        if (!Array.isArray(people)) return;
        room.people = people;
        for (const p of people) room.known.set(p.id, p);
        renderPeople();
        emit("people", people, room);
      });
      for (const event of listeners.keys()) if (!["state", "ready", "ended", "hello", "people"].includes(event)) source.addEventListener(event, wrap(event));
    };

    if (frameId && window.parent !== window) window.parent.postMessage([0, { v: 1, encoding: "json", client_id: applicationId, frame_id: frameId }], "*");

    queueMicrotask(connect);
    return room;
  };

  const downloadBlob = (blob, filename) => {
    const url = URL.createObjectURL(blob);
    const link = Object.assign(document.createElement("a"), { href: url, download: filename });
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  };

  const confetti = () => {
    const canvas = document.body.appendChild(Object.assign(document.createElement("canvas"), { className: "confetti" }));
    canvas.width = innerWidth;
    canvas.height = innerHeight;
    const ctx = canvas.getContext("2d");
    const colors = ["#5865f2", "#eb459e", "#23a55a", "#f0b232", "#00a8fc", "#f23f43"];
    const bits = Array.from({ length: 140 }, () => ({
      x: Math.random() * canvas.width,
      y: -20 - Math.random() * canvas.height * 0.5,
      vx: (Math.random() - 0.5) * 4,
      vy: 2 + Math.random() * 4,
      r: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 0.3,
      c: colors[Math.floor(Math.random() * colors.length)],
    }));
    const started = performance.now();
    const frame = (time) => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (const bit of bits) {
        bit.x += bit.vx;
        bit.y += bit.vy;
        bit.vy += 0.05;
        bit.r += bit.vr;
        ctx.save();
        ctx.translate(bit.x, bit.y);
        ctx.rotate(bit.r);
        ctx.fillStyle = bit.c;
        ctx.fillRect(-4, -2, 8, 4);
        ctx.restore();
      }
      if (time - started < 3500) requestAnimationFrame(frame);
      else canvas.remove();
    };
    requestAnimationFrame(frame);
  };

  const canvasBlob = (canvas) => new Promise((resolve) => canvas.toBlob(resolve, "image/png"));

  const fill = (el, ...children) => {
    el.replaceChildren();
    return h(el, null, ...children);
  };

  window.Room = { start, h, svg, fill, beep, lang, downloadBlob, confetti, canvasBlob };
})();
