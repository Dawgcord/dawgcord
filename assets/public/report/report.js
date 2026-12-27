(() => {
  "use strict";

  const form = document.getElementById("user-report-form");
  const userInput = document.getElementById("reported-user-id");
  const reasonSelect = document.getElementById("report-reason");
  const detailsInput = document.getElementById("report-details");
  const detailsCount = document.getElementById("details-count");
  const submitButton = document.getElementById("submit-report");
  const feedback = document.getElementById("report-feedback");
  const signIn = document.getElementById("report-signin");

  if (!form || !userInput || !reasonSelect || !submitButton || !feedback) return;

  let menu = null;
  let menuLoading = false;

  const getToken = () => {
    try {
      const value = localStorage.getItem("token");
      if (!value) return null;
      try {
        const parsed = JSON.parse(value);
        const token = typeof parsed === "string" ? parsed : parsed && typeof parsed.token === "string" ? parsed.token : null;
        return token && token.length > 10 ? token : null;
      } catch {
        return value.length > 10 ? value : null;
      }
    } catch {
      return null;
    }
  };

  const setFeedback = (message, state = "") => {
    feedback.textContent = message;
    if (state) feedback.dataset.state = state;
    else feedback.removeAttribute("data-state");
  };

  const errorMessage = (payload, fallback) => {
    const walk = (node) => {
      if (!node || typeof node !== "object") return null;
      if (Array.isArray(node._errors) && node._errors[0]?.message) return node._errors[0].message;
      for (const value of Object.values(node)) {
        const found = walk(value);
        if (found) return found;
      }
      return null;
    };
    return walk(payload?.errors) || payload?.message || fallback;
  };

  const fetchJson = async (path, options = {}) => {
    const response = await fetch(`/api/v9${path}`, {
      ...options,
      headers: {
        Accept: "application/json",
        ...(options.body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(getToken() ? { Authorization: getToken() } : {}),
        ...options.headers,
      },
    });
    const text = await response.text();
    let payload = null;
    try { payload = text ? JSON.parse(text) : null; } catch { payload = { message: text }; }
    if (!response.ok) throw Object.assign(new Error(errorMessage(payload, `Request failed (${response.status}).`)), { status: response.status });
    return payload;
  };

  const loadMenu = async () => {
    if (menuLoading || !getToken()) return;
    menuLoading = true;
    reasonSelect.disabled = true;
    reasonSelect.replaceChildren(new Option("Loading report reasons…", ""));
    try {
      menu = await fetchJson("/reporting/menu/user");
      const root = menu?.nodes?.[menu.root_node_id];
      const options = Array.isArray(root?.children) ? root.children : [];
      if (!options.length) throw new Error("No report reasons are currently available.");
      reasonSelect.replaceChildren(new Option("Choose a reason", ""));
      for (const [label, id] of options) reasonSelect.add(new Option(String(label), String(id)));
      reasonSelect.disabled = false;
      submitButton.disabled = !getToken();
    } catch (error) {
      reasonSelect.replaceChildren(new Option("Report reasons unavailable", ""));
      setFeedback(error.message || "The report form could not be loaded. Please try again later.", "error");
      if (error.status === 401) signIn.hidden = false;
    } finally {
      menuLoading = false;
    }
  };

  const syncAuthentication = () => {
    const authenticated = Boolean(getToken());
    signIn.hidden = authenticated;
    submitButton.disabled = !authenticated || !menu;
    if (authenticated && feedback.textContent.startsWith("Sign in to send a report.")) setFeedback("");
    if (authenticated && !menu && !menuLoading) void loadMenu();
  };

  const params = new URLSearchParams(location.search);
  const suggestedUser = params.get("user_id") || params.get("user") || "";
  if (/^\d{1,20}$/.test(suggestedUser)) userInput.value = suggestedUser;

  if (!getToken()) {
    signIn.hidden = false;
    reasonSelect.replaceChildren(new Option("Sign in to load report reasons", ""));
    setFeedback("Sign in to send a report. Open the sign-in link in a new tab to keep this form and your details here.");
  }

  window.addEventListener("focus", syncAuthentication);
  window.addEventListener("storage", (event) => {
    if (event.key === "token") syncAuthentication();
  });

  detailsInput?.addEventListener("input", () => {
    if (detailsCount) detailsCount.textContent = `${detailsInput.value.length} / 4000`;
  });

  userInput.addEventListener("input", () => {
    userInput.value = userInput.value.replace(/\D/g, "").slice(0, 20);
    userInput.removeAttribute("aria-invalid");
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    setFeedback("");

    const token = getToken();
    if (!token) {
      signIn.hidden = false;
      setFeedback("Please sign in before sending a report.", "error");
      return;
    }

    const userId = userInput.value.trim();
    if (!/^\d{1,20}$/.test(userId)) {
      userInput.setAttribute("aria-invalid", "true");
      userInput.focus();
      setFeedback("Enter the numeric user ID of the person you're reporting.", "error");
      return;
    }

    const reasonId = Number(reasonSelect.value);
    const rootId = Number(menu?.root_node_id);
    if (!Number.isSafeInteger(reasonId) || !Number.isSafeInteger(rootId)) {
      setFeedback("Choose a report reason before sending.", "error");
      reasonSelect.focus();
      return;
    }

    submitButton.disabled = true;
    submitButton.textContent = "Sending…";
    try {
      const result = await fetchJson("/reporting/user", {
        method: "POST",
        body: JSON.stringify({
          version: menu.version,
          variant: menu.variant,
          name: "user",
          language: document.documentElement.lang || "en",
          breadcrumbs: [rootId, reasonId],
          reported_user_id: userId,
          elements: {
            details: detailsInput?.value.trim() || "",
            submitted_from: "Dawgcord website report form",
          },
        }),
      });
      form.reset();
      if (detailsCount) detailsCount.textContent = "0 / 4000";
      setFeedback(`Your report was sent to the moderation team. Reference: ${result.report_id || result.id}.`, "success");
      signIn.hidden = true;
    } catch (error) {
      if (error.status === 401) {
        signIn.hidden = false;
        setFeedback("Your session has expired. Sign in again, then submit your report.", "error");
      } else {
        setFeedback(error.message || "The report could not be sent. Please try again.", "error");
      }
    } finally {
      submitButton.disabled = !getToken() || !menu;
      submitButton.textContent = "Send report";
    }
  });

  if (getToken()) void loadMenu();
})();
