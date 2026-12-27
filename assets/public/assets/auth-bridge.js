(() => {
  "use strict";
  const docsOrigin = "https://docs.dawgcord.lol";
  if (window.parent === window) return;
  const report = (signedIn) => window.parent.postMessage({ type: "dawgcord-auth-state", signedIn: Boolean(signedIn) }, docsOrigin);
  const readToken = () => {
    try {
      const raw = localStorage.getItem("token");
      if (!raw) return null;
      let value;
      try { value = JSON.parse(raw); } catch { value = raw; }
      if (typeof value === "string" && value.length > 10) return value;
      if (value && typeof value.token === "string" && value.token.length > 10) return value.token;
    } catch { /* Storage may be unavailable. */ }
    return null;
  };
  const check = async () => {
    const token = readToken();
    if (!token) return report(false);
    try {
      const response = await fetch("/api/v9/users/@me", { cache: "no-store", credentials: "omit", headers: { Authorization: token, Accept: "application/json" } });
      if (!response.ok) return report(false);
      const user = await response.json();
      report(Boolean(user && user.id));
    } catch { report(false); }
  };
  window.addEventListener("message", (event) => {
    if (event.origin === docsOrigin && event.source === window.parent && event.data?.type === "dawgcord-auth-refresh") check();
  });
  check();
})();
