(() => {
  const BASE = document.querySelector('meta[name="docs-base"]')?.content ?? "";
  const $ = (s) => document.querySelector(s);
  const main = $("#main"), sidebar = $("#sidebar"), toc = $("#toc"), layout = $("#layout"), search = $("#search"), menuToggle = $(".menu-toggle");
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const svg = (d, extra = "") => `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}><path d="${d}"/></svg>`;
  const icons = {
    guides: svg("M2.5 3.5c1.8-.6 3.6-.4 5.5.8v9c-1.9-1.2-3.7-1.4-5.5-.8zM13.5 3.5c-1.8-.6-3.6-.4-5.5.8v9c1.9-1.2 3.7-1.4 5.5-.8z"),
    legal: svg("M9.5 1.75H4.25a1.5 1.5 0 0 0-1.5 1.5v9.5a1.5 1.5 0 0 0 1.5 1.5h7.5a1.5 1.5 0 0 0 1.5-1.5v-7.5zM9.5 1.75v4h3.75M5.5 9h5M5.5 11.5h3.5"),
    install: svg("M8 2v8M4.75 6.75 8 10l3.25-3.25M2.75 11.5v1.25a1.25 1.25 0 0 0 1.25 1.25h8a1.25 1.25 0 0 0 1.25-1.25V11.5"),
    download: svg("M8 1.75v7.5M4.75 6.75 8 10l3.25-3.25M2.25 11.5v1.25a1.5 1.5 0 0 0 1.5 1.5h8.5a1.5 1.5 0 0 0 1.5-1.5V11.5"),
    windows: `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3 5.1 10.2 4v7.3H3zm8.2-1.3L21 2.4v8.9h-9.8zM3 12.7h7.2V20L3 18.9zm8.2 0H21v8.9l-9.8-1.4z"/></svg>`,
    linux: `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2c-2.2 0-3.6 1.8-3.6 4.4 0 1.2.3 2 .3 2.6 0 .9-1.7 2.4-2.7 4.4-.9 1.8-1.3 3.4-.7 4.2-.9.4-1.8.9-1.8 1.7 0 1.2 2 1.3 3.4 1.7 1.2.3 1.9 1 3 1 .9 0 1.4-.4 1.6-.9h1.2c.2.5.7.9 1.6.9 1.1 0 1.8-.7 3-1 1.4-.4 3.4-.5 3.4-1.7 0-.8-.9-1.3-1.8-1.7.6-.8.2-2.4-.7-4.2-1-2-2.7-3.5-2.7-4.4 0-.6.3-1.4.3-2.6C15.6 3.8 14.2 2 12 2Zm-1.6 4.4c.5 0 .8.5.8 1.1 0 .3-.1.6-.3.8l-.6-.2c.1-.2.2-.4.2-.6 0-.3-.1-.5-.3-.5s-.3.2-.3.5v.2l-.6-.2v-.1c0-.6.4-1 1.1-1Zm3.2 0c.6 0 1 .4 1 1v.2l-.6.2v-.3c0-.3-.2-.5-.4-.5s-.3.2-.3.5c0 .2.1.4.2.5l-.6.3a1.4 1.4 0 0 1-.3-.8c0-.6.4-1.1 1-1.1ZM12 9.2c.9 0 2 .6 2 1s-1.1 1.2-2 1.2-2-.8-2-1.2 1.1-1 2-1Z"/></svg>`,
    macos: `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M16.4 12.6c0-2.4 2-3.6 2.1-3.7-1.1-1.7-2.9-1.9-3.5-1.9-1.5-.2-2.9.9-3.7.9-.8 0-2-.9-3.2-.8-1.7 0-3.2 1-4 2.4-1.7 3-.4 7.3 1.2 9.7.8 1.2 1.8 2.5 3 2.4 1.2 0 1.7-.8 3.1-.8s1.9.8 3.2.8c1.3 0 2.1-1.2 2.9-2.4.9-1.3 1.3-2.6 1.3-2.7-.1 0-2.4-1-2.4-3.9ZM14 5.5c.7-.8 1.1-1.9 1-3-1 0-2.1.6-2.8 1.4-.6.7-1.2 1.8-1 2.9 1 .1 2.1-.5 2.8-1.3Z"/></svg>`,
    android: `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="m17.6 9.5 1.8-3.1a.4.4 0 1 0-.7-.4l-1.8 3.1a11 11 0 0 0-9.8 0L5.3 6a.4.4 0 0 0-.7.4l1.8 3.1A10.4 10.4 0 0 0 1.5 18h21a10.4 10.4 0 0 0-4.9-8.5ZM7 15.4a1 1 0 1 1 1-1 1 1 0 0 1-1 1Zm10 0a1 1 0 1 1 1-1 1 1 0 0 1-1 1Z"/></svg>`,
    ios: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="2" width="12" height="20" rx="3"/><path d="M10.5 18.5h3"/></svg>`,
    encryption: svg("M4 7V4.75a4 4 0 0 1 8 0V7M3 7h10v7H3zM8 9.5v2"),
    developers: svg("M5.5 4 1.5 8l4 4M10.5 4l4 4-4 4M9 2.5 7 13.5"),
    bot: svg("M8 1.5v2M5.5 7h.01M10.5 7h.01M3 5h10a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM5 10h6"),
    oauth: svg("M5.5 7.5a3 3 0 0 1 0-6h2a3 3 0 0 1 2.1 5.1M10.5 8.5a3 3 0 0 1 0 6h-2a3 3 0 0 1-2.1-5.1M5.5 8h5"),
  };
  const iconFor = (section, doc) => icons[doc.icon] || icons[section.id] || icons.guides;
  const chevron = `<svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 2.5L8 6l-3.5 3.5"/></svg>`;
  const escape = (t) => String(t).replace(/[<>&"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const slugify = (t) => t.toLowerCase().replace(/<[^>]+>/g, "").replace(/&[^;]+;/g, "").replace(/[^\w\s-]/g, "").trim().replace(/\s+/g, "-");
  const formatDate = (v) => (v ? new Date(`${v}T12:00:00`).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" }) : "");

  let manifest, flat = [], tocObserver, navToken = 0, fullTextReady = false;
  const textCache = new Map();
  const docPath = (s, d) => `${BASE}/${s.id}/${d.slug}`;
  const trim = (p) => p.replace(/\/+$/, "") || "/";
  const findDoc = (p) => flat.find((e) => trim(e.path) === trim(p));

  const loadText = async (entry) => {
    if (textCache.has(entry.path)) return textCache.get(entry.path);
    const res = await fetch(`${BASE}/content/${entry.doc.file}`);
    if (!res.ok || (res.headers.get("content-type") || "").includes("text/html")) throw new Error("load failed");
    const text = (await res.text()).replaceAll("{{contact}}", manifest?.site?.contact || "");
    textCache.set(entry.path, text);
    return text;
  };

  const renderSidebar = () => {
    sidebar.innerHTML =
      `<div class="nav-section"><p class="nav-title">Getting started</p><ul class="nav-list"><li data-path="${escape(`${BASE}/`)}"><a href="${escape(`${BASE}/`)}" data-link>${svg("M2 2h5v5H2zM9 2h5v5H9zM2 9h5v5H2zM9 9h5v5H9z")}Introduction</a></li></ul></div>` +
      manifest.sections.map((s) => `<div class="nav-section"><p class="nav-title">${escape(s.title)}</p><ul class="nav-list">${s.docs.map((d) => `<li data-path="${escape(docPath(s, d))}"><a href="${escape(docPath(s, d))}" data-link>${iconFor(s, d)}${escape(d.title)}</a></li>`).join("")}</ul></div>`).join("") +
      `<p class="nav-empty" hidden>No matches.</p><div class="sidebar-foot"><a href="${escape(manifest?.site?.app || "/")}">Back to dawgcord.lol</a><a href="mailto:${escape(manifest?.site?.contact || "support@dawgcord.lol")}">${escape(manifest?.site?.contact || "support@dawgcord.lol")}</a></div>`;
  };
  const markCurrent = (p) => sidebar.querySelectorAll("a[data-link]").forEach((a) => (trim(a.getAttribute("href")) === trim(p) || (trim(a.getAttribute("href")) === trim(`${BASE}/`) && trim(p) === trim(BASE || "/")) ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current")));

  const renderHome = () => {
    layout.classList.add("home");
    document.title = manifest?.site?.name || "Dawgcord Docs";
    toc.innerHTML = "";
    main.innerHTML = `<div class="doc-enter"><section class="home-hero docs-intro"><p class="docs-eyebrow">DAWGCORD DOCUMENTATION</p><h1>Build, connect, and get to know Dawgcord.</h1><p>Start with the basics, choose the right app for your device, understand how encrypted messages work, or build your own bot with the API guides below.</p><div class="docs-intro-links"><a href="${escape(docPath(manifest.sections.find(s => s.id === "install"), manifest.sections.find(s => s.id === "install").docs[0]))}" data-link>Get Dawgcord</a><a href="${escape(docPath(manifest.sections.find(s => s.id === "guides"), manifest.sections.find(s => s.id === "guides").docs[0]))}" data-link>Encryption guide</a><a href="${escape(docPath(manifest.sections.find(s => s.id === "developers"), manifest.sections.find(s => s.id === "developers").docs[0]))}" data-link>Developer introduction</a></div></section>${manifest.sections.map((s) => `<section class="home-section"><h2>${escape(s.title)}</h2><p>${escape(s.description || "")}</p><ul class="cards">${s.docs.map((d) => `<li><a class="card" href="${escape(docPath(s, d))}" data-link><span class="card-icon">${iconFor(s, d)}</span><strong>${escape(d.title)}</strong><span>${escape(d.description || "")}</span></a></li>`).join("")}</ul></section>`).join("")}</div>`;
  };

  const renderStatus = (title, body) => {
    layout.classList.add("home");
    toc.innerHTML = "";
    document.title = `${title} · ${manifest?.site?.name || "Dawgcord Docs"}`;
    main.innerHTML = `<div class="status doc-enter"><h1>${escape(title)}</h1><p>${body}</p></div>`;
  };

  const buildToc = () => {
    if (tocObserver) tocObserver.disconnect();
    const headings = [...main.querySelectorAll(".prose h2[id]")];
    if (headings.length < 2) return void (toc.innerHTML = "");
    toc.innerHTML = `<p class="toc-title">On this page</p><ol>${headings.map((h) => `<li><a href="#${h.id}">${escape(h.dataset.title)}</a></li>`).join("")}</ol>`;
    const links = new Map([...toc.querySelectorAll("a")].map((a) => [a.getAttribute("href").slice(1), a]));
    const visible = new Set();
    tocObserver = new IntersectionObserver((entries) => {
      entries.forEach((e) => (e.isIntersecting ? visible.add(e.target.id) : visible.delete(e.target.id)));
      const cur = headings.find((h) => visible.has(h.id)) || [...headings].reverse().find((h) => h.getBoundingClientRect().top < 120);
      links.forEach((a, id) => a.setAttribute("aria-current", String(cur?.id === id)));
    }, { rootMargin: "-72px 0px -60% 0px" });
    headings.forEach((h) => tocObserver.observe(h));
  };

  const renderDoc = async (entry, hash) => {
    const token = ++navToken;
    layout.classList.remove("home");
    toc.innerHTML = "";
    main.innerHTML = '<div class="loading" aria-label="Loading"><i></i><i></i><i></i><i></i></div>';
    let text;
    try { text = await loadText(entry); } catch { if (token === navToken) renderStatus("Couldn't load this page", "Check your connection and try again."); return; }
    if (token !== navToken) return;

    const holder = document.createElement("div");
    holder.innerHTML = marked.parse(text, { gfm: true });
    if (entry.doc.effective || entry.doc.updated) {
      const meta = document.createElement("div"); meta.className = "doc-meta-pills";
/*       if (entry.doc.effective) meta.innerHTML += `<span><strong>Effective date</strong> ${escape(formatDate(entry.doc.effective))}</span>`;
      if (entry.doc.updated) meta.innerHTML += `<span><strong>Updated</strong> ${escape(formatDate(entry.doc.updated))}</span>`; */
      holder.prepend(meta);
    }
    const title = holder.querySelector("h1");
    if (title) title.remove();
    const used = new Set();
    holder.querySelectorAll("h2, h3").forEach((h) => {
      let id = slugify(h.textContent) || "section";
      while (used.has(id)) id += "-";
      used.add(id);
      h.id = id;
      h.dataset.title = h.textContent;
      h.insertAdjacentHTML("beforeend", `<a class="anchor" href="#${id}" aria-label="Link to this section">#</a>`);
    });
    holder.querySelectorAll("table").forEach((t) => { const w = document.createElement("div"); w.className = "table-wrap"; t.replaceWith(w); w.append(t); });
    holder.querySelectorAll("pre").forEach((pre) => { const w = document.createElement("div"); w.className = "code-block"; pre.replaceWith(w); w.append(pre); w.insertAdjacentHTML("beforeend", '<button class="copy" type="button" data-copy>Copy</button>'); });
    holder.querySelectorAll("a[href]").forEach((a) => {
      const href = a.getAttribute("href");
      if (!BASE && (href === "/docs" || href.startsWith("/docs/"))) {
        a.setAttribute("href", href.replace(/^\/docs(?=\/|$)/, "") || "/");
        a.dataset.link = "";
      } else if (href.startsWith("/") && !href.startsWith(BASE + "/")) {
        a.setAttribute("href", BASE + href);
        a.dataset.link = "";
      }
      else if (href.startsWith("/")) a.dataset.link = "";
      else if (/^https?:/i.test(href)) a.rel = "noopener";
    });

    const { section, doc, index } = entry, prev = flat[index - 1], next = flat[index + 1], isLegal = section.id === "legal";
    const docTitle = title ? title.textContent : doc.title;
    document.title = `${docTitle} · ${manifest?.site?.name || "Dawgcord Docs"}`;
    main.innerHTML = `<article class="prose doc-enter"><p class="crumbs"><a href="${BASE || "/"}" data-link>Docs</a>${chevron}<span>${escape(section.title)}</span></p><h1>${escape(docTitle)}</h1><div class="meta">${isLegal && doc.effective ? `<span class="chip accent">Effective ${escape(formatDate(doc.effective))}</span>` : ""}${doc.updated ? `<span class="chip">Updated ${escape(formatDate(doc.updated))}</span>` : ""}${isLegal ? '<button class="button" type="button" data-print>Print or save as PDF</button>' : ""}</div><div class="doc-body">${holder.innerHTML}</div></article><nav class="pager" aria-label="More docs">${prev ? `<a class="prev" href="${escape(prev.path)}" data-link><small>Previous</small>${escape(prev.doc.title)}</a>` : ""}${next ? `<a class="next" href="${escape(next.path)}" data-link><small>Next</small>${escape(next.doc.title)}</a>` : ""}</nav>`;
    buildToc();
    if (hash) document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView();
  };

  const closeNav = () => { document.body.classList.remove("nav-open"); menuToggle.setAttribute("aria-expanded", "false"); };

  const route = async ({ scroll = true } = {}) => {
    const { pathname, hash } = location;
    const normalizedPath = trim(decodeURI(pathname));
    closeNav();
    markCurrent(trim(pathname));
    if (normalizedPath === trim(BASE || "/")) renderHome();
    else {
      const entry = findDoc(normalizedPath);
      if (entry) await renderDoc(entry, hash);
      else renderStatus("This page wandered off", `We couldn't find that page. Head back to the <a href="${BASE || "/"}" data-link>docs home</a> and try again.`);
    }
    if (scroll && !hash) scrollTo({ top: 0, behavior: "instant" });
  };

  const navigate = (href) => {
    const url = new URL(href, location.href);
    if (url.pathname === location.pathname && url.hash) {
      history.pushState(null, "", url);
      document.getElementById(decodeURIComponent(url.hash.slice(1)))?.scrollIntoView({ behavior: reduceMotion.matches ? "instant" : "smooth" });
      return;
    }
    history.pushState(null, "", url);
    route();
    main.focus({ preventScroll: true });
  };

  document.addEventListener("click", (e) => {
    if (e.target.closest("[data-print]")) return print();
    const copy = e.target.closest("[data-copy]");
    if (copy) {
      const text = copy.parentElement.querySelector("pre")?.innerText.trim() || "";
      navigator.clipboard?.writeText(text).then(() => { copy.textContent = "Copied"; setTimeout(() => (copy.textContent = "Copy"), 1500); }, () => {});
      return;
    }
    const link = e.target.closest("a[data-link]");
    if (!link || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    navigate(link.getAttribute("href"));
  });
  addEventListener("popstate", () => route({ scroll: false }));
  menuToggle.addEventListener("click", () => { const open = document.body.classList.toggle("nav-open"); menuToggle.setAttribute("aria-expanded", String(open)); });
  $("#scrim").addEventListener("click", closeNav);

  const filter = (query) => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    let shown = 0;
    sidebar.querySelectorAll(".nav-list li").forEach((li) => {
      const e = flat.find((c) => c.path === li.dataset.path);
      const hay = e ? `${e.doc.title} ${e.doc.description || ""} ${textCache.get(e.path) || ""}`.toLowerCase() : "introduction docs home getting started";
      const match = words.every((w) => hay.includes(w));
      li.hidden = !match;
      if (match) shown++;
    });
    sidebar.querySelectorAll(".nav-section").forEach((s) => (s.hidden = !s.querySelector("li:not([hidden])")));
    sidebar.querySelector(".nav-empty").hidden = shown > 0;
  };
  addEventListener("keydown", (e) => {
    if (e.key === "Escape") { closeNav(); if (document.activeElement === search && search.value) { search.value = ""; filter(""); } }
    if (e.key === "/" && !/^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName || "")) { e.preventDefault(); search.focus(); }
  });
  search.addEventListener("focus", async () => { if (fullTextReady) return; fullTextReady = true; await Promise.allSettled(flat.map(loadText)); if (search.value) filter(search.value); }, { once: true });
  search.addEventListener("input", () => { filter(search.value); if (matchMedia("(max-width: 860px)").matches && search.value) { document.body.classList.add("nav-open"); menuToggle.setAttribute("aria-expanded", "true"); } });
  search.addEventListener("keydown", (e) => { if (e.key !== "Enter") return; const first = sidebar.querySelector(".nav-list li:not([hidden]) a"); if (first) { navigate(first.getAttribute("href")); search.blur(); } });

  fetch(`${BASE}/content/manifest.json`, { cache: "no-store", headers: { Accept: "application/json" } })
    .then((r) => { if (!r.ok) throw new Error("manifest"); return r.json(); })
    .then((data) => {
      manifest = data && typeof data === "object" ? data : {};
      manifest.site = manifest.site && typeof manifest.site === "object" ? manifest.site : { name: "Dawgcord Docs", app: "/", contact: "support@dawgcord.lol" };
      manifest.sections = Array.isArray(manifest.sections) ? manifest.sections : [];
      flat = manifest.sections.flatMap((s) => s.docs.map((doc) => ({ section: s, doc, path: docPath(s, doc) })));
      flat.forEach((e, i) => (e.index = i));
      const contactLink = $("#contact-link");
      if (contactLink && manifest?.site?.contact) contactLink.href = `mailto:${manifest.site.contact}`;
      renderSidebar();
      route({ scroll: false });
    })
    .catch((error) => { console.error("Dawgcord docs manifest failed to load", error); renderStatus("Docs are unavailable", "The documentation index could not be loaded. Please check that /docs/content/manifest.json is served correctly."); });
})();
