(() => {
  const input = document.querySelector("[data-license-filter]");
  const rows = [...document.querySelectorAll(".hc-table tbody tr")];
  if (!input || !rows.length) return;
  input.addEventListener("input", () => {
    const words = input.value.toLowerCase().split(/\s+/).filter(Boolean);
    for (const row of rows) row.hidden = !words.every((word) => row.textContent.toLowerCase().includes(word));
  });
})();
