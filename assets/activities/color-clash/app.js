(() => {
  const { h, fill } = Room;
  const room = Room.start({
    name: "Color Clash",
    title: "title",
    strings: {
      en: {
        title: "Color Clash",
        tagline: "Match the color or the symbol, play action cards to mess with the others, and get rid of every card first.",
        stacking: "Stack draw cards",
        drawUntil: "Draw until playable",
        handSize: "Starting cards",
        turnTime: "Turn time",
        on: "On",
        off: "Off",
        draw: "Draw",
        drawN: "Draw {n}",
        pass: "Keep it",
        call: "Last card!",
        catchIt: "Catch!",
        chooseColor: "Choose a color",
        cards: "{n} cards",
        deck: "{n} left",
        winner: "{name} wins the round!",
        scores: "Scores",
        backToLobby: "Back to lobby",
        log_played: "{name} played {card}",
        log_drew: "{name} drew {n}",
        log_called: "{name} called last card!",
        log_caught: "{name} caught {target}! +2",
        log_won: "{name} won and scores {n}",
        log_timeout: "{name} ran out of time",
        cant_play: "That card doesn't match.",
        play_drawn_only: "You can only play the card you just drew.",
        too_many_cards: "Call it when you're down to your last cards.",
        nothing_to_catch: "Nothing to catch there.",
        r: "red",
        y: "yellow",
        g: "green",
        b: "blue",
        w: "wild",
      },
      hu: {
        title: "Színpárbaj",
        tagline: "Tegyél azonos színt vagy jelet, keverd meg a többieket akciólapokkal, és szabadulj meg elsőként minden lapodtól.",
        stacking: "Húzólapok halmozása",
        drawUntil: "Húzás amíg tudsz tenni",
        handSize: "Kezdő lapok",
        turnTime: "Körönkénti idő",
        on: "Be",
        off: "Ki",
        draw: "Húzás",
        drawN: "Húzz {n}-t",
        pass: "Megtartom",
        call: "Utolsó lap!",
        catchIt: "Elkaptalak!",
        chooseColor: "Válassz színt",
        cards: "{n} lap",
        deck: "{n} maradt",
        winner: "{name} nyerte a kört!",
        scores: "Pontok",
        backToLobby: "Vissza a váróba",
        log_played: "{name} letette: {card}",
        log_drew: "{name} húzott {n} lapot",
        log_called: "{name}: utolsó lap!",
        log_caught: "{name} elkapta {target} játékost! +2",
        log_won: "{name} nyert, {n} pontot kap",
        log_timeout: "{name} kifutott az időből",
        cant_play: "Ez a lap nem illik.",
        play_drawn_only: "Csak az épp húzott lapot teheted le.",
        too_many_cards: "Akkor szólj, ha már csak egy-két lapod van.",
        nothing_to_catch: "Itt nincs kit elkapni.",
        r: "piros",
        y: "sárga",
        g: "zöld",
        b: "kék",
        w: "joker",
      },
    },
  });
  const { t } = room;
  const app = document.getElementById("app");
  const topbar = document.getElementById("topbar");
  const isHost = () => room.state?.host === room.me;
  const SYMBOL = { skip: "⊘", reverse: "⇄", draw2: "+2", wild: "★", wild4: "+4" };
  const label = (card) => `${t(card.color)} ${SYMBOL[card.value] ?? card.value}`;

  const cardEl = (card, { class: extra = "", ...attrs } = {}) =>
    h(
      "button",
      { type: "button", ...attrs, class: `ccard c-${card ? card.color : "back"} ${extra}`, title: card ? label(card) : "" },
      card
        ? [
            h("span", { class: "corner tl" }, SYMBOL[card.value] ?? card.value),
            h("span", { class: "oval" }, h("span", { class: "big" }, SYMBOL[card.value] ?? card.value)),
            h("span", { class: "corner br" }, SYMBOL[card.value] ?? card.value),
          ]
        : h("span", { class: "oval back-logo" }, "✦"),
    );

  const playable = (state, card) => {
    if (state.turn !== room.me) return false;
    if (state.drawn !== null && card.id !== state.drawn) return false;
    if (state.pending > 0) {
      if (!state.settings.stacking) return false;
      return (state.top.value === "draw2" && card.value === "draw2") || (state.top.value === "wild4" && card.value === "wild4");
    }
    return card.color === "w" || card.color === state.color || card.value === state.top.value;
  };

  let picker = null;
  const play = (card) => {
    if (card.color === "w") {
      picker = card;
      render();
      return;
    }
    room.send("play", { card: card.id });
  };

  const segmented = (options, value, onPick, disabled) =>
    h(
      "div",
      { class: "segmented" },
      options.map(([k, l]) => h("button", { type: "button", "aria-pressed": String(k === value), disabled, onClick: () => onPick(k) }, l)),
    );

  const lobby = (state) => {
    const host = isHost();
    const s = state.settings;
    const set = (patch) => room.send("settings", { settings: { ...s, ...patch } });
    const onOff = [
      [true, t("on")],
      [false, t("off")],
    ];
    return h(
      "div",
      { class: "lobby" },
      h("div", { class: "hero" }, h("div", { class: "row center-row" }, cardEl({ color: "r", value: "7" }, { class: "tilt-l" }), cardEl({ color: "w", value: "wild4" }), cardEl({ color: "b", value: "reverse" }, { class: "tilt-r" })), h("h1", { class: "title" }, t("title")), h("p", { class: "subtitle" }, t("tagline"))),
      h(
        "div",
        { class: "card col" },
        h("strong", {}, `${t("players")} (${room.people.length})`),
        h(
          "ul",
          { class: "player-list" },
          room.people.map((p) => h("li", {}, room.avatar(p.id), h("span", { class: "name" }, p.name), h("span", { class: "faint" }, t("points", { n: state.scores[p.id] ?? 0 })), p.id === state.host ? h("span", { class: "tag accent" }, t("host")) : null)),
        ),
      ),
      h(
        "div",
        { class: "card col" },
        h("strong", {}, t("settings")),
        h("div", { class: "field" }, h("label", {}, t("handSize")), segmented([5, 7, 10].map((n) => [n, String(n)]), s.handSize, (v) => set({ handSize: v }), !host)),
        h("div", { class: "field" }, h("label", {}, t("turnTime")), segmented([15, 30, 60, 120].map((n) => [n, t("seconds", { n })]), s.turnSeconds, (v) => set({ turnSeconds: v }), !host)),
        h("div", { class: "field" }, h("label", {}, t("stacking")), segmented(onOff, s.stacking, (v) => set({ stacking: v }), !host)),
        h("div", { class: "field" }, h("label", {}, t("drawUntil")), segmented(onOff, s.drawUntilPlayable, (v) => set({ drawUntilPlayable: v }), !host)),
      ),
      host
        ? h("button", { type: "button", class: "btn primary big", disabled: room.people.length < 2, onClick: () => room.send("start") }, room.people.length < 2 ? t("minPlayers", { n: 2 }) : t("startGame"))
        : h("p", { class: "muted", style: { textAlign: "center" } }, t("waitingHost", { name: room.person(state.host).name })),
    );
  };

  const game = (state) => {
    const others = state.players.filter((p) => p.id !== room.me);
    const meIn = state.players.find((p) => p.id === room.me);
    const myTurn = state.turn === room.me;
    const last = state.log.at(-1);
    const opponents = h(
      "div",
      { class: "opponents" },
      others.map((p) =>
        h(
          "div",
          { class: `opp ${state.turn === p.id ? "active" : ""}` },
          room.avatar(p.id, 36),
          h("div", { class: "col" }, h("strong", { class: "oname" }, room.person(p.id).name), h("span", { class: "faint" }, t("cards", { n: p.cards }))),
          h("div", { class: "fan" }, Array.from({ length: Math.min(p.cards, 10) }, () => h("span", { class: "mini" }))),
          p.cards === 1 && p.called ? h("span", { class: "tag warn" }, "1!") : null,
          p.cards === 1 && !p.called && state.phase === "play" ? h("button", { type: "button", class: "btn small danger", onClick: () => room.send("catch", { target: p.id }) }, t("catchIt")) : null,
        ),
      ),
    );
    const center = h(
      "div",
      { class: "center" },
      h(
        "div",
        { class: "pile" },
        cardEl(null, {
          class: `deck ${myTurn && state.drawn === null && state.phase === "play" ? "can" : ""}`,
          disabled: !myTurn || state.drawn !== null || state.phase !== "play",
          onClick: () => room.send("draw"),
        }),
        h("span", { class: "faint" }, t("deck", { n: state.deck })),
      ),
      h("div", { class: "pile" }, state.top ? cardEl(state.top, { class: "top", disabled: true }) : null, h("span", { class: `color-dot c-${state.color}` }, t(state.color))),
      h(
        "div",
        { class: "col center-info" },
        h("span", { class: `dir ${state.direction === 1 ? "cw" : "ccw"}` }, state.direction === 1 ? "↻" : "↺"),
        state.pending ? h("span", { class: "pending" }, `+${state.pending}`) : null,
        state.phase === "play" ? h("span", { class: "timer", "data-deadline": "" }) : null,
      ),
    );
    const status =
      state.phase === "end"
        ? h("div", { class: "banner pop" }, t("winner", { name: room.person(state.winner).name }))
        : h("div", { class: `banner ${myTurn ? "mine" : ""}` }, myTurn ? t("yourTurn") : t("turnOf", { name: room.person(state.turn).name }));
    const logLine = last ? h("div", { class: "faint log-line" }, t(`log_${last.what}`, { name: room.person(last.by).name, card: last.card ? label(last.card) : "", n: last.n ?? "", target: last.target ? room.person(last.target).name : "" })) : h("div", { class: "log-line" });
    const hand = h(
      "div",
      { class: "hand" },
      state.hand.map((card, i) => {
        const ok = playable(state, card);
        return cardEl(card, { class: `${ok ? "ok" : "no"} ${card.id === state.drawn ? "fresh" : ""}`, disabled: !ok || state.phase !== "play", style: { "--i": i, "--n": state.hand.length }, onClick: () => play(card) });
      }),
    );
    const buttons = h(
      "div",
      { class: "row hand-actions" },
      myTurn && state.pending > 0 && state.phase === "play" ? h("button", { type: "button", class: "btn danger", onClick: () => room.send("draw") }, t("drawN", { n: state.pending })) : null,
      myTurn && state.drawn !== null ? h("button", { type: "button", class: "btn", onClick: () => room.send("pass") }, t("pass")) : null,
      meIn && state.hand.length <= 2 && state.phase === "play" && !meIn.called ? h("button", { type: "button", class: "btn primary pulse", onClick: () => room.send("call") }, t("call")) : null,
    );
    const end =
      state.phase === "end"
        ? h(
            "div",
            { class: "card col end" },
            h("strong", {}, t("scores")),
            [...state.players]
              .sort((a, b) => (state.scores[b.id] ?? 0) - (state.scores[a.id] ?? 0))
              .map((p) => h("div", { class: "row" }, room.avatar(p.id, 22), h("span", { class: "grow" }, room.person(p.id).name), h("strong", {}, state.scores[p.id] ?? 0))),
            isHost()
              ? h(
                  "div",
                  { class: "row" },
                  h("button", { type: "button", class: "btn primary", onClick: () => room.send("start") }, t("playAgain")),
                  h("button", { type: "button", class: "btn", onClick: () => room.send("lobby") }, t("backToLobby")),
                )
              : null,
          )
        : null;
    const modal = picker
      ? h(
          "div",
          { class: "modal", onClick: (e) => e.target.classList.contains("modal") && ((picker = null), render()) },
          h(
            "div",
            { class: "card col" },
            h("strong", {}, t("chooseColor")),
            h(
              "div",
              { class: "row" },
              ["r", "y", "g", "b"].map((color) =>
                h("button", {
                  type: "button",
                  class: `swatch-btn c-${color}`,
                  "aria-label": t(color),
                  onClick: () => {
                    room.send("play", { card: picker.id, color });
                    picker = null;
                    render();
                  },
                }),
              ),
            ),
          ),
        )
      : null;
    return h("div", { class: "game" }, opponents, status, center, logLine, end, buttons, hand, modal);
  };

  let lastTurn = null;
  let lastPhase = null;
  const render = () => {
    const state = room.state;
    if (!state) return;
    fill(app, state.phase === "lobby" ? lobby(state) : game(state));
    fill(topbar, isHost() && state.phase === "play" ? h("button", { type: "button", class: "btn small ghost", onClick: () => room.send("lobby") }, t("backToLobby")) : null);
    tick();
    if (state.turn === room.me && lastTurn !== room.me && state.phase === "play") room.beep("turn");
    if (state.phase === "end" && lastPhase !== "end" && state.winner === room.me) Room.confetti();
    lastTurn = state.turn;
    lastPhase = state.phase;
  };
  const tick = () => {
    for (const el of document.querySelectorAll("[data-deadline]")) {
      const left = room.remaining(room.state?.deadline);
      el.textContent = left;
      el.classList.toggle("low", left <= 5);
    }
  };
  setInterval(tick, 250);
  room.on("state", render);
})();
