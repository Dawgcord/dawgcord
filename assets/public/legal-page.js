(() => {
  "use strict";
  const body = document.getElementById("legal-body");
  const source = document.getElementById("legal-markdown");
  const toc = document.getElementById("legal-toc");
  if (!body || !source || typeof marked === "undefined") return;

  let markdown = "";
  try {
    markdown = JSON.parse(source.textContent || '""');
  } catch {
    markdown = "";
  }

  const slug = (text, used) => {
    const base = text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "") || "section";
    let id = base;
    for (let n = 2; used.has(id); n++) id = `${base}-${n}`;
    used.add(id);
    return id;
  };

  const holder = document.createElement("div");
  holder.innerHTML = marked.parse(markdown.replace(/^# .*\n+/, ""), { gfm: true });

  for (const table of holder.querySelectorAll("table")) {
    const wrap = document.createElement("div");
    wrap.className = "table-scroll";
    table.replaceWith(wrap);
    wrap.append(table);
  }
  for (const link of holder.querySelectorAll("a[href]")) {
    if (/^https?:\/\//i.test(link.getAttribute("href")) && link.hostname !== location.hostname) {
      link.target = "_blank";
      link.rel = "noopener noreferrer";
    }
  }

  const used = new Set();
  const headings = [...holder.querySelectorAll("h2")];
  headings.forEach((heading) => {
    heading.id = slug(heading.textContent, used);
  });
  body.replaceChildren(...holder.childNodes);

  if (toc && headings.length > 1) {
    const list = document.createElement("ul");
    headings.forEach((heading, index) => {
      const item = document.createElement("li");
      const link = document.createElement("a");
      const number = document.createElement("span");
      number.textContent = String(index + 1).padStart(2, "0");
      link.href = `#${heading.id}`;
      link.append(number, heading.textContent);
      item.append(link);
      list.append(item);
    });
    toc.append(list);
    toc.hidden = false;

    const links = [...list.querySelectorAll("a")];
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          links.forEach((link) => link.classList.toggle("on", link.hash === `#${entry.target.id}`));
        }
      },
      { rootMargin: "-90px 0px -70% 0px" },
    );
    headings.forEach((heading) => observer.observe(heading));
  } else if (toc) {
    toc.hidden = true;
  }

  document.querySelector("[data-print]")?.addEventListener("click", () => window.print());
  if (location.hash) document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView();
})();
