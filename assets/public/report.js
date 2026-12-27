(() => {
  "use strict";
  const form = document.getElementById("report-form");
  const done = document.getElementById("report-done");
  const error = document.getElementById("report-error");
  if (!form) return;

  // The confirmation panel must never appear on a fresh page load.
  if (done) done.hidden = true;
  form.hidden = false;

  const params = new URLSearchParams(location.search);
  const prefill = (id, key) => {
    const value = params.get(key);
    if (value) document.getElementById(id).value = value.slice(0, 300);
  };
  prefill("target", "user");
  prefill("link", "link");
  const reason = params.get("reason");
  if (reason) {
    const radio = form.querySelector(`input[name="reason"][value="${CSS.escape(reason)}"]`);
    if (radio) radio.checked = true;
  }

  const token = () => {
    try {
      const raw = localStorage.getItem("token");
      if (!raw) return null;
      const value = JSON.parse(raw);
      return typeof value === "string" && value ? value : null;
    } catch {
      return null;
    }
  };

  const fail = (message) => {
    error.textContent = message;
    error.hidden = false;
    error.scrollIntoView({ block: "nearest", behavior: "smooth" });
  };

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    error.hidden = true;
    const data = new FormData(form);
    const target = String(data.get("target") || "").trim();
    const picked = data.get("reason");
    const details = String(data.get("details") || "").trim();
    if (!target) return fail("Tell us which user this is about.");
    if (!picked) return fail("Pick what is wrong.");
    if (picked === "other" && !details) return fail("Tell us a little about what is wrong.");

    const button = form.querySelector(".report-send");
    button.disabled = true;
    try {
      const auth = token();
      const response = await fetch("/api/v9/site-reports", {
        method: "POST",
        cache: "no-store",
        headers: { "Content-Type": "application/json", ...(auth ? { Authorization: auth } : {}) },
        body: JSON.stringify({
          target,
          reason: picked,
          details,
          link: String(data.get("link") || "").trim(),
          contact: String(data.get("contact") || "").trim(),
          website: String(data.get("website") || ""),
        }),
      });
      if (!response.ok) {
        const body = await response.json().catch(() => null);
        throw new Error(response.status === 429 ? "You have sent a few reports already. Please try again later." : body?.message || "Something went wrong. Please try again.");
      }
      form.hidden = true;
      done.hidden = false;
      done.setAttribute("tabindex", "-1");
      done.scrollIntoView({ block: "nearest", behavior: "smooth" });
    } catch (err) {
      fail(err.message || "Something went wrong. Please try again.");
    } finally {
      button.disabled = false;
    }
  });

  document.getElementById("report-again").addEventListener("click", () => {
    form.reset();
    if (error) error.hidden = true;
    done.hidden = true;
    form.hidden = false;
    document.getElementById("target").focus();
  });
})();
