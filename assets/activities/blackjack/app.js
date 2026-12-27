(() => {
  const { h, fill } = Room;
  const room = Room.start({
    name: "Blackjack",
    title: "title",
    strings: {
      en: {
        title: "Blackjack",
        dealer: "Dealer",
        sit: "Sit",
        standUp: "Leave table",
        bet: "Bet",
        clearBet: "Clear",
        deal: "Ready",
        ready: "Ready ✓",
        hit: "Hit",
        stand: "Stand",
        double: "Double",
        split: "Split",
        rebuy: "Get 1000 chips",
        chips: "{n} chips",
        placeBets: "Place your bets",
        startsIn: "Dealing in {n}s",
        dealerPlays: "Dealer plays",
        nextRound: "Next round in {n}s",
        result_win: "Win",
        result_lose: "Lose",
        result_push: "Push",
        result_blackjack: "Blackjack!",
        result_bust: "Bust",
        watching: "Take a free seat to play.",
        seat_taken: "That seat is taken.",
        place_bet: "Place a bet first.",
        cant_double: "You can only double on your first two cards.",
        cant_split: "You can only split a matching pair.",
        finish_hand: "Finish your hand first.",
      },
      hu: {
        title: "Blackjack",
        dealer: "Osztó",
        sit: "Leülök",
        standUp: "Felállok",
        bet: "Tét",
        clearBet: "Törlés",
        deal: "Kész",
        ready: "Kész ✓",
        hit: "Lapot kérek",
        stand: "Megállok",
        double: "Duplázás",
        split: "Felezés",
        rebuy: "1000 zseton",
        chips: "{n} zseton",
        placeBets: "Tegyétek meg a téteket",
        startsIn: "Osztás {n} mp múlva",
        dealerPlays: "Az osztó játszik",
        nextRound: "Következő kör {n} mp múlva",
        result_win: "Nyert",
        result_lose: "Vesztett",
        result_push: "Döntetlen",
        result_blackjack: "Blackjack!",
        result_bust: "Besokallt",
        watching: "Ülj le egy szabad helyre a játékhoz.",
        seat_taken: "Ez a hely foglalt.",
        place_bet: "Előbb tegyél tétet.",
        cant_double: "Csak az első két lapnál duplázhatsz.",
        cant_split: "Csak egyforma párt feleshetsz.",
        finish_hand: "Előbb fejezd be a leosztást.",
      },
    },
  });
  const { t } = room;
  const app = document.getElementById("app");
  const SUIT = { s: "♠", h: "♥", d: "♦", c: "♣" };
  const value = (cards) => {
    let total = 0;
    let aces = 0;
    for (const c of cards) {
      if (!c) continue;
      if (c.r === "A") {
        aces++;
        total += 11;
      } else total += ["J", "Q", "K"].includes(c.r) ? 10 : Number(c.r);
    }
    while (total > 21 && aces) {
      total -= 10;
      aces--;
    }
    return total;
  };
  const card = (c, i = 0) =>
    c
      ? h("div", { class: `pcard ${c.s === "h" || c.s === "d" ? "red" : ""}`, style: { "--i": i } }, h("span", { class: "rank" }, c.r), h("span", { class: "suit" }, SUIT[c.s]))
      : h("div", { class: "pcard back", style: { "--i": i } });

  const chipButton = (n, seat) =>
    h("button", { type: "button", class: `chip v${n}`, disabled: seat.ready || seat.bet + n > seat.chips, onClick: () => room.send("bet", { amount: seat.bet + n }) }, n);

  const render = () => {
    const state = room.state;
    if (!state) return;
    const mine = state.seats.findIndex((s) => s?.user === room.me);
    const seat = mine === -1 ? null : state.seats[mine];
    const left = room.remaining(state.deadline);
    const phaseText =
      state.phase === "betting"
        ? state.deadline
          ? t("startsIn", { n: left })
          : t("placeBets")
        : state.phase === "dealer"
          ? t("dealerPlays")
          : state.phase === "settled"
            ? t("nextRound", { n: left })
            : state.turn >= 0 && state.seats[state.turn]
              ? state.seats[state.turn].user === room.me
                ? t("yourTurn")
                : t("turnOf", { name: room.person(state.seats[state.turn].user).name })
              : "";
    const dealer = h(
      "div",
      { class: "dealer" },
      h("strong", {}, t("dealer")),
      h("div", { class: "cards" }, state.dealer.map(card)),
      state.dealer.length ? h("span", { class: "value" }, state.dealerValue) : null,
    );
    const seats = h(
      "div",
      { class: "seats" },
      state.seats.map((s, i) => {
        if (!s)
          return h(
            "div",
            { class: "bj-seat empty" },
            mine === -1 ? h("button", { type: "button", class: "btn small", onClick: () => room.send("sit", { seat: i }) }, t("sit")) : h("span", { class: "faint" }, "—"),
          );
        return h(
          "div",
          { class: `bj-seat ${state.turn === i && state.phase === "playing" ? "active" : ""} ${s.user === room.me ? "mine" : ""}` },
          h(
            "div",
            { class: "hands" },
            s.hands.map((hand, hi) =>
              h(
                "div",
                { class: `hand ${state.turn === i && s.active === hi && state.phase === "playing" ? "current" : ""}` },
                h("div", { class: "cards" }, hand.cards.map(card)),
                h("div", { class: "row hand-meta" }, h("span", { class: "value" }, value(hand.cards)), h("span", { class: "bet-tag" }, hand.bet), hand.result ? h("span", { class: `tag res-${hand.result}` }, t(`result_${hand.result}`)) : null),
              ),
            ),
          ),
          s.hands.length === 0 && s.bet ? h("div", { class: `bet-stack ${s.ready ? "ready" : ""}` }, s.bet) : null,
          h("div", { class: "row who" }, room.avatar(s.user, 24), h("span", { class: "name" }, room.person(s.user).name)),
          h("span", { class: "faint" }, t("chips", { n: s.chips })),
        );
      }),
    );
    const controls = h("div", { class: "row controls wrap" });
    if (!seat) fill(controls, h("span", { class: "faint" }, t("watching")));
    else if (state.phase === "betting") {
      fill(
        controls,
        seat.chips < 10 ? h("button", { type: "button", class: "btn primary", onClick: () => room.send("rebuy") }, t("rebuy")) : null,
        [10, 25, 100, 500].map((n) => chipButton(n, seat)),
        h("span", { class: "bet-total" }, `${t("bet")}: ${seat.bet}`),
        h("button", { type: "button", class: "btn small ghost", disabled: seat.ready, onClick: () => room.send("bet", { amount: 0 }) }, t("clearBet")),
        h("button", { type: "button", class: "btn primary", disabled: seat.ready || !seat.bet, onClick: () => room.send("ready") }, seat.ready ? t("ready") : t("deal")),
        h("button", { type: "button", class: "btn small ghost", onClick: () => room.send("stand_up") }, t("standUp")),
      );
    } else if (state.phase === "playing" && state.turn === mine) {
      const hand = seat.hands[seat.active];
      const pair = hand.cards.length === 2 && Math.min(10, value([hand.cards[0]])) === Math.min(10, value([hand.cards[1]]));
      fill(
        controls,
        h("button", { type: "button", class: "btn primary big", onClick: () => room.send("hit") }, t("hit")),
        h("button", { type: "button", class: "btn big", onClick: () => room.send("stand") }, t("stand")),
        hand.cards.length === 2 && seat.chips >= hand.bet ? h("button", { type: "button", class: "btn big", onClick: () => room.send("double") }, t("double")) : null,
        pair && seat.hands.length < 4 && seat.chips >= hand.bet ? h("button", { type: "button", class: "btn big", onClick: () => room.send("split") }, t("split")) : null,
        h("span", { class: "timer", "data-deadline": "" }, left),
      );
    } else fill(controls);
    fill(app, h("div", { class: "felt" }, dealer, h("div", { class: "phase" }, phaseText), seats), controls);
  };

  let wasMyTurn = false;
  room.on("state", (state) => {
    render();
    const mine = state.seats.findIndex((s) => s?.user === room.me);
    const myTurn = state.phase === "playing" && state.turn === mine && mine !== -1;
    if (myTurn && !wasMyTurn) room.beep("turn");
    wasMyTurn = myTurn;
    if (state.phase === "settled" && mine !== -1 && state.seats[mine]?.hands.some((hd) => hd.result === "blackjack")) room.beep("win");
  });
  setInterval(() => {
    const state = room.state;
    if (!state?.deadline) return;
    const left = room.remaining(state.deadline);
    const el = document.querySelector(".phase");
    if (el && state.phase === "settled") el.textContent = t("nextRound", { n: left });
    if (el && state.phase === "betting") el.textContent = t("startsIn", { n: left });
    for (const timer of document.querySelectorAll("[data-deadline]")) timer.textContent = left;
  }, 500);
})();
