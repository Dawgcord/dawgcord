(() => {
  const { h, fill } = Room;
  const key = location.hostname.split(".")[0];
  const TITLES = {
    en: { chess: "Chess", checkers: "Checkers", "five-in-a-row": "Five in a Row", "connect-four": "Connect Four", reversi: "Reversi", battleship: "Battleship" },
    hu: { chess: "Sakk", checkers: "Dáma", "five-in-a-row": "Amőba", "connect-four": "Négy a sorban", reversi: "Reversi", battleship: "Torpedó" },
  };
  const room = Room.start({
    name: "Board game",
    strings: {
      en: {
        seat: "Seat {n}",
        takeSeat: "Sit here",
        empty: "Empty seat",
        leaveSeat: "Leave seat",
        resign: "Resign",
        offerDraw: "Offer draw",
        acceptDraw: "Accept draw",
        declineDraw: "Decline",
        drawOffered: "{name} offers a draw",
        rematch: "Rematch",
        rematchWaiting: "Waiting for the other player…",
        waitingSeat: "Waiting for a second player to sit down",
        watching: "You're watching. Sit down when a seat is free.",
        wins_count: "{n} wins",
        reason_checkmate: "Checkmate",
        reason_stalemate: "Stalemate",
        reason_repetition: "Threefold repetition",
        reason_fifty: "Fifty-move rule",
        reason_material: "Insufficient material",
        reason_agreed: "Draw agreed",
        reason_resigned: "Resignation",
        reason_abandoned: "The other player left",
        reason_five: "Five in a row",
        reason_four: "Four in a row",
        reason_full: "The board is full",
        reason_count: "Most discs",
        reason_no_moves: "No moves left",
        reason_quiet: "No captures in 40 moves",
        reason_fleet_sunk: "Fleet destroyed",
        white: "White",
        black: "Black",
        red: "Red",
        yellow: "Yellow",
        pass: "{name} has no moves and passes",
        placeFleet: "Place your fleet",
        placeHelp: "Click a ship to pick it up, click the grid to place it. Press R or right click to rotate.",
        randomize: "Random",
        rotate: "Rotate",
        ready: "Ready",
        waitingFleet: "Waiting for the other fleet…",
        yourFleet: "Your waters",
        enemyFleet: "Enemy waters",
        shipsLeft: "{n} ships left",
        fire: "Fire!",
        column_full: "That column is full.",
        seat_taken: "That seat is taken.",
        invalid_fleet: "Ships can't overlap or leave the grid.",
        already_shot: "You already fired there.",
        wait_for_fleets: "Wait until both fleets are placed.",
        moves: "Moves",
        promote: "Promote to",
      },
      hu: {
        seat: "{n}. hely",
        takeSeat: "Leülök",
        empty: "Üres hely",
        leaveSeat: "Felállok",
        resign: "Feladom",
        offerDraw: "Döntetlent ajánlok",
        acceptDraw: "Elfogadom",
        declineDraw: "Elutasítom",
        drawOffered: "{name} döntetlent ajánl",
        rematch: "Visszavágó",
        rematchWaiting: "Várunk a másik játékosra…",
        waitingSeat: "Várunk, hogy leüljön egy második játékos",
        watching: "Nézőként vagy itt. Ülj le, ha van szabad hely.",
        wins_count: "{n} győzelem",
        reason_checkmate: "Sakk-matt",
        reason_stalemate: "Patt",
        reason_repetition: "Háromszori ismétlés",
        reason_fifty: "50 lépéses szabály",
        reason_material: "Nincs elég anyag",
        reason_agreed: "Megegyezéses döntetlen",
        reason_resigned: "Feladás",
        reason_abandoned: "A másik játékos kilépett",
        reason_five: "Öt egy sorban",
        reason_four: "Négy egy sorban",
        reason_full: "Betelt a tábla",
        reason_count: "Több korong",
        reason_no_moves: "Nincs több lépés",
        reason_quiet: "40 lépés ütés nélkül",
        reason_fleet_sunk: "Elsüllyedt a flotta",
        white: "Világos",
        black: "Sötét",
        red: "Piros",
        yellow: "Sárga",
        pass: "{name} nem tud lépni, passzol",
        placeFleet: "Helyezd el a flottádat",
        placeHelp: "Kattints egy hajóra, majd a rácsra a lerakáshoz. R vagy jobb klikk: forgatás.",
        randomize: "Véletlen",
        rotate: "Forgatás",
        ready: "Kész",
        waitingFleet: "Várunk a másik flottára…",
        yourFleet: "Saját vizek",
        enemyFleet: "Ellenséges vizek",
        shipsLeft: "{n} hajó maradt",
        fire: "Tűz!",
        column_full: "Ez az oszlop megtelt.",
        seat_taken: "Ez a hely foglalt.",
        invalid_fleet: "A hajók nem fedhetik egymást és nem lóghatnak ki.",
        already_shot: "Ide már lőttél.",
        wait_for_fleets: "Várj, amíg mindkét flotta a helyén van.",
        moves: "Lépések",
        promote: "Átváltozás",
      },
    },
  });
  const { t } = room;
  document.title = TITLES[room.lang][key] ?? TITLES.en[key] ?? "Game";

  const app = document.getElementById("app");
  const seatsEl = h("div", { class: "seats" });
  const statusEl = h("div", { class: "status" });
  const boardEl = h("div", { class: `board-wrap board-${key}` });
  const actionsEl = h("div", { class: "row actions wrap" });
  const sideEl = h("aside", { class: "table-side" });
  app.append(h("div", { class: "table" }, h("div", { class: "table-main" }, seatsEl, statusEl, boardEl, actionsEl), sideEl));

  const sideNames = {
    chess: ["white", "black"],
    checkers: ["white", "black"],
    reversi: ["black", "white"],
    "connect-four": ["red", "yellow"],
    "five-in-a-row": ["black", "white"],
    battleship: [null, null],
  };
  const sideLabel = (seat) => {
    const name = sideNames[key]?.[seat];
    return name ? t(name) : t("seat", { n: seat + 1 });
  };
  const chip = (seat) => h("span", { class: `chip chip-${key} s${seat}` });

  const renderSeats = (state) => {
    fill(
      seatsEl,
      [0, 1].map((seat) => {
        const id = state.seats[seat];
        const active = state.turn === seat && state.phase === "play";
        return h(
          "div",
          { class: `seat ${active ? "active" : ""} ${id === room.me ? "mine" : ""}` },
          chip(seat),
          id ? room.avatar(id, 32) : h("div", { class: "avatar ghost" }),
          h("div", { class: "col who" }, h("strong", {}, id ? room.name(id) : t("empty")), h("span", { class: "faint" }, id ? `${sideLabel(seat)} · ${t("wins_count", { n: state.wins[id] ?? 0 })}` : sideLabel(seat))),
          !id && state.phase !== "play" ? h("button", { type: "button", class: "btn small primary", onClick: () => room.send("sit", { seat }) }, t("takeSeat")) : null,
        );
      }),
    );
  };

  const renderStatus = (state) => {
    let text = "";
    let cls = "";
    if (state.phase === "waiting") text = state.you === -1 ? t("watching") : t("waitingSeat");
    else if (state.phase === "play") {
      if (state.turn === null) text = t("placeFleet");
      else if (state.turn === state.you) {
        text = t("yourTurn");
        cls = "mine";
      } else text = t("turnOf", { name: room.person(state.seats[state.turn]).name });
    } else if (state.outcome) {
      const reason = t(`reason_${state.outcome.reason}`);
      if (state.outcome.winner === null) text = `${t("draw")} · ${reason}`;
      else text = `${state.seats[state.outcome.winner] === room.me ? t("youWin") : t("wins", { name: room.person(state.seats[state.outcome.winner]).name })} · ${reason}`;
      cls = "over";
    }
    statusEl.className = `status ${cls}`;
    statusEl.textContent = text;
  };

  const renderActions = (state) => {
    const seated = state.you !== -1;
    fill(
      actionsEl,
      state.phase === "play" && seated && state.drawOffer !== null && state.drawOffer !== state.you
        ? [
            h("span", { class: "tag warn" }, t("drawOffered", { name: room.person(state.seats[state.drawOffer]).name })),
            h("button", { type: "button", class: "btn small good", onClick: () => room.send("offer_draw") }, t("acceptDraw")),
            h("button", { type: "button", class: "btn small", onClick: () => room.send("decline_draw") }, t("declineDraw")),
          ]
        : null,
      state.phase === "play" && seated && state.allowDraw && state.drawOffer === null ? h("button", { type: "button", class: "btn small", onClick: () => room.send("offer_draw") }, t("offerDraw")) : null,
      state.phase === "play" && seated ? h("button", { type: "button", class: "btn small danger", onClick: () => room.send("resign") }, t("resign")) : null,
      state.phase === "over" && seated
        ? h("button", { type: "button", class: "btn primary", disabled: state.rematch.includes(room.me), onClick: () => room.send("rematch") }, state.rematch.includes(room.me) ? t("rematchWaiting") : t("rematch"))
        : null,
      seated && state.phase !== "play" ? h("button", { type: "button", class: "btn small ghost", onClick: () => room.send("leave_seat") }, t("leaveSeat")) : null,
    );
  };

  const move = (payload) => room.send("move", { move: payload });
  const flipped = (state) => state.you === 1 && ["chess", "checkers"].includes(key);

  const grid = (cols, rows, cellFor, cls = "") => {
    const el = h("div", { class: `grid ${cls}`, style: { gridTemplateColumns: `repeat(${cols}, 1fr)`, aspectRatio: `${cols} / ${rows}` } });
    for (let i = 0; i < cols * rows; i++) el.append(cellFor(i));
    return el;
  };

  const PIECES = { K: "♚", Q: "♛", R: "♜", B: "♝", N: "♞", P: "♟" };
  let selected = -1;
  let promoting = null;

  const renderers = {
    chess(state) {
      const game = state.game;
      const flip = flipped(state);
      const order = Array.from({ length: 64 }, (_, i) => (flip ? 63 - i : i));
      const targets = selected >= 0 ? game.moves.filter((m) => m[0] === selected) : [];
      const kingInCheck = game.check ? game.board.indexOf(`${game.turn}K`) : -1;
      const board = grid(8, 8, (i) => {
        const sq = order[i];
        const piece = game.board[sq];
        const r = Math.floor(sq / 8);
        const c = sq % 8;
        const target = targets.find((m) => m[1] === sq);
        return h(
          "button",
          {
            type: "button",
            class: `sq ${(r + c) % 2 ? "dark" : "light"} ${game.last.includes(sq) ? "last" : ""} ${sq === selected ? "sel" : ""} ${target ? (piece ? "capture" : "target") : ""} ${sq === kingInCheck ? "check" : ""}`,
            onClick: () => {
              if (target) {
                const promos = targets.filter((m) => m[1] === sq && m[2]);
                if (promos.length) {
                  promoting = { from: selected, to: sq };
                  render();
                  return;
                }
                move({ from: selected, to: sq });
                selected = -1;
                return;
              }
              selected = piece && game.moves.some((m) => m[0] === sq) ? sq : -1;
              render();
            },
          },
          (c === (flip ? 7 : 0)) ? h("span", { class: "coord rank" }, 8 - r) : null,
          (r === (flip ? 0 : 7)) ? h("span", { class: "coord file" }, "abcdefgh"[c]) : null,
          piece ? h("span", { class: `piece ${piece[0]}` }, PIECES[piece[1]]) : null,
        );
      }, "chess-board");
      const promo = promoting
        ? h(
            "div",
            { class: "promo" },
            h("strong", {}, t("promote")),
            ["q", "r", "b", "n"].map((p) =>
              h(
                "button",
                {
                  type: "button",
                  class: "btn",
                  onClick: () => {
                    move({ ...promoting, promotion: p });
                    promoting = null;
                    selected = -1;
                  },
                },
                h("span", { class: `piece ${game.turn}` }, PIECES[p.toUpperCase()]),
              ),
            ),
          )
        : null;
      const captured = (side) => h("div", { class: "captured" }, game.captured.filter((p) => p[0] === side).map((p) => h("span", { class: `piece ${side}` }, PIECES[p[1]])));
      fill(boardEl, captured(flip ? "b" : "w"), board, captured(flip ? "w" : "b"), promo);
      const moves = [];
      for (let i = 0; i < game.history.length; i += 2) moves.push(h("li", {}, h("span", { class: "faint" }, `${i / 2 + 1}.`), h("span", {}, game.history[i]), h("span", {}, game.history[i + 1] ?? "")));
      fill(sideEl, h("strong", {}, t("moves")), h("ol", { class: "history scroll" }, moves));
      sideEl.querySelector(".history")?.scrollTo(0, 1e9);
    },
    checkers(state) {
      const game = state.game;
      const flip = flipped(state);
      const order = Array.from({ length: 64 }, (_, i) => (flip ? 63 - i : i));
      const hints = game.hints ?? [];
      const from = game.chain !== -1 ? game.chain : selected;
      const targets = hints.filter((m) => m.from === from);
      fill(
        boardEl,
        grid(8, 8, (i) => {
          const sq = order[i];
          const piece = game.board[sq];
          const r = Math.floor(sq / 8);
          const c = sq % 8;
          const target = targets.some((m) => m.to === sq);
          return h(
            "button",
            {
              type: "button",
              class: `sq ${(r + c) % 2 ? "dark" : "light"} ${game.last.includes(sq) ? "last" : ""} ${sq === from ? "sel" : ""} ${target ? "target" : ""} ${hints.some((m) => m.from === sq) ? "movable" : ""}`,
              onClick: () => {
                if (target) {
                  move({ from, to: sq });
                  selected = -1;
                  return;
                }
                selected = hints.some((m) => m.from === sq) ? sq : -1;
                render();
              },
            },
            piece ? h("span", { class: `disc ${piece.toLowerCase() === "w" ? "s0" : "s1"} ${piece === piece.toUpperCase() ? "king" : ""}` }) : null,
          );
        }, "checkers-board"),
      );
      fill(sideEl);
    },
    "five-in-a-row"(state) {
      const game = state.game;
      fill(
        boardEl,
        grid(15, 15, (i) =>
          h(
            "button",
            { type: "button", class: `pt ${game.last === i ? "last" : ""}`, disabled: game.cells[i] !== null || state.turn !== state.you, onClick: () => move({ cell: i }) },
            game.cells[i] !== null ? h("span", { class: `stone s${game.cells[i]}` }) : null,
          ),
          "go-board",
        ),
      );
      fill(sideEl);
    },
    "connect-four"(state) {
      const game = state.game;
      fill(
        boardEl,
        grid(7, 6, (i) =>
          h(
            "button",
            { type: "button", class: `hole ${game.last === i ? "last" : ""}`, disabled: state.turn !== state.you, onClick: () => move({ column: i % 7 }) },
            game.cells[i] !== null ? h("span", { class: `disc s${game.cells[i]} drop` }) : null,
          ),
          "c4-board",
        ),
      );
      fill(sideEl);
    },
    reversi(state) {
      const game = state.game;
      const count = (s) => game.cells.filter((c) => c === s).length;
      fill(
        boardEl,
        grid(8, 8, (i) =>
          h(
            "button",
            { type: "button", class: `sq green ${game.last === i ? "last" : ""} ${game.hints.includes(i) ? "hint" : ""}`, disabled: !game.hints.includes(i), onClick: () => move({ cell: i }) },
            game.cells[i] !== null ? h("span", { class: `disc rev s${game.cells[i]}` }) : null,
          ),
          "reversi-board",
        ),
      );
      fill(sideEl, h("div", { class: "score-pair" }, chip(0), h("strong", {}, count(0)), h("span", { class: "faint" }, "—"), h("strong", {}, count(1)), chip(1)), game.passed ? h("p", { class: "faint" }, t("pass", { name: room.person(state.seats[1 - game.turn]).name })) : null);
    },
    battleship: (state) => battleship(state),
  };

  const FLEET = [5, 4, 3, 3, 2];
  let fleet = null;
  let holding = null;
  let horizontal = true;
  let hover = -1;
  const cellsOf = (ship) => Array.from({ length: ship.len }, (_, i) => (ship.dir === "h" ? ship.y * 10 + ship.x + i : (ship.y + i) * 10 + ship.x));
  const fits = (ships, ship) => {
    if ((ship.dir === "h" ? ship.x : ship.y) + ship.len > 10) return false;
    const used = new Set(ships.flatMap(cellsOf));
    return cellsOf(ship).every((c) => !used.has(c));
  };
  const randomFleet = () => {
    for (;;) {
      const ships = [];
      for (const len of FLEET) {
        let placed = false;
        for (let tries = 0; tries < 200 && !placed; tries++) {
          const ship = { len, dir: Math.random() < 0.5 ? "h" : "v", x: Math.floor(Math.random() * 10), y: Math.floor(Math.random() * 10) };
          if (fits(ships, ship)) {
            ships.push(ship);
            placed = true;
          }
        }
        if (!placed) break;
      }
      if (ships.length === FLEET.length) return ships;
    }
  };
  addEventListener("keydown", (event) => {
    if (event.key.toLowerCase() === "r" && holding !== null) {
      horizontal = !horizontal;
      render();
    }
  });

  const battleship = (state) => {
    const game = state.game;
    const me = state.you;
    const placing = state.phase === "play" && me !== -1 && !game.boards[me].placed;
    if (placing) {
      fleet ??= randomFleet();
      const pending = holding !== null ? { len: FLEET[holding], dir: horizontal ? "h" : "v", x: hover % 10, y: Math.floor(hover / 10) } : null;
      const others = fleet.filter((_, i) => i !== holding && fleet[i]);
      const preview = pending && hover >= 0 ? cellsOf(pending) : [];
      const valid = pending && hover >= 0 && fits(others, pending);
      const occupied = new Map();
      fleet.forEach((ship, i) => ship && i !== holding && cellsOf(ship).forEach((c) => occupied.set(c, i)));
      const board = grid(10, 10, (i) =>
        h("button", {
          type: "button",
          class: `water ${occupied.has(i) ? "ship" : ""} ${preview.includes(i) ? (valid ? "preview" : "bad") : ""}`,
          onMouseenter: () => {
            if (hover === i) return;
            hover = i;
            if (holding !== null) render();
          },
          onContextmenu: (event) => {
            event.preventDefault();
            horizontal = !horizontal;
            render();
          },
          onClick: () => {
            if (holding !== null) {
              const ship = { len: FLEET[holding], dir: horizontal ? "h" : "v", x: i % 10, y: Math.floor(i / 10) };
              if (!fits(others, ship)) return;
              fleet[holding] = ship;
              holding = null;
            } else if (occupied.has(i)) {
              holding = occupied.get(i);
              horizontal = fleet[holding].dir === "h";
              fleet[holding] = null;
            }
            render();
          },
        }),
        "sea",
      );
      fill(
        boardEl,
        h("div", { class: "col fleet-setup" }, h("p", { class: "faint" }, t("placeHelp")), board),
      );
      fill(
        sideEl,
        h("button", { type: "button", class: "btn", onClick: () => ((fleet = randomFleet()), (holding = null), render()) }, t("randomize")),
        h("button", { type: "button", class: "btn", onClick: () => ((horizontal = !horizontal), render()) }, t("rotate")),
        h("button", { type: "button", class: "btn primary", disabled: holding !== null || fleet.some((s) => !s), onClick: () => move({ kind: "place", ships: fleet }) }, t("ready")),
      );
      return;
    }
    const sea = (owner, clickable) => {
      const b = game.boards[owner];
      const ships = new Set(b.ships.flatMap(cellsOf));
      return grid(10, 10, (i) =>
        h(
          "button",
          {
            type: "button",
            class: `water ${ships.has(i) ? "ship" : ""} ${b.hits.includes(i) ? "hit" : ""} ${b.misses.includes(i) ? "miss" : ""} ${game.last === i && owner !== game.turn ? "last" : ""}`,
            disabled: !clickable || b.hits.includes(i) || b.misses.includes(i),
            onClick: () => move({ cell: i }),
          },
          b.hits.includes(i) ? "✹" : b.misses.includes(i) ? "•" : null,
        ),
        "sea",
      );
    };
    const mine = me === -1 ? 0 : me;
    const enemy = 1 - mine;
    const waiting = state.phase === "play" && me !== -1 && game.boards[me].placed && !game.boards[enemy].placed;
    fill(
      boardEl,
      h(
        "div",
        { class: "seas" },
        h("div", { class: "col" }, h("strong", {}, me === -1 ? room.person(state.seats[0]).name : t("yourFleet")), sea(mine, false), h("span", { class: "faint" }, t("shipsLeft", { n: game.boards[mine].remaining }))),
        h(
          "div",
          { class: "col" },
          h("strong", {}, me === -1 ? room.person(state.seats[1]).name : t("enemyFleet")),
          sea(enemy, state.phase === "play" && state.turn === me && me !== -1),
          h("span", { class: "faint" }, waiting ? t("waitingFleet") : t("shipsLeft", { n: game.boards[enemy].remaining })),
        ),
      ),
    );
    fill(sideEl);
  };

  let lastTurn = null;
  const render = () => {
    const state = room.state;
    if (!state) return;
    renderSeats(state);
    renderStatus(state);
    renderActions(state);
    renderers[key]?.(state);
    if (state.phase === "play" && state.turn === state.you && lastTurn !== state.you) room.beep("turn");
    lastTurn = state.turn;
  };

  room.on("state", (state) => {
    if (state.phase !== "play") {
      selected = -1;
      promoting = null;
      if (key === "battleship") fleet = null;
    }
    render();
  });
  room.on("outcome", (outcome) => {
    const state = room.state;
    if (outcome.winner !== null && state?.seats[outcome.winner] === room.me) {
      Room.confetti();
      room.beep("win");
    }
  });
})();
