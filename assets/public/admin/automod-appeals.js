"use strict";
// Dedicated instance automod/appeals section, intentionally separate from Dawgcord's custom admin.js.
async function renderAutomodAppeals(view) {
  mount(view, html`
    <header class="section-header"><div><h1>Automod & account appeals</h1><p class="muted">Review automatic moderation, investigate false positives, and decide account appeals.</p></div></header>
    <div class="card"><div class="row"><button class="btn primary" id="am-appeals">Appeals</button><button class="btn ghost" id="am-actions">Automod actions</button><button class="btn ghost" id="am-rules">Rule overview</button><button class="btn ghost" id="am-test">Test text</button></div></div>
    <div class="card" id="am-content"><div class="spinner">Loading…</div></div>`);
  const content = $("#am-content", view);
  const safeError = (e) => { if (e.status !== 499) mount(content, html`<p class="form-error">${e.message || "Failed to load"}</p>`); };
  async function appeals() {
    mount(content, html`<h2>Account appeals</h2><div class="row"><label>Status <select id="appeal-status"><option value="pending">Pending</option><option value="accepted">Accepted</option><option value="denied">Denied</option><option value="all">All</option></select></label><button class="btn ghost" id="appeal-reload">Refresh</button></div><div id="appeal-items">Loading…</div>`);
    const refresh = async () => {
      const body = $("#appeal-items", content); mount(body, html`<p class="muted">Loading appeals…</p>`);
      try { const data = await api(`/admin/automod/appeals?${new URLSearchParams({status:$("#appeal-status", content).value,limit:"100"})}`);
        if (!data.appeals.length) return mount(body, html`<p class="muted">No appeals found.</p>`);
        mount(body, data.appeals.map((a) => html`
          <article class="appeal-record">
            <div class="row"><strong>${a.user?.global_name || a.username || a.user_id}</strong><span class="badge">${a.restriction}</span><span class="badge">${a.status}</span><span class="muted">${fmtDate(a.created_at)}</span></div>
            <p class="muted">ID: ${a.user_id} · ${a.still_restricted ? "Still restricted" : "No longer restricted"} · ${a.rule || "Manual moderation"}</p>
            <p><strong>Reason:</strong> ${a.reason}</p><blockquote class="automod-quote">${a.message}</blockquote>
            ${a.status === "pending" ? (state.overview?.access?.moderate ? html`<div class="row"><button class="btn primary" data-appeal-id="${a.id}" data-decision="accept">Accept & lift restriction</button><button class="btn ghost" data-appeal-id="${a.id}" data-decision="deny">Deny</button></div>` : "") : html`<p class="muted">Resolved by ${a.resolved_by?.username || "moderation"} ${fmtDate(a.resolved_at)}</p>`}
          </article>`));
        $$("button[data-appeal-id]",body).forEach(b=>b.addEventListener("click",async()=>{
          if (!(await confirmAction(`Are you sure you want to ${b.dataset.decision} this appeal?`))) return;
          const ok=await act(b,()=>api(`/admin/automod/appeals/${encodeURIComponent(b.dataset.appealId)}`,{method:"POST",body:{decision:b.dataset.decision}}),"Appeal decision saved");
          if(ok!==undefined)await refresh();
        }));
      } catch(e) { safeError(e); }
    };$("#appeal-status",content).onchange=refresh;$("#appeal-reload",content).onclick=refresh;await refresh();
  }
  async function actions(){mount(content,html`<h2>Recent automod actions</h2><p class="muted">Only actions not yet reversed can be marked as false positives.</p><button class="btn ghost" id="automod-reload">Refresh</button><div id="automod-items">Loading…</div>`);
    const refresh=async()=>{try{const data=await api("/admin/automod/actions?limit=50");const target=$("#automod-items",content);
      if(!data.actions.length)return mount(target,html`<p class="muted">No automod actions recorded.</p>`);
      mount(target,data.actions.map(a=>html`<article class="appeal-record"><div class="row"><strong>${a.user?.global_name||a.username||a.user_id||"Unknown"}</strong><span class="badge">${a.rule}</span><span class="badge">${a.action}</span><span class="muted">${fmtDate(a.created_at)}</span></div><p>${a.excerpt||"(no excerpt)"}</p>${a.reversed?html`<p class="muted">Reversed: ${a.reversal||"yes"}</p>`:state.overview?.access?.moderate?html`<button class="btn ghost" data-undo="${a.id}">Mark false positive & reverse</button>`:""}</article>`));
      $$("button[data-undo]",target).forEach(b=>b.onclick=async()=>{if(!(await confirmAction("Reverse this automod action and record a false positive?")))return;const ok=await act(b,()=>api(`/admin/automod/actions/${encodeURIComponent(b.dataset.undo)}/reverse`,{method:"POST",body:{reversal:"false_positive"}}),"Automod action reversed");if(ok!==undefined)await refresh()});
    }catch(e){safeError(e)}};$("#automod-reload",content).onclick=refresh;await refresh();
  }
  async function rules(){try{const [stats,automod]=await Promise.all([api("/admin/automod/stats"),api("/admin/automod")]);
    mount(content,html`<h2>Rule overview</h2><p class="muted">Last ${stats.days} days · ${stats.pending_appeals} pending appeals</p>
      <div class="row"><span class="badge">${automod.counts.day.total} actions in last 24h</span><span class="badge">${automod.pending_accounts} accounts pending approval</span></div>
      <table><thead><tr><th>Rule</th><th>Matches</th><th>Reversed</th></tr></thead><tbody>${stats.rules.map(r=>html`<tr><td>${r.rule}</td><td>${r.total}</td><td>${r.reversed}</td></tr>`)}</tbody></table><p class="muted">For rules and allow lists, use the instance automod settings API.</p>`);
  }catch(e){safeError(e)}}
  async function test(){mount(content,html`<h2>Test a message</h2><p class="muted">This dry run does not remove messages, suspend accounts, or change settings.</p><form id="am-testform"><label>Text to test<textarea name="text" rows="5" required maxlength="3000"></textarea></label><button class="btn primary">Check</button></form><div id="am-testresult"></div>`);
    $("#am-testform",content).onsubmit=async e=>{e.preventDefault();const button=e.submitter;const data=await act(button,()=>api("/admin/automod/test",{method:"POST",body:{text:e.target.elements.text.value}}));if(data!==undefined)mount($("#am-testresult",content),html`<p><strong>Message rule:</strong> ${data.message?.rule||"None"}</p><p><strong>Name rule:</strong> ${data.name?.rule||"None"}</p><p class="muted">${data.excerpt||"No match"}</p>`)};
  }
  $("#am-appeals",view).onclick=appeals;$("#am-actions",view).onclick=actions;$("#am-rules",view).onclick=rules;$("#am-test",view).onclick=test;
  await appeals();
}
