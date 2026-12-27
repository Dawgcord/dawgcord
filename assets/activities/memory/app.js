(() => {
  const { h, fill } = Room;
  const room = Room.start({
    name: "Memory",
    title: "title",
    strings: {
      en: { title: "Memory Match", tagline: "Flip two cards per turn. Find a pair and you go again.", cards: "Cards", pairs: "{n} pairs", winner: "{name} wins with {n} pairs!", tie: "It's a tie!", backToLobby: "Back to lobby" },
      hu: { title: "Memóriajáték", tagline: "Fordíts fel két kártyát. Ha párt találsz, újra jössz.", cards: "Kártyák", pairs: "{n} pár", winner: "{name} nyert {n} párral!", tie: "Döntetlen!", backToLobby: "Vissza a váróba" },
    },
  });
  const { t } = room;
  const app = document.getElementById("app");
  const topbar = document.getElementById("topbar");
  const isHost = () => room.state?.host === room.me;
  const COLORS = ["#5865f2", "#eb459e", "#23a55a", "#f0b232", "#00a8fc", "#9b59b6", "#f23f43", "#e67e22"];
  const colorOf = (state, id) => COLORS[Math.max(0, state.players.indexOf(id)) % COLORS.length];

  const render = () => {
    const state = room.state;
    if (!state) return;
    fill(topbar, isHost() && state.phase !== "lobby" ? h("button", { type: "button", class: "btn small ghost", onClick: () => room.send("lobby") }, t("backToLobby")) : null);
    if (state.phase === "lobby") {
      fill(
        app,
        h(
          "div",
          { class: "lobby" },
          h("div", { class: "hero" }, h("div", { class: "emoji" }, "🃏🧠"), h("h1", { class: "title" }, t("title")), h("p", { class: "subtitle" }, t("tagline"))),
          h("div", { class: "card col" }, h("strong", {}, `${t("players")} (${room.people.length})`), h("ul", { class: "player-list" }, room.people.map((p) => h("li", {}, room.avatar(p.id), h("span", { class: "name" }, p.name), p.id === state.host ? h("span", { class: "tag accent" }, t("host")) : null)))),
          h(
            "div",
            { class: "card field" },
            h("label", {}, t("cards")),
            h("div", { class: "segmented" }, [16, 24, 36, 48].map((n) => h("button", { type: "button", "aria-pressed": String(state.size === n), disabled: !isHost(), onClick: () => room.send("size", { size: n }) }, n))),
          ),
          isHost() ? h("button", { type: "button", class: "btn primary big", onClick: () => room.send("start") }, t("startGame")) : h("p", { class: "muted", style: { textAlign: "center" } }, t("waitingHost", { name: room.person(state.host).name })),
        ),
      );
      return;
    }
    const cols = { 16: 4, 24: 6, 36: 6, 48: 8 }[state.size];
    const rows = state.size / cols;
    const myTurn = state.turn === room.me && state.phase === "play";
    const ranking = [...state.players].sort((a, b) => (state.scores[b] ?? 0) - (state.scores[a] ?? 0));
    const best = state.scores[ranking[0]] ?? 0;
    const winners = ranking.filter((id) => (state.scores[id] ?? 0) === best);
    fill(
      app,
      h(
        "div",
        { class: "memory" },
        h(
          "div",
          { class: "players" },
          state.players.map((id) =>
            h(
              "div",
              { class: `mp ${state.turn === id && state.phase === "play" ? "active" : ""}`, style: { "--pc": colorOf(state, id) } },
              room.avatar(id, 28),
              h("span", { class: "name" }, room.name(id)),
              h("strong", {}, t("pairs", { n: state.scores[id] ?? 0 })),
            ),
          ),
        ),
        h(
          "div",
          { class: `banner ${myTurn ? "mine" : ""}` },
          state.phase === "end" ? (winners.length > 1 ? t("tie") : t("winner", { name: room.person(winners[0]).name, n: best })) : myTurn ? t("yourTurn") : t("turnOf", { name: room.person(state.turn).name }),
        ),
        h(
          "div",
          { class: "mgrid-wrap" },
          h(
          "div",
          { class: "mgrid", style: { gridTemplateColumns: `repeat(${cols}, 1fr)`, gridTemplateRows: `repeat(${rows}, 1fr)`, "--rows": rows, "--cols": cols } },
          state.cards.map((symbol, i) =>
            h(
              "button",
              {
                type: "button",
                class: `mcard ${symbol ? "up" : ""} ${state.matched[i] ? "done" : ""}`,
                style: state.matched[i] ? { "--pc": colorOf(state, state.matched[i]) } : {},
                disabled: !myTurn || !!symbol,
                onClick: () => room.send("flip", { card: i }),
              },
              h("span", { class: "inner" }, h("span", { class: "front" }, symbol ?? ""), h("span", { class: "back" }, "?")),
            ),
          ),
        ),
        ),
        state.phase === "end" && isHost() ? h("button", { type: "button", class: "btn primary big", onClick: () => room.send("start") }, t("playAgain")) : null,
      ),
    );
  };
  let lastPhase = null;
  room.on("state", (state) => {
    render();
    if (state.phase === "end" && lastPhase === "play") Room.confetti();
    lastPhase = state.phase;
  });
  room.on("match", (data) => room.beep(data.by === room.me ? "good" : "tick"));
})();
