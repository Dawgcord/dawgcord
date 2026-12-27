"use strict";
// App errors: crashes, errors and warnings the Dawgcord apps send to /api/app-errors, kept as text files in the
// server's apperrors/<platform>/ folder.
async function renderAppErrors(view) {
  const platforms = ["android", "ios", "desktop", "web"];
  const names = { android: "Android", ios: "iOS", desktop: "Desktop", web: "Web" };
  const levelBadge = (level) =>
    html`<span class="badge ${level === "crash" ? "danger" : level === "error" ? "warn" : ""}">${level}</span>`;
  mount(
    view,
    html`<div class="page-head">
        <div>
          <h1>App errors</h1>
          <p class="muted">Crashes, browser console errors, unhandled promise rejections, voice/WebRTC diagnostics and warnings reported by Dawgcord clients. Reports are also kept as text files in the server's <code>apperrors/&lt;platform&gt;/</code> folder.</p>
        </div>
        <button class="btn" id="ae-refresh" type="button">Refresh</button>
      </div>
      <div class="card">
        <div class="row">
          <label>Platform <select id="ae-platform"><option value="">All</option>${platforms.map((p) => html`<option value="${p}">${names[p]}</option>`)}</select></label>
          <label>Level <select id="ae-level"><option value="">All</option><option value="crash">Crashes</option><option value="error">Errors</option><option value="warning">Warnings</option></select></label>
          <span class="muted" id="ae-counts"></span>
        </div>
      </div>
      <div class="card" id="ae-list"><div class="spinner">Loading…</div></div>`,
  );
  const list = $("#ae-list", view);
  let before = "";
  async function load(more = false) {
    if (!more) {
      before = "";
      mount(list, html`<p class="muted">Loading reports…</p>`);
    }
    const query = new URLSearchParams({ limit: "100" });
    if ($("#ae-platform", view).value) query.set("platform", $("#ae-platform", view).value);
    if ($("#ae-level", view).value) query.set("level", $("#ae-level", view).value);
    if (before) query.set("before", before);
    try {
      const data = await api(`/admin/app-errors?${query}`);
      $("#ae-counts", view).textContent = `${fmtNumber(data.total)} report${data.total === 1 ? "" : "s"}`;
      const rows = data.errors.map(
        (e) => html`<article class="appeal-record" data-id="${e.id}" data-platform="${e.platform}">
          <div class="row" style="gap:8px">
            ${levelBadge(e.level)}<span class="badge">${names[e.platform] || e.platform}</span>
            <strong style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${e.message || "(no message)"}</strong>
            <span class="muted">${fmtDate(e.received_at)}</span>
          </div>
          <p class="muted">${[e.app_version, e.device, e.os, e.user_id ? `user ${e.user_id}` : ""].filter(Boolean).join(" · ")}</p>
          <div class="row"><button class="btn small ghost" data-open type="button">Show report</button><button class="btn small ghost" data-delete type="button">Delete</button></div>
          <pre class="file-list" data-text hidden></pre>
        </article>`,
      );
      if (!more) mount(list, rows.length ? rows : html`<p class="muted">No reports yet. Web browser errors, voice/WebRTC failures and app crashes will appear here when reported.</p>`);
      else {
        $("#ae-more", list)?.remove();
        list.insertAdjacentHTML("beforeend", renderValue(rows));
      }
      if (data.errors.length === 100) {
        before = data.errors[data.errors.length - 1].id;
        list.insertAdjacentHTML("beforeend", renderValue(html`<button class="btn ghost" id="ae-more" type="button">Older reports</button>`));
        $("#ae-more", list).onclick = () => load(true);
      }
    } catch (e) {
      if (e.status !== 499) mount(list, html`<p class="form-error">${e.message || "Couldn't load the reports"}</p>`);
    }
  }
  list.addEventListener("click", async (event) => {
    const article = event.target.closest("article[data-id]");
    if (!article) return;
    const path = `/admin/app-errors/${encodeURIComponent(article.dataset.platform)}/${encodeURIComponent(article.dataset.id)}`;
    if (event.target.closest("[data-open]")) {
      const pre = $("[data-text]", article);
      if (!pre.hidden) return (pre.hidden = true);
      try {
        pre.textContent = (await api(path)).text;
        pre.hidden = false;
      } catch (e) {
        toast(e.message || "Couldn't open the report", "error");
      }
    } else if (event.target.closest("[data-delete]")) {
      if (!(await confirmAction("Delete this report?"))) return;
      const ok = await act(event.target.closest("button"), () => api(path, { method: "DELETE" }), "Report deleted");
      if (ok !== undefined) article.remove();
    }
  });
  $("#ae-platform", view).onchange = () => load();
  $("#ae-level", view).onchange = () => load();
  $("#ae-refresh", view).onclick = () => load();
  await load();
}
TABS["app-errors"] = renderAppErrors;
