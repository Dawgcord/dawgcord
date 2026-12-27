(() => {
  "use strict";

  // Remove only the obsolete homepage FAQ prompt; leave the FAQ answers and links intact.
  if (!document.body.classList.contains("page-home")) return;

  const removeLegacyDocsPrompt = () => {
    const faq = document.querySelector("#faq .faq-list");
    if (!faq) return;

    for (const link of faq.querySelectorAll("a[href]")) {
      const label = (link.textContent || "").replace(/\s+/g, " ").trim().toLowerCase();
      const href = (link.getAttribute("href") || "").toLowerCase();
      if (label !== "read the docs" || !href.includes("docs.dawgcord.lol")) continue;

      const block = link.closest("p, .still-curious, .faq-doc-cta, .faq-more, aside, li, div");
      if (!block || !faq.contains(block)) continue;
      const blockText = (block.textContent || "").replace(/\s+/g, " ").trim().toLowerCase();
      if (blockText.includes("still curious?")) block.remove();
    }
  };

  removeLegacyDocsPrompt();
  const faq = document.querySelector("#faq .faq-list");
  if (faq && "MutationObserver" in window) {
    const observer = new MutationObserver(removeLegacyDocsPrompt);
    observer.observe(faq, { childList: true, subtree: true });
  }
})();
