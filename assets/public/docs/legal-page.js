(() => {
  "use strict";

  const content = document.getElementById("legal-content");
  const slug = document.body.dataset.legalPage;
  const title = document.body.dataset.legalTitle || "Dawgcord policy";
  const printButton = document.getElementById("legal-print");
  const allowed = new Set(["terms", "privacy", "guidelines", "third-parties"]);

  if (!content || !allowed.has(slug) || (typeof marked === "undefined" || typeof marked.parse !== "function")) {
    if (content) content.textContent = "This document could not be loaded.";
    return;
  }

  document.title = `${title} · Dawgcord`;
  printButton?.addEventListener("click", () => window.print());

  Promise.all([
    fetch(`/content/legal/${slug}.md`, { cache: "no-cache" }),
    fetch("/content/manifest.json", { cache: "no-cache" }),
  ])
    .then(async ([documentResponse, manifestResponse]) => {
      if (!documentResponse.ok) throw new Error("The policy document could not be found.");
      const markdown = await documentResponse.text();
      const manifest = manifestResponse.ok ? await manifestResponse.json().catch(() => ({})) : {};
      const contact = typeof manifest?.site?.contact === "string" ? manifest.site.contact : "support@dawgcord.lol";
      const rendered = document.createElement("div");
      rendered.innerHTML = marked.parse(markdown.replaceAll("{{contact}}", contact), { gfm: true });
      content.replaceChildren(...rendered.childNodes);

      // Give section links stable IDs, and preserve the page when a heading contains punctuation.
      const used = new Set();
      content.querySelectorAll("h2, h3").forEach((heading) => {
        const base = (heading.textContent || "section")
          .toLowerCase()
          .replace(/[^\p{L}\p{N}\s-]/gu, "")
          .trim()
          .replace(/\s+/g, "-") || "section";
        let id = base;
        while (used.has(id)) id += "-";
        used.add(id);
        heading.id = id;
      });
    })
    .catch((error) => {
      const message = document.createElement("div");
      message.className = "legal-load-error";
      message.textContent = String(error?.message || "The policy document could not be loaded.");
      content.replaceChildren(message);
    });
})();
