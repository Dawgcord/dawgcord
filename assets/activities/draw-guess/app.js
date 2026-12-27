(() => {
  const { h, fill } = Room;
  const room = Room.start({
    name: "Draw & Guess",
    title: "title",
    strings: {
      en: {
        title: "Draw & Guess",
        tagline: "One person draws a secret word, everyone else races to guess it in the chat.",
        rounds: "Rounds",
        drawTime: "Drawing time",
        language: "Word language",
        hints: "Letter hints",
        on: "On",
        off: "Off",
        customWords: "Custom words (comma separated)",
        customOnly: "Use only custom words",
        customCount: "{n} custom words saved",
        save: "Save",
        roundOf: "Round {round} of {rounds}",
        chooseWord: "Choose a word to draw",
        isChoosing: "{name} is choosing a word…",
        isDrawing: "{name} is drawing",
        youDraw: "Draw: {word}",
        guessHere: "Type your guess here…",
        chatHere: "Chat…",
        correct: "{name} guessed the word!",
        close: "'{text}' is close!",
        wordWas: "The word was {word}",
        is_drawing: "{name} is drawing now",
        word_was: "The word was {word}",
        game_over: "Game over!",
        podium: "Final scores",
        backToLobby: "Back to lobby",
        letters: "{n} letters",
        pen: "Pen",
        fill: "Fill",
        eraser: "Eraser",
        undo: "Undo",
        clear: "Clear",
        drawing_too_big: "The drawing is too detailed.",
        saveDrawing: "Save drawing",
        chat_muted: "You're sending messages too fast. Wait a few seconds.",
      },
      hu: {
        title: "Rajzolj és Találd ki",
        tagline: "Egy ember lerajzol egy titkos szót, a többiek a chatben versenyeznek, ki találja ki előbb.",
        rounds: "Körök",
        drawTime: "Rajzolási idő",
        language: "Szavak nyelve",
        hints: "Betűsegítség",
        on: "Be",
        off: "Ki",
        customWords: "Saját szavak (vesszővel elválasztva)",
        customOnly: "Csak saját szavak",
        customCount: "{n} saját szó elmentve",
        save: "Mentés",
        roundOf: "{round}. kör / {rounds}",
        chooseWord: "Válassz egy szót",
        isChoosing: "{name} szót választ…",
        isDrawing: "{name} rajzol",
        youDraw: "Rajzold: {word}",
        guessHere: "Írd ide a tippedet…",
        chatHere: "Chat…",
        correct: "{name} kitalálta!",
        close: "'{text}' nagyon közel van!",
        wordWas: "A szó ez volt: {word}",
        is_drawing: "Most {name} rajzol",
        word_was: "A szó ez volt: {word}",
        game_over: "Vége a játéknak!",
        podium: "Végeredmény",
        backToLobby: "Vissza a váróba",
        letters: "{n} betű",
        pen: "Toll",
        fill: "Kitöltés",
        eraser: "Radír",
        undo: "Visszavonás",
        clear: "Törlés",
        drawing_too_big: "Túl részletes a rajz.",
        saveDrawing: "Rajz mentése",
        chat_muted: "Túl gyorsan küldöd az üzeneteket. Várj pár másodpercet.",
      },
    },
  });
  const { t } = room;
  const app = document.getElementById("app");
  const topbar = document.getElementById("topbar");

  let screenKey = null;
  let screen = null;
  let langSent = false;
  let activePad = null;
  room.on("draw", (op) => {
    if (!activePad || (room.state?.drawer === room.me && op.op !== "clear")) return;
    if (op.op === "add") activePad.addRemote(op.stroke);
    else if (op.op === "append") activePad.appendRemote(op.p);
    else if (op.op === "undo") activePad.undoRemote();
    else activePad.clearRemote();
  });
  room.on("canvas", (data) => activePad?.setStrokes(data.strokes));
  room.on("close", (data) => room.toast(t("close", { text: data.text }), "warn"));
  const isHost = () => room.state?.host === room.me;
  const segmented = (options, value, onPick, disabled) =>
    h(
      "div",
      { class: "segmented" },
      options.map(([key, label]) => h("button", { type: "button", "aria-pressed": String(key === value), disabled, onClick: () => onPick(key) }, label)),
    );

  const lobby = () => {
    const root = h("div", { class: "lobby" });
    let custom = "";
    const update = (state) => {
      const host = isHost();
      const s = state.settings;
      if (host && !langSent && s.lang !== room.lang && state.phase === "lobby") {
        langSent = true;
        room.send("settings", { settings: { lang: room.lang } });
      }
      const set = (patch) => room.send("settings", { settings: { rounds: s.rounds, drawSeconds: s.drawSeconds, lang: s.lang, hints: s.hints, customOnly: s.customOnly, ...patch } });
      const textarea = h("textarea", { class: "input", rows: 2, placeholder: t("customWords"), value: custom, disabled: !host, onInput: (e) => (custom = e.target.value) });
      fill(
        root,
        h("div", { class: "hero" }, h("div", { class: "emoji" }, "🎨❓"), h("h1", { class: "title" }, t("title")), h("p", { class: "subtitle" }, t("tagline"))),
        h(
          "div",
          { class: "card col" },
          h("strong", {}, `${t("players")} (${room.people.length})`),
          h(
            "ul",
            { class: "player-list" },
            room.people.map((p) => h("li", {}, room.avatar(p.id), h("span", { class: "name" }, p.name), p.id === state.host ? h("span", { class: "tag accent" }, t("host")) : null)),
          ),
        ),
        h(
          "div",
          { class: "card col" },
          h("strong", {}, t("settings")),
          h("div", { class: "field" }, h("label", {}, t("rounds")), segmented([1, 2, 3, 4, 5, 6].map((n) => [n, String(n)]), s.rounds, (v) => set({ rounds: v }), !host)),
          h("div", { class: "field" }, h("label", {}, t("drawTime")), segmented([60, 80, 100, 120, 150].map((n) => [n, t("seconds", { n })]), s.drawSeconds, (v) => set({ drawSeconds: v }), !host)),
          h(
            "div",
            { class: "field" },
            h("label", {}, t("language")),
            segmented(
              [
                ["hu", "Magyar"],
                ["en", "English"],
              ],
              s.lang,
              (v) => set({ lang: v }),
              !host,
            ),
          ),
          h(
            "div",
            { class: "field" },
            h("label", {}, t("hints")),
            segmented(
              [
                [true, t("on")],
                [false, t("off")],
              ],
              s.hints,
              (v) => set({ hints: v }),
              !host,
            ),
          ),
          host ? h("div", { class: "row" }, textarea, h("button", { type: "button", class: "btn", onClick: () => set({ custom }) }, t("save"))) : null,
          s.custom
            ? h(
                "div",
                { class: "row" },
                h("span", { class: "faint grow" }, t("customCount", { n: s.custom })),
                h("label", { class: "row" }, h("input", { type: "checkbox", checked: s.customOnly, disabled: !host, onChange: (e) => set({ customOnly: e.target.checked }) }), t("customOnly")),
              )
            : null,
        ),
        host
          ? h("button", { type: "button", class: "btn primary big", disabled: room.people.length < 2, onClick: () => room.send("start") }, room.people.length < 2 ? t("minPlayers", { n: 2 }) : t("startGame"))
          : h("p", { class: "muted", style: { textAlign: "center" } }, t("waitingHost", { name: room.person(state.host).name })),
      );
    };
    return { root, update };
  };

  const game = () => {
    const scores = h("aside", { class: "scores" });
    const head = h("div", { class: "word-bar" });
    const area = h("div", { class: "pad-area" });
    const overlay = h("div", { class: "overlay hidden" });
    const tools = h("div", { class: "tools-row" });
    const log = h("div", { class: "chat-log scroll" });
    const input = h("input", { class: "input", maxLength: 120 });
    const form = h("form", { class: "chat-form" }, input);
    const root = h("div", { class: "game" }, scores, h("div", { class: "center-col" }, head, h("div", { class: "stage-wrap" }, area, overlay), tools), h("aside", { class: "chat" }, log, form));

    let queue = Promise.resolve();
    const post = (payload) => (queue = queue.then(() => room.send("draw", payload)));
    const pad = DrawPad.create(area, {
      width: 800,
      height: 450,
      editable: false,
      maxPoints: 40000,
      onFull: () => room.toast(t("drawing_too_big"), "warn"),
      onAdd: (stroke) => post({ op: "add", stroke }),
      onAppend: (p) => post({ op: "append", p }),
      onUndo: () => post({ op: "undo" }),
      onClear: () => post({ op: "clear" }),
    });
    const toolbar = pad.toolbar(t);
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const text = input.value.trim();
      if (!text) return;
      input.value = "";
      room.send("guess", { text });
    });

    activePad = pad;
    room.send("sync");

    let lastChat = 0;
    let lastPhase = null;
    const update = (state) => {
      const drawing = state.drawer === room.me && state.phase === "draw";
      pad.setEditable(drawing);
      const knows = state.drawer === room.me || state.guessed.includes(room.me);
      input.placeholder = state.phase === "draw" && !knows ? t("guessHere") : t("chatHere");
      fill(tools, drawing ? toolbar : null);

      const ordered = [...state.players].sort((a, b) => (state.scores[b] ?? 0) - (state.scores[a] ?? 0));
      fill(
        scores,
        h("div", { class: "faint round" }, t("roundOf", { round: Math.min(state.round, state.settings.rounds), rounds: state.settings.rounds })),
        ordered.map((id, index) =>
          h(
            "div",
            { class: `score ${id === state.drawer ? "drawer" : ""} ${state.guessed.includes(id) ? "guessed" : ""} ${room.people.some((p) => p.id === id) ? "" : "gone"}` },
            h("span", { class: "rank" }, `#${index + 1}`),
            room.avatar(id, 30),
            h("div", { class: "col who" }, h("span", { class: "name" }, room.name(id)), h("span", { class: "faint" }, t("points", { n: state.scores[id] ?? 0 }))),
            id === state.drawer ? h("span", { class: "badge" }, "✏️") : state.guessed.includes(id) ? h("span", { class: "badge" }, "✅") : null,
          ),
        ),
      );

      const wordText = state.phase === "draw" || state.phase === "reveal" ? state.word : "";
      fill(
        head,
        h("span", { class: "timer", "data-deadline": "" }, room.remaining(state.deadline)),
        h(
          "div",
          { class: "word" },
          state.phase === "draw" && state.drawer === room.me ? h("span", { class: "faint" }, t("youDraw", { word: "" })) : null,
          h("span", { class: "letters" }, wordText.split("").join(state.drawer === room.me || knows || state.phase === "reveal" ? "" : " ")),
          state.phase === "draw" && !knows ? h("sup", { class: "faint" }, state.wordLength) : null,
        ),
        h("button", { type: "button", class: "btn small ghost", title: t("saveDrawing"), onClick: async () => Room.downloadBlob(await pad.toBlob(), "drawing.png") }, "⬇"),
      );

      overlay.classList.toggle("hidden", !["choose", "reveal", "end"].includes(state.phase));
      if (state.phase === "choose") {
        fill(
          overlay,
          state.drawer === room.me
            ? h(
                "div",
                { class: "col center-box" },
                h("h2", {}, t("chooseWord")),
                h(
                  "div",
                  { class: "row wrap" },
                  state.choices.map((word, index) => h("button", { type: "button", class: "btn big primary", onClick: () => room.send("choose", { index }) }, word)),
                ),
                h("span", { class: "timer", "data-deadline": "" }),
              )
            : h("div", { class: "col center-box" }, room.avatar(state.drawer, 56), h("h2", {}, t("isChoosing", { name: room.person(state.drawer).name }))),
        );
      } else if (state.phase === "reveal") {
        fill(
          overlay,
          h(
            "div",
            { class: "col center-box" },
            h("h2", {}, t("wordWas", { word: "" }), h("span", { class: "reveal-word" }, state.word)),
            h(
              "ul",
              { class: "gains" },
              Object.entries(state.gained)
                .sort((a, b) => b[1] - a[1])
                .map(([id, n]) => h("li", {}, room.avatar(id, 22), room.person(id).name, h("strong", { class: "plus" }, `+${n}`))),
            ),
          ),
        );
      } else if (state.phase === "end") {
        fill(
          overlay,
          h(
            "div",
            { class: "col center-box" },
            h("h2", {}, t("podium")),
            h(
              "div",
              { class: "podium" },
              ordered.slice(0, 3).map((id, i) => h("div", { class: `step p${i + 1}` }, h("div", { class: "medal" }, ["🥇", "🥈", "🥉"][i]), room.avatar(id, 48), h("strong", {}, room.person(id).name), h("span", {}, t("points", { n: state.scores[id] ?? 0 })))),
            ),
            isHost()
              ? h(
                  "div",
                  { class: "row" },
                  h("button", { type: "button", class: "btn primary", onClick: () => room.send("start") }, t("playAgain")),
                  h("button", { type: "button", class: "btn", onClick: () => room.send("lobby") }, t("backToLobby")),
                )
              : null,
          ),
        );
      }
      if (state.phase !== lastPhase) {
        if (state.phase === "draw" && state.drawer === room.me) room.beep("turn");
        if (state.phase === "end") Room.confetti();
        if (state.phase === "choose") pad.clearRemote();
        lastPhase = state.phase;
      }

      const atBottom = log.scrollHeight - log.scrollTop - log.clientHeight < 40;
      const fresh = state.chat.filter((line) => line.id > lastChat);
      for (const line of fresh) {
        lastChat = Math.max(lastChat, line.id);
        let el;
        if (line.kind === "system") el = h("div", { class: "line kind-system" }, t(line.text, { name: room.person(line.by).name, ...(line.params ?? {}) }));
        else if (line.kind === "correct") {
          el = h("div", { class: "line kind-correct" }, t("correct", { name: room.person(line.by).name }));
          room.beep(line.by === room.me ? "win" : "good");
        } else el = h("div", { class: `line kind-${line.kind}` }, h("strong", {}, `${room.person(line.by).name}: `), line.text);
        log.append(el);
      }
      while (log.children.length > 120) log.firstChild.remove();
      if (atBottom || fresh.some((l) => l.by === room.me)) log.scrollTop = log.scrollHeight;
    };
    return { root, update };
  };

  setInterval(() => {
    for (const el of document.querySelectorAll("[data-deadline]")) {
      const left = room.remaining(room.state?.deadline);
      el.textContent = left;
      el.classList.toggle("low", left <= 10 && room.state?.phase === "draw");
    }
  }, 250);

  room.on("state", (state) => {
    const key = state.phase === "lobby" ? "lobby" : "game";
    fill(topbar, key === "game" && isHost() && state.phase !== "end" ? h("button", { type: "button", class: "btn small ghost", onClick: () => room.send("lobby") }, t("backToLobby")) : null);
    if (key !== screenKey) {
      screenKey = key;
      screen = key === "lobby" ? lobby() : game();
      fill(app, screen.root);
    }
    screen.update(state);
  });
})();
