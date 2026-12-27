(() => {
  const { h, fill } = Room;
  const room = Room.start({
    name: "Minesweeper",
    title: "title",
    strings: {
      en: { title: "Co-op Minesweeper", easy: "Easy", medium: "Medium", hard: "Hard", newGame: "New board", flagMode: "Flag mode", won: "Field cleared! 🎉", lost: "Boom! The team hit a mine.", mines: "{n} mines left", help: "Click to reveal, right click or long press to flag. Click a number to clear around it.", revealed: "Revealed" },
      hu: { title: "Közös Aknakereső", easy: "Könnyű", medium: "Közepes", hard: "Nehéz", newGame: "Új tábla", flagMode: "Zászló mód", won: "Megtisztítva! 🎉", lost: "Bumm! A csapat aknára lépett.", mines: "{n} akna maradt", help: "Kattintás: felfedés, jobb klikk vagy hosszú nyomás: zászló. Számra kattintva körbe nyit.", revealed: "Felfedve" },
    },
  });
  const { t } = room;
  const app = document.getElementById("app");
  let flagMode = false;
  const COLORS = ["", "#1971c2", "#2f9e44", "#e03131", "#5f3dc4", "#a61e4d", "#0c8599", "#1e1f22", "#868e96"];
  const fmt = (ms) => {
    const s = Math.max(0, Math.floor(ms / 1000));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  };

  const render = () => {
    const state = room.state;
    if (!state) return;
    const flags = Object.keys(state.flags).length;
    const over = state.phase === "won" || state.phase === "lost";
    const board = h("div", { class: "mfield", style: { gridTemplateColumns: `repeat(${state.cols}, 1fr)`, gridTemplateRows: `repeat(${state.rows}, 1fr)`, aspectRatio: `${state.cols} / ${state.rows}` } });
    state.cells.forEach((cell, i) => {
      const flag = state.flags[i];
      let press = null;
      const el = h(
        "button",
        {
          type: "button",
          class: `cell ${cell !== null && cell !== "m" ? "open" : ""} ${cell === "m" ? "mine" : ""} ${state.boom === i ? "boom" : ""}`,
          disabled: over,
          style: cell > 0 ? { color: COLORS[cell] } : {},
          onClick: () => {
            if (cell !== null && cell !== "m") return room.send("chord", { cell: i });
            room.send(flagMode ? "flag" : "reveal", { cell: i });
          },
          onContextmenu: (event) => {
            event.preventDefault();
            room.send("flag", { cell: i });
          },
          onPointerdown: (event) => {
            if (event.pointerType !== "touch") return;
            press = setTimeout(() => {
              press = "done";
              room.send("flag", { cell: i });
            }, 450);
          },
          onPointerup: (event) => {
            if (press && press !== "done") clearTimeout(press);
            if (press === "done") event.preventDefault();
          },
        },
        cell === "m" ? "💣" : flag ? "🚩" : cell > 0 ? cell : "",
      );
      board.append(el);
    });
    const leaders = Object.entries(state.revealedBy).sort((a, b) => b[1] - a[1]).slice(0, 5);
    fill(
      app,
      h(
        "div",
        { class: "mines" },
        h(
          "div",
          { class: "row bar wrap" },
          h(
            "div",
            { class: "segmented" },
            ["easy", "medium", "hard"].map((level) => h("button", { type: "button", "aria-pressed": String(state.level === level), onClick: () => room.send("new", { level }) }, t(level))),
          ),
          h("button", { type: "button", class: "btn small", onClick: () => room.send("new", { level: state.level }) }, `🙂 ${t("newGame")}`),
          h("label", { class: "row" }, h("input", { type: "checkbox", checked: flagMode, onChange: (e) => ((flagMode = e.target.checked), render()) }), `🚩 ${t("flagMode")}`),
          h("span", { class: "grow" }),
          h("span", { class: "tag" }, t("mines", { n: state.mines - flags })),
          h("span", { class: "timer", "data-clock": "" }, fmt((state.endedAt || room.now()) - (state.startedAt || room.now()))),
        ),
        over ? h("div", { class: `banner pop ${state.phase}` }, t(state.phase)) : null,
        h("div", { class: "field-wrap" }, board),
        h(
          "div",
          { class: "row wrap leaders" },
          leaders.map(([id, n]) => h("span", { class: "tag" }, room.avatar(id, 16), ` ${room.person(id).name}: ${n}`)),
          h("span", { class: "faint" }, t("help")),
        ),
      ),
    );
  };
  setInterval(() => {
    const state = room.state;
    const el = document.querySelector("[data-clock]");
    if (el && state?.phase === "play") el.textContent = fmt(room.now() - state.startedAt);
  }, 1000);
  let lastPhase = null;
  room.on("state", (state) => {
    render();
    if (state.phase !== lastPhase) {
      if (state.phase === "won") Room.confetti();
      if (state.phase === "lost") room.beep("bad");
    }
    lastPhase = state.phase;
  });
})();
