(() => {
  const input = document.querySelector("[data-hc-search]");
  const box = document.querySelector("[data-hc-results]");
  const data = document.getElementById("hc-index");
  if (!input || !box || !data) return;
  let articles = [];
  try {
    articles = JSON.parse(data.textContent || "[]");
  } catch {
    return;
  }
  const escape = (text) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const render = () => {
    const words = input.value.toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) {
      box.hidden = true;
      box.innerHTML = "";
      return;
    }
    const scored = articles
      .map((article) => {
        const title = article.title.toLowerCase();
        const all = `${title} ${article.summary.toLowerCase()} ${article.text.toLowerCase()}`;
        if (!words.every((word) => all.includes(word))) return null;
        return { article, score: words.reduce((sum, word) => sum + (title.includes(word) ? 3 : 1), 0) };
      })
      .filter(Boolean)
      .sort((a, b) => b.score - a.score)
      .slice(0, 6);
    box.innerHTML = scored.length
      ? scored.map(({ article }) => `<a href="/help/articles/${escape(article.slug)}">${escape(article.title)}<small>${escape(article.category)} · ${escape(article.summary)}</small></a>`).join("")
      : `<p>No articles match. Press Enter to search everything, or contact support.</p>`;
    box.hidden = false;
  };
  input.addEventListener("input", render);
  input.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      input.value = "";
      render();
    }
  });
})();
