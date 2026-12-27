(() => {
  if (window.__dawgcordBadgeDetailsPatch) return;
  window.__dawgcordBadgeDetailsPatch = true;

  const configuredApi = String(window.GLOBAL_ENV?.API_ENDPOINT || `${location.origin}/api`)
    .replace(/\/v\d+\/?$/i, "")
    .replace(/\/$/, "");
  // Route mounting differs between some Spacebar deployments (versioned API
  // prefix versus the unversioned router). Try all supported same-origin forms;
  // otherwise the client silently falls back to stale hard-coded defaults.
  const metadataUrls = [...new Set([
    `${configuredApi}/v9/badges/metadata`,
    `${configuredApi}/badges/metadata`,
    `${location.origin}/api/v9/badges/metadata`,
    `${location.origin}/api/badges/metadata`,
  ])];
  const normalize = (value) => String(value || "").trim().toLowerCase().replace(/\s+/g, " ");
  const key = (value) => {
    const normalized = normalize(value);
    if (["staff", "discord staff", "dawgcord staff"].includes(normalized)) return "dawgcord staff";
    if (["discord partner", "dawgcord partner", "partnered server owner"].includes(normalized)) return "dawgcord partner";
    if (["moderator program alumni", "moderator programs alumni"].includes(normalized)) return "moderator programs alumni";
    if ([
      "last meadow",
      "level 100 reached",
      "level 100 reached (april fools 2026)",
      "level 100 reached april fools 2026",
      "completed level 100",
    ].includes(normalized)) return "last meadow";
    const nativeNitroNames = {
      "nitro": "nitro starter",
      "nitro subscriber": "nitro starter",
      "nitro (subscriber)": "nitro starter",
      "nitro bronze": "nitro 1 month: bronze",
      "nitro silver": "nitro 3 months: silver",
      "nitro gold": "nitro 6 months: gold",
      "nitro platinum": "nitro 1 year: platinum",
      "nitro diamond": "nitro 2 years: diamond",
      "nitro emerald": "nitro 3 years: emerald",
      "nitro ruby": "nitro 5 years: ruby",
      "nitro opal": "nitro 6+ years: opal",
    };
    if (["orb apprentice", "orbs apprentice", "orb appearance", "orbs appearance"].includes(normalized)) return "orbs apprentice";
    return nativeNitroNames[normalized] || normalized;
  };
  const localDefaults = [
    {
      name: "Dawgcord Staff",
      aliases: ["Staff", "Discord Staff", "Dawgcord Staff"],
      icon: "5e74e9b61934fc1f67c65515d1f7e60d",
      subtitle: "Professional lurker",
      accessory_text: ["Professional lurker", "Unlocked"],
      rarity: "Mythic",
      detail_label: "Staff Badge",
      is_legacy: false,
      detail_description: "Unlocked by being a staff member of Dawgcord.",
      link: "https://dawgcord.lol",
    },
    {
      name: "Early Supporter",
      aliases: ["Early Supporter"],
      icon: "7060786766c9c840eb3019e725d2b358",
      subtitle: "A Nitro original",
      accessory_text: ["A Nitro original", "Very, very early"],
      rarity: "Legendary",
      detail_label: "Legacy Badge",
      is_legacy: true,
      detail_description: "Unlocked by subscribing to Nitro before October 10th, 2018, 7:20:00 PM PDT.",
    },
    {
      name: "Dawgcord Partner",
      aliases: ["Discord Partner", "Partnered Server Owner", "Dawgcord Partner"],
      icon: "3f9748e53446a137a052f3454e2de41e",
      subtitle: "Community leader",
      accessory_text: ["Community leader", "Lost to time"],
      rarity: "Mythic",
      detail_label: "Legacy Badge",
      is_legacy: true,
      detail_description: "Unlocked by being part of the Dawgcord Partner Program.",
    },
    {
      name: "Moderator Programs Alumni",
      aliases: ["Moderator Programs Alumni", "Moderator Program Alumni"],
      icon: "fee1624003e2fee35cb398e125dc479b",
      subtitle: "Moderator program alumnus",
      accessory_text: ["Moderator program alumnus", "Unlocked"],
      rarity: "Mythic",
      detail_label: "Legacy Badge",
      is_legacy: true,
      detail_description: "Recognizes alumni of Dawgcord's moderator programs.",
    },
    {
      name: "Nitro 1 month: Bronze",
      aliases: ["Nitro 1 month: Bronze"],
      icon: "6ca2ad671c61a99a5066c51cefd9b1f6",
      subtitle: "1 month of Nitro",
      accessory_text: ["1 month of Nitro", "Unlocked"],
      rarity: "Common",
      detail_label: "Nitro Subscription Milestone",
      detail_description: "Unlocked after 1 month of an active Nitro subscription. Stay subscribed to Nitro to reach the next tier.",
      milestone_months: 1,
    },
    {
      name: "Nitro 3 months: Silver",
      aliases: ["Nitro 3 months: Silver"],
      icon: "00c93d68e89f34824d681a1f14398f7f",
      subtitle: "3 months of Nitro",
      accessory_text: ["3 months of Nitro", "Unlocked"],
      rarity: "Uncommon",
      detail_label: "Nitro Subscription Milestone",
      detail_description: "Unlocked after 3 months of an active Nitro subscription. Stay subscribed to Nitro to reach the next tier.",
      milestone_months: 3,
    },
    {
      name: "Nitro 6 months: Gold",
      aliases: ["Nitro 6 months: Gold"],
      icon: "186f545e2a42b8113356e70cab117a94",
      subtitle: "6 months of Nitro",
      accessory_text: ["6 months of Nitro", "Unlocked"],
      rarity: "Rare",
      detail_label: "Nitro Subscription Milestone",
      detail_description: "Unlocked after 6 months of an active Nitro subscription. Stay subscribed to Nitro to reach the next tier.",
      milestone_months: 6,
    },
    {
      name: "Nitro 1 year: Platinum",
      aliases: ["Nitro 1 year: Platinum"],
      icon: "e87fff6cec06326a8d2fc3e8b13350b7",
      subtitle: "1 year of Nitro",
      accessory_text: ["1 year of Nitro", "Unlocked"],
      rarity: "Epic",
      detail_label: "Nitro Subscription Milestone",
      detail_description: "Unlocked after 1 year of an active Nitro subscription. Stay subscribed to Nitro to reach the next tier.",
      milestone_months: 12,
    },
    {
      name: "Nitro 2 years: Diamond",
      aliases: ["Nitro 2 years: Diamond"],
      icon: "ec889bd701a3d0c087413f9a359b0a67",
      subtitle: "2 years of Nitro",
      accessory_text: ["2 years of Nitro", "Unlocked"],
      rarity: "Legendary",
      detail_label: "Nitro Subscription Milestone",
      detail_description: "Unlocked after 2 years of an active Nitro subscription. Stay subscribed to Nitro to reach the next tier.",
      milestone_months: 24,
    },
    {
      name: "Nitro 3 years: Emerald",
      aliases: ["Nitro 3 years: Emerald"],
      icon: "36f800f542b704279c6f4df6f2c1515e",
      subtitle: "3 years of Nitro",
      accessory_text: ["3 years of Nitro", "Unlocked"],
      rarity: "Legendary",
      detail_label: "Nitro Subscription Milestone",
      detail_description: "Unlocked after 3 years of an active Nitro subscription. Stay subscribed to Nitro to reach the next tier.",
      milestone_months: 36,
    },
    {
      name: "Nitro 5 years: Ruby",
      aliases: ["Nitro 5 years: Ruby"],
      icon: "7aca906f7bbd4c1e8caee7439bcca56b",
      subtitle: "5 years of Nitro",
      accessory_text: ["5 years of Nitro", "Unlocked"],
      rarity: "Mythic",
      detail_label: "Nitro Subscription Milestone",
      detail_description: "Unlocked after 5 years of an active Nitro subscription. Stay subscribed to Nitro to reach the next tier.",
      milestone_months: 60,
    },
    {
      name: "Nitro 6+ years: Opal",
      aliases: ["Nitro 6+ years: Opal"],
      icon: "caa6eee6bce174c0328ac2f418b66940",
      subtitle: "6+ years of Nitro",
      accessory_text: ["6+ years of Nitro", "Unlocked"],
      rarity: "Mythic",
      detail_label: "Nitro Subscription Milestone",
      detail_description: "Unlocked after 6 years of an active Nitro subscription. Stay subscribed to Nitro to reach the next tier.",
      milestone_months: 72,
    },
    {
      name: "Nitro Starter",
      aliases: ["Nitro Starter", "Nitro", "Nitro Subscriber", "Nitro (Subscriber)"],
      icon: "ad5de038b85b3a2051865ae257915746",
      subtitle: "Nitro subscriber",
      accessory_text: ["Nitro subscriber", "Unlocked"],
      rarity: "None",
      detail_label: "Nitro",
      detail_description: "Stay subscribed to Nitro to level up this badge.",
      milestone_months: 0,
    },
    {
      name: "Active Developer", aliases: ["Active Developer"], icon: "6bdc42827a38498929a4920da12695d9",
      rarity: "Rare", detail_label: "Developer Badge", detail_description: "Recognizes developers who maintain an active application and meet the Active Developer badge requirements.",
    },
    {
      name: "Bug Hunter", aliases: ["Bug Hunter"], icon: "2717692c7dca7289b35297368a940dd0",
      rarity: "Epic", detail_label: "Legacy Badge", is_legacy: true, detail_description: "Recognizes contributions to identifying and reporting bugs on Dawgcord.",
    },
    {
      name: "Completed a Quest", aliases: ["Completed a Quest"], icon: "7d9ae358c8c5e118768335dbe68b4fb8",
      rarity: "None", detail_label: "Quest Badge", detail_description: "Earned by completing an eligible Dawgcord Quest.",
    },
    {
      name: "Early Verified Bot Developer", aliases: ["Early Verified Bot Developer"], icon: "6df5892e0f35b051f8b61eace34f4967",
      subtitle: "Built the foundation", accessory_text: ["Built the foundation", "iykyk"], rarity: "Epic",
      detail_label: "Legacy Badge", is_legacy: true,
      detail_description: "Unlocked by creating a verified bot before August 19, 2020.",
    },
    {
      name: "Gold Bug Hunter", aliases: ["Gold Bug Hunter"], icon: "848f79194d4be5ff5f81505cbd0ce1e6",
      rarity: "Legendary", detail_label: "Legacy Badge", is_legacy: true, detail_description: "Recognizes top contributions to Dawgcord's bug reporting program.",
    },
    {
      name: "HypeSquad Bravery", aliases: ["HypeSquad Bravery"], icon: "8a88d63823d8a71cd5e390baa45efa02",
      subtitle: "First in, no hesitation", accessory_text: ["First in, no hesitation", "iykyk"], rarity: "Rare",
      detail_label: "Legacy Badge", is_legacy: true, detail_description: "Unlocked by taking a HypeSquad house quiz and getting sorted into Bravery.",
    },
    {
      name: "HypeSquad Brilliance", aliases: ["HypeSquad Brilliance"], icon: "011940fd013da3f7fb926e4a1cd2e618",
      rarity: "Rare", detail_label: "Legacy Badge", is_legacy: true, detail_description: "Unlocked by taking a HypeSquad house quiz and getting sorted into Brilliance.",
    },
    {
      name: "HypeSquad Balance", aliases: ["HypeSquad Balance"], icon: "3aa41de486fa12454c3761e8e223442e",
      rarity: "Rare", detail_label: "Legacy Badge", is_legacy: true, detail_description: "Unlocked by taking a HypeSquad house quiz and getting sorted into Balance.",
    },
    {
      name: "HypeSquad Events", aliases: ["HypeSquad Events"], icon: "bf01d1073931f921909045f3a39fd264",
      subtitle: "Boots on the ground", accessory_text: ["Boots on the ground", "Lost to time"], rarity: "Legendary",
      detail_label: "Legacy Badge", is_legacy: true,
      detail_description: "Unlocked by helping Dawgcord at IRL events.",
    },
    {
      name: "Last Meadow",
      aliases: ["Last Meadow", "Level 100 Reached", "Level 100 Reached (April Fools 2026)", "Level 100 Reached April Fools 2026", "Completed Level 100"],
      icon: "8b2c697523bb0e566560ce72949382e3",
      subtitle: "Level 100 Reached", accessory_text: ["Level 100 Reached", "April 2026"], rarity: "None",
      detail_label: "Level 100 Reached",
      detail_description: "Unlocked by participating in the 2026 Last Meadow April Fool's Day experience.",
    },
    {
      name: "Orbs Apprentice", aliases: ["Orb Apprentice", "Orbs Apprentice", "Orb Appearance", "Orbs Appearance"], icon: "83d8a1eb09a8d64e59233eec5d4d5c2d",
      subtitle: "This is just the beginning...", accessory_text: ["This is just the beginning...", "Unlocked"], rarity: "None",
      detail_label: "Orbs Badge", detail_description: "Recognizes participation in Dawgcord's Orbs rewards program.",
    },
    {
      name: "Supports Commands", aliases: ["Supports Commands"], icon: "3fe740a362a293bdc2921628a1a52b9c",
      subtitle: "This is just the beginning...", accessory_text: ["This is just the beginning...", "Unlocked"], rarity: "None",
      detail_label: "Community Badge", detail_description: "Recognizes support for the custom commands available on this instance.",
    },
  ];
  const badges = new Map();
  // Keep immutable built-in fallbacks separate from the live API map. Reusing
  // the previously merged API item as its own fallback would resurrect an old
  // admin value when that value is cleared in the editor.
  const localFallbacks = new Map();
  const mergeMetadata = (fallback, item) => {
    if (!fallback) return item;
    const merged = { ...fallback, ...item };
    // The API normally resolves built-in values already. These fallbacks cover a
    // newly-created/older DB row whose optional presentation fields are still empty.
    // Rarity and lifecycle booleans are deliberately NOT merged this way: null/None
    // and false are real admin choices and must win over local defaults.
    for (const field of ["subtitle", "detail_description"]) {
      if ((!merged[field] || !String(merged[field]).trim()) && fallback[field]) merged[field] = fallback[field];
    }
    if ((!Array.isArray(item.accessory_text) || item.accessory_text.length === 0) && Array.isArray(fallback.accessory_text)) {
      merged.accessory_text = fallback.accessory_text;
    }
    if (item.milestone_months == null && typeof fallback.milestone_months === "number") {
      merged.milestone_months = fallback.milestone_months;
    }
    // Explicit admin lifecycle values control Legacy Badge; don't resurrect a
    // built-in legacy heading when the checkbox has been unchecked.
    if (item.is_legacy === undefined && item.detail_label == null && fallback.detail_label) {
      merged.detail_label = fallback.detail_label;
    }
    return merged;
  };
  const addMetadata = (item, isLocalFallback = false) => {
    for (const name of [item.name, ...(Array.isArray(item.aliases) ? item.aliases : [])]) {
      if (!name) continue;
      const mapKey = key(name);
      if (isLocalFallback) {
        const fallback = mergeMetadata(localFallbacks.get(mapKey), item);
        localFallbacks.set(mapKey, fallback);
        badges.set(mapKey, fallback);
      } else {
        // Merge server data only over immutable built-in defaults, never over a
        // previous response. This lets changed/cleared admin values take effect.
        badges.set(mapKey, mergeMetadata(localFallbacks.get(mapKey), item));
      }
    }
  };
  localDefaults.forEach((item) => addMetadata(item, true));

  const metadataRequests = new Map();
  const metadataTtlMs = 5000;
  const currentSelectedBadgeName = () => {
    const panel = document.querySelector('#badge-details, [role="tabpanel"][id^="badge-details"]');
    if (!panel) return "";
    const title = panel.querySelector('h2[class*="badgeTitle"]');
    return key(selectedBadgeLabel(panel) || title?.textContent || "");
  };
  const loadMetadata = (badgeName) => {
    const requestedName = key(badgeName);
    if (!requestedName) return Promise.resolve(badges);
    const now = Date.now();
    let entry = metadataRequests.get(requestedName);
    if (entry?.promise && (!entry.fetchedAt || now - entry.fetchedAt < metadataTtlMs)) {
      return entry.promise;
    }
    // Avoid repeated fallback calls while React emits several mutations for one
    // badge selection. Keep this cache per badge because the route returns one item.
    if (entry && entry.attemptedAt && now - entry.attemptedAt < metadataTtlMs) {
      return Promise.resolve(badges);
    }
    if (!entry) {
      entry = { promise: null, fetchedAt: 0, attemptedAt: 0 };
      metadataRequests.set(requestedName, entry);
    }
    entry.attemptedAt = now;
    entry.promise = (async () => {
      for (const baseUrl of metadataUrls) {
        try {
          // The web client stores its token JSON-encoded; parse it before sending
          // Authorization (sending the raw localStorage value includes quote marks).
          let token = null;
          try {
            const storedToken = localStorage.getItem("token");
            if (storedToken) {
              try { token = JSON.parse(storedToken); }
              catch { token = storedToken; }
            }
          } catch { /* storage may be unavailable */ }
          if (typeof token !== "string" || !token) continue;
          const url = `${baseUrl}?name=${encodeURIComponent(requestedName)}`;
          const response = await fetch(url, {
            credentials: "include",
            cache: "no-store",
            headers: { Authorization: token },
          });
          if (!response.ok) continue;
          const items = await response.json();
          if (!Array.isArray(items)) continue;
          // Server returns only the currently selected badge, never the catalogue.
          items.forEach((item) => addMetadata(item));
          entry.fetchedAt = Date.now();
          return badges;
        } catch {
          // Try the next route form if this API endpoint is unavailable.
        }
      }
      // Permit a fresh retry after the short failure backoff.
      entry.promise = null;
      entry.fetchedAt = 0;
      return badges;
    })();
    return entry.promise;
  };

  const style = document.createElement("style");
  style.id = "dawgcord-badge-rarity-style";
  style.textContent = `
    .dawgcord-badge-accessory-line{display:flex;align-items:center;flex-wrap:wrap;gap:0;margin-top:2px}
    .dawgcord-nitro-timeline-heading{margin-bottom:12px}
    .dawgcord-nitro-tier-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin-top:12px}
    .dawgcord-nitro-tier-item{display:flex;align-items:center;gap:8px;min-width:0;position:relative}
    .dawgcord-nitro-tier-item .tierTimelineIcon__64bbc{width:32px;height:32px;object-fit:contain;flex:none}
    .dawgcord-nitro-tier-item .tierTimelineText__64bbc{min-width:0}
    .dawgcord-nitro-tier-item .tierTimelineTextLine__64bbc{white-space:nowrap}
    .dawgcord-nitro-tier-locked{opacity:.5}
    .dawgcord-nitro-tier-status{font-size:10px;line-height:12px;color:var(--text-subtle);grid-column:2;white-space:nowrap}
    @media(max-width:600px){.dawgcord-nitro-tier-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
    /* Remove the unwanted orange frame around the badge title/accessory group. */
    #badge-details [class*="badgeTitleGroup"]{
      border:0 !important;
      outline:0 !important;
      box-shadow:none !important;
      background:transparent !important;
    }
    #badge-details [class*="badgeTitleGroup"]::before,
    #badge-details [class*="badgeTitleGroup"]::after{
      border:0 !important;
      outline:0 !important;
      box-shadow:none !important;
      background:transparent !important;
    }
    .dawgcord-badge-accessory-segment{display:inline-flex;align-items:center;min-width:0}
    .dawgcord-badge-accessory-text{color:var(--text-subtle);font-size:12px;line-height:16px;font-weight:500}
    /* Use the same compact pill metrics as the native badge_c2b88c component. */
    .dawgcord-badge-rarity{display:inline-flex;align-items:center;gap:var(--space-4, 4px);max-width:100%;min-width:0;box-sizing:border-box;padding:0 var(--space-8, 8px);border:1px solid transparent;border-radius:var(--radius-round, 999px);font-size:12px;font-weight:600;line-height:16px;text-align:center;text-transform:uppercase;white-space:nowrap;vertical-align:middle}
    .dawgcord-badge-rarity svg{width:12px;height:12px;flex:none;fill:currentColor}
    .dawgcord-badge-rarity .label_c2b88c{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .dawgcord-badge-detail-label{display:block;margin:0 0 2px;color:var(--text-subtle);font-size:12px;line-height:16px;font-weight:500;letter-spacing:0;text-transform:none}
    .dawgcord-badge-notice{display:block;margin-top:12px}
    .dawgcord-badge-notice-container{border:1px solid var(--brand-400, #4f7ee8);border-radius:var(--radius-sm,8px);background:var(--background-mod-subtle);padding:8px;color:var(--text-default)}
    .dawgcord-badge-notice-inner{display:flex;align-items:flex-start;gap:8px}
    .dawgcord-badge-notice-icon{display:flex;flex:none;color:var(--text-link, #00a8fc)}
    .dawgcord-badge-notice-text{min-width:0;color:var(--text-default);font-size:13px;line-height:19px}
    .dawgcord-badge-notice a{color:var(--text-link, #00a8fc);cursor:pointer;text-decoration:none}
    .dawgcord-badge-notice a:hover{text-decoration:underline}
    .dawgcord-badge-accessory-dot{display:block;width:3px;height:3px;margin:0 8px;flex:none;color:var(--text-subtle)!important}
    /* Match the supplied Discord layout: 48px clickable grid cells with 24px artwork. */
    div[class*="badgeGrid"]{--custom-badge-slot-size:48px!important}
    div[class*="badgeSlot__"]{width:48px!important;height:48px!important}
    div[class*="badgeSlot__"] img[class*="badgeSlotIcon"]{width:24px!important;height:24px!important;max-width:100%;max-height:100%;object-fit:contain}
    .dawgcord-badge-accessory-dot circle{fill:currentColor}
    .dawgcord-badge-rarity[data-rarity="common"]{background:var(--badge-common-background, hsl(var(--opacity-24-hsl) / .24));color:var(--badge-common-text, var(--text-subtle));border-color:var(--badge-common-border, var(--neutral-35))}
    .dawgcord-badge-rarity[data-rarity="uncommon"]{background:hsl(145 52% 38% / .2);color:hsl(145 55% 68%);border-color:hsl(145 48% 48% / .8)}
    .dawgcord-badge-rarity[data-rarity="legendary"]{background:hsl(42 82% 52% / .18);color:hsl(42 85% 68%);border-color:hsl(42 72% 55% / .8)}
  `;
  (document.head || document.documentElement).appendChild(style);

  const findClass = (element, prefix) => [...(element?.classList || [])].find((name) => name.startsWith(prefix)) || "";
  const findDocumentClass = (prefix) => {
    for (const element of document.querySelectorAll("[class]")) {
      const found = findClass(element, prefix);
      if (found) return found;
    }
    return "";
  };
  const makeDot = (dotClass) => {
    const dot = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    dot.setAttribute("aria-hidden", "true");
    dot.setAttribute("role", "img");
    dot.setAttribute("width", "3");
    dot.setAttribute("height", "3");
    dot.setAttribute("viewBox", "0 0 4 4");
    dot.classList.add("dawgcord-badge-accessory-dot");
    if (dotClass) dot.classList.add(...dotClass.split(/\s+/).filter(Boolean));
    const circle = document.createElementNS("http://www.w3.org/2000/svg", "circle");
    circle.setAttribute("cx", "2");
    circle.setAttribute("cy", "2");
    circle.setAttribute("r", "2");
    circle.setAttribute("fill", "currentColor");
    dot.appendChild(circle);
    return dot;
  };
  const makeStar = () => {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", "M11.26 2.86c.38-1.15 2-1.15 2.38 0l1.89 5.83h6.12c1.2 0 1.71 1.54.73 2.25l-4.95 3.6 1.9 5.82a1.25 1.25 0 0 1-1.93 1.4l-4.95-3.6-4.95 3.6c-.98.7-2.3-.25-1.92-1.4l1.89-5.82-4.95-3.6a1.25 1.25 0 0 1 .73-2.25h6.12l1.9-5.83Z");
    svg.appendChild(path);
    return svg;
  };

  const accessoryLabelsFor = (metadata) => {
    const labels = [];
    if (typeof metadata.subtitle === "string" && metadata.subtitle.trim()) labels.push(metadata.subtitle.trim());
    if (Array.isArray(metadata.accessory_text)) {
      labels.push(...metadata.accessory_text.filter((item) => typeof item === "string" && item.trim()).map((item) => item.trim()));
    }
    const unique = [...new Set(labels)];
    // For badges with a description but no configured subtitle, still show the
    // native-style unlocked state rather than leaving a blank identity line.
    if (!unique.length && (metadata.detail_description || metadata.detail_label || metadata.name)) unique.push("Unlocked");
    return unique;
  };

  // Same milestones and tier artwork as the native Nitro progress card. The
  // timeline is only synthesized when the client hasn't already rendered one.
  const nitroMilestones = [
    { label: "Starter", badgeName: "Nitro Starter", duration: "Nitro", months: 0, icon: "f61ddf640d11d9bdfaf9de265eb862edf28986b659e545f293b54adf229433af.svg" },
    { label: "Bronze", badgeName: "Nitro 1 month: Bronze", duration: "1 month", months: 1, icon: "9226534d23ce85818ab0a768771c3083eaaa640c1ae5224b933945f0deefc310.svg" },
    { label: "Silver", badgeName: "Nitro 3 months: Silver", duration: "3 months", months: 3, icon: "8b4b79fdb42105846a2f238bf24e64bc7ff7f1c8f5b1f23f33354eaf2be152b8.svg" },
    { label: "Gold", badgeName: "Nitro 6 months: Gold", duration: "6 months", months: 6, icon: "8adb5e57de66f9e2bf9b764fb973a47fb3552466f0c32ed73b0f503c286abd98.svg" },
    { label: "Platinum", badgeName: "Nitro 1 year: Platinum", duration: "1 year", months: 12, icon: "79b503085598b92dba50758bca96744efd6255155eadf85a53f3b96e80cf1884.svg" },
    { label: "Diamond", badgeName: "Nitro 2 years: Diamond", duration: "2 years", months: 24, icon: "75f77bbb354870ee41d9dd0973994e4f143fe429e418695c05e1530902b61dd5.svg" },
    { label: "Emerald", badgeName: "Nitro 3 years: Emerald", duration: "3 years", months: 36, icon: "1619408cf7b7dba0a006701e4bc6e407e6b39de092c5b77f6f9f78e94de78bf4.svg" },
    { label: "Ruby", badgeName: "Nitro 5 years: Ruby", duration: "5 years", months: 60, icon: "21a7703be2d8407380960daa610d47299f4aeab889a1d1a615886771f669fa8a.svg" },
    { label: "Opal", badgeName: "Nitro 6+ years: Opal", duration: "6+ years", months: 72, icon: "6aa7b974e34694c46a1cdfff1778d4f033a6eb4ea1a000bc22d11860d3ed3215.svg" },
  ];

  function attachNitroIconFallback(image, tier) {
    if (image.dataset.dawgcordFallbackAttached === "true") return;
    image.dataset.dawgcordFallbackAttached = "true";
    image.dataset.dawgcordIconFallback = "0";
    image.addEventListener("error", () => {
      if (image.dataset.dawgcordIconFallback !== "0") {
        image.style.visibility = "hidden";
        return;
      }
      image.dataset.dawgcordIconFallback = "1";
      const tierMetadata = badges.get(key(tier.badgeName || `Nitro ${tier.label}`));
      const iconHash = typeof tierMetadata?.icon === "string" ? tierMetadata.icon.replace(/\.(?:png|webp|svg|jpe?g)$/i, "") : "";
      if (iconHash) image.src = `${location.origin}/badge-icons/${iconHash}.png`;
      else image.style.visibility = "hidden";
    });
  }

  function ensureNitroTimeline(panel, metadata) {
    const months = metadata.milestone_months;
    const isNitro = typeof months === "number" && Number.isFinite(months);
    if (!isNitro) {
      panel.querySelectorAll(".dawgcord-nitro-timeline").forEach((node) => node.remove());
      return;
    }
    const nativeGrid = panel.querySelector('[class*="tierTimelineGrid"]');
    if (nativeGrid) {
      for (const item of nativeGrid.querySelectorAll('[role="listitem"]')) {
        const label = item.querySelector('[class*="tierTimelineTextLine"]')?.textContent?.trim() || "";
        const tier = nitroMilestones.find((candidate) => normalize(candidate.label) === normalize(label));
        const image = item.querySelector('img[class*="tierTimelineIcon"]');
        if (tier && image) attachNitroIconFallback(image, tier);
      }
      return;
    }
    if (panel.querySelector(".dawgcord-nitro-timeline")) return;

    const card = panel.querySelector('[class*="descriptionCard__"]');
    if (!card) return;
    const extras = document.createElement("div");
    extras.className = "descriptionCardExtras__6f97a dawgcord-nitro-timeline";

    const divider = document.createElement("div");
    divider.className = "divider__1de9c";
    extras.appendChild(divider);

    const heading = document.createElement("div");
    heading.className = "defaultColor__4bd52 text-sm/medium_cf4812 dawgcord-nitro-timeline-heading";
    heading.setAttribute("data-text-variant", "text-sm/medium");
    heading.style.color = "var(--text-default)";
    heading.textContent = "Nitro subscription progress";
    extras.appendChild(heading);

    const grid = document.createElement("div");
    grid.className = "tierTimelineGrid__64bbc dawgcord-nitro-tier-grid";
    grid.setAttribute("role", "list");
    grid.setAttribute("aria-label", "Nitro subscription milestones");

    for (const tier of nitroMilestones) {
      const unlocked = tier.months <= months;
      const item = document.createElement("div");
      item.className = `tierTimelineItem__64bbc dawgcord-nitro-tier-item${unlocked ? " dawgcord-nitro-tier-unlocked" : " dawgcord-nitro-tier-locked"}`;
      item.setAttribute("role", "listitem");
      item.dataset.tier = tier.label.toLowerCase();
      if (tier.months === months) item.setAttribute("aria-current", "step");

      const image = document.createElement("img");
      image.className = "tierTimelineIcon__64bbc";
      image.alt = "";
      image.setAttribute("aria-hidden", "true");
      image.setAttribute("draggable", "false");
      image.src = `https://cdn.discordapp.com/assets/content/${tier.icon}`;
      attachNitroIconFallback(image, tier);
      item.appendChild(image);

      const textGroup = document.createElement("div");
      textGroup.className = "tierTimelineText__64bbc";
      const name = document.createElement("div");
      name.className = "text-xs/semibold_cf4812 tierTimelineTextLine__64bbc";
      name.style.color = "var(--text-default)";
      name.textContent = tier.label;
      textGroup.appendChild(name);
      const duration = document.createElement("div");
      duration.className = "text-xs/normal_cf4812 tierTimelineTextLine__64bbc";
      duration.style.color = "var(--text-subtle)";
      duration.textContent = tier.duration;
      textGroup.appendChild(duration);
      const status = document.createElement("span");
      status.className = "dawgcord-nitro-tier-status";
      status.textContent = unlocked ? "Unlocked" : "Locked";
      textGroup.appendChild(status);
      item.appendChild(textGroup);
      grid.appendChild(item);
    }
    extras.appendChild(grid);
    card.appendChild(extras);
  }

  function panelPresentationMatches(panel, title, metadata, signature) {
    if (panel.dataset.dawgcordBadgeSignature !== signature) return false;
    if (metadata.name && key(title.textContent) !== key(metadata.name)) return false;

    const titleGroup = panel.querySelector('[class*="badgeTitleGroup"]') || title.parentElement;
    const line = titleGroup?.querySelector('[class*="badgeAccessoryLine"], .dawgcord-badge-accessory-line');
    if (!line) return false;

    const expectedLabels = accessoryLabelsFor(metadata);
    const renderedLabels = [...line.querySelectorAll('.dawgcord-badge-accessory-text')]
      .map((item) => item.textContent.trim());
    if (JSON.stringify(renderedLabels) !== JSON.stringify(expectedLabels)) return false;

    const rarity = typeof metadata.rarity === "string" ? metadata.rarity.trim() : "";
    const expectsRarity = Boolean(rarity && rarity.toLowerCase() !== "none");
    const chip = line.querySelector('.dawgcord-badge-rarity');
    if (expectsRarity) {
      const rarityKey = normalize(rarity).replace(/[^a-z]/g, "") || "common";
      if (!chip || chip.dataset.rarity !== rarityKey) return false;
      if (chip.querySelector('.label_c2b88c')?.textContent.trim() !== rarity) return false;
      const needsNativeClass = ["rare", "epic", "mythic"].includes(rarityKey);
      if (chip.classList.contains(`rarity-${rarityKey}_c2b88c`) !== needsNativeClass) return false;
    } else if (chip) return false;

    const expectedHeading = metadata.detail_label?.trim() || (metadata.is_legacy ? "Legacy Badge" : "");
    const currentHeading = panel.querySelector('.dawgcord-badge-detail-label, [class*="legacyLabel"]');
    if (expectedHeading) {
      if (!currentHeading || currentHeading.textContent.trim() !== expectedHeading) return false;
      if (!currentHeading.closest('[class*="descriptionTextGroup"]')) return false;
    } else if (currentHeading) return false;

    const expectedDescription = metadata.detail_description?.trim() || "";
    const description = panel.querySelector(descriptionTextSelector);
    if (expectedDescription && description?.textContent.trim() !== expectedDescription) return false;
    if (typeof metadata.milestone_months === "number" && !panel.querySelector('[class*="tierTimelineGrid"]')) return false;
    // A notice only counts as rendered when exactly one notice is inside the
    // description card and its content is the patch's normalized notice. A
    // stale copy outside the card must never make the panel look complete.
    const noticeMatches = badgeNoticePresentationMatches(panel, metadata);
    if (!noticeMatches) return false;
    return true;
  }

  // Avoid `[class*="descriptionText"]`: that also matches descriptionTextGroup,
  // whose textContent replacement destroys the actual text element and its color styles.
  const descriptionTextSelector = '[class*="descriptionText__"]';
  function restoreNativeDetailText(panel) {
    panel.querySelectorAll(descriptionTextSelector).forEach((node) => {
      const patchedText = node.dataset.dawgcordPatchedText;
      const nativeText = node.dataset.dawgcordNativeText;
      const wasCreated = node.dataset.dawgcordCreatedDescription === "true";
      if (wasCreated) {
        node.remove();
        return;
      }
      if (nativeText !== undefined && patchedText !== undefined) {
        // If the client itself rerendered the node, keep its newest native text
        // rather than restoring a stale snapshot from the previous badge.
        if (node.textContent.trim() === patchedText) node.textContent = nativeText;
      }
      delete node.dataset.dawgcordNativeText;
      delete node.dataset.dawgcordPatchedText;
    });
  }

  function restoreNativeAccessoryLine(panel) {
    const line = panel.querySelector('[class*="badgeAccessoryLine"], .dawgcord-badge-accessory-line');
    if (!line || line.dataset.dawgcordNativeHtml === undefined) return;
    const nativeHtml = line.dataset.dawgcordNativeHtml;
    const nativeClass = line.dataset.dawgcordNativeClass || "";
    const patchedHtml = line.dataset.dawgcordPatchedHtml;
    if (patchedHtml !== undefined && line.innerHTML !== patchedHtml) {
      // The client replaced the reused line while navigating. The current DOM is
      // the new badge's native baseline; don't restore the previous badge's labels.
      line.dataset.dawgcordNativeHtml = line.innerHTML;
      line.dataset.dawgcordNativeClass = line.className;
      line.dataset.dawgcordCreatedAccessoryLine = "false";
    } else if (line.dataset.dawgcordCreatedAccessoryLine === "true") {
      line.remove();
      return;
    } else {
      line.innerHTML = nativeHtml;
      line.className = nativeClass;
    }
    delete line.dataset.dawgcordNativeHtml;
    delete line.dataset.dawgcordNativeClass;
    delete line.dataset.dawgcordPatchedHtml;
    delete line.dataset.dawgcordPatchedClass;
    delete line.dataset.dawgcordCreatedAccessoryLine;
  }

  function clearStalePresentation(panel) {
    // Only clean up presentation owned by this patch. Unknown/native badges should
    // retain their own native rarity, legacy label, notice, and details.
    const hadPatched = Boolean(panel.dataset.dawgcordBadgeSignature);
    if (!hadPatched) return;
    restoreNativeAccessoryLine(panel);
    panel.querySelectorAll('.dawgcord-badge-rarity, .dawgcord-badge-detail-label, .dawgcord-nitro-timeline, .dawgcord-badge-notice').forEach((node) => node.remove());
    panel.querySelectorAll('[data-dawgcord-created-description-card="true"]').forEach((node) => node.remove());
    restoreNativeDetailText(panel);
    delete panel.dataset.dawgcordBadgeSignature;
  }

  function selectedBadgeIcon(panel) {
    const selected = [...document.querySelectorAll('[role="tab"][aria-selected="true"][aria-controls]')]
      .find((tab) => tab.getAttribute("aria-controls") === panel.id);
    const image = selected?.querySelector('img[class*="badgeSlotIcon"], img');
    const src = image?.currentSrc || image?.src || "";
    const filename = src.split("?")[0].split("/").pop() || "";
    return filename.replace(/\.(?:png|webp|svg|jpe?g)$/i, "").toLowerCase();
  }

  function selectedBadgeLabel(panel) {
    const selected = [...document.querySelectorAll('[role="tab"][aria-selected="true"][aria-controls]')]
      .find((tab) => tab.getAttribute("aria-controls") === panel.id);
    const label = String(selected?.getAttribute("aria-label") || "").trim();
    if (!label) return "";
    // Native Nitro tiles use labels such as "Nitro, Opal" rather than the
    // actual detail title "Nitro Opal".
    const parts = label.split(/,\s*/);
    if (parts.length > 1 && normalize(parts[0]) === "nitro") return `Nitro ${parts.slice(1).join(" ")}`;
    return label;
  }

  function nitroTierForLabel(label) {
    const normalized = normalize(label).replace(/^nitro,\s*/, "nitro ");
    if (!normalized.startsWith("nitro")) return undefined;
    return nitroMilestones.find((tier) => key(normalized) === key(tier.badgeName) || key(normalized) === key(`Nitro ${tier.label}`));
  }

  function applyNativeNitroGridIcons() {
    // Badge discovery uses Dawgcord's uploaded PNG artwork. Do not append an
    // SVG suffix to content-assets URLs (some native paths already end in .svg),
    // which produced broken names such as .svg.svg.
    document.querySelectorAll('[role="tab"][aria-label] img[class*="badgeSlotIcon"]').forEach((image) => {
      const tab = image.closest('[role="tab"][aria-label]');
      const tier = nitroTierForLabel(tab?.getAttribute("aria-label") || "");
      if (tier) {
        const currentSource = image.getAttribute("src") || "";
        const previousPatchedSource = image.dataset.dawgcordPatchedNitroSrc;
        if (image.dataset.dawgcordNativeNitroIcon === undefined) {
          image.dataset.dawgcordNativeNitroIcon = currentSource;
        } else if (previousPatchedSource && currentSource !== previousPatchedSource) {
          image.dataset.dawgcordNativeNitroIcon = currentSource;
        }
        const tierMetadata = badges.get(key(tier.badgeName));
        const iconValue = typeof tierMetadata?.icon === "string" ? tierMetadata.icon : "";
        const iconFile = iconValue.split("?")[0].split("/").pop() || "";
        const iconHash = iconFile.replace(/\.(?:png|webp|svg|jpe?g)$/i, "");
        if (!iconHash) return;
        const source = `${location.origin}/badge-icons/${iconHash}.png`;
        if (currentSource !== source) image.setAttribute("src", source);
        image.dataset.dawgcordPatchedNitroSrc = source;
      } else if (image.dataset.dawgcordNativeNitroIcon !== undefined) {
        const original = image.dataset.dawgcordNativeNitroIcon;
        const currentSource = image.getAttribute("src") || "";
        const previousPatchedSource = image.dataset.dawgcordPatchedNitroSrc;
        if (previousPatchedSource && currentSource === previousPatchedSource && original) image.setAttribute("src", original);
        delete image.dataset.dawgcordNativeNitroIcon;
        delete image.dataset.dawgcordPatchedNitroSrc;
      }
    });
  }

  function isPrideBadge(panel, title) {
    const titleText = String(title?.textContent || "").trim();
    const selectedName = selectedBadgeLabel(panel);
    const selectedTab = [...document.querySelectorAll('[role="tab"][aria-selected="true"][aria-controls]')]
      .find((tab) => tab.getAttribute("aria-controls") === panel.id);
    const labels = [titleText, selectedName, selectedTab?.getAttribute("aria-label") || ""];
    if (labels.some((value) => /\bpride\b/i.test(String(value || "")))) return true;
    const sources = [
      selectedTab?.querySelector('img[class*="badgeSlotIcon"], img')?.getAttribute("src") || "",
      panel.querySelector('img[class*="badgeGraphic"]')?.getAttribute("src") || "",
    ];
    return sources.some((src) => /(?:^|\/)badge-icons\/pride[_-]/i.test(src.split("?")[0]));
  }

  function removeViewYours(panel) {
    panel.querySelectorAll('[class*="badgeAccessoryLine"] button, .dawgcord-badge-accessory-line button').forEach((button) => {
      const label = normalize(button.textContent);
      if (label !== "view yours" && label !== "view your badges") return;
      const segment = button.closest('[class*="badgeAccessorySegment"], .dawgcord-badge-accessory-segment');
      (segment || button).remove();
    });
  }

  function metadataForPanel(panel, title) {
    const titleText = String(title?.textContent || "").trim();
    const selectedName = selectedBadgeLabel(panel);
    // Pride badges are native, intentionally detail-less badges. Never inject
    // rarity, descriptions, or the unavailable notice into them.
    if (isPrideBadge(panel, title)) return undefined;
    const titleName = key(titleText);
    const byName = badges.get(titleName);
    const bySelectedLabel = selectedName ? badges.get(key(selectedName)) : undefined;
    // When the selected tile has already changed but React is still reusing the
    // old panel title for a frame, trust the selected tab and then let the next
    // observer pass reconcile the title. This avoids carrying rarity across tabs.
    if (bySelectedLabel && (!byName || titleName !== key(bySelectedLabel.name))) return bySelectedLabel;
    if (byName) return byName;
    if (bySelectedLabel) return bySelectedLabel;
    // Badge titles can vary between the grid label and detail title. Match the
    // selected tile's icon to metadata as a stable fallback, especially for Nitro tiers.
    const icon = selectedBadgeIcon(panel);
    if (!icon) return undefined;
    for (const item of new Set(badges.values())) {
      if (typeof item.icon === "string" && item.icon.replace(/\.(?:png|webp|svg|jpe?g)$/i, "").toLowerCase() === icon) return item;
    }
    return undefined;
  }

  function createInfoIcon(panel) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.classList.add(findDocumentClass("icon__35859") || "icon__35859");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("role", "img");
    svg.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    svg.setAttribute("width", "24");
    svg.setAttribute("height", "24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("viewBox", "0 0 24 24");
    const circle = document.createElementNS("http://www.w3.org/2000/svg", "circle");
    circle.setAttribute("cx", "12"); circle.setAttribute("cy", "12"); circle.setAttribute("r", "10"); circle.setAttribute("fill", "transparent");
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("fill", "currentColor"); path.setAttribute("fill-rule", "evenodd");
    path.setAttribute("d", "M23 12a11 11 0 1 1-22 0 11 11 0 0 1 22 0Zm-9.5-4.75a1.25 1.25 0 1 1-2.5 0 1.25 1.25 0 0 1 2.5 0Zm-.77 3.96a1 1 0 1 0-1.96-.42l-1.04 4.86a2.77 2.77 0 0 0 4.31 2.83l.24-.17a1 1 0 1 0-1.16-1.62l-.24.17a.77.77 0 0 1-1.2-.79l1.05-4.86Z");
    path.setAttribute("clip-rule", "evenodd");
    svg.append(circle, path);
    return svg;
  }

  function fillUnavailableNoticeText(panel, textNode) {
    const prefix = "This badge is no longer available, but others are waiting. ";
    const suffix = " to see what you can unlock.";
    // Existing native notice markup can be seen on many legacy badges. Do not
    // rebuild the same children on every observer pass: that would generate
    // another childList mutation and can keep the badge modal busy indefinitely.
    if (textNode.dataset.dawgcordUnavailableNotice === "true"
      && textNode.textContent.trim() === `${prefix}View your badges${suffix}`
      && textNode.querySelector(".dawgcord-view-your-badges")) return;

    const anchorClass = `${findDocumentClass("anchor__14d82") || "anchor__14d82"} ${findDocumentClass("anchorUnderlineOnHover__14d82") || "anchorUnderlineOnHover__14d82"}`;
    textNode.replaceChildren(document.createTextNode(prefix));
    const link = document.createElement("a");
    link.className = `${anchorClass} dawgcord-view-your-badges`;
    link.setAttribute("role", "link");
    link.setAttribute("tabindex", "0");
    link.textContent = "View your badges";
    link.addEventListener("click", (event) => {
      event.preventDefault();
      const button = document.querySelector('[class*="directoryFooter"] button');
      button?.click();
    });
    link.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        const button = document.querySelector('[class*="directoryFooter"] button');
        button?.click();
      }
    });
    textNode.append(link, document.createTextNode(suffix));
    textNode.dataset.dawgcordUnavailableNotice = "true";
  }

  function badgeNoticePresentationMatches(panel, metadata) {
    const notices = [...panel.querySelectorAll('[class*="descriptionNotice"]')];
    const unavailable = metadata.is_unavailable === true;
    if (!unavailable) return notices.length === 0;
    if (notices.length !== 1) return false;

    const card = panel.querySelector('[class*="descriptionCard"]');
    const notice = notices[0];
    if (!card || !card.contains(notice)) return false;

    const textNode = notice.querySelector('[class*="text__35859"]');
    const expectedText = "This badge is no longer available, but others are waiting. View your badges to see what you can unlock.";
    return Boolean(
      textNode
      && textNode.dataset.dawgcordUnavailableNotice === "true"
      && textNode.textContent.trim() === expectedText
      && textNode.querySelector(".dawgcord-view-your-badges")
    );
  }

  function ensureBadgeNotice(panel, metadata) {
    const unavailable = metadata.is_unavailable === true;
    const notices = [...panel.querySelectorAll('[class*="descriptionNotice"]')];
    if (!unavailable) {
      // This is an explicit per-badge admin setting. Remove native as well as
      // injected notices when the saved setting is off.
      notices.forEach((node) => node.remove());
      return;
    }

    // Prefer the injected normalized notice, otherwise reuse the native one.
    // Older patches could leave one inside the card and another outside it.
    const existing = notices.find((node) => node.classList.contains("dawgcord-badge-notice"))
      || notices[0];
    notices.filter((node) => node !== existing).forEach((node) => node.remove());
    const details = panel.querySelector('[class*="badgeDetails"]');
    if (!details) return;
    const card = details.querySelector('[class*="descriptionCard"]');
    if (existing) {
      // Always move the sole notice into the description card. Checking only
      // its parent against `details` was insufficient: a stale notice could be
      // outside the card and cause panelPresentationMatches to short-circuit.
      existing.classList.add("dawgcord-badge-notice");
      if (card && !card.contains(existing)) card.appendChild(existing);
      const textNode = existing.querySelector('[class*="text__35859"]');
      if (textNode) fillUnavailableNoticeText(panel, textNode);
      else {
        const container = existing.querySelector('[class*="innerContainer"]') || existing;
        const text = document.createElement("div");
        text.className = `${findDocumentClass("text__35859") || "text__35859"} text-sm/medium_cf4812 dawgcord-badge-notice-text`;
        text.style.color = "var(--text-default)";
        text.setAttribute("data-text-variant", "text-sm/medium");
        container.appendChild(text);
        fillUnavailableNoticeText(panel, text);
      }
      return;
    }
    const notice = document.createElement("div");
    notice.className = `${findDocumentClass("descriptionNotice__") || "descriptionNotice__6db38"} dawgcord-badge-notice`;
    const container = document.createElement("div");
    container.className = `${findDocumentClass("container__35859") || "container__35859"} info__35859 dawgcord-badge-notice-container`;
    const inner = document.createElement("div");
    inner.className = `${findDocumentClass("innerContainer__35859") || "innerContainer__35859"} dawgcord-badge-notice-inner`;
    const iconWrap = document.createElement("div");
    iconWrap.className = `${findDocumentClass("iconDiv__35859") || "iconDiv__35859"} dawgcord-badge-notice-icon`;
    iconWrap.appendChild(createInfoIcon(panel));
    const text = document.createElement("div");
    text.className = `${findDocumentClass("text__35859") || "text__35859"} text-sm/medium_cf4812 dawgcord-badge-notice-text`;
    text.style.color = "var(--text-default)";
    text.setAttribute("data-text-variant", "text-sm/medium");
    inner.append(iconWrap, text);
    container.appendChild(inner);
    notice.appendChild(container);
    // Keep the availability notice inside the badge's description card, like
    // the native layout, instead of creating a second card outside it.
    const descriptionCard = details.querySelector('[class*="descriptionCard"]');
    (descriptionCard || details).appendChild(notice);
    fillUnavailableNoticeText(panel, text);
  }

  function ensureDetailHeading(panel, metadata) {
    const headingText = typeof metadata.detail_label === "string" && metadata.detail_label.trim()
      ? metadata.detail_label.trim()
      : metadata.is_legacy ? "Legacy Badge" : "";
    const existingLabels = [...panel.querySelectorAll('.dawgcord-badge-detail-label, [class*="legacyLabel"]')];
    if (!headingText) {
      existingLabels.forEach((node) => node.remove());
      panel.querySelectorAll('[class*="descriptionCardHeaderStacked"]').forEach((header) => {
        if (!header.querySelector('[class*="legacyLabel"], .dawgcord-badge-detail-label') && header.querySelector("button")) {
          header.classList.remove(findDocumentClass("descriptionCardHeaderStacked__") || "descriptionCardHeaderStacked__6db38");
        }
      });
      return;
    }

    const details = panel.querySelector('[class*="badgeDetails"]');
    if (!details) return;
    let card = details.querySelector('[class*="descriptionCard"]');
    if (!card) {
      card = document.createElement("div");
      card.dataset.dawgcordCreatedDescriptionCard = "true";
      card.className = findDocumentClass("descriptionCard__") || "descriptionCard__6db38";
      details.prepend(card);
    }
    let header = card.querySelector('[class*="descriptionCardHeader"]');
    if (!header) {
      header = document.createElement("div");
      header.className = findDocumentClass("descriptionCardHeader__") || "descriptionCardHeader__6db38";
      card.appendChild(header);
    }
    const stackedClass = findDocumentClass("descriptionCardHeaderStacked__") || "descriptionCardHeaderStacked__6db38";
    // Native headers with an action button keep the horizontal layout. Without a
    // button, the text/legacy label is stacked exactly like the reference client.
    if (header.querySelector("button")) header.classList.remove(stackedClass);
    else header.classList.add(stackedClass);

    let textGroup = header.querySelector('[class*="descriptionTextGroup"]');
    if (!textGroup) {
      textGroup = document.createElement("div");
      textGroup.className = findDocumentClass("descriptionTextGroup__") || "descriptionTextGroup__6db38";
      header.prepend(textGroup);
    }
    existingLabels.forEach((node) => node.remove());
    const label = document.createElement("div");
    label.className = `${findDocumentClass("text-xs/medium_") || "text-xs/medium_cf4812"} dawgcord-badge-detail-label`;
    label.setAttribute("data-text-variant", "text-xs/medium");
    label.style.color = "var(--text-subtle)";
    label.textContent = headingText;
    const description = textGroup.querySelector(descriptionTextSelector);
    if (description) textGroup.insertBefore(label, description);
    else textGroup.prepend(label);
  }

  function ensureDetailDescription(panel, metadata) {
    const text = typeof metadata.detail_description === "string" ? metadata.detail_description.trim() : "";
    if (!text) return;

    let description = panel.querySelector(descriptionTextSelector);
    if (!description) {
      const detailContainer = panel.querySelector('[class*="badgeDetails"]');
      if (!detailContainer) return;

      let card = detailContainer.querySelector('[class*="descriptionCard"]');
      if (!card) {
        card = document.createElement("div");
        card.dataset.dawgcordCreatedDescriptionCard = "true";
        card.className = findClass(detailContainer, "descriptionCard") || "descriptionCard__6db38";
        detailContainer.prepend(card);
      }

      let cardHeader = card.querySelector('[class*="descriptionCardHeader"]');
      if (!cardHeader) {
        cardHeader = document.createElement("div");
        cardHeader.className = findDocumentClass("descriptionCardHeader__") || "descriptionCardHeader__6db38";
        card.appendChild(cardHeader);
      }

      let textGroup = cardHeader.querySelector('[class*="descriptionTextGroup"]');
      if (!textGroup) {
        textGroup = document.createElement("div");
        textGroup.className = findDocumentClass("descriptionTextGroup__") || "descriptionTextGroup__6db38";
        cardHeader.prepend(textGroup);
      }

      description = document.createElement("div");
      description.dataset.dawgcordCreatedDescription = "true";
      description.className = `${findDocumentClass("text-sm/medium_") || "text-sm/medium_cf4812"} ${findDocumentClass("descriptionText__") || "descriptionText__6db38"}`;
      description.setAttribute("data-text-variant", "text-sm/medium");
      description.style.color = "var(--text-default)";
      textGroup.appendChild(description);
    }
    const previousPatchText = description.dataset.dawgcordPatchedText;
    if (previousPatchText !== undefined && description.textContent.trim() !== previousPatchText) {
      // The client updated this reused node after a tab switch; treat its current
      // content as the latest native baseline before applying our detail text.
      description.dataset.dawgcordNativeText = description.textContent;
    } else if (description.dataset.dawgcordCreatedDescription !== "true" && description.dataset.dawgcordNativeText === undefined) {
      description.dataset.dawgcordNativeText = description.textContent;
    }
    description.dataset.dawgcordPatchedText = text;
    // Match the native detail text element: the description uses --text-default,
    // not --text-subtle or inherited chip/accessory styling.
    description.style.color = "var(--text-default)";
    if (description.textContent.trim() !== text) description.textContent = text;
  }

  function applyPanel(panel) {
    if (!(panel instanceof HTMLElement)) return;
    const title = panel.querySelector('h2[class*="badgeTitle"]');
    if (!title) return;
    removeViewYours(panel);
    if (isPrideBadge(panel, title)) {
      clearStalePresentation(panel);
      // Pride badges should stay native and never inherit a legacy/unavailable card.
      panel.querySelectorAll('.dawgcord-badge-notice, [class*="descriptionNotice"]').forEach((node) => node.remove());
      removeViewYours(panel);
      return;
    }
    const metadata = metadataForPanel(panel, title);
    if (!metadata) {
      clearStalePresentation(panel);
      removeViewYours(panel);
      return;
    }

    const selectedTab = [...document.querySelectorAll('[role="tab"][aria-selected="true"][aria-controls]')]
      .find((tab) => tab.getAttribute("aria-controls") === panel.id);
    const signature = "v28:" + JSON.stringify([
      selectedTab?.id || "",
      selectedTab?.getAttribute("aria-label") || "",
      metadata.name,
      metadata.icon,
      metadata.is_legacy,
      metadata.is_unavailable,
      metadata.subtitle,
      metadata.accessory_text,
      metadata.rarity,
      metadata.detail_label,
      metadata.detail_description,
      metadata.notice,
      metadata.link,
      metadata.milestone_months,
    ]);
    if (panelPresentationMatches(panel, title, metadata, signature)) return;
    restoreNativeAccessoryLine(panel);
    restoreNativeDetailText(panel);
    panel.dataset.dawgcordBadgeSignature = signature;

    const selectedName = selectedBadgeLabel(panel);
    const titleMatchesSelected = !selectedName || key(title.textContent) === key(selectedName);
    if (metadata.name && titleMatchesSelected && key(title.textContent) !== key(metadata.name)) title.textContent = metadata.name;

    ensureDetailDescription(panel, metadata);
    ensureNitroTimeline(panel, metadata);

    const titleGroup = panel.querySelector('[class*="badgeTitleGroup"]') || title.parentElement;
    if (!titleGroup) return;
    let line = titleGroup.querySelector('[class*="badgeAccessoryLine"], .dawgcord-badge-accessory-line');
    const rows = titleGroup.querySelector('[class*="badgeAccessoryRows"]');
    const oldSegment = line?.querySelector('[class*="badgeAccessorySegment"]');
    const oldText = line?.querySelector('[class*="badgeAccessoryText"]');
    const oldDot = line?.querySelector('[class*="badgeAccessoryDot"]');
    const segmentClass = findClass(oldSegment, "badgeAccessorySegment");
    const textClass = findClass(oldText, "badgeAccessoryText");
    const textSizeClass = [...(oldText?.classList || [])].find((name) => name.startsWith("text-xs/medium")) || "text-xs/medium_cf4812";
    const dotClass = findClass(oldDot, "badgeAccessoryDot");
    if (!line) {
      line = document.createElement("div");
      line.dataset.dawgcordCreatedAccessoryLine = "true";
      if (rows) titleGroup.insertBefore(line, rows);
      else titleGroup.appendChild(line);
    } else if (rows && rows.contains(line)) {
      // Match the standard badge-details structure: the accessory line is a
      // direct child of badgeTitleGroup, not wrapped in badgeAccessoryRows.
      // The wrapper can apply an unwanted tinted/glowing background in this client.
      titleGroup.insertBefore(line, rows);
    }
    if (rows && !rows.children.length) rows.remove();
    if (line.dataset.dawgcordNativeHtml === undefined) {
      line.dataset.dawgcordNativeHtml = line.innerHTML;
      line.dataset.dawgcordNativeClass = line.className;
    }
    if (!line.className || !String(line.className).includes("badgeAccessoryLine")) line.className = "dawgcord-badge-accessory-line";
    line.replaceChildren();

    const cleanLabels = accessoryLabelsFor(metadata);
    cleanLabels.forEach((label, index) => {
      const segment = document.createElement("span");
      segment.className = `${segmentClass} dawgcord-badge-accessory-segment`.trim();
      if (index > 0) segment.appendChild(makeDot(dotClass));
      const text = document.createElement("span");
      text.className = `${textSizeClass} ${textClass} dawgcord-badge-accessory-text`.trim();
      text.textContent = label;
      segment.appendChild(text);
      line.appendChild(segment);
    });

    // A configured "None" is a true opt-out: do not render a chip or a separator dot.
    const rarity = typeof metadata.rarity === "string" ? metadata.rarity.trim() : "";
    if (rarity && rarity.toLowerCase() !== "none") {
      const raritySegment = document.createElement("span");
      raritySegment.className = `${segmentClass} dawgcord-badge-accessory-segment`.trim();
      if (cleanLabels.length) raritySegment.appendChild(makeDot(dotClass));
      const chip = document.createElement("span");
      const rarityKey = normalize(rarity).replace(/[^a-z]/g, "") || "common";
      chip.className = `defaultColor__4bd52 experimental/body-xs/semibold_cf4812 badge_c2b88c dawgcord-badge-rarity`;
      if (["rare", "epic", "mythic"].includes(rarityKey)) {
        // These tiers have native rarity rules, including Discord-compatible gradients.
        chip.classList.add(`rarity-${rarityKey}_c2b88c`);
      }
      chip.dataset.rarity = rarityKey;
      chip.appendChild(makeStar());
      const rarityLabel = document.createElement("span");
      rarityLabel.className = "label_c2b88c";
      rarityLabel.textContent = rarity;
      chip.appendChild(rarityLabel);
      raritySegment.appendChild(chip);
      line.appendChild(raritySegment);
    }
    line.dataset.dawgcordPatchedHtml = line.innerHTML;
    line.dataset.dawgcordPatchedClass = line.className;
    removeViewYours(panel);

    ensureDetailHeading(panel, metadata);
    ensureBadgeNotice(panel, metadata);
  }

  // The badge-directory announcement popover uses upstream client content
  // assets, but the self-hosted CDN base can point at Dawgcord itself. Those
  // files are not uploaded badge icons, so /badge-icons is not the right route.
  // Rewrite only this announcement's content-assets URLs to Discord's static
  // CDN. If an upstream asset has disappeared too, hide it rather than leaving
  // the browser's broken-image glyph in the popover.
  const badgeAnnouncementPopoverSelector = '[data-mana-component="popover"]';
  function rewriteContentAssetUrl(value) {
    if (!value) return value;
    try {
      const url = new URL(value, location.origin);
      if (url.origin !== location.origin || !url.pathname.startsWith("/content-assets/")) return value;
      url.protocol = "https:";
      url.hostname = "cdn.discordapp.com";
      url.port = "";
      return url.href;
    } catch {
      return value;
    }
  }

  function rewriteContentAssetSrcset(value) {
    if (!value) return value;
    return value.split(",").map((candidate) => {
      const trimmed = candidate.trim();
      if (!trimmed) return trimmed;
      const match = trimmed.match(/^(\S+)(\s+\d+(?:\.\d+)?x)?$/i);
      if (!match) return trimmed;
      return `${rewriteContentAssetUrl(match[1])}${match[2] || ""}`;
    }).join(", ");
  }

  function isBadgeAnnouncementPopover(popover) {
    if (!(popover instanceof Element)) return false;
    const heading = popover.querySelector('h1, h2, h3, [role="heading"]');
    const headingText = normalize(heading?.textContent || "");
    const hasBrowseButton = [...popover.querySelectorAll("button")]
      .some((button) => normalize(button.textContent).includes("browse badges"));
    return headingText.includes("new badges just dropped") && hasBrowseButton;
  }

  function repairBadgeAnnouncementPopover(popover) {
    if (!isBadgeAnnouncementPopover(popover)) return;
    popover.querySelectorAll("img[src*='/content-assets/'], img[srcset*='/content-assets/']").forEach((image) => {
      if (image.dataset.dawgcordContentAssetRepair === "done") return;
      const oldSrc = image.getAttribute("src") || "";
      const oldSrcset = image.getAttribute("srcset") || "";
      const newSrc = rewriteContentAssetUrl(oldSrc);
      const newSrcset = rewriteContentAssetSrcset(oldSrcset);
      if (newSrc === oldSrc && newSrcset === oldSrcset) return;

      image.dataset.dawgcordContentAssetRepair = "done";
      image.addEventListener("error", () => {
        image.dataset.dawgcordContentAssetRepair = "failed";
        image.removeAttribute("srcset");
        image.style.display = "none";
      }, { once: true });
      if (newSrcset !== oldSrcset) image.setAttribute("srcset", newSrcset);
      if (newSrc !== oldSrc) image.setAttribute("src", newSrc);
    });
  }

  function scanBadgeAnnouncementPopovers(root = document) {
    if (!(root instanceof Element || root instanceof Document)) return;
    if (root instanceof Element && root.matches(badgeAnnouncementPopoverSelector)) {
      repairBadgeAnnouncementPopover(root);
    }
    root.querySelectorAll(badgeAnnouncementPopoverSelector).forEach(repairBadgeAnnouncementPopover);
    if (root instanceof Element) {
      const parentPopover = root.closest(badgeAnnouncementPopoverSelector);
      if (parentPopover) repairBadgeAnnouncementPopover(parentPopover);
    }
  }

  const contentAssetObserver = new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      if (mutation.type === "attributes") {
        if (mutation.target instanceof Element) scanBadgeAnnouncementPopovers(mutation.target);
        continue;
      }
      for (const node of mutation.addedNodes) {
        if (node instanceof Element) scanBadgeAnnouncementPopovers(node);
      }
    }
  });
  contentAssetObserver.observe(document.documentElement, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ["src", "srcset"],
  });
  scanBadgeAnnouncementPopovers();

  const enhance = () => {
    applyNativeNitroGridIcons();
    document.querySelectorAll('#badge-details, [role="tabpanel"][id^="badge-details"]').forEach(applyPanel);
    scanBadgeAnnouncementPopovers();
  };
  const start = () => {
    loadMetadata(currentSelectedBadgeName()).then(scheduleEnhance);
    enhance();
  };

  // Only react to mutations that can actually change badge selection/content.
  // The previous document-wide childList/characterData/src observer also saw
  // this patch's own inserted labels, accessory segments, notices and SVG src
  // changes. That feedback could re-run enhance repeatedly and freeze the tab.
  const patchOwnedSurfaceSelector = [
    ".dawgcord-badge-notice",
    ".dawgcord-nitro-timeline",
    ".dawgcord-badge-accessory-line",
    ".dawgcord-badge-accessory-segment",
    ".dawgcord-badge-accessory-text",
    ".dawgcord-badge-rarity",
    ".dawgcord-badge-detail-label",
    ".dawgcord-view-your-badges",
    "[class*='badgeAccessoryLine']",
    "[class*='badgeTitleGroup']",
    "[class*='descriptionTextGroup']",
    "[class*='descriptionNotice']",
  ].join(",");
  const badgeUiSelector = '#badge-details, [class*="directoryPanel"], [class*="badgeGrid"], [role="tab"][aria-controls="badge-details"]';

  function nodeContainsBadgeUi(node) {
    if (!(node instanceof Element)) return false;
    return node.matches(badgeUiSelector) || Boolean(node.querySelector(badgeUiSelector));
  }

  function relevantMutation(mutation) {
    const target = mutation.target instanceof Element ? mutation.target : mutation.target.parentElement;
    if (!target) return false;

    if (mutation.type === "attributes") {
      // Only selection/label changes on badge directory tabs matter. Never
      // observe img[src] because this patch also swaps Nitro SVG icon sources.
      return target.matches('[role="tab"]')
        && Boolean(target.closest('[class*="badgeGrid"], [class*="directoryPanel"], [data-list-id*="badge-directory"]'));
    }

    // When React changes the selected badge in-place, textContent on the title
    // is a childList mutation on the h2 itself. This is the one internal detail
    // node that we must always observe.
    if (target.matches('h2[class*="badgeTitle"]')) return true;

    // Our own presentation edits happen inside these nodes. Ignore them so they
    // cannot schedule another full scan of the whole document.
    if (target.closest(patchOwnedSurfaceSelector)) return false;

    if (target.closest("#badge-details")) return true;
    if (target.closest('[class*="directoryPanel"], [class*="badgeGrid"]')) return true;

    // The modal is often inserted as one large subtree. Detect only additions or
    // removals containing the badge directory/details UI, not unrelated chat UI.
    if (mutation.type === "childList") {
      return [...mutation.addedNodes, ...mutation.removedNodes].some(nodeContainsBadgeUi);
    }
    return false;
  }

  let enhanceScheduled = false;
  function scheduleEnhance() {
    if (enhanceScheduled) return;
    enhanceScheduled = true;
    const run = () => {
      enhanceScheduled = false;
      enhance();
    };
    if (typeof requestAnimationFrame === "function") requestAnimationFrame(run);
    else setTimeout(run, 32);
  }

  const observer = new MutationObserver((mutations) => {
    if (!mutations.some(relevantMutation)) return;
    scheduleEnhance();
    loadMetadata(currentSelectedBadgeName()).then(scheduleEnhance);
  });
  observer.observe(document.documentElement, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ["aria-selected", "aria-label", "aria-controls"],
  });
  document.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    const button = target?.closest('#badge-details [class*="descriptionCardHeader"] button');
    if (!button || button.getAttribute("aria-label") === "Close") return;
    const panel = button.closest("#badge-details");
    const title = panel?.querySelector('h2[class*="badgeTitle"]');
    const metadata = title ? metadataForPanel(panel, title) : undefined;
    const href = metadata?.link;
    if (!href || !/^https?:\/\//i.test(href)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    window.open(href, "_blank", "noopener,noreferrer");
  }, true);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, { once: true });
  else start();
})();
