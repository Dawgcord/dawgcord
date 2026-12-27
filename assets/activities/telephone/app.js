(() => {
  const { h, fill } = Room;
  const PRESET_ICONS = {
    normal: "📞",
    knockoff: "⏱️",
    animation: "🎞️",
    icebreaker: "🧊",
    corpse: "🧟",
    complement: "〰️",
    masterpiece: "🖼️",
    story: "📜",
    missing: "🧩",
    secret: "🕵️",
    coop: "🤝",
    score: "🏆",
    sandwich: "🥪",
    background: "🏞️",
    solo: "🎬",
  };
  const room = Room.start({
    name: "Doodle Telephone",
    title: "title",
    strings: {
      en: {
        title: "Doodle Telephone",
        tagline: "Write, draw and guess in a chain, then watch the album fall apart.",
        presets: "Presets",
        custom: "Custom settings",
        preset_normal: "Normal",
        presetd_normal: "Write a sentence, draw it, describe it, repeat.",
        preset_knockoff: "Knock-off",
        presetd_knockoff: "Memorize a drawing and copy it while the clock keeps speeding up.",
        preset_animation: "Animation",
        presetd_animation: "Each player draws the next frame of a shared animation.",
        preset_icebreaker: "Icebreaker",
        presetd_icebreaker: "One question each, answered with someone else's drawing.",
        preset_corpse: "Exquisite Corpse",
        presetd_corpse: "Draw part of a creature, the next player continues from your bottom edge.",
        preset_complement: "Complement",
        presetd_complement: "Turn a few random lines into a drawing and see what others make of it.",
        preset_masterpiece: "Masterpiece",
        presetd_masterpiece: "One drawing each, no time limit.",
        preset_story: "Story",
        presetd_story: "Write a story one sentence at a time, seeing only the previous line.",
        preset_missing: "Missing Piece",
        presetd_missing: "Each turn a part of the drawing disappears and you redraw it.",
        preset_secret: "Secret",
        presetd_secret: "You can't see what you draw or type until the album.",
        preset_coop: "Co-op",
        presetd_coop: "Start from a sentence and keep adding to the same drawing.",
        preset_score: "Score",
        presetd_score: "Vote on who kept the meaning. Points at the end.",
        preset_sandwich: "Sandwich",
        presetd_sandwich: "Write first, draw in the middle, describe the last drawing.",
        preset_background: "Background",
        presetd_background: "Draw a background, then animate on top of it.",
        preset_solo: "Solo",
        presetd_solo: "Animate your own 5-frame clip. Works alone too.",
        set_time: "Time",
        setd_time: "Dynamic starts the clock only when half the players are done.",
        time_slow: "Slow",
        time_normal: "Normal",
        time_fast: "Fast",
        time_faster: "Faster each turn",
        time_dynamic: "Dynamic",
        time_infinite: "No limit",
        set_flow: "Task flow",
        setd_flow: "Which tasks the players get in each turn.",
        flow_write_draw: "Write, draw, write…",
        flow_draw_write: "Draw, write, draw…",
        flow_drawings: "Only drawings",
        flow_sentences: "Only sentences",
        flow_sandwich: "Sandwich",
        flow_write_drawings: "Write, then only drawings",
        flow_single: "A single drawing",
        set_turns: "Turns",
        setd_turns: "How many turns make up an album.",
        turns_auto: "One per player",
        turns_n: "{n} turns",
        set_keep: "Keep drawing",
        setd_keep: "Continue from the previous drawing.",
        keep_off: "Off",
        keep_continue: "Continue it",
        keep_top: "Connected at the top",
        keep_missing: "Missing piece",
        set_start: "First drawing",
        setd_start: "What the first drawing turn starts from.",
        start_free: "Blank canvas",
        start_lines: "Random lines",
        start_background: "Background",
        set_scoreboard: "Scoreboard",
        setd_scoreboard: "Vote during the album and show a scoreboard at the end.",
        set_secrecy: "Secrecy",
        setd_secrecy: "Hide drawings and sentences while they are made.",
        set_animation: "Animation",
        setd_animation: "Drawings become frames of an animation.",
        set_solo: "Solo chains",
        setd_solo: "Every player keeps working on their own chain.",
        set_peek: "Memorize",
        setd_peek: "Hide the drawing to copy after a few seconds.",
        peek_0: "Off",
        on: "On",
        off: "Off",
        needTwo: "Needs at least 2 people in the activity.",
        step: "Turn {step} of {steps}",
        task_write: "Write a sentence or a funny situation",
        task_describe: "What do you see? Describe this drawing",
        task_continue: "Continue the story",
        task_draw: "Draw this:",
        task_free: "Draw anything you like",
        task_lines: "Turn these lines into a drawing",
        task_background: "Draw a background",
        task_first_frame: "Draw the first frame",
        task_next_frame: "Draw the next frame",
        task_add: "Add your touch to this drawing",
        task_missing: "A piece went missing. Redraw it",
        task_top: "Continue the creature from the strip at the top",
        task_copy: "Copy this drawing",
        task_memorize: "Memorize it, it disappears in {n}s",
        writePlaceholder: "A cat driving a tractor through the city…",
        describePlaceholder: "Looks like…",
        storyPlaceholder: "And then…",
        done: "Done!",
        edit: "Edit",
        noLimit: "∞",
        dynamicWait: "Clock starts at half done",
        spectate: "A round is in progress. You'll see the album when it's over.",
        secretHint: "Secret mode: you can't see your work until the album.",
        album: "Album",
        chainOf: "{name}'s album",
        prev: "Back",
        next: "Next",
        showAll: "Show all",
        newRound: "New round",
        backToLobby: "Back to lobby",
        hostReveals: "{name} is presenting the album",
        nothingWritten: "(nothing was written)",
        emptyDrawing: "(empty drawing)",
        wrote: "{name} wrote",
        drew: "{name} drew",
        thought: "{name} thought it was",
        continued: "{name} continued",
        downloadChain: "Download",
        readAloud: "Read aloud",
        play: "Play",
        pause: "Pause",
        frame: "Frame {n}",
        keptMeaning: "Kept the meaning",
        scoreboard: "Scoreboard",
        pen: "Pen",
        fill: "Fill",
        eraser: "Eraser",
        undo: "Undo",
        clear: "Clear",
        too_late: "Time is up for this turn.",
        not_playing: "You're not in this round.",
        drawing_too_big: "That drawing is too detailed.",
        invalid_drawing: "That drawing couldn't be saved.",
        cant_vote: "You can't vote on that.",
        donePlayers: "{done}/{total} done",
      },
      hu: {
        title: "Rajzolós Telefon",
        tagline: "Írj, rajzolj és találgass láncban, a végén pedig nézd meg, mi lett belőle.",
        presets: "Módok",
        custom: "Egyéni beállítások",
        preset_normal: "Normál",
        presetd_normal: "Írj egy mondatot, rajzold le, írd le, és így tovább.",
        preset_knockoff: "Másolás",
        presetd_knockoff: "Jegyezz meg egy rajzot és másold le, miközben egyre gyorsabb az óra.",
        preset_animation: "Animáció",
        presetd_animation: "Mindenki a közös animáció következő képkockáját rajzolja.",
        preset_icebreaker: "Jégtörő",
        presetd_icebreaker: "Mindenki egy kérdést ír, amire valaki más rajzzal válaszol.",
        preset_corpse: "Szürreális lény",
        presetd_corpse: "Rajzold meg egy lény egy részét, a következő az alsó szélénél folytatja.",
        preset_complement: "Kiegészítés",
        presetd_complement: "Pár véletlen vonalból készíts rajzot, és nézd meg, mit látnak benne.",
        preset_masterpiece: "Mestermű",
        presetd_masterpiece: "Egy rajz fejenként, időkorlát nélkül.",
        preset_story: "Történet",
        presetd_story: "Mondatonként írjatok történetet, mindig csak az előzőt látva.",
        preset_missing: "Hiányzó darab",
        presetd_missing: "Minden körben eltűnik a rajz egy része, azt kell újrarajzolni.",
        preset_secret: "Titkos",
        presetd_secret: "Nem látod, mit rajzolsz vagy írsz, csak az albumban.",
        preset_coop: "Közös",
        presetd_coop: "Egy mondatból indulva mindenki ugyanazt a rajzot bővíti.",
        preset_score: "Pontozás",
        presetd_score: "Szavazzatok, ki tartotta meg az értelmet. A végén pontok.",
        preset_sandwich: "Szendvics",
        presetd_sandwich: "Írással kezdődik, középen rajzok, a végén az utolsó rajz leírása.",
        preset_background: "Háttér",
        presetd_background: "Rajzolj hátteret, majd animáljatok rajta.",
        preset_solo: "Egyéni",
        presetd_solo: "Készíts saját 5 képkockás animációt. Egyedül is megy.",
        set_time: "Idő",
        setd_time: "Dinamikusnál csak akkor indul az óra, ha a játékosok fele kész.",
        time_slow: "Lassú",
        time_normal: "Normál",
        time_fast: "Gyors",
        time_faster: "Egyre gyorsabb",
        time_dynamic: "Dinamikus",
        time_infinite: "Korlátlan",
        set_flow: "Feladatsor",
        setd_flow: "Milyen feladatot kapnak a játékosok az egyes körökben.",
        flow_write_draw: "Írás, rajz, írás…",
        flow_draw_write: "Rajz, írás, rajz…",
        flow_drawings: "Csak rajzok",
        flow_sentences: "Csak mondatok",
        flow_sandwich: "Szendvics",
        flow_write_drawings: "Írás, utána csak rajzok",
        flow_single: "Egyetlen rajz",
        set_turns: "Körök",
        setd_turns: "Hány körből áll egy album.",
        turns_auto: "Játékosonként egy",
        turns_n: "{n} kör",
        set_keep: "Rajz folytatása",
        setd_keep: "Folytasd az előző rajzot.",
        keep_off: "Ki",
        keep_continue: "Folytatás",
        keep_top: "Felül összekötve",
        keep_missing: "Hiányzó darab",
        set_start: "Első rajz",
        setd_start: "Miből indul az első rajzolós kör.",
        start_free: "Üres lap",
        start_lines: "Véletlen vonalak",
        start_background: "Háttér",
        set_scoreboard: "Pontozás",
        setd_scoreboard: "Szavazás az album alatt, a végén eredménytábla.",
        set_secrecy: "Titkosság",
        setd_secrecy: "A rajzok és mondatok rejtve maradnak, amíg készülnek.",
        set_animation: "Animáció",
        setd_animation: "A rajzok egy animáció képkockái lesznek.",
        set_solo: "Saját lánc",
        setd_solo: "Mindenki végig a saját láncán dolgozik.",
        set_peek: "Megjegyzés",
        setd_peek: "A másolandó rajz pár másodperc után eltűnik.",
        peek_0: "Ki",
        on: "Be",
        off: "Ki",
        needTwo: "Legalább 2 ember kell az activityben.",
        step: "{step}. kör / {steps}",
        task_write: "Írj egy mondatot vagy egy vicces helyzetet",
        task_describe: "Mit látsz? Írd le ezt a rajzot",
        task_continue: "Folytasd a történetet",
        task_draw: "Rajzold le:",
        task_free: "Rajzolj, amit csak szeretnél",
        task_lines: "Készíts rajzot ezekből a vonalakból",
        task_background: "Rajzolj egy hátteret",
        task_first_frame: "Rajzold meg az első képkockát",
        task_next_frame: "Rajzold meg a következő képkockát",
        task_add: "Tegyél hozzá valamit ehhez a rajzhoz",
        task_missing: "Eltűnt egy darab. Rajzold újra",
        task_top: "Folytasd a lényt a felső csíktól",
        task_copy: "Másold le ezt a rajzot",
        task_memorize: "Jegyezd meg, {n} mp múlva eltűnik",
        writePlaceholder: "Egy macska traktort vezet a városban…",
        describePlaceholder: "Olyan, mint…",
        storyPlaceholder: "És akkor…",
        done: "Kész!",
        edit: "Szerkesztés",
        noLimit: "∞",
        dynamicWait: "Az óra a felénél indul",
        spectate: "Épp megy egy kör. A végén megnézheted az albumot.",
        secretHint: "Titkos mód: csak az albumban látod, mit csináltál.",
        album: "Album",
        chainOf: "{name} albuma",
        prev: "Vissza",
        next: "Tovább",
        showAll: "Mind mutat",
        newRound: "Új kör",
        backToLobby: "Vissza a váróba",
        hostReveals: "{name} mutatja az albumot",
        nothingWritten: "(nem írt semmit)",
        emptyDrawing: "(üres rajz)",
        wrote: "{name} ezt írta",
        drew: "{name} ezt rajzolta",
        thought: "{name} szerint ez",
        continued: "{name} folytatta",
        downloadChain: "Letöltés",
        readAloud: "Felolvasás",
        play: "Lejátszás",
        pause: "Szünet",
        frame: "{n}. képkocka",
        keptMeaning: "Megtartotta az értelmet",
        scoreboard: "Eredmények",
        pen: "Toll",
        fill: "Kitöltés",
        eraser: "Radír",
        undo: "Visszavonás",
        clear: "Törlés",
        too_late: "Lejárt az idő ebben a körben.",
        not_playing: "Nem vagy benne ebben a körben.",
        drawing_too_big: "Túl részletes a rajz.",
        invalid_drawing: "Nem sikerült menteni a rajzot.",
        cant_vote: "Erre nem szavazhatsz.",
        donePlayers: "{done}/{total} kész",
      },
    },
  });
  const { t } = room;
  const app = document.getElementById("app");
  const topbar = document.getElementById("topbar");

  const store = {
    get(key, fallback) {
      try {
        const value = localStorage.getItem(`tel:${key}`);
        return value === null ? fallback : JSON.parse(value);
      } catch {
        return fallback;
      }
    },
    set(key, value) {
      try {
        localStorage.setItem(`tel:${key}`, JSON.stringify(value));
      } catch {}
    },
  };

  let screenKey = null;
  let screen = null;
  let album = null;
  let albumRound = -1;
  let lobbyTab = "presets";
  let speakOn = store.get("speak", true);

  const isHost = () => room.state?.host === room.me;
  const W = () => room.state.canvas.width;
  const H = () => room.state.canvas.height;

  const speak = (text) => {
    if (!speakOn || !text || !("speechSynthesis" in window)) return;
    try {
      speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = room.lang === "hu" ? "hu-HU" : "en-US";
      const voice = speechSynthesis.getVoices().find((v) => v.lang?.toLowerCase().startsWith(room.lang));
      if (voice) utterance.voice = voice;
      utterance.rate = 1;
      speechSynthesis.speak(utterance);
    } catch {}
  };

  const segmented = (options, value, onPick, disabled) =>
    h(
      "div",
      { class: "segmented" },
      options.map(([key, label]) => h("button", { type: "button", "aria-pressed": String(key === value), disabled, onClick: () => onPick(key) }, label)),
    );

  const select = (options, value, onPick, disabled) =>
    h(
      "select",
      { class: "input setting-select", disabled, onChange: (event) => onPick(options.find(([k]) => String(k) === event.target.value)[0]) },
      options.map(([key, label]) => h("option", { value: String(key), selected: key === value }, label)),
    );

  const timerEl = () => h("span", { class: "timer", "data-deadline": "" });
  const updateTimers = () => {
    const state = room.state;
    for (const el of document.querySelectorAll("[data-deadline]")) {
      if (!state?.deadline) {
        el.textContent = state?.settings?.time === "dynamic" ? t("dynamicWait") : t("noLimit");
        el.classList.remove("low");
        continue;
      }
      const left = room.remaining(state.deadline);
      el.textContent = `${left}`;
      el.classList.toggle("low", left <= 10);
    }
  };
  setInterval(updateTimers, 250);

  const playerCard = (state) =>
    h(
      "div",
      { class: "card col" },
      h("strong", {}, `${t("players")} (${room.people.length})`),
      h(
        "ul",
        { class: "player-list" },
        room.people.map((p) => h("li", {}, room.avatar(p.id), h("span", { class: "name" }, p.name), p.id === state.host ? h("span", { class: "tag accent" }, t("host")) : null)),
      ),
    );

  const lobby = () => {
    const root = h("div", { class: "lobby wide" });
    const update = (state) => {
      const host = isHost();
      const s = state.settings;
      const set = (patch) => room.send("settings", { settings: { ...s, preset: "custom", ...patch } });
      const onOff = (key) =>
        segmented(
          [
            [false, t("off")],
            [true, t("on")],
          ],
          s[key],
          (v) => set({ [key]: v }),
          !host,
        );
      const row = (key, control) => h("div", { class: "setting" }, h("div", { class: "col setting-text" }, h("strong", {}, t(`set_${key}`)), h("span", { class: "faint" }, t(`setd_${key}`))), control);
      const presets = h(
        "div",
        { class: "preset-grid" },
        state.presets.map((key) =>
          h(
            "button",
            { type: "button", class: `preset-card ${s.preset === key ? "on" : ""}`, disabled: !host, onClick: () => room.send("settings", { settings: { preset: key } }) },
            h("span", { class: "preset-icon" }, PRESET_ICONS[key] ?? "🎲"),
            h("strong", {}, t(`preset_${key}`)),
            h("span", { class: "faint" }, t(`presetd_${key}`)),
          ),
        ),
      );
      const custom = h(
        "div",
        { class: "settings-list" },
        row("time", select(["slow", "normal", "fast", "faster", "dynamic", "infinite"].map((k) => [k, t(`time_${k}`)]), s.time, (v) => set({ time: v }), !host)),
        row("flow", select(["write_draw", "draw_write", "drawings", "sentences", "sandwich", "write_drawings", "single"].map((k) => [k, t(`flow_${k}`)]), s.flow, (v) => set({ flow: v }), !host)),
        row("turns", select([[0, t("turns_auto")], ...[1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 20].map((n) => [n, t("turns_n", { n })])], s.turns, (v) => set({ turns: v }), !host)),
        row("keep", select(["off", "continue", "top", "missing"].map((k) => [k, t(`keep_${k}`)]), s.keep, (v) => set({ keep: v }), !host)),
        row("start", select(["free", "lines", "background"].map((k) => [k, t(`start_${k}`)]), s.start, (v) => set({ start: v }), !host)),
        row("peek", select([[0, t("peek_0")], ...[3, 6, 10].map((n) => [n, t("seconds", { n })])], s.peek, (v) => set({ peek: v }), !host)),
        row("scoreboard", onOff("scoreboard")),
        row("secrecy", onOff("secrecy")),
        row("animation", onOff("animation")),
        row("solo", onOff("solo")),
      );
      const enough = room.people.length >= (s.solo ? 1 : 2);
      fill(
        root,
        h("div", { class: "hero" }, h("div", { class: "emoji" }, "📞✏️"), h("h1", { class: "title" }, t("title")), h("p", { class: "subtitle" }, t("tagline"))),
        h(
          "div",
          { class: "lobby-grid" },
          playerCard(state),
          h(
            "div",
            { class: "card col settings-card" },
            h(
              "div",
              { class: "tabs" },
              ["presets", "custom"].map((tab) =>
                h(
                  "button",
                  {
                    type: "button",
                    class: `tab ${lobbyTab === tab ? "on" : ""}`,
                    onClick: () => {
                      lobbyTab = tab;
                      update(room.state);
                    },
                  },
                  t(tab),
                ),
              ),
            ),
            h("div", { class: "tab-body scroll" }, lobbyTab === "presets" ? presets : custom),
          ),
        ),
        host
          ? h("button", { type: "button", class: "btn primary big", disabled: !enough, onClick: () => room.send("start") }, enough ? t("startGame") : t("needTwo"))
          : h("p", { class: "muted", style: { textAlign: "center" } }, t("waitingHost", { name: room.person(state.host).name })),
      );
    };
    return { root, update };
  };

  const progress = (state) =>
    h(
      "div",
      { class: "progress row" },
      h("span", { class: "tag" }, t("step", { step: state.step + 1, steps: state.steps })),
      state.settings.preset !== "custom" ? h("span", { class: "tag accent" }, `${PRESET_ICONS[state.settings.preset] ?? ""} ${t(`preset_${state.settings.preset}`)}`) : null,
      h("span", { class: "grow" }),
      h(
        "div",
        { class: "done-avatars" },
        state.players.map((id) => {
          const img = room.avatar(id, 26);
          img.classList.toggle("is-done", state.submitted.includes(id));
          return img;
        }),
      ),
      h("span", { class: "faint" }, t("donePlayers", { done: state.submitted.length, total: state.players.length })),
      timerEl(),
    );

  const drawingImage = (strokes, cls = "drawing", below = []) => {
    const canvas = DrawPad.toCanvas(strokes ?? [], W(), H(), 1.5, below);
    canvas.className = cls;
    return canvas;
  };

  const topStrip = (strokes) => {
    const full = DrawPad.toCanvas(strokes ?? [], W(), H(), 1.5);
    const strip = document.createElement("canvas");
    const stripHeight = Math.round(full.height * 0.18);
    strip.width = full.width;
    strip.height = stripHeight;
    strip.getContext("2d").drawImage(full, 0, full.height - stripHeight, full.width, stripHeight, 0, 0, full.width, stripHeight);
    strip.className = "top-strip";
    return strip;
  };

  const drawHeading = (state) => {
    const s = state.settings;
    const prev = state.previous;
    if (state.step === 0) {
      if (s.start === "lines") return [t("task_lines")];
      if (s.start === "background") return [t("task_background")];
      if (s.animation) return [t("task_first_frame")];
      return [t("task_free")];
    }
    if (prev?.kind === "text") return [t("task_draw"), prev.text || t("nothingWritten")];
    if (s.animation) return [state.background && state.step === 1 ? t("task_first_frame") : t("task_next_frame")];
    if (s.keep === "continue") return [t("task_add")];
    if (s.keep === "missing") return [t("task_missing")];
    if (s.keep === "top") return [t("task_top")];
    return [t("task_copy")];
  };

  const playScreen = (state) => {
    const root = h("div", { class: "play" });
    const head = h("div");
    const task = state.task;
    const secret = state.settings.secrecy;
    let submitted = state.submitted.includes(room.me);
    let autoSent = false;
    let pad = null;
    let input = null;

    const draft = () => (task === "draw" ? { drawing: pad.strokes } : { text: input.value });
    const submit = async (done) => {
      const ok = await room.send("submit", { ...draft(), done });
      if (ok && done) room.beep("good");
    };
    const doneButton = h("button", { type: "button", class: "btn primary big", onClick: () => submit(!submitted) });
    const syncDone = () => {
      doneButton.textContent = submitted ? t("edit") : t("done");
      doneButton.classList.toggle("primary", !submitted);
      pad?.setEditable(!submitted);
      if (input) input.disabled = submitted;
      root.classList.toggle("is-submitted", submitted);
    };

    if (task === "write") {
      const prev = state.previous;
      const kind = !prev ? "write" : prev.kind === "drawing" ? "describe" : "continue";
      input = h("input", {
        class: `input big-input ${secret ? "masked" : ""}`,
        maxLength: 200,
        placeholder: t(kind === "write" ? "writePlaceholder" : kind === "describe" ? "describePlaceholder" : "storyPlaceholder"),
        value: state.mine?.text ?? "",
        autocomplete: "off",
        onKeydown: (event) => event.key === "Enter" && !submitted && input.value.trim() && submit(true),
      });
      h(
        root,
        null,
        head,
        h(
          "div",
          { class: "task" },
          h("h2", {}, t(`task_${kind}`)),
          kind === "describe"
            ? h("div", { class: "prompt-drawing" }, drawingImage(prev.drawing))
            : kind === "continue"
              ? h("div", { class: "bubble big" }, prev.text || t("nothingWritten"))
              : h("div", { class: "big-emoji" }, "💭"),
          secret ? h("p", { class: "faint" }, t("secretHint")) : null,
          h("div", { class: "row answer" }, input, doneButton),
        ),
      );
      setTimeout(() => input.focus(), 50);
    } else {
      const [label, text] = drawHeading(state);
      const area = h("div", { class: "pad-area" });
      const reference = !state.base && !state.onion && !state.top && state.previous?.kind === "drawing" && !state.settings.animation ? state.previous.drawing : null;
      const refBox = reference ? h("div", { class: "reference" }, drawingImage(reference, "drawing ref-drawing")) : null;
      h(
        root,
        null,
        head,
        h("div", { class: "draw-prompt" }, h("span", { class: text ? "faint" : "" }, label), text ? h("strong", {}, text) : null),
        state.top ? h("div", { class: "strip-wrap" }, topStrip(state.top)) : null,
        h("div", { class: `draw-row ${refBox ? "with-ref" : ""}` }, refBox, area),
      );
      pad = DrawPad.create(area, { width: W(), height: H(), maxPoints: 16000, onFull: () => room.toast(t("drawing_too_big"), "warn") });
      pad.setUnderlays([state.background ? { strokes: state.background, alpha: 1 } : null, state.onion ? { strokes: state.onion, alpha: 0.28 } : null]);
      if (state.mine?.drawing) pad.setStrokes(state.mine.drawing);
      else if (state.base) pad.setStrokes(state.base);
      if (secret) pad.setBlind(true);
      if (refBox && state.settings.peek > 0) {
        const hideAt = (state.startedAt || room.now()) + state.settings.peek * 1000;
        const note = h("span", { class: "tag warn peek-note" });
        refBox.append(note);
        const tick = setInterval(() => {
          const left = Math.ceil((hideAt - room.now()) / 1000);
          if (left <= 0 || !root.isConnected) {
            clearInterval(tick);
            refBox.classList.add("hidden-ref");
            note.remove();
            return;
          }
          note.textContent = t("task_memorize", { n: left });
        }, 200);
      }
      h(root, null, h("div", { class: "row draw-bottom" }, pad.toolbar(t), secret ? h("span", { class: "faint" }, t("secretHint")) : null, doneButton));
    }
    syncDone();

    const autoSubmit = setInterval(() => {
      if (!root.isConnected) return clearInterval(autoSubmit);
      if (autoSent || submitted || !room.state.deadline) return;
      if (room.state.deadline - room.now() < 900) {
        autoSent = true;
        submit(true);
      }
    }, 200);

    const update = (s) => {
      submitted = s.submitted.includes(room.me);
      syncDone();
      fill(head, progress(s));
      updateTimers();
    };
    return { root, update };
  };

  const spectateScreen = () => {
    const root = h("div", { class: "lobby" });
    const update = (state) => fill(root, progress(state), h("div", { class: "hero" }, h("div", { class: "emoji" }, "👀"), h("p", { class: "subtitle" }, t("spectate"))));
    return { root, update };
  };

  const entryLabel = (item, i, settings) => {
    const name = room.person(item.by).name;
    if (item.kind === "drawing") return t(settings.keep === "continue" && i > 0 ? "continued" : "drew", { name });
    return t(i === 0 ? "wrote" : "thought", { name });
  };

  const isAnimation = (settings) => settings.animation;
  const framesOf = (chain, chainIndex, settings) => {
    const background = settings.start === "background" && chain[0]?.kind === "drawing" ? chain[0].drawing : null;
    const frames = chain.filter((entry, i) => entry.kind === "drawing" && !(background && i === 0));
    return { background, frames };
  };

  const animationPlayer = (chain, chainIndex, settings, upto) => {
    const { background, frames } = framesOf(chain.slice(0, upto + 1), chainIndex, settings);
    const canvas = h("canvas", { class: "drawing anim" });
    canvas.width = W();
    canvas.height = H();
    const ctx = canvas.getContext("2d");
    const rendered = frames.map((frame) => DrawPad.toCanvas(frame.drawing ?? [], W(), H(), 1, background ? [background] : []));
    let index = 0;
    let playing = true;
    const label = h("span", { class: "faint" });
    const show = () => {
      if (!rendered.length) return;
      ctx.drawImage(rendered[index % rendered.length], 0, 0);
      label.textContent = `${t("frame", { n: (index % rendered.length) + 1 })} · ${room.person(frames[index % rendered.length].by).name}`;
    };
    show();
    const timer = setInterval(() => {
      if (!canvas.isConnected) return clearInterval(timer);
      if (!playing) return;
      index++;
      show();
    }, 400);
    const toggle = h("button", {
      type: "button",
      class: "btn small",
      onClick: () => {
        playing = !playing;
        toggle.textContent = playing ? t("pause") : t("play");
      },
    }, t("pause"));
    return h("div", { class: "col anim-box" }, canvas, h("div", { class: "row" }, toggle, label));
  };

  const stackedCorpse = (chain, upto) => {
    const drawings = chain.slice(0, upto + 1).filter((entry) => entry.kind === "drawing");
    const scale = 1;
    const canvas = h("canvas", { class: "drawing corpse" });
    canvas.width = W() * scale;
    canvas.height = H() * scale * Math.max(1, drawings.length);
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    drawings.forEach((entry, i) => ctx.drawImage(DrawPad.toCanvas(entry.drawing ?? [], W(), H(), scale), 0, i * H() * scale));
    return canvas;
  };

  const chainCanvas = (chain, settings) => {
    const width = 900;
    const pad = 24;
    const imgHeight = width * 0.8 * (H() / W());
    const blocks = chain.map((entry) => (entry.kind === "drawing" ? imgHeight + 50 : 100));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = blocks.reduce((a, b) => a + b + pad, pad) + 40;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#1a1a1e";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#f2f3f5";
    ctx.font = "bold 24px sans-serif";
    ctx.fillText(t("chainOf", { name: room.person(chain[0]?.by).name }), pad, 36);
    let y = 40 + pad;
    chain.forEach((entry, i) => {
      ctx.fillStyle = "#b5bac1";
      ctx.font = "16px sans-serif";
      ctx.fillText(entryLabel(entry, i, settings), pad, y + 16);
      if (entry.kind === "drawing") ctx.drawImage(DrawPad.toCanvas(entry.drawing ?? [], W(), H(), 1), pad, y + 28, width * 0.8, imgHeight);
      else {
        ctx.fillStyle = "#2b2b31";
        ctx.beginPath();
        ctx.roundRect(pad, y + 28, width - pad * 2, 56, 12);
        ctx.fill();
        ctx.fillStyle = "#f2f3f5";
        ctx.font = "bold 22px sans-serif";
        ctx.fillText(entry.text || t("nothingWritten"), pad + 16, y + 64, width - pad * 4);
      }
      y += blocks[i] + pad;
    });
    return canvas;
  };

  const albumScreen = () => {
    const root = h("div", { class: "album" });
    const list = h("nav", { class: "chains" });
    const feed = h("div", { class: "feed scroll" });
    const controls = h("div", { class: "row album-controls wrap" });
    root.append(list, h("div", { class: "album-main" }, feed, controls));
    let shown = "";
    let shownVotes = "";
    const update = (state) => {
      if (!album || albumRound !== state.round) {
        fill(feed, h("p", { class: "faint" }, "…"));
        return;
      }
      const settings = state.settings;
      const { chain, entry } = state.reveal;
      const ranking = state.scores ? Object.entries(state.scores).sort((a, b) => b[1] - a[1]) : [];
      fill(
        list,
        h("strong", {}, t("album")),
        album.map((c, i) =>
          h(
            "button",
            { type: "button", class: `chain-btn ${i === chain ? "active" : ""} ${i < chain ? "seen" : ""}`, disabled: !isHost(), onClick: () => room.send("reveal", { direction: "chain", chain: i }) },
            room.avatar(c[0]?.by, 22),
            h("span", {}, room.person(c[0]?.by).name),
          ),
        ),
        state.scores
          ? h(
              "div",
              { class: "scoreboard" },
              h("strong", {}, `🏆 ${t("scoreboard")}`),
              ranking.length
                ? ranking.map(([id, n], i) => h("div", { class: "row" }, h("span", { class: "faint" }, `${i + 1}.`), room.avatar(id, 18), h("span", { class: "grow ellipsis" }, room.person(id).name), h("strong", {}, n)))
                : h("span", { class: "faint" }, "—"),
            )
          : null,
      );
      const key = `${chain}:${entry}`;
      const votesKey = JSON.stringify(state.votes);
      if (key !== shown || votesKey !== shownVotes) {
        const items = album[chain].slice(0, entry + 1);
        const fresh = key !== shown;
        const special = isAnimation(settings) ? animationPlayer(album[chain], chain, settings, entry) : settings.keep === "top" ? stackedCorpse(album[chain], entry) : null;
        fill(
          feed,
          h("h2", {}, t("chainOf", { name: room.person(album[chain][0]?.by).name })),
          special ? h("div", { class: "special" }, special) : null,
          items.map((item, i) => {
            const votes = state.votes[`${chain}:${i}`] ?? [];
            const canVote = settings.scoreboard && i > 0 && item.by !== room.me;
            return h(
              "div",
              { class: `entry kind-${item.kind} ${i === entry && fresh ? "pop" : ""} ${special && item.kind === "drawing" ? "compact" : ""}` },
              h("div", { class: "entry-head" }, room.avatar(item.by, 22), h("span", { class: "faint" }, entryLabel(item, i, settings))),
              item.kind === "drawing"
                ? item.drawing?.length
                  ? drawingImage(item.drawing, "drawing", album.bases?.[chain]?.length && i === 0 ? [] : [])
                  : h("div", { class: "bubble faint" }, t("emptyDrawing"))
                : h("div", { class: "bubble" }, item.text || t("nothingWritten")),
              settings.scoreboard && i > 0
                ? h(
                    "button",
                    { type: "button", class: `btn small vote ${votes.includes(room.me) ? "voted" : ""}`, disabled: !canVote, title: t("keptMeaning"), onClick: () => room.send("vote", { chain, entry: i }) },
                    `👍 ${votes.length}`,
                  )
                : null,
            );
          }),
        );
        if (fresh) {
          feed.scrollTo({ top: special ? 0 : feed.scrollHeight, behavior: "smooth" });
          const current = album[chain][entry];
          if (current?.kind === "text" && current.text) speak(current.text);
          else if (shown) room.beep("tick");
        }
        shown = key;
        shownVotes = votesKey;
      }
      const host = isHost();
      const exportChain = async (send) => {
        const blob = await Room.canvasBlob(settings.keep === "top" ? stackedCorpse(album[chain], album[chain].length - 1) : chainCanvas(album[chain], settings));
        if (send) room.share(blob);
        else Room.downloadBlob(blob, `telephone-${chain + 1}.png`);
      };
      fill(
        controls,
        host ? h("button", { type: "button", class: "btn", onClick: () => room.send("reveal", { direction: "prev" }) }, t("prev")) : null,
        host ? h("button", { type: "button", class: "btn primary", onClick: () => room.send("reveal", { direction: "next" }) }, t("next")) : null,
        host ? h("button", { type: "button", class: "btn ghost", onClick: () => room.send("reveal", { direction: "all" }) }, t("showAll")) : null,
        !host ? h("span", { class: "faint" }, t("hostReveals", { name: room.person(state.host).name })) : null,
        h("span", { class: "grow" }),
        "speechSynthesis" in window
          ? h(
              "label",
              { class: "row toggle", title: t("readAloud") },
              h("input", {
                type: "checkbox",
                checked: speakOn,
                onChange: (event) => {
                  speakOn = event.target.checked;
                  store.set("speak", speakOn);
                  if (!speakOn) speechSynthesis.cancel();
                },
              }),
              `🔊 ${t("readAloud")}`,
            )
          : null,
        h("button", { type: "button", class: "btn ghost", onClick: () => exportChain(false) }, t("downloadChain")),
        h("button", { type: "button", class: "btn ghost", onClick: () => exportChain(true) }, t("sendToChat")),
      );
      fill(
        topbar,
        host ? h("button", { type: "button", class: "btn small", onClick: () => room.send("lobby") }, t("backToLobby")) : null,
        host ? h("button", { type: "button", class: "btn small primary", onClick: () => room.send("start") }, t("newRound")) : null,
      );
    };
    return { root, update };
  };

  room.on("album", (data) => {
    album = data.chains;
    album.bases = data.bases;
    albumRound = data.round;
    if (screen?.update) screen.update(room.state);
  });

  room.on("state", (state) => {
    const key = state.phase === "play" ? `play:${state.round}:${state.step}:${state.task}` : `${state.phase}:${state.round}`;
    if (state.phase !== "album") fill(topbar);
    if (key !== screenKey) {
      screenKey = key;
      if (state.phase === "lobby") screen = lobby();
      else if (state.phase === "album") {
        screen = albumScreen();
        if (albumRound !== state.round) room.send("fetch_album");
      } else if (state.task === "spectate") screen = spectateScreen();
      else {
        screen = playScreen(state);
        room.beep("turn");
      }
      fill(app, screen.root);
    }
    screen.update(state);
  });
})();
