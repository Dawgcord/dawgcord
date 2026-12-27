(() => {
  "use strict";
  // Footer wordmark: every letter hops when the pointer passes over it (or on tap).
  const TILTS = [-2.5, 1.8, -1.2, 2.4, -2, 1.4, -1.8, 2.2, -1.4, 1.6];
  const setup = () => {
    document.querySelectorAll(".footer-wordmark:not([data-letters])").forEach((el) => {
      const text = (el.textContent || "").trim();
      if (!text) return;
      el.dataset.letters = "1";
      el.setAttribute("aria-hidden", "true");
      el.textContent = "";
      const letters = Array.from(text).map((ch, i) => {
        const s = document.createElement("span");
        s.className = "fw-l";
        s.textContent = ch;
        s.style.setProperty("--t", TILTS[i % TILTS.length] + "deg");
        s.style.setProperty("--y", (i % 2 ? 0.012 : -0.012) + "em");
        el.append(s);
        return s;
      });
      const hop = (i) => {
        const s = letters[i];
        if (!s || s.classList.contains("is-hop")) return;
        s.classList.add("is-hop");
        s.addEventListener("animationend", () => s.classList.remove("is-hop"), { once: true });
      };
      letters.forEach((s, i) => {
        s.addEventListener("pointerenter", () => {
          hop(i);
          // neighbours give a small nudge so the word feels springy
          [i - 1, i + 1].forEach((n) => {
            const nb = letters[n];
            if (!nb || nb.classList.contains("is-hop")) return;
            nb.classList.add("is-nudge");
            nb.addEventListener("animationend", () => nb.classList.remove("is-nudge"), { once: true });
          });
        });
      });
    });
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", setup);
  else setup();
})();
