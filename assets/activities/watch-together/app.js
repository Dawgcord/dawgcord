(() => {
  const { h, svg, fill } = Room;
  const ICONS = {
    play: '<svg viewBox="0 0 24 24"><path d="M7 4.5v15l12-7.5z" fill="currentColor" stroke="none"/></svg>',
    pause: '<svg viewBox="0 0 24 24"><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" fill="currentColor" stroke="none"/></svg>',
    next: '<svg viewBox="0 0 24 24"><path d="M5 5v14l10-7zM18 5v14"/></svg>',
    volume: '<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9zM16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/></svg>',
    muted: '<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9zM17 9l5 6M22 9l-5 6"/></svg>',
    trash: '<svg viewBox="0 0 24 24"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/></svg>',
    up: '<svg viewBox="0 0 24 24"><path d="M12 19V5M5 12l7-7 7 7"/></svg>',
    playNow: '<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>',
    shuffle: '<svg viewBox="0 0 24 24"><path d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/></svg>',
    replay: '<svg viewBox="0 0 24 24"><path d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5"/></svg>',
    lock: '<svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>',
    fullscreen: '<svg viewBox="0 0 24 24"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
  };

  const room = Room.start({
    name: "Watch Together",
    title: "title",
    strings: {
      en: {
        title: "Watch Together",
        pastePrompt: "Paste a YouTube link",
        add: "Add",
        playNext: "Play next",
        queue: "Up next",
        history: "History",
        emptyQueue: "Nothing queued. Add a link to keep the party going.",
        emptyHistory: "Videos you watch show up here.",
        nothing: "Nothing is playing",
        nothingHint: "Paste a YouTube link on the right to start watching together.",
        addedBy: "Added by {name}",
        clickToSync: "Click to start playback",
        hostOnly: "Only the host controls playback",
        hostOnlyOn: "Host controls are on",
        voteSkip: "Vote to skip ({count}/{need})",
        skip: "Skip",
        clear: "Clear queue",
        speed: "Speed",
        bad_link: "That doesn't look like a YouTube or video link.",
        queue_full: "The queue is full.",
        host_controls_only: "Only the host controls playback right now.",
        log_add: "{name} added {title}",
        log_play: "{name} pressed play",
        log_pause: "{name} paused",
        log_seek: "{name} skipped ahead",
        log_next: "{name} skipped to {title}",
        untitled: "a video",
        loading: "Loading…",
        makeHost: "Make host",
      },
      hu: {
        title: "Közös nézés",
        pastePrompt: "Illessz be egy YouTube linket",
        add: "Hozzáadás",
        playNext: "Következőnek",
        queue: "Következik",
        history: "Előzmények",
        emptyQueue: "Üres a lejátszási lista. Adj hozzá egy linket!",
        emptyHistory: "Itt jelennek meg a megnézett videók.",
        nothing: "Nem megy semmi",
        nothingHint: "Illessz be jobb oldalt egy YouTube linket a közös nézéshez.",
        addedBy: "Hozzáadta: {name}",
        clickToSync: "Kattints a lejátszáshoz",
        hostOnly: "Csak a házigazda irányít",
        hostOnlyOn: "Csak a házigazda irányíthat",
        voteSkip: "Átugrás szavazás ({count}/{need})",
        skip: "Átugrás",
        clear: "Lista törlése",
        speed: "Sebesség",
        bad_link: "Ez nem tűnik YouTube vagy videó linknek.",
        queue_full: "Megtelt a lista.",
        host_controls_only: "Most csak a házigazda irányíthatja a lejátszást.",
        log_add: "{name} hozzáadta: {title}",
        log_play: "{name} elindította",
        log_pause: "{name} megállította",
        log_seek: "{name} tekert",
        log_next: "{name} átugrott erre: {title}",
        untitled: "egy videó",
        loading: "Betöltés…",
        makeHost: "Legyen házigazda",
      },
    },
  });
  const { t } = room;

  const els = {
    screen: document.getElementById("screen"),
    host: document.getElementById("player-host"),
    shield: document.getElementById("shield"),
    empty: document.getElementById("empty"),
    unblock: document.getElementById("unblock"),
    controls: document.getElementById("controls"),
    side: document.getElementById("side"),
  };

  const store = {
    get(key, fallback) {
      try {
        const value = localStorage.getItem(`wt:${key}`);
        return value === null ? fallback : JSON.parse(value);
      } catch {
        return fallback;
      }
    },
    set(key, value) {
      try {
        localStorage.setItem(`wt:${key}`, JSON.stringify(value));
      } catch {}
    },
  };

  const local = {
    volume: store.get("volume", 70),
    muted: store.get("muted", false),
    tab: "queue",
    seeking: false,
    blocked: false,
    loadedKey: null,
    metaSent: new Set(),
    endedSent: null,
  };

  const fmt = (seconds) => {
    if (!Number.isFinite(seconds) || seconds < 0) seconds = 0;
    seconds = Math.floor(seconds);
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = String(seconds % 60).padStart(2, "0");
    return hours ? `${hours}:${String(minutes).padStart(2, "0")}:${secs}` : `${minutes}:${secs}`;
  };

  const expected = () => {
    const s = room.state;
    if (!s) return 0;
    return s.playing ? s.position + ((room.now() - s.at) / 1000) * s.rate : s.position;
  };

  const isHost = () => room.state?.host === room.me;
  const canControl = () => !room.state?.hostOnly || isHost();
  const thumb = (video) => (video.kind === "youtube" ? `https://i.ytimg.com/vi/${video.id}/mqdefault.jpg` : "");
  const titleOf = (video) => video.title || (video.kind === "file" ? decodeURIComponent(video.id.split("/").pop()) : t("untitled"));

  const youtube = (() => {
    let ready = null;
    const load = () =>
      (ready ??= new Promise((resolve) => {
        window.onYouTubeIframeAPIReady = () => resolve(window.YT);
        document.head.append(h("script", { src: "https://www.youtube.com/iframe_api" }));
      }));
    let player = null;
    let playerReady = null;
    const create = async () => {
      const YT = await load();
      if (player) return playerReady;
      els.host.replaceChildren(h("div", { id: "yt" }));
      playerReady = new Promise((resolve) => {
        player = new YT.Player("yt", {
          host: "https://www.youtube-nocookie.com",
          width: "100%",
          height: "100%",
          playerVars: { controls: 0, disablekb: 1, modestbranding: 1, rel: 0, playsinline: 1, iv_load_policy: 3, fs: 0, origin: location.origin },
          events: {
            onReady: () => resolve(player),
            onStateChange: (event) => onPlayerState(event.data),
            onError: () => room.toast(t("failed", { status: "YouTube" }), "error"),
          },
        });
      });
      return playerReady;
    };
    return {
      async load(video, at, playing) {
        const p = await create();
        if (playing) p.loadVideoById({ videoId: video.id, startSeconds: at });
        else p.cueVideoById({ videoId: video.id, startSeconds: at });
      },
      play: () => player?.playVideo?.(),
      pause: () => player?.pauseVideo?.(),
      seek: (time) => player?.seekTo?.(time, true),
      time: () => player?.getCurrentTime?.() ?? 0,
      duration: () => player?.getDuration?.() ?? 0,
      playing: () => [1, 3].includes(player?.getPlayerState?.()),
      buffering: () => player?.getPlayerState?.() === 3,
      title: () => player?.getVideoData?.()?.title ?? "",
      rate: (value) => player?.setPlaybackRate?.(value),
      volume(value, muted) {
        player?.setVolume?.(value);
        if (muted) player?.mute?.();
        else player?.unMute?.();
      },
      destroy() {
        player?.destroy?.();
        player = null;
        playerReady = null;
      },
    };
  })();

  const file = (() => {
    let video = null;
    return {
      async load(item, at, playing) {
        video = h("video", { src: item.id, playsInline: true, preload: "auto" });
        video.addEventListener("ended", () => onPlayerState(0));
        video.addEventListener("playing", () => onPlayerState(1));
        video.addEventListener("loadedmetadata", () => {
          video.currentTime = at;
          if (playing) video.play().catch(() => (local.blocked = true));
        });
        els.host.replaceChildren(video);
        file.volume(local.volume, local.muted);
      },
      play: () => video?.play().catch(() => (local.blocked = true)),
      pause: () => video?.pause(),
      seek: (time) => video && (video.currentTime = time),
      time: () => video?.currentTime ?? 0,
      duration: () => video?.duration ?? 0,
      playing: () => !!video && !video.paused,
      buffering: () => !!video && video.readyState < 3,
      title: () => "",
      rate: (value) => video && (video.playbackRate = value),
      volume(value, muted) {
        if (!video) return;
        video.volume = value / 100;
        video.muted = muted;
      },
      destroy() {
        video?.pause();
        video = null;
      },
    };
  })();

  let player = null;

  const onPlayerState = (code) => {
    const current = room.state?.current;
    if (!current) return;
    if (code === 1) {
      local.blocked = false;
      els.unblock.classList.add("hidden");
      if (!local.metaSent.has(current.key) && (!current.title || !current.duration)) {
        local.metaSent.add(current.key);
        setTimeout(() => room.send("meta", { key: current.key, title: player?.title() ?? "", duration: player?.duration() ?? 0 }), 300);
      }
    }
    if (code === 0 && local.endedSent !== current.key) {
      local.endedSent = current.key;
      room.send("ended", { key: current.key });
    }
  };

  let playAttemptAt = 0;
  const sync = () => {
    const state = room.state;
    if (!state?.current || !player) return;
    const target = expected();
    if (player.rate) player.rate(state.rate);
    if (state.playing) {
      if (!player.playing()) {
        if (!playAttemptAt) playAttemptAt = Date.now();
        player.play();
        if (Date.now() - playAttemptAt > 2500) local.blocked = true;
      } else playAttemptAt = 0;
    } else {
      playAttemptAt = 0;
      if (player.playing() && !player.buffering()) player.pause();
    }
    const drift = Math.abs(player.time() - target);
    if (!local.seeking && drift > (state.playing ? 1.5 : 0.5) && !player.buffering()) player.seek(target);
    els.unblock.classList.toggle("hidden", !(local.blocked && state.playing));
  };

  const applyCurrent = () => {
    const current = room.state?.current;
    const key = current?.key ?? null;
    els.empty.classList.toggle("hidden", !!current);
    if (key === local.loadedKey) return;
    local.loadedKey = key;
    local.endedSent = null;
    player?.destroy();
    player = null;
    els.host.replaceChildren();
    if (!current) return;
    player = current.kind === "youtube" ? youtube : file;
    player.load(current, expected(), room.state.playing).then(() => player?.volume(local.volume, local.muted));
  };

  const control = (type, payload) => {
    if (!canControl()) return room.toast(t("host_controls_only"), "warn");
    const state = room.state;
    if (type === "play" || type === "pause" || type === "seek") {
      state.position = payload.position;
      state.at = room.now();
      if (type !== "seek") state.playing = type === "play";
      sync();
      renderControls();
    }
    room.send(type, payload);
  };

  const icon = (name) => svg(ICONS[name]);
  const iconButton = (name, label, onClick, extra = {}) =>
    h("button", { type: "button", class: "icon-btn", "aria-label": label, title: label, onClick, ...extra }, icon(name));

  let seekInput;
  let timeLabel;
  let playButton;
  const renderControls = () => {
    const state = room.state;
    const current = state?.current;
    const duration = current?.duration || player?.duration() || 0;
    const allowed = canControl();
    playButton = iconButton(state?.playing ? "pause" : "play", state?.playing ? "Pause" : "Play", () =>
      control(state.playing ? "pause" : "play", { position: expected() }),
    );
    playButton.disabled = !current || !allowed;
    seekInput = h("input", {
      type: "range",
      class: "seek",
      min: 0,
      max: Math.max(1, Math.floor(duration)),
      step: 1,
      value: Math.floor(expected()),
      disabled: !current || !allowed || !duration,
      "aria-label": "Seek",
      onPointerdown: () => (local.seeking = true),
      onInput: () => (timeLabel.textContent = `${fmt(Number(seekInput.value))} / ${fmt(duration)}`),
      onChange: () => {
        local.seeking = false;
        control("seek", { position: Number(seekInput.value) });
      },
    });
    timeLabel = h("span", { class: "time" }, `${fmt(expected())} / ${fmt(duration)}`);
    const need = Math.floor((room.people.length || 1) / 2) + 1;
    const skip = allowed
      ? iconButton("next", t("skip"), () => room.send("next"), { disabled: !current })
      : h("button", { type: "button", class: "btn small", disabled: !current, onClick: () => room.send("vote_skip") }, t("voteSkip", { count: state?.skipVotes?.length ?? 0, need }));
    const volumeInput = h("input", {
      type: "range",
      class: "volume",
      min: 0,
      max: 100,
      value: local.muted ? 0 : local.volume,
      "aria-label": "Volume",
      onInput: (event) => {
        local.volume = Number(event.target.value);
        local.muted = local.volume === 0;
        store.set("volume", local.volume);
        store.set("muted", local.muted);
        player?.volume(local.volume, local.muted);
      },
    });
    const muteButton = iconButton(local.muted ? "muted" : "volume", "Mute", () => {
      local.muted = !local.muted;
      store.set("muted", local.muted);
      player?.volume(local.volume, local.muted);
      renderControls();
    });
    const rate = h(
      "select",
      {
        class: "rate",
        "aria-label": t("speed"),
        title: t("speed"),
        disabled: !current || !allowed,
        onChange: (event) => room.send("rate", { rate: Number(event.target.value) }),
      },
      [0.5, 0.75, 1, 1.25, 1.5, 2].map((value) => h("option", { value, selected: state?.rate === value }, `${value}×`)),
    );
    const full = iconButton("fullscreen", "Fullscreen", () => {
      if (document.fullscreenElement) document.exitFullscreen?.();
      else els.screen.requestFullscreen?.().catch(() => {});
    });
    fill(els.controls,
      playButton,
      skip,
      timeLabel,
      seekInput,
      h("div", { class: "row volume-group" }, muteButton, volumeInput),
      rate,
      full,
      state?.hostOnly ? h("span", { class: "tag warn", title: t("hostOnlyOn") }, icon("lock")) : null,
    );
  };

  const tick = () => {
    if (!room.state?.current || local.seeking || !seekInput) return;
    const duration = room.state.current.duration || player?.duration() || 0;
    if (duration && Number(seekInput.max) !== Math.floor(duration)) {
      seekInput.max = Math.floor(duration);
      seekInput.disabled = !canControl();
    }
    seekInput.value = Math.floor(expected());
    timeLabel.textContent = `${fmt(expected())} / ${fmt(duration)}`;
  };

  const fetchTitle = async (url) => {
    try {
      const response = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(url)}`);
      if (!response.ok) return "";
      return (await response.json()).title ?? "";
    } catch {
      return "";
    }
  };

  const videoRow = (video, actions, active = false) =>
    h(
      "li",
      { class: `video ${active ? "active" : ""}` },
      video.kind === "youtube" ? h("img", { class: "thumb", src: thumb(video), alt: "", loading: "lazy" }) : h("div", { class: "thumb file" }, "▶"),
      h(
        "div",
        { class: "meta" },
        h("div", { class: "vtitle", title: titleOf(video) }, titleOf(video)),
        h("div", { class: "by faint" }, room.avatar(video.by, 16), t("addedBy", { name: room.person(video.by).name })),
      ),
      h("div", { class: "actions" }, actions),
    );

  let draft = "";
  const renderSide = () => {
    const state = room.state;
    if (!state) return;
    const allowed = canControl();
    const input = h("input", {
      class: "input",
      placeholder: t("pastePrompt"),
      value: draft,
      onInput: (event) => (draft = event.target.value),
      onKeydown: (event) => event.key === "Enter" && submit(false),
    });
    const submit = async (next) => {
      const url = input.value.trim();
      if (!url) return;
      input.disabled = true;
      const title = /youtu/.test(url) ? await fetchTitle(url) : "";
      const ok = await room.send("add", { url, title, next });
      input.disabled = false;
      if (ok) {
        draft = "";
        input.value = "";
      }
      input.focus();
    };
    const tabs = h(
      "div",
      { class: "segmented" },
      [
        ["queue", `${t("queue")} (${state.queue.length})`],
        ["history", t("history")],
      ].map(([key, label]) =>
        h(
          "button",
          {
            type: "button",
            "aria-pressed": String(local.tab === key),
            onClick: () => {
              local.tab = key;
              renderSide();
            },
          },
          label,
        ),
      ),
    );
    const list =
      local.tab === "queue"
        ? state.queue.length
          ? h(
              "ol",
              { class: "videos" },
              state.queue.map((video, index) =>
                videoRow(video, [
                  allowed ? iconButton("playNow", t("skip"), () => room.send("play_now", { key: video.key })) : null,
                  allowed && index > 0 ? iconButton("up", "Move up", () => room.send("move", { key: video.key, to: index - 1 })) : null,
                  allowed || video.by === room.me ? iconButton("trash", "Remove", () => room.send("remove", { key: video.key })) : null,
                ]),
              ),
            )
          : h("p", { class: "faint empty-list" }, t("emptyQueue"))
        : state.history.length
          ? h(
              "ol",
              { class: "videos" },
              state.history.map((video) => videoRow(video, [allowed ? iconButton("replay", "Replay", () => room.send("replay", { key: video.key })) : null])),
            )
          : h("p", { class: "faint empty-list" }, t("emptyHistory"));
    const hostRow = h(
      "div",
      { class: "row host-row wrap" },
      h("span", { class: "tag accent" }, t("host")),
      room.avatar(state.host, 20),
      h("span", { class: "grow ellipsis" }, state.host ? room.person(state.host).name : "-"),
      isHost()
        ? h(
            "label",
            { class: "row toggle" },
            h("input", { type: "checkbox", checked: state.hostOnly, onChange: (event) => room.send("host_only", { value: event.target.checked }) }),
            t("hostOnly"),
          )
        : null,
    );
    const footer =
      local.tab === "queue" && allowed && state.queue.length > 1
        ? h(
            "div",
            { class: "row" },
            h("button", { type: "button", class: "btn small ghost", onClick: () => room.send("shuffle") }, icon("shuffle")),
            h("span", { class: "grow" }),
            h("button", { type: "button", class: "btn small ghost", onClick: () => room.send("clear") }, t("clear")),
          )
        : null;
    const log = h(
      "ul",
      { class: "log" },
      state.log
        .slice(-4)
        .reverse()
        .map((entry) => h("li", { class: "faint" }, t(`log_${entry.what}`, { name: room.person(entry.by).name, title: entry.title || t("untitled") }))),
    );
    const focused = document.activeElement?.classList.contains("input");
    fill(els.side,
      h(
        "div",
        { class: "add" },
        input,
        h(
          "div",
          { class: "row" },
          h("button", { type: "button", class: "btn primary grow", onClick: () => submit(false) }, t("add")),
          allowed ? h("button", { type: "button", class: "btn", onClick: () => submit(true) }, t("playNext")) : null,
        ),
      ),
      hostRow,
      tabs,
      h("div", { class: "scroll list" }, list),
      footer,
      log,
    );
    if (focused) input.focus();
  };

  els.empty.append(h("div", { class: "big" }, "📺"), h("h2", {}, t("nothing")), h("p", { class: "muted" }, t("nothingHint")));
  els.unblock.textContent = t("clickToSync");
  els.unblock.addEventListener("click", () => {
    local.blocked = false;
    playAttemptAt = 0;
    player?.play();
    player?.volume(local.volume, local.muted);
    els.unblock.classList.add("hidden");
  });
  els.shield.addEventListener("dblclick", () => (document.fullscreenElement ? document.exitFullscreen?.() : els.screen.requestFullscreen?.().catch(() => {})));

  room.on("state", () => {
    applyCurrent();
    renderControls();
    renderSide();
    sync();
  });
  setInterval(sync, 700);
  setInterval(tick, 500);
})();
