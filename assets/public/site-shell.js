(() => {
  "use strict";

  // The public header is intentionally static and has no mobile drawer.

  // Keep the public-site header consistent with the homepage: logged-out visitors
  // see Log in + Download; a verified session gets only the Open App action.
  const authGroups = [...document.querySelectorAll("[data-site-auth-actions]")];
  const readToken = () => {
    try {
      const raw = localStorage.getItem("token");
      if (!raw) return null;
      try {
        const parsed = JSON.parse(raw);
        const value = typeof parsed === "string" ? parsed : parsed && typeof parsed.token === "string" ? parsed.token : null;
        if (value && value.length > 10) return value;
      } catch {}
      return raw.length > 10 ? raw : null;
    } catch {
      return null;
    }
  };
  const renderAuth = (loggedIn) => {
    for (const group of authGroups) {
      const account = group.querySelector("[data-auth-link]");
      if (!account) continue;
      account.href = loggedIn ? "/app" : "/login";
      account.textContent = loggedIn ? "Open App" : "Log in";
      account.setAttribute("aria-label", loggedIn ? "Open Dawgcord app" : "Log in to Dawgcord");
      account.classList.toggle("button-primary", loggedIn);
      account.classList.toggle("button-secondary", !loggedIn);
      group.dataset.authenticated = loggedIn ? "true" : "false";
    }
    document.body.classList.toggle("is-authenticated", loggedIn);
  };
  renderAuth(false);
  const authToken = readToken();
  if (authToken && authGroups.length) {
    fetch("/api/v9/users/@me", {
      method: "GET",
      cache: "no-store",
      credentials: "same-origin",
      headers: { authorization: authToken, Accept: "application/json" },
    })
      .then((response) => {
        if (!response.ok) throw new Error("Session expired");
        return response.json();
      })
      .then((user) => renderAuth(Boolean(user && user.id)))
      .catch(() => renderAuth(false));
  }

  const year = document.getElementById("year") || document.getElementById("docs-year");
  if (year && !year.textContent.trim()) year.textContent = String(new Date().getFullYear());

  const tiles = [...document.querySelectorAll("[data-status-tile]")];
  const statusText = {
    none: "All systems operational",
    minor: "Some services are degraded",
    major: "Major service disruption",
    critical: "Critical service disruption",
    maintenance: "Scheduled maintenance",
    unknown: "Status currently unavailable",
  };
  const renderStatus = (indicator) => {
    const state = Object.hasOwn(statusText, indicator) ? indicator : "unknown";
    for (const tile of tiles) {
      // Keep the in-site status link visible even when live data is unavailable.
      tile.hidden = false;
      tile.removeAttribute("hidden");
      tile.dataset.status = state;
      const label = tile.querySelector("[data-status-text]");
      if (label) label.textContent = statusText[state];
      tile.setAttribute("aria-label", `Service status: ${statusText[state]}`);
    }
  };

  // The homepage has its own localized status handler. All other public pages
  // use this shared request and the exact same footer state rendering.
  if (tiles.length && !document.body.classList.contains("page-home")) {
    // The same-origin public endpoint is backed by Checkmate and works on every
    // Dawgcord public page without depending on cross-origin browser access.
    const statusApiUrl = "/api/v9/status/summary.json";
    fetch(statusApiUrl, {
      method: "GET",
      cache: "no-store",
      credentials: "same-origin",
      headers: { Accept: "application/json" },
    })
      .then((response) => {
        if (!response.ok) throw new Error(`Status request failed (${response.status})`);
        return response.json();
      })
      .then((summary) => renderStatus(summary?.status?.indicator || "unknown"))
      .catch(() => renderStatus("unknown"));
  }

  // Dawgcord scroll-reveal: reveal sections and cards as they enter the viewport.
  // The class is enabled only when IntersectionObserver is available and motion is allowed,
  // so content remains visible when JavaScript is disabled or reduced motion is requested.
  const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  if (!reduceMotion && "IntersectionObserver" in window) {
    const revealObserver = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add("is-revealed");
        revealObserver.unobserve(entry.target);
      }
    }, { threshold: 0.12, rootMargin: "0px 0px -36px 0px" });

    const revealSelector = [
      "[data-reveal]",
      "main > section",
      "main h1, main h2, main h3",
      "main .section-subtitle, main .section-lead",
      "main section > article",
      "main .feature-grid > *",
      "main .feature-cards > *",
      "main .feature-list > *",
      "main .step-grid > *",
      "main .faq-list > *",
      "main .cards > *",
      ".page-hero",
      ".feed-top",
      ".post-grid > *",
      ".status-shell > section",
      ".service-list > .service",
      ".site-footer .footer-card",
    ].join(",");

    const observeReveal = (root) => {
      if (!root || root.nodeType !== Node.ELEMENT_NODE) return;
      const candidates = [];
      if (root.matches?.(revealSelector)) candidates.push(root);
      candidates.push(...root.querySelectorAll(revealSelector));
      candidates.forEach((element, index) => {
        if (element.dataset.revealObserved === "true") return;
        element.dataset.revealObserved = "true";
        const siblingIndex = element.parentElement?.classList?.contains("service-list")
          ? [...element.parentElement.children].indexOf(element)
          : index;
        element.style.setProperty("--reveal-delay", `${Math.min(Math.max(siblingIndex, 0), 5) * 65}ms`);
        element.classList.add("reveal-on-scroll");
        revealObserver.observe(element);
      });
    };

    document.documentElement.classList.add("reveal-enabled");
    observeReveal(document.body);
    const revealMutations = new MutationObserver((records) => {
      for (const record of records) {
        for (const node of record.addedNodes) observeReveal(node);
      }
    });
    revealMutations.observe(document.body, { childList: true, subtree: true });
    window.addEventListener("pagehide", () => {
      revealMutations.disconnect();
      revealObserver.disconnect();
    }, { once: true });
  }
})();
