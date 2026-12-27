"use strict";
async function renderSafety(view) {
  const soft = (promise) => promise.catch((error) => (error.status === 499 ? Promise.reject(error) : null));
  const [open, aiOpen, ai, automod, bans] = await Promise.all([
    soft(api("/admin/reports?status=open&limit=6")),
    soft(api("/admin/reports?status=open&source=ai&limit=1")),
    soft(api("/admin/ai-moderation")),
    soft(api("/admin/automod/stats?days=7")),
    state.overview.access.users ? soft(api("/admin/ips/bans?limit=5")) : Promise.resolve(null),
  ]);
  const value = (n) => (n === null || n === undefined ? "—" : fmtNumber(n));
  const tile = (label, n, href, icon, hint = "") => html`
    <a class="card stat is-link" href="${href}" style="text-decoration:none;color:inherit" ${hint ? raw(`title="${escapeHtml(hint)}"`) : ""}>
      <span class="stat-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="${NAV_ICONS[icon] ?? NAV_ICONS.overview}"></path></svg></span>
      <div class="muted">${label}</div>
      <div class="value">${value(n)}</div>
    </a>`;
  const activity = ai?.activity;
  const automodTotal = automod ? automod.rules.reduce((sum, rule) => sum + rule.total, 0) : null;
  const automodReversed = automod ? automod.rules.reduce((sum, rule) => sum + rule.reversed, 0) : null;

  const checks = [];
  const check = (level, title, detail) => checks.push(html`<div class="safety-check"><span class="dot ${level}" aria-hidden="true"></span><div><strong>${title}</strong><div class="muted">${detail}</div></div></div>`);
  if (!ai) check("", "AI moderation status unavailable", "This account can't read the AI moderation status.");
  else if (!ai.enabled) check("bad", "AI moderation is off", "Set AI_MODERATION_ENABLED=true and an API key in the server environment, then restart.");
  else if (!ai.configured || !ai.valid_provider) check("bad", "AI moderation isn't configured", "The provider or API key is missing or unknown.");
  else if (activity && activity.scanned === 0 && activity.queued === 0) check("warn", "No messages scanned yet", `Since ${fmtDate(activity.since)}. Staff are exempt by default; test with a regular account.`);
  else if (activity?.lastError) check("warn", "AI scans are failing", activity.lastError);
  else check("ok", "AI moderation is scanning", `${value(activity?.scanned)} scanned, ${value(activity?.flagged)} flagged since ${fmtDate(activity?.since)}.`);
  if (open) {
    const oldest = open.reports.at(-1);
    if (!open.counts.open) check("ok", "Report queue is clear", "No open reports.");
    else check(open.counts.open > 20 ? "bad" : "warn", `${fmtNumber(open.counts.open)} open report${open.counts.open === 1 ? "" : "s"}`, oldest ? `Newest from ${fmtDate(open.reports[0].created_at)}.` : "");
  }
  if (automod) {
    if (automod.pending_appeals) check("warn", `${fmtNumber(automod.pending_appeals)} appeal${automod.pending_appeals === 1 ? "" : "s"} waiting`, "People are waiting for a decision on an automod restriction.");
    const rate = automodTotal ? automodReversed / automodTotal : 0;
    if (automodTotal >= 10 && rate > 0.2) check("warn", "Automod is reversing often", `${Math.round(rate * 100)}% of actions this week were reversed. Review the rules.`);
  }

  mount(
    view,
    html`
      <div class="page-head">
        <div>
          <h1>Safety overview</h1>
          <p class="muted">Everything that needs a moderator, in one place: open reports, AI flags, automod appeals and IP bans.</p>
        </div>
        <button class="btn" type="button" id="safety-refresh">Refresh</button>
      </div>
      <div class="safety-grid">
        ${tile("Open reports", open?.counts.open, "#/reports", "reports")}
        ${tile("Open AI flags", aiOpen?.total, "#/reports", "ai-moderation", "Open reports created by AI moderation")}
        ${tile("Pending appeals", automod?.pending_appeals, "#/automod", "automod")}
        ${tile("Automod actions (7 days)", automodTotal, "#/automod", "automod")}
        ${tile("Messages scanned", activity?.scanned, "#/ai-moderation", "ai-moderation", activity ? `Since ${fmtDate(activity.since)}` : "")}
        ${state.overview.access.users ? tile("Active IP bans", bans?.total, "#/users/ips", "ips") : ""}
      </div>
      <div class="safety-columns">
        <section class="card stack">
          <div class="row" style="justify-content:space-between"><h2 style="margin:0">Newest open reports</h2><a class="btn small ghost" href="#/reports">Open queue</a></div>
          ${
            open?.reports.length
              ? html`<ul class="safety-list">${open.reports.map(
                  (r) => html`<li>
                    <span class="badge ${r.reporter ? "" : "warn"}">${r.reporter ? "User" : "AI"}</span>
                    <span><strong>${REPORT_TYPES[r.type] ?? r.type}</strong> · <span class="muted">${r.reason || "No reason picked"}</span></span>
                    <span class="muted">${fmtDate(r.created_at)}</span>
                  </li>`,
                )}</ul>`
              : html`<p class="muted">${open ? "Nothing waiting. Nice." : "Couldn't load reports."}</p>`
          }
        </section>
        <section class="card stack">
          <h2 style="margin:0">Health checks</h2>
          ${checks}
        </section>
      </div>
      ${
        bans?.bans?.length
          ? html`<section class="card stack" style="margin-top:16px">
              <div class="row" style="justify-content:space-between"><h2 style="margin:0">Latest IP bans</h2><a class="btn small ghost" href="#/users/ips">Manage</a></div>
              <ul class="safety-list">${bans.bans.map(
                (ban) => html`<li><code>${ban.ip}</code><span class="muted">${ban.reason || "No reason"}</span><span class="muted">${fmtDate(ban.created_at)}</span></li>`,
              )}</ul>
            </section>`
          : ""
      }
    `,
  );
  $("#safety-refresh", view).onclick = () => renderSafety(view);
}
TABS.safety = renderSafety;
