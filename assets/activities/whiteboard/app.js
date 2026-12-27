(() => {
  const { h, svg, fill } = Room;
  const room = Room.start({
    name: "Whiteboard",
    title: "title",
    strings: {
      en: {
        title: "Whiteboard",
        select: "Select (V)",
        hand: "Pan (H)",
        pen: "Pen (P)",
        highlighter: "Highlighter (M)",
        eraser: "Eraser (E)",
        text: "Text (T)",
        note: "Sticky note (N)",
        shape: "Shapes (R)",
        image: "Image (I)",
        sticker: "Stickers (S)",
        undo: "Undo (Ctrl+Z)",
        redo: "Redo (Ctrl+Shift+Z)",
        fillShape: "Filled",
        outline: "Outline",
        boards: "Boards",
        newBoard: "New board",
        newBoardName: "Board name",
        rename: "Rename",
        delete: "Delete",
        deleteBoard: "Delete this board for everyone?",
        clearBoard: "Clear board",
        clearConfirm: "Remove everything from this board for everyone?",
        open: "Open",
        current: "Open now",
        by: "by {name}",
        updated: "updated {when}",
        share: "Save & share",
        downloadPng: "Download as PNG",
        copyImage: "Copy image",
        copiedImage: "Image copied",
        sendChat: "Send image to the chat",
        exportFile: "Save board file (.json)",
        importFile: "Load board file",
        imported: "Board file loaded",
        badFile: "That isn't a whiteboard file.",
        exporting: "Preparing image…",
        addedBy: "Added by {name}",
        duplicate: "Duplicate (Ctrl+D)",
        front: "Bring to front",
        back: "Send to back",
        removeItem: "Delete (Del)",
        fit: "Fit to content",
        zoomIn: "Zoom in",
        zoomOut: "Zoom out",
        board_full: "This board is full. Delete something or start a new board.",
        too_many_boards: "This channel has too many boards.",
        only_creator: "Only the person who created this board can delete it.",
        unsupported_image: "Use a PNG, JPEG, GIF or WebP image.",
        uploading: "Uploading image…",
        typeHere: "Type something…",
        confirm: "Confirm",
        emptyBoard: "Nothing to save yet.",
        savedHint: "Boards save automatically and stay in this channel for 90 days after the last change.",
        font_sans: "Sans",
        font_serif: "Serif",
        font_mono: "Mono",
        font_hand: "Hand",
        justNow: "just now",
        minutesAgo: "{n} min ago",
        hoursAgo: "{n} h ago",
        daysAgo: "{n} days ago",
      },
      hu: {
        title: "Tábla",
        select: "Kijelölés (V)",
        hand: "Mozgatás (H)",
        pen: "Toll (P)",
        highlighter: "Kiemelő (M)",
        eraser: "Radír (E)",
        text: "Szöveg (T)",
        note: "Cetli (N)",
        shape: "Alakzatok (R)",
        image: "Kép (I)",
        sticker: "Matricák (S)",
        undo: "Visszavonás (Ctrl+Z)",
        redo: "Újra (Ctrl+Shift+Z)",
        fillShape: "Kitöltött",
        outline: "Körvonal",
        boards: "Táblák",
        newBoard: "Új tábla",
        newBoardName: "Tábla neve",
        rename: "Átnevezés",
        delete: "Törlés",
        deleteBoard: "Törlöd ezt a táblát mindenkinek?",
        clearBoard: "Tábla ürítése",
        clearConfirm: "Mindent törölsz erről a tábláról mindenkinek?",
        open: "Megnyitás",
        current: "Most nyitva",
        by: "készítette: {name}",
        updated: "frissítve {when}",
        share: "Mentés és megosztás",
        downloadPng: "Letöltés PNG-ként",
        copyImage: "Kép másolása",
        copiedImage: "Kép kimásolva",
        sendChat: "Kép küldése a chatbe",
        exportFile: "Táblafájl mentése (.json)",
        importFile: "Táblafájl betöltése",
        imported: "Táblafájl betöltve",
        badFile: "Ez nem táblafájl.",
        exporting: "Kép készítése…",
        addedBy: "Hozzáadta: {name}",
        duplicate: "Másolat (Ctrl+D)",
        front: "Előre hozás",
        back: "Hátra küldés",
        removeItem: "Törlés (Del)",
        fit: "Mindent mutat",
        zoomIn: "Nagyítás",
        zoomOut: "Kicsinyítés",
        board_full: "Megtelt a tábla. Törölj valamit vagy kezdj új táblát.",
        too_many_boards: "Ebben a csatornában túl sok tábla van.",
        only_creator: "Csak az törölheti a táblát, aki létrehozta.",
        unsupported_image: "PNG, JPEG, GIF vagy WebP képet használj.",
        uploading: "Kép feltöltése…",
        typeHere: "Írj valamit…",
        confirm: "Megerősítés",
        emptyBoard: "Még nincs mit menteni.",
        savedHint: "A táblák maguktól mentődnek, és az utolsó módosítás után 90 napig megmaradnak ebben a csatornában.",
        font_sans: "Sima",
        font_serif: "Talpas",
        font_mono: "Gépírás",
        font_hand: "Kézírás",
        justNow: "épp most",
        minutesAgo: "{n} perce",
        hoursAgo: "{n} órája",
        daysAgo: "{n} napja",
      },
    },
  });
  const { t } = room;

  const ICONS = {
    select: '<svg viewBox="0 0 24 24"><path d="M5 3l14 8-6 1.5L10 19z"/></svg>',
    hand: '<svg viewBox="0 0 24 24"><path d="M8 11V5.5a1.5 1.5 0 0 1 3 0V10m0-4.5v-1a1.5 1.5 0 0 1 3 0V10m0-4a1.5 1.5 0 0 1 3 0v6m0-3a1.5 1.5 0 0 1 3 0v4.5A7.5 7.5 0 0 1 12.5 21h-.6a7 7 0 0 1-5.5-2.7L3.7 15a1.6 1.6 0 0 1 2.4-2.1L8 14.5"/></svg>',
    pen: '<svg viewBox="0 0 24 24"><path d="M4 20l4-1 11-11-3-3L5 16z"/><path d="M14 6l3 3"/></svg>',
    highlighter: '<svg viewBox="0 0 24 24"><path d="M9 15l-3 3h5l1.5-1.5M9 15l7.5-11 3.5 3.5L9 15zM9 15l3 3"/><path d="M3 21h18"/></svg>',
    eraser: '<svg viewBox="0 0 24 24"><path d="M15.5 4.5 20 9a1.5 1.5 0 0 1 0 2.1L12.6 18.5H8.4L4 14.1a1.5 1.5 0 0 1 0-2.1L13.4 4.5a1.5 1.5 0 0 1 2.1 0Z"/><path d="M9 9.5 15 15.5M12.6 18.5H20"/></svg>',
    text: '<svg viewBox="0 0 24 24"><path d="M5 6V4h14v2M12 4v16M9 20h6"/></svg>',
    note: '<svg viewBox="0 0 24 24"><path d="M4 4h16v10l-6 6H4z"/><path d="M14 20v-6h6"/></svg>',
    shape: '<svg viewBox="0 0 24 24"><rect x="3" y="11" width="9" height="9" rx="1"/><circle cx="16.5" cy="7.5" r="4.5"/></svg>',
    image: '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/></svg>',
    sticker: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M8.5 14.5a4.5 4.5 0 0 0 7 0M9 9.5h.01M15 9.5h.01"/></svg>',
    undo: '<svg viewBox="0 0 24 24"><path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg>',
    redo: '<svg viewBox="0 0 24 24"><path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/></svg>',
    trash: '<svg viewBox="0 0 24 24"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/></svg>',
    copy: '<svg viewBox="0 0 24 24"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/></svg>',
    front: '<svg viewBox="0 0 24 24"><rect x="8" y="8" width="12" height="12" rx="2" fill="currentColor"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/></svg>',
    back: '<svg viewBox="0 0 24 24"><rect x="4" y="4" width="12" height="12" rx="2" fill="currentColor"/><path d="M8 16v3a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1V9a1 1 0 0 0-1-1h-3"/></svg>',
    share: '<svg viewBox="0 0 24 24"><path d="M12 15V3M7 8l5-5 5 5"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg>',
    boards: '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="14" rx="2"/><path d="M8 21h8M12 18v3"/></svg>',
    chevron: '<svg viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg>',
    plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
    minus: '<svg viewBox="0 0 24 24"><path d="M5 12h14"/></svg>',
    fit: '<svg viewBox="0 0 24 24"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
  };
  const SHAPES = {
    rect: '<svg viewBox="0 0 24 24"><rect x="4" y="6" width="16" height="12" rx="1"/></svg>',
    ellipse: '<svg viewBox="0 0 24 24"><ellipse cx="12" cy="12" rx="8" ry="6"/></svg>',
    triangle: '<svg viewBox="0 0 24 24"><path d="M12 5l8 14H4z"/></svg>',
    diamond: '<svg viewBox="0 0 24 24"><path d="M12 3l8 9-8 9-8-9z"/></svg>',
    star: '<svg viewBox="0 0 24 24"><path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/></svg>',
    line: '<svg viewBox="0 0 24 24"><path d="M5 19 19 5"/></svg>',
    arrow: '<svg viewBox="0 0 24 24"><path d="M5 19 19 5M10 5h9v9"/></svg>',
  };
  const COLORS = ["#1e1f22", "#868e96", "#ffffff", "#e03131", "#f76707", "#fab005", "#2f9e44", "#12b886", "#1971c2", "#4dabf7", "#7048e8", "#e64980"];
  const NOTE_COLORS = ["#fff3bf", "#ffd8a8", "#ffc9c9", "#fcc2d7", "#d0bfff", "#a5d8ff", "#b2f2bb", "#e9ecef"];
  const SIZES = [2, 4, 8, 14, 24];
  const STICKERS = [..."😀😂🥳😍😎🤔😮😢😡👍👎👏🙌🔥⭐❤️💯✅❌❓❗💡🎉🎁🍕☕🐶🐱🦄🌈☀️🌙⚡🏆🎯🚀📌📎✏️📝"];
  const FONTS = { sans: '"gg sans", "Noto Sans", Arial, sans-serif', serif: 'Georgia, "Times New Roman", serif', mono: '"JetBrains Mono", Consolas, monospace', hand: '"Comic Sans MS", "Comic Neue", "Segoe Print", cursive' };
  const CURSOR_COLORS = ["#5865f2", "#eb459e", "#e67e22", "#23a55a", "#00a8fc", "#9b59b6", "#f23f43"];

  const canvas = document.getElementById("canvas");
  const ctx = canvas.getContext("2d");
  const els = {
    cursors: document.getElementById("cursors"),
    selection: document.getElementById("selection-ui"),
    boardBar: document.getElementById("board-bar"),
    shareBar: document.getElementById("share-bar"),
    tools: document.getElementById("tools"),
    style: document.getElementById("style-bar"),
    zoom: document.getElementById("zoom-bar"),
    panel: document.getElementById("panel"),
  };

  const store = {
    get(key, fallback) {
      try {
        const v = localStorage.getItem(`wb:${key}`);
        return v === null ? fallback : JSON.parse(v);
      } catch {
        return fallback;
      }
    },
    set(key, value) {
      try {
        localStorage.setItem(`wb:${key}`, JSON.stringify(value));
      } catch {}
    },
  };

  const S = {
    items: [],
    board: null,
    camera: { x: 0, y: 0, zoom: 1 },
    tool: "pen",
    shape: store.get("shape", "rect"),
    color: store.get("color", COLORS[0]),
    noteColor: store.get("noteColor", NOTE_COLORS[0]),
    size: store.get("size", 4),
    fill: store.get("fill", false),
    font: store.get("font", "sans"),
    selection: new Set(),
    history: [],
    future: [],
    cursors: new Map(),
    panel: null,
    editing: null,
    ready: false,
  };
  const uid = () => `${room.clientId.slice(0, 6)}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const byId = (id) => S.items.find((item) => item.id === id);

  let queue = Promise.resolve();
  const post = (path, json) => (queue = queue.then(() => room.api(path, { json })));

  const record = (undo, redo) => {
    S.history.push({ undo, redo });
    if (S.history.length > 200) S.history.shift();
    S.future = [];
    renderTools();
  };

  const applyOps = (ops) => {
    for (const op of ops) {
      if (op.kind === "add") {
        const items = op.items.filter((item) => !byId(item.id)).map((item) => structuredClone(item));
        if (!items.length) continue;
        const index = Math.min(op.index ?? S.items.length, S.items.length);
        S.items.splice(index, 0, ...items);
        post("/items", { items: items.map((item) => ({ ...item, restore: true })), index });
      } else if (op.kind === "delete") {
        const ids = new Set(op.ids);
        S.items = S.items.filter((item) => !ids.has(item.id));
        for (const id of ids) S.selection.delete(id);
        post("/items/delete", { ids: op.ids });
      } else if (op.kind === "update") {
        const updates = op.updates.filter((u) => byId(u.id));
        for (const u of updates) Object.assign(byId(u.id), structuredClone(u.patch));
        if (updates.length) post("/items/update", { updates });
      }
    }
    draw();
    renderSelection();
  };

  const doAdd = (items) => {
    const index = S.items.length;
    applyOps([{ kind: "add", items, index }]);
    record([{ kind: "delete", ids: items.map((i) => i.id) }], [{ kind: "add", items: structuredClone(items), index }]);
  };
  const doDelete = (ids) => {
    const removed = S.items.map((item, index) => ({ item, index })).filter(({ item }) => ids.includes(item.id));
    if (!removed.length) return;
    applyOps([{ kind: "delete", ids }]);
    record(
      removed.map(({ item, index }) => ({ kind: "add", items: [structuredClone(item)], index })),
      [{ kind: "delete", ids }],
    );
  };
  const doUpdate = (before, after) => {
    applyOps([{ kind: "update", updates: after }]);
    record([{ kind: "update", updates: before }], [{ kind: "update", updates: after }]);
  };
  const undo = () => {
    const entry = S.history.pop();
    if (!entry) return;
    applyOps(entry.undo);
    S.future.push(entry);
    renderTools();
  };
  const redo = () => {
    const entry = S.future.pop();
    if (!entry) return;
    applyOps(entry.redo);
    S.history.push(entry);
    renderTools();
  };

  const snapshot = (ids, keys) =>
    ids.map((id) => {
      const item = byId(id);
      return { id, patch: Object.fromEntries(keys.map((k) => [k, structuredClone(item[k])])) };
    });

  const images = new Map();
  const imageFor = (id) => {
    let entry = images.get(id);
    if (!entry) {
      const img = new Image();
      entry = { img, ready: false };
      img.onload = () => {
        entry.ready = true;
        draw();
      };
      img.src = room.url(`/images/${id}`);
      images.set(id, entry);
    }
    return entry;
  };

  const strokeBounds = (item) => {
    const p = item.points;
    if (!p.length) return { x: item.x, y: item.y, w: 1, h: 1 };
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (let i = 0; i < p.length; i += 2) {
      minX = Math.min(minX, p[i]);
      maxX = Math.max(maxX, p[i]);
      minY = Math.min(minY, p[i + 1]);
      maxY = Math.max(maxY, p[i + 1]);
    }
    const s = item.scale ?? 1;
    const half = item.size / 2;
    return { x: item.x + minX * s - half * s, y: item.y + minY * s - half * s, w: (maxX - minX + item.size) * s, h: (maxY - minY + item.size) * s };
  };

  const measure = document.createElement("canvas").getContext("2d");
  const wrapText = (text, width, font) => {
    measure.font = font;
    const lines = [];
    for (const paragraph of String(text).split("\n")) {
      let line = "";
      for (const word of paragraph.split(/(\s+)/)) {
        const next = line + word;
        if (measure.measureText(next).width > width && line.trim()) {
          lines.push(line.trimEnd());
          line = word.trimStart();
        } else line = next;
      }
      lines.push(line);
    }
    return lines;
  };
  const textFont = (item) => `${item.bold ? "bold " : ""}${item.fontSize}px ${FONTS[item.font] ?? FONTS.sans}`;
  const textHeight = (item) => Math.max(item.fontSize * 1.3, wrapText(item.text || " ", item.w, textFont(item)).length * item.fontSize * 1.3);

  const bounds = (item) => {
    if (item.type === "stroke") return strokeBounds(item);
    if (item.type === "text") return { x: item.x, y: item.y, w: item.w, h: textHeight(item) };
    return { x: item.x, y: item.y, w: item.w, h: item.h };
  };

  const strokePath = (c, points, from = 0) => {
    const count = points.length / 2;
    if (count === 1) {
      c.moveTo(points[0], points[1]);
      c.lineTo(points[0] + 0.01, points[1]);
      return;
    }
    for (let i = Math.max(1, from); i < count; i++) {
      const x0 = points[(i - 1) * 2];
      const y0 = points[(i - 1) * 2 + 1];
      const x1 = points[i * 2];
      const y1 = points[i * 2 + 1];
      const sx = i >= 2 ? (points[(i - 2) * 2] + x0) / 2 : x0;
      const sy = i >= 2 ? (points[(i - 2) * 2 + 1] + y0) / 2 : y0;
      c.moveTo(sx, sy);
      c.quadraticCurveTo(x0, y0, (x0 + x1) / 2, (y0 + y1) / 2);
      c.lineTo(x1, y1);
    }
  };

  const starPath = (c, x, y, w, hgt) => {
    const cx = x + w / 2;
    const cy = y + hgt / 2;
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 0.42 : 1;
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const px = cx + Math.cos(a) * (w / 2) * r;
      const py = cy + Math.sin(a) * (hgt / 2) * r;
      if (i) c.lineTo(px, py);
      else c.moveTo(px, py);
    }
    c.closePath();
  };

  const drawItem = (c, item) => {
    c.save();
    if (item.type === "stroke") {
      c.translate(item.x, item.y);
      c.scale(item.scale ?? 1, item.scale ?? 1);
      c.globalAlpha = item.opacity ?? 1;
      c.strokeStyle = item.color;
      c.lineWidth = item.size;
      c.lineCap = "round";
      c.lineJoin = "round";
      c.beginPath();
      strokePath(c, item.points);
      c.stroke();
    } else if (item.type === "shape") {
      c.strokeStyle = item.color;
      c.fillStyle = item.color;
      c.lineWidth = item.size;
      c.lineJoin = "round";
      c.lineCap = "round";
      const { x, y, w, h: hh } = item;
      c.beginPath();
      if (item.shape === "rect") c.roundRect(x, y, w, hh, Math.min(8, w / 4, hh / 4));
      else if (item.shape === "ellipse") c.ellipse(x + w / 2, y + hh / 2, w / 2, hh / 2, 0, 0, Math.PI * 2);
      else if (item.shape === "triangle") {
        c.moveTo(x + w / 2, y);
        c.lineTo(x + w, y + hh);
        c.lineTo(x, y + hh);
        c.closePath();
      } else if (item.shape === "diamond") {
        c.moveTo(x + w / 2, y);
        c.lineTo(x + w, y + hh / 2);
        c.lineTo(x + w / 2, y + hh);
        c.lineTo(x, y + hh / 2);
        c.closePath();
      } else if (item.shape === "star") starPath(c, x, y, w, hh);
      else {
        const x0 = item.flipX ? x + w : x;
        const y0 = item.flipY ? y + hh : y;
        const x1 = item.flipX ? x : x + w;
        const y1 = item.flipY ? y : y + hh;
        c.moveTo(x0, y0);
        c.lineTo(x1, y1);
        if (item.shape === "arrow") {
          const angle = Math.atan2(y1 - y0, x1 - x0);
          const len = Math.max(12, item.size * 4);
          c.moveTo(x1, y1);
          c.lineTo(x1 - len * Math.cos(angle - 0.45), y1 - len * Math.sin(angle - 0.45));
          c.moveTo(x1, y1);
          c.lineTo(x1 - len * Math.cos(angle + 0.45), y1 - len * Math.sin(angle + 0.45));
        }
        c.stroke();
        c.restore();
        return;
      }
      if (item.fill) c.fill();
      c.stroke();
    } else if (item.type === "text") {
      if (S.editing?.id === item.id) return c.restore();
      c.fillStyle = item.color;
      c.font = textFont(item);
      c.textBaseline = "top";
      c.textAlign = item.align;
      const ax = item.align === "center" ? item.x + item.w / 2 : item.align === "right" ? item.x + item.w : item.x;
      wrapText(item.text, item.w, c.font).forEach((line, i) => c.fillText(line, ax, item.y + i * item.fontSize * 1.3 + item.fontSize * 0.1));
    } else if (item.type === "note") {
      c.shadowColor = "rgba(0,0,0,0.25)";
      c.shadowBlur = 10;
      c.shadowOffsetY = 4;
      c.fillStyle = item.color;
      c.beginPath();
      c.roundRect(item.x, item.y, item.w, item.h, 6);
      c.fill();
      c.shadowColor = "transparent";
      if (S.editing?.id !== item.id && item.text) {
        const pad = item.w * 0.08;
        let size = Math.max(10, item.w / 7);
        let lines;
        for (;;) {
          lines = wrapText(item.text, item.w - pad * 2, `${size}px ${FONTS[item.font] ?? FONTS.hand}`);
          if (lines.length * size * 1.25 <= item.h - pad * 2 || size <= 10) break;
          size *= 0.9;
        }
        c.fillStyle = "#1e1f22";
        c.font = `${size}px ${FONTS[item.font] ?? FONTS.hand}`;
        c.textBaseline = "top";
        lines.forEach((line, i) => c.fillText(line, item.x + pad, item.y + pad + i * size * 1.25, item.w - pad * 2));
      }
    } else if (item.type === "image") {
      const entry = imageFor(item.image);
      if (entry.ready) c.drawImage(entry.img, item.x, item.y, item.w, item.h);
      else {
        c.fillStyle = "rgba(128,128,128,0.2)";
        c.fillRect(item.x, item.y, item.w, item.h);
      }
    } else if (item.type === "sticker") {
      c.font = `${item.h * 0.9}px "Noto Color Emoji", "Apple Color Emoji", "Segoe UI Emoji", sans-serif`;
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillText(item.emoji, item.x + item.w / 2, item.y + item.h / 2 + item.h * 0.05);
    }
    c.restore();
  };

  const drawBackground = () => {
    const { x, y, zoom } = S.camera;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    let step = 40 * zoom * devicePixelRatio;
    while (step < 14) step *= 2;
    ctx.fillStyle = "#d7d9de";
    const ox = (x * devicePixelRatio) % step;
    const oy = (y * devicePixelRatio) % step;
    const r = Math.max(1, devicePixelRatio);
    for (let px = ox; px < canvas.width; px += step) for (let py = oy; py < canvas.height; py += step) ctx.fillRect(px, py, r, r);
  };

  let frame = 0;
  let preview = null;
  let marquee = null;
  const draw = () => {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      drawBackground();
      const { x, y, zoom } = S.camera;
      ctx.setTransform(zoom * devicePixelRatio, 0, 0, zoom * devicePixelRatio, x * devicePixelRatio, y * devicePixelRatio);
      for (const item of S.items) drawItem(ctx, item);
      if (preview) drawItem(ctx, preview);
      if (S.selection.size) {
        ctx.strokeStyle = "#5865f2";
        ctx.lineWidth = 1.5 / zoom;
        for (const id of S.selection) {
          const item = byId(id);
          if (!item) continue;
          const b = bounds(item);
          ctx.strokeRect(b.x - 4 / zoom, b.y - 4 / zoom, b.w + 8 / zoom, b.h + 8 / zoom);
        }
      }
      if (marquee) {
        ctx.fillStyle = "rgba(88,101,242,0.08)";
        ctx.strokeStyle = "#5865f2";
        ctx.lineWidth = 1 / zoom;
        const mx = Math.min(marquee.x0, marquee.x1);
        const my = Math.min(marquee.y0, marquee.y1);
        ctx.fillRect(mx, my, Math.abs(marquee.x1 - marquee.x0), Math.abs(marquee.y1 - marquee.y0));
        ctx.strokeRect(mx, my, Math.abs(marquee.x1 - marquee.x0), Math.abs(marquee.y1 - marquee.y0));
      }
      renderSelection();
      for (const [userId, cursor] of S.cursors) placeCursor(userId, cursor);
    });
  };

  const resize = () => {
    canvas.width = Math.round(innerWidth * devicePixelRatio);
    canvas.height = Math.round(innerHeight * devicePixelRatio);
    canvas.style.width = `${innerWidth}px`;
    canvas.style.height = `${innerHeight}px`;
    draw();
  };
  addEventListener("resize", resize);

  const toWorld = (clientX, clientY) => [(clientX - S.camera.x) / S.camera.zoom, (clientY - S.camera.y) / S.camera.zoom];
  const toScreen = (wx, wy) => [wx * S.camera.zoom + S.camera.x, wy * S.camera.zoom + S.camera.y];

  const contentBounds = (items = S.items) => {
    if (!items.length) return null;
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const item of items) {
      const b = bounds(item);
      minX = Math.min(minX, b.x);
      minY = Math.min(minY, b.y);
      maxX = Math.max(maxX, b.x + b.w);
      maxY = Math.max(maxY, b.y + b.h);
    }
    return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
  };

  const fitView = () => {
    const b = contentBounds();
    if (!b) {
      S.camera = { x: innerWidth / 2 - 800, y: innerHeight / 2 - 450, zoom: 1 };
      if (innerWidth < 1700) S.camera = { zoom: innerWidth / 1700, x: 0, y: (innerHeight - 900 * (innerWidth / 1700)) / 2 };
    } else {
      const zoom = Math.min(2, Math.max(0.05, Math.min((innerWidth - 160) / Math.max(b.w, 1), (innerHeight - 180) / Math.max(b.h, 1))));
      S.camera = { zoom, x: innerWidth / 2 - (b.x + b.w / 2) * zoom, y: innerHeight / 2 - (b.y + b.h / 2) * zoom };
    }
    draw();
    renderZoom();
  };

  const zoomAt = (factor, cx = innerWidth / 2, cy = innerHeight / 2) => {
    const zoom = Math.min(8, Math.max(0.05, S.camera.zoom * factor));
    S.camera.x = cx - ((cx - S.camera.x) * zoom) / S.camera.zoom;
    S.camera.y = cy - ((cy - S.camera.y) * zoom) / S.camera.zoom;
    S.camera.zoom = zoom;
    draw();
    renderZoom();
  };

  const distToSegment = (px, py, x0, y0, x1, y1) => {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const len = dx * dx + dy * dy;
    const tt = len ? Math.max(0, Math.min(1, ((px - x0) * dx + (py - y0) * dy) / len)) : 0;
    return Math.hypot(px - (x0 + tt * dx), py - (y0 + tt * dy));
  };

  const hits = (item, wx, wy, slop = 6 / S.camera.zoom) => {
    if (item.type === "stroke") {
      const s = item.scale ?? 1;
      const lx = (wx - item.x) / s;
      const ly = (wy - item.y) / s;
      const p = item.points;
      const r = item.size / 2 + slop / s;
      if (p.length === 2) return Math.hypot(lx - p[0], ly - p[1]) <= r;
      for (let i = 2; i < p.length; i += 2) if (distToSegment(lx, ly, p[i - 2], p[i - 1], p[i], p[i + 1]) <= r) return true;
      return false;
    }
    if (item.type === "shape" && (item.shape === "line" || item.shape === "arrow")) {
      const x0 = item.flipX ? item.x + item.w : item.x;
      const y0 = item.flipY ? item.y + item.h : item.y;
      return distToSegment(wx, wy, x0, y0, item.flipX ? item.x : item.x + item.w, item.flipY ? item.y : item.y + item.h) <= item.size / 2 + slop;
    }
    const b = bounds(item);
    return wx >= b.x - slop && wx <= b.x + b.w + slop && wy >= b.y - slop && wy <= b.y + b.h + slop;
  };
  const itemAt = (wx, wy) => {
    for (let i = S.items.length - 1; i >= 0; i--) if (hits(S.items[i], wx, wy)) return S.items[i];
    return null;
  };

  const selectionBounds = () => contentBounds([...S.selection].map(byId).filter(Boolean));

  const renderSelection = () => {
    const items = [...S.selection].map(byId).filter(Boolean);
    if (!items.length || S.editing || interaction?.kind === "move" || interaction?.kind === "resize") {
      fill(els.selection);
      return;
    }
    const b = selectionBounds();
    const [sx, sy] = toScreen(b.x, b.y);
    const [ex, ey] = toScreen(b.x + b.w, b.y + b.h);
    const handles = ["nw", "ne", "sw", "se"].map((corner) =>
      h("div", {
        class: `handle ${corner}`,
        style: { left: `${corner.includes("w") ? sx - 6 : ex + 2}px`, top: `${corner.includes("n") ? sy - 6 : ey + 2}px` },
        onPointerdown: (event) => startResize(event, corner),
      }),
    );
    const author = items.length === 1 ? items[0].user_id : null;
    const bar = h(
      "div",
      { class: "sel-bar", style: { left: `${Math.max(8, Math.min(innerWidth - 300, (sx + ex) / 2 - 140))}px`, top: `${Math.max(56, sy - 54)}px` } },
      author ? h("span", { class: "author" }, room.avatar(author, 20), t("addedBy", { name: room.person(author).name })) : null,
      iconButton("copy", t("duplicate"), duplicate),
      iconButton("front", t("front"), () => reorder("front")),
      iconButton("back", t("back"), () => reorder("back")),
      iconButton("trash", t("removeItem"), () => {
        doDelete([...S.selection]);
        S.selection.clear();
        renderSelection();
      }),
    );
    fill(els.selection, handles, bar);
  };

  const duplicate = () => {
    const copies = [...S.selection]
      .map(byId)
      .filter(Boolean)
      .map((item) => ({ ...structuredClone(item), id: uid(), user_id: room.me, x: item.x + 24, y: item.y + 24 }));
    if (!copies.length) return;
    doAdd(copies);
    S.selection = new Set(copies.map((c) => c.id));
    draw();
  };

  const reorder = (to) => {
    const ids = [...S.selection];
    const moving = S.items.filter((item) => ids.includes(item.id));
    const rest = S.items.filter((item) => !ids.includes(item.id));
    S.items = to === "back" ? [...moving, ...rest] : [...rest, ...moving];
    post("/items/order", { ids, to });
    draw();
  };

  let interaction = null;

  const startResize = (event, corner) => {
    event.stopPropagation();
    event.preventDefault();
    const ids = [...S.selection];
    const b = selectionBounds();
    const anchor = { x: corner.includes("w") ? b.x + b.w : b.x, y: corner.includes("n") ? b.y + b.h : b.y };
    const single = ids.length === 1 ? byId(ids[0]) : null;
    interaction = {
      kind: "resize",
      ids,
      corner,
      anchor,
      box: b,
      free: single && (single.type === "shape" || single.type === "note"),
      before: snapshot(ids, ["x", "y", "w", "h", "scale", "fontSize"]),
    };
    renderSelection();
  };

  const applyResize = (wx, wy) => {
    const { anchor, box, corner, before, free } = interaction;
    const w0 = box.w || 1;
    const h0 = box.h || 1;
    let sx = Math.abs(wx - anchor.x) / w0;
    let sy = Math.abs(wy - anchor.y) / h0;
    if (!free) sx = sy = Math.max(0.05, Math.max(sx, sy));
    sx = Math.max(0.05, sx);
    sy = Math.max(0.05, sy);
    const ox = corner.includes("w") ? anchor.x - w0 * sx : anchor.x;
    const oy = corner.includes("n") ? anchor.y - h0 * sy : anchor.y;
    for (const { id, patch } of before) {
      const item = byId(id);
      if (!item) continue;
      const original = { ...item, ...patch };
      const b = bounds(original);
      const nx = ox + (b.x - box.x) * sx;
      const ny = oy + (b.y - box.y) * sy;
      if (item.type === "stroke") {
        item.scale = Math.max(0.05, (original.scale ?? 1) * sx);
        const nb = strokeBounds({ ...original, scale: item.scale, x: 0, y: 0 });
        item.x = nx - nb.x;
        item.y = ny - nb.y;
      } else {
        item.x = nx;
        item.y = ny;
        item.w = Math.max(4, original.w * sx);
        if (item.type === "text") item.fontSize = Math.max(8, Math.min(400, original.fontSize * sx));
        else item.h = Math.max(4, original.h * sy);
      }
    }
    draw();
  };

  const colorOf = (userId) => CURSOR_COLORS[Number(BigInt(userId) % BigInt(CURSOR_COLORS.length))];

  const placeCursor = (userId, cursor) => {
    if (!cursor.el) {
      cursor.el = h("div", { class: "cursor", style: { "--cursor-color": colorOf(userId) } }, h("span", {}, room.person(userId).name));
      els.cursors.append(cursor.el);
    }
    cursor.el.querySelector("span").textContent = room.person(userId).name;
    if (cursor.x === null) {
      cursor.el.dataset.hidden = "";
      return;
    }
    delete cursor.el.dataset.hidden;
    const [sx, sy] = toScreen(cursor.x, cursor.y);
    cursor.el.style.transform = `translate(${sx}px, ${sy}px)`;
  };

  let cursorTimer = null;
  let lastCursor = null;
  const sendCursor = (point) => {
    lastCursor = point;
    cursorTimer ??= setTimeout(() => {
      cursorTimer = null;
      room.api("/cursor", { json: lastCursor ? { x: lastCursor[0], y: lastCursor[1], tool: S.tool } : { x: null, y: null }, quiet: true });
    }, 60);
  };

  let pending = [];
  let flushTimer = null;
  const flushPoints = () => {
    flushTimer = null;
    const stroke = interaction?.stroke ?? flushPoints.last;
    if (!stroke || !pending.length) return;
    while (pending.length) {
      const points = pending.splice(0, 1024);
      post("/points", { id: stroke.id, color: stroke.color, size: stroke.size, opacity: stroke.opacity, points });
    }
  };

  const pointers = new Map();
  let spaceDown = false;

  const onPointerDown = (event) => {
    if (S.editing) commitEdit();
    closePanel();
    canvas.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, [event.clientX, event.clientY]);
    if (pointers.size === 2) {
      const [[ax, ay], [bx, by]] = [...pointers.values()];
      if (interaction?.kind === "draw") cancelStroke();
      interaction = { kind: "pinch", dist: Math.hypot(ax - bx, ay - by), cx: (ax + bx) / 2, cy: (ay + by) / 2, camera: { ...S.camera } };
      return;
    }
    const [wx, wy] = toWorld(event.clientX, event.clientY);
    if (event.button === 1 || event.button === 2 || S.tool === "hand" || spaceDown) {
      interaction = { kind: "pan", sx: event.clientX, sy: event.clientY, camera: { ...S.camera } };
      canvas.classList.add("panning");
      return;
    }
    if (event.button !== 0) return;
    const tool = S.tool;
    if (tool === "pen" || tool === "highlighter") {
      const highlight = tool === "highlighter";
      const stroke = { id: uid(), type: "stroke", user_id: room.me, x: 0, y: 0, rotation: 0, scale: 1, color: S.color, size: highlight ? S.size * 3 + 6 : S.size, opacity: highlight ? 0.35 : 1, points: [Math.round(wx * 10) / 10, Math.round(wy * 10) / 10] };
      S.items.push(stroke);
      interaction = { kind: "draw", stroke };
      pending.push(...stroke.points);
      flushTimer ??= setTimeout(flushPoints, 40);
      draw();
    } else if (tool === "eraser") {
      interaction = { kind: "erase", removed: [] };
      eraseAt(wx, wy);
    } else if (tool === "shape") {
      interaction = { kind: "shape", x0: wx, y0: wy };
      preview = makeShape(wx, wy, wx, wy);
      draw();
    } else if (tool === "text") {
      event.preventDefault();
      const item = { id: uid(), type: "text", user_id: room.me, x: wx, y: wy - 8, w: 320, h: 40, rotation: 0, color: S.color, text: "", fontSize: 14 + S.size * 3, font: S.font, align: "left", bold: false };
      startEdit(item, true);
    } else if (tool === "note") {
      event.preventDefault();
      const item = { id: uid(), type: "note", user_id: room.me, x: wx - 110, y: wy - 110, w: 220, h: 220, rotation: 0, color: S.noteColor, text: "", font: "hand" };
      startEdit(item, true);
    } else if (tool === "select") {
      const item = itemAt(wx, wy);
      if (item) {
        if (event.shiftKey) {
          if (S.selection.has(item.id)) S.selection.delete(item.id);
          else S.selection.add(item.id);
        } else if (!S.selection.has(item.id)) S.selection = new Set([item.id]);
        const ids = [...S.selection];
        interaction = { kind: "move", ids, start: [wx, wy], before: snapshot(ids, ["x", "y"]), moved: false };
      } else {
        if (!event.shiftKey) S.selection.clear();
        marquee = { x0: wx, y0: wy, x1: wx, y1: wy };
        interaction = { kind: "marquee" };
      }
      draw();
    }
  };

  const makeShape = (x0, y0, x1, y1) => ({
    id: uid(),
    type: "shape",
    user_id: room.me,
    shape: S.shape,
    x: Math.min(x0, x1),
    y: Math.min(y0, y1),
    w: Math.max(1, Math.abs(x1 - x0)),
    h: Math.max(1, Math.abs(y1 - y0)),
    flipX: x1 < x0,
    flipY: y1 < y0,
    rotation: 0,
    color: S.color,
    size: S.size,
    fill: S.fill,
  });

  const eraseAt = (wx, wy) => {
    for (let i = S.items.length - 1; i >= 0; i--) {
      const item = S.items[i];
      if ((item.type === "stroke" || item.type === "shape") && hits(item, wx, wy, 10 / S.camera.zoom)) {
        interaction.removed.push({ item, index: i });
        S.items.splice(i, 1);
      }
    }
    draw();
  };

  const cancelStroke = () => {
    clearTimeout(flushTimer);
    flushPoints();
    interaction = null;
  };

  const onPointerMove = (event) => {
    if (pointers.has(event.pointerId)) pointers.set(event.pointerId, [event.clientX, event.clientY]);
    const [wx, wy] = toWorld(event.clientX, event.clientY);
    if (event.target === canvas || interaction) sendCursor([Math.round(wx), Math.round(wy)]);
    if (!interaction) return;
    if (interaction.kind === "pinch" && pointers.size === 2) {
      const [[ax, ay], [bx, by]] = [...pointers.values()];
      const dist = Math.hypot(ax - bx, ay - by);
      const zoom = Math.min(8, Math.max(0.05, interaction.camera.zoom * (dist / interaction.dist)));
      const cx = (ax + bx) / 2;
      const cy = (ay + by) / 2;
      S.camera.zoom = zoom;
      S.camera.x = cx - ((interaction.cx - interaction.camera.x) * zoom) / interaction.camera.zoom;
      S.camera.y = cy - ((interaction.cy - interaction.camera.y) * zoom) / interaction.camera.zoom;
      draw();
      renderZoom();
    } else if (interaction.kind === "pan") {
      S.camera.x = interaction.camera.x + event.clientX - interaction.sx;
      S.camera.y = interaction.camera.y + event.clientY - interaction.sy;
      draw();
    } else if (interaction.kind === "draw") {
      const stroke = interaction.stroke;
      for (const sample of event.getCoalescedEvents?.() ?? [event]) {
        const [x, y] = toWorld(sample.clientX, sample.clientY).map((v) => Math.round(v * 10) / 10);
        const lx = stroke.points[stroke.points.length - 2];
        const ly = stroke.points[stroke.points.length - 1];
        if (Math.hypot(x - lx, y - ly) < 1.5 / S.camera.zoom) continue;
        if (stroke.points.length >= 11990) break;
        stroke.points.push(x, y);
        pending.push(x, y);
      }
      flushTimer ??= setTimeout(flushPoints, 40);
      draw();
    } else if (interaction.kind === "erase") eraseAt(wx, wy);
    else if (interaction.kind === "shape") {
      let x1 = wx;
      let y1 = wy;
      if (event.shiftKey && S.shape !== "line" && S.shape !== "arrow") {
        const side = Math.max(Math.abs(wx - interaction.x0), Math.abs(wy - interaction.y0));
        x1 = interaction.x0 + Math.sign(wx - interaction.x0 || 1) * side;
        y1 = interaction.y0 + Math.sign(wy - interaction.y0 || 1) * side;
      }
      preview = makeShape(interaction.x0, interaction.y0, x1, y1);
      draw();
    } else if (interaction.kind === "move") {
      const dx = wx - interaction.start[0];
      const dy = wy - interaction.start[1];
      if (Math.hypot(dx, dy) * S.camera.zoom > 2) interaction.moved = true;
      for (const { id, patch } of interaction.before) {
        const item = byId(id);
        if (!item) continue;
        item.x = Math.round((patch.x + dx) * 10) / 10;
        item.y = Math.round((patch.y + dy) * 10) / 10;
      }
      draw();
    } else if (interaction.kind === "resize") applyResize(wx, wy);
    else if (interaction.kind === "marquee") {
      marquee.x1 = wx;
      marquee.y1 = wy;
      draw();
    }
  };

  const onPointerUp = (event) => {
    pointers.delete(event.pointerId);
    canvas.classList.remove("panning");
    const current = interaction;
    if (!current) return;
    if (current.kind === "pinch") {
      interaction = pointers.size ? { kind: "pan", sx: [...pointers.values()][0][0], sy: [...pointers.values()][0][1], camera: { ...S.camera } } : null;
      return;
    }
    interaction = null;
    if (current.kind === "draw") {
      clearTimeout(flushTimer);
      flushPoints.last = current.stroke;
      flushPoints();
      flushPoints.last = null;
      const stroke = current.stroke;
      record([{ kind: "delete", ids: [stroke.id] }], [{ kind: "add", items: [structuredClone(stroke)] }]);
    } else if (current.kind === "erase" && current.removed.length) {
      const ids = current.removed.map((r) => r.item.id);
      post("/items/delete", { ids });
      record(
        current.removed.reverse().map(({ item, index }) => ({ kind: "add", items: [structuredClone(item)], index })),
        [{ kind: "delete", ids }],
      );
    } else if (current.kind === "shape") {
      let shape = preview;
      preview = null;
      if (shape.w < 4 && shape.h < 4) {
        shape = { ...shape, x: shape.x - 80, y: shape.y - 60, w: 160, h: S.shape === "line" || S.shape === "arrow" ? 1 : 120 };
        if (S.shape === "line" || S.shape === "arrow") shape.y = shape.y + 60;
      }
      doAdd([shape]);
      S.selection = new Set([shape.id]);
      setTool("select");
    } else if (current.kind === "move") {
      if (current.moved) {
        const after = current.before.map(({ id }) => ({ id, patch: { x: byId(id)?.x, y: byId(id)?.y } }));
        doUpdate(current.before, after);
      }
    } else if (current.kind === "resize") {
      const keys = ["x", "y", "w", "h", "scale", "fontSize"];
      const after = current.before.map(({ id }) => {
        const item = byId(id);
        return { id, patch: Object.fromEntries(keys.filter((k) => item[k] !== undefined).map((k) => [k, item[k]])) };
      });
      const before = current.before.map(({ id, patch }) => ({ id, patch: Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined)) }));
      doUpdate(before, after);
    } else if (current.kind === "marquee") {
      const mx0 = Math.min(marquee.x0, marquee.x1);
      const my0 = Math.min(marquee.y0, marquee.y1);
      const mx1 = Math.max(marquee.x0, marquee.x1);
      const my1 = Math.max(marquee.y0, marquee.y1);
      if (mx1 - mx0 > 2 || my1 - my0 > 2)
        for (const item of S.items) {
          const b = bounds(item);
          if (b.x >= mx0 && b.y >= my0 && b.x + b.w <= mx1 && b.y + b.h <= my1) S.selection.add(item.id);
        }
      marquee = null;
    }
    draw();
  };

  canvas.addEventListener("pointerdown", onPointerDown);
  addEventListener("pointermove", onPointerMove);
  addEventListener("pointerup", onPointerUp);
  addEventListener("pointercancel", onPointerUp);
  canvas.addEventListener("pointerleave", () => sendCursor(null));
  canvas.addEventListener("contextmenu", (event) => event.preventDefault());
  canvas.addEventListener("dblclick", (event) => {
    const [wx, wy] = toWorld(event.clientX, event.clientY);
    const item = itemAt(wx, wy);
    if (item && (item.type === "text" || item.type === "note") && item.user_id === room.me) startEdit(item, false);
  });
  canvas.addEventListener(
    "wheel",
    (event) => {
      event.preventDefault();
      if (event.ctrlKey || event.metaKey || Math.abs(event.deltaY) >= 50) zoomAt(Math.exp(-event.deltaY * (event.ctrlKey ? 0.01 : 0.0015)), event.clientX, event.clientY);
      else {
        S.camera.x -= event.deltaX;
        S.camera.y -= event.deltaY;
        draw();
      }
    },
    { passive: false },
  );

  let editor = null;
  const startEdit = (item, isNew) => {
    S.editing = { id: item.id, isNew, item, before: isNew ? null : { text: item.text } };
    S.selection.clear();
    const [sx, sy] = toScreen(item.x, item.y);
    const zoom = S.camera.zoom;
    const note = item.type === "note";
    editor = h("textarea", {
      class: `editor ${note ? "note-editor" : ""}`,
      value: item.text,
      placeholder: t("typeHere"),
      maxLength: note ? 1000 : 4000,
      style: {
        left: `${sx}px`,
        top: `${sy}px`,
        width: `${item.w * zoom}px`,
        height: note ? `${item.h * zoom}px` : `${Math.max(item.fontSize * 1.3, textHeight(item)) * zoom + 8}px`,
        font: note ? `${Math.max(10, item.w / 7) * zoom}px ${FONTS.hand}` : `${item.bold ? "bold " : ""}${item.fontSize * zoom}px ${FONTS[item.font]}`,
        color: note ? "#1e1f22" : item.color,
        background: note ? item.color : "transparent",
        padding: note ? `${item.w * 0.08 * zoom}px` : "0",
        lineHeight: note ? "1.25" : "1.3",
      },
      onInput: () => {
        if (!note) editor.style.height = `${editor.scrollHeight}px`;
      },
      onKeydown: (event) => {
        event.stopPropagation();
        if (event.key === "Escape" || (event.key === "Enter" && (event.ctrlKey || event.metaKey))) commitEdit();
      },
      onBlur: () => commitEdit(),
    });
    document.body.append(editor);
    editor.focus();
    setTimeout(() => editor?.focus(), 30);
    draw();
  };

  const commitEdit = () => {
    const editing = S.editing;
    if (!editing || !editor) return;
    const field = editor;
    const text = field.value;
    editor = null;
    S.editing = null;
    field.remove();
    const item = editing.item;
    if (editing.isNew) {
      if (text.trim()) {
        item.text = text;
        if (item.type === "text") item.h = textHeight(item);
        doAdd([item]);
      }
      setTool("select");
    } else if (text !== editing.before.text) {
      if (!text.trim()) doDelete([item.id]);
      else doUpdate([{ id: item.id, patch: editing.before }], [{ id: item.id, patch: { text } }]);
    }
    draw();
  };

  const uploadImage = async (file, at) => {
    if (!/^image\/(png|jpeg|gif|webp)$/.test(file.type)) return room.toast(t("unsupported_image"), "warn");
    room.toast(t("uploading"));
    let blob = file;
    let width;
    let height;
    try {
      const bitmap = await createImageBitmap(file);
      width = bitmap.width;
      height = bitmap.height;
      if (file.type !== "image/gif" && (file.size > 3 * 1024 * 1024 || Math.max(width, height) > 2400)) {
        const scale = Math.min(1, 2400 / Math.max(width, height));
        const c = document.createElement("canvas");
        c.width = Math.round(width * scale);
        c.height = Math.round(height * scale);
        c.getContext("2d").drawImage(bitmap, 0, 0, c.width, c.height);
        blob = await new Promise((r) => c.toBlob(r, "image/jpeg", 0.88));
      }
    } catch {
      return room.toast(t("unsupported_image"), "warn");
    }
    const result = await room.api("/images", { body: blob, type: blob.type });
    if (!result.ok) return;
    const { id } = await result.response.json();
    const max = 600 / Math.max(width, height);
    const w = Math.round(width * Math.min(1, max));
    const hh = Math.round(height * Math.min(1, max));
    const [cx, cy] = at ?? toWorld(innerWidth / 2, innerHeight / 2);
    const item = { id: uid(), type: "image", user_id: room.me, image: id, x: cx - w / 2, y: cy - hh / 2, w, h: hh, rotation: 0 };
    doAdd([item]);
    S.selection = new Set([item.id]);
    setTool("select");
  };

  const pickImage = () => {
    const input = h("input", { type: "file", accept: "image/png,image/jpeg,image/gif,image/webp", onChange: () => input.files[0] && uploadImage(input.files[0]) });
    input.click();
  };

  addEventListener("paste", (event) => {
    if (S.editing || event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;
    const file = [...(event.clipboardData?.files ?? [])].find((f) => f.type.startsWith("image/"));
    if (file) {
      event.preventDefault();
      uploadImage(file);
      return;
    }
    const text = event.clipboardData?.getData("text/plain");
    if (text?.trim()) {
      const [cx, cy] = toWorld(innerWidth / 2, innerHeight / 2);
      doAdd([{ id: uid(), type: "text", user_id: room.me, x: cx - 160, y: cy, w: 320, h: 40, rotation: 0, color: S.color, text: text.slice(0, 4000), fontSize: 24, font: S.font, align: "left", bold: false }]);
    }
  });
  addEventListener("dragover", (event) => event.preventDefault());
  addEventListener("drop", (event) => {
    event.preventDefault();
    const file = [...(event.dataTransfer?.files ?? [])].find((f) => f.type.startsWith("image/"));
    if (file) uploadImage(file, toWorld(event.clientX, event.clientY));
  });

  const iconButton = (name, label, onClick, attrs = {}) => h("button", { type: "button", class: "tool", title: label, "aria-label": label, onClick, ...attrs }, svg(ICONS[name] ?? SHAPES[name]));

  const setTool = (tool) => {
    if (tool !== "select") S.selection.clear();
    S.tool = tool;
    if (tool === "image") {
      pickImage();
      S.tool = "select";
    }
    if (tool === "sticker") {
      openPanel("stickers");
      S.tool = "select";
    }
    canvas.dataset.tool = S.tool;
    renderTools();
    renderStyle();
    draw();
  };

  const TOOL_LIST = ["select", "hand", "pen", "highlighter", "eraser", "text", "note", "shape", "image", "sticker"];
  const renderTools = () => {
    fill(
      els.tools,
      TOOL_LIST.map((name) => iconButton(name, t(name), () => setTool(name), { "aria-pressed": String(S.tool === name) })),
      h("div", { class: "sep" }),
      iconButton("undo", t("undo"), undo, { disabled: !S.history.length }),
      iconButton("redo", t("redo"), redo, { disabled: !S.future.length }),
    );
  };

  const applyColorToSelection = (color) => {
    const ids = [...S.selection].filter((id) => byId(id) && byId(id).type !== "image" && byId(id).type !== "sticker");
    if (!ids.length) return false;
    const before = snapshot(ids, ["color"]);
    doUpdate(
      before,
      ids.map((id) => ({ id, patch: { color: byId(id).type === "note" ? NOTE_COLORS[COLORS.indexOf(color) % NOTE_COLORS.length] ?? color : color } })),
    );
    return true;
  };

  const renderStyle = () => {
    const tool = S.tool;
    const showColors = ["pen", "highlighter", "text", "shape", "select"].includes(tool);
    const pick = (key, value) => {
      S[key] = value;
      store.set(key, value);
      renderStyle();
    };
    const colorRow =
      tool === "note"
        ? NOTE_COLORS.map((color) => h("button", { type: "button", class: "swatch", style: { "--swatch": color }, "aria-pressed": String(S.noteColor === color), "aria-label": color, onClick: () => pick("noteColor", color) }))
        : showColors
          ? [
              ...COLORS.map((color) =>
                h("button", {
                  type: "button",
                  class: "swatch",
                  style: { "--swatch": color },
                  "aria-pressed": String(S.color === color),
                  "aria-label": color,
                  onClick: () => {
                    if (tool === "select" && applyColorToSelection(color)) return;
                    pick("color", color);
                  },
                }),
              ),
              h("label", { class: "swatch custom", title: "Custom" }, h("input", { type: "color", value: S.color, onInput: (event) => pick("color", event.target.value) })),
            ]
          : [];
    const sizes = ["pen", "highlighter", "shape", "text"].includes(tool)
      ? h(
          "div",
          { class: "group" },
          SIZES.map((size) =>
            h("button", { type: "button", class: "tool", "aria-pressed": String(S.size === size), "aria-label": `${size}px`, onClick: () => pick("size", size) }, h("span", { class: "dot", style: { width: `${4 + size / 1.5}px`, height: `${4 + size / 1.5}px` } })),
          ),
        )
      : null;
    const shapes =
      tool === "shape"
        ? [
            h(
              "div",
              { class: "group" },
              Object.keys(SHAPES).map((shape) => h("button", { type: "button", class: "tool", "aria-pressed": String(S.shape === shape), "aria-label": shape, onClick: () => pick("shape", shape) }, svg(SHAPES[shape]))),
            ),
            h(
              "div",
              { class: "segmented" },
              h("button", { type: "button", "aria-pressed": String(!S.fill), onClick: () => pick("fill", false) }, t("outline")),
              h("button", { type: "button", "aria-pressed": String(S.fill), onClick: () => pick("fill", true) }, t("fillShape")),
            ),
          ]
        : null;
    const fonts =
      tool === "text"
        ? h(
            "div",
            { class: "segmented" },
            Object.keys(FONTS).map((font) => h("button", { type: "button", "aria-pressed": String(S.font === font), style: { fontFamily: FONTS[font] }, onClick: () => pick("font", font) }, t(`font_${font}`))),
          )
        : null;
    const parts = [colorRow.length ? h("div", { class: "group colors" }, colorRow) : null, sizes, shapes, fonts].flat().filter(Boolean);
    els.style.classList.toggle("hidden", !parts.length);
    fill(els.style, parts);
  };

  const renderZoom = () => {
    fill(
      els.zoom,
      iconButton("minus", t("zoomOut"), () => zoomAt(1 / 1.25)),
      h("button", { type: "button", class: "zoom-label", onClick: () => zoomAt(1 / S.camera.zoom) }, `${Math.round(S.camera.zoom * 100)}%`),
      iconButton("plus", t("zoomIn"), () => zoomAt(1.25)),
      iconButton("fit", t("fit"), fitView),
    );
  };

  const timeAgo = (date) => {
    const minutes = Math.floor((Date.now() - new Date(date).getTime()) / 60000);
    if (minutes < 1) return t("justNow");
    if (minutes < 60) return t("minutesAgo", { n: minutes });
    if (minutes < 1440) return t("hoursAgo", { n: Math.floor(minutes / 60) });
    return t("daysAgo", { n: Math.floor(minutes / 1440) });
  };

  const confirmBox = (message, onYes) => {
    fill(
      els.panel,
      h("p", {}, message),
      h("div", { class: "row" }, h("button", { type: "button", class: "btn", onClick: closePanel }, t("cancel")), h("button", { type: "button", class: "btn danger", onClick: () => (closePanel(), onYes()) }, t("confirm"))),
    );
    els.panel.className = "panel center-panel";
    S.panel = "confirm";
  };

  const closePanel = () => {
    S.panel = null;
    els.panel.className = "panel hidden";
    fill(els.panel);
  };

  const openPanel = async (kind) => {
    if (S.panel === kind) return closePanel();
    S.panel = kind;
    if (kind === "stickers") {
      els.panel.className = "panel left-panel";
      fill(
        els.panel,
        h(
          "div",
          { class: "stickers" },
          STICKERS.map((emoji) =>
            h(
              "button",
              {
                type: "button",
                class: "sticker",
                onClick: () => {
                  const [cx, cy] = toWorld(innerWidth / 2 + (Math.random() - 0.5) * 120, innerHeight / 2 + (Math.random() - 0.5) * 120);
                  const item = { id: uid(), type: "sticker", user_id: room.me, emoji, x: cx - 60, y: cy - 60, w: 120, h: 120, rotation: 0 };
                  doAdd([item]);
                  S.selection = new Set([item.id]);
                  setTool("select");
                },
              },
              emoji,
            ),
          ),
        ),
      );
    } else if (kind === "boards") {
      els.panel.className = "panel top-panel";
      fill(els.panel, h("p", { class: "faint" }, "…"));
      const result = await room.api("/boards", { method: "GET" });
      if (!result.ok || S.panel !== "boards") return;
      const data = await result.response.json();
      const nameInput = h("input", { class: "input", placeholder: t("newBoardName"), maxLength: 100 });
      const create = async () => {
        const created = await room.api("/boards", { json: { name: nameInput.value.trim() } });
        if (created.ok) closePanel();
      };
      fill(
        els.panel,
        h("strong", {}, t("boards")),
        h(
          "ul",
          { class: "board-list" },
          data.boards.map((board) => {
            const current = board.id === data.current;
            return h(
              "li",
              { class: current ? "current" : "" },
              h(
                "div",
                { class: "col grow" },
                h("strong", {}, board.name),
                h("span", { class: "faint" }, [board.creator_name ? t("by", { name: board.creator_name }) : null, t("updated", { when: timeAgo(board.updated_at) })].filter(Boolean).join(" · ")),
              ),
              current ? h("span", { class: "tag accent" }, t("current")) : h("button", { type: "button", class: "btn small", onClick: () => room.api(`/boards/${board.id}/open`).then(closePanel) }, t("open")),
              current
                ? h(
                    "button",
                    {
                      type: "button",
                      class: "btn small ghost",
                      onClick: () => {
                        const name = nameInput.value.trim();
                        if (name) room.api(`/boards/${board.id}`, { method: "PATCH", json: { name } }).then(closePanel);
                        else nameInput.focus();
                      },
                    },
                    t("rename"),
                  )
                : null,
              !board.creator_id || board.creator_id === room.me
                ? h("button", { type: "button", class: "btn small ghost danger-text", onClick: () => confirmBox(t("deleteBoard"), () => room.api(`/boards/${board.id}`, { method: "DELETE" })) }, t("delete"))
                : null,
            );
          }),
        ),
        h("div", { class: "row" }, nameInput, h("button", { type: "button", class: "btn primary", onClick: create }, t("newBoard"))),
        h("button", { type: "button", class: "btn small ghost danger-text", onClick: () => confirmBox(t("clearConfirm"), clearBoard) }, t("clearBoard")),
        h("p", { class: "faint small" }, t("savedHint")),
      );
    } else if (kind === "share") {
      els.panel.className = "panel right-panel";
      const fileInput = h("input", { type: "file", accept: ".json,application/json", hidden: true, onChange: () => fileInput.files[0] && importBoard(fileInput.files[0]) });
      const action = (label, run) => h("button", { type: "button", class: "menu-item", onClick: () => (closePanel(), run()) }, label);
      fill(
        els.panel,
        action(t("downloadPng"), async () => {
          const blob = await exportPng();
          if (blob) Room.downloadBlob(blob, `${(S.board?.name || "whiteboard").replace(/[^\w-]+/g, "_")}.png`);
        }),
        action(t("copyImage"), async () => {
          try {
            await navigator.clipboard.write([new ClipboardItem({ "image/png": exportPng() })]);
            room.toast(t("copiedImage"), "good");
          } catch {
            room.toast(t("failed", { status: "clipboard" }), "error");
          }
        }),
        action(t("sendChat"), async () => {
          const blob = await exportPng();
          if (blob) room.share(blob, S.board?.name ?? "");
        }),
        h("div", { class: "sep-h" }),
        action(t("exportFile"), exportBoard),
        action(t("importFile"), () => fileInput.click()),
        fileInput,
      );
    }
  };

  const clearBoard = () => {
    const removed = S.items.map((item, index) => ({ kind: "add", items: [structuredClone(item)], index }));
    S.items = [];
    S.selection.clear();
    post("/clear");
    record(removed, [{ kind: "delete", ids: removed.map((r) => r.items[0].id) }]);
    draw();
  };

  const loadAllImages = () =>
    Promise.all(
      S.items
        .filter((item) => item.type === "image")
        .map((item) => {
          const entry = imageFor(item.image);
          return entry.ready ? null : new Promise((resolve) => entry.img.addEventListener("load", resolve, { once: true }) || setTimeout(resolve, 4000));
        }),
    );

  const exportPng = async () => {
    const b = contentBounds();
    if (!b) {
      room.toast(t("emptyBoard"), "warn");
      return null;
    }
    room.toast(t("exporting"));
    await loadAllImages();
    const pad = 40;
    const scale = Math.min(2, 4096 / Math.max(b.w + pad * 2, b.h + pad * 2));
    const out = document.createElement("canvas");
    out.width = Math.ceil((b.w + pad * 2) * scale);
    out.height = Math.ceil((b.h + pad * 2) * scale);
    const c = out.getContext("2d");
    c.fillStyle = "#ffffff";
    c.fillRect(0, 0, out.width, out.height);
    c.setTransform(scale, 0, 0, scale, (pad - b.x) * scale, (pad - b.y) * scale);
    const editing = S.editing;
    S.editing = null;
    for (const item of S.items) drawItem(c, item);
    S.editing = editing;
    return Room.canvasBlob(out);
  };

  const exportBoard = async () => {
    if (!S.items.length) return room.toast(t("emptyBoard"), "warn");
    const embedded = {};
    for (const item of S.items.filter((i) => i.type === "image")) {
      if (embedded[item.image]) continue;
      try {
        const blob = await (await fetch(room.url(`/images/${item.image}`))).blob();
        embedded[item.image] = await new Promise((resolve) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result);
          reader.readAsDataURL(blob);
        });
      } catch {}
    }
    const file = { format: "whiteboard", version: 1, name: S.board?.name ?? "Whiteboard", exported_at: new Date().toISOString(), items: S.items, images: embedded };
    Room.downloadBlob(new Blob([JSON.stringify(file)], { type: "application/json" }), `${(S.board?.name || "whiteboard").replace(/[^\w-]+/g, "_")}.whiteboard.json`);
  };

  const importBoard = async (fileObj) => {
    let data;
    try {
      data = JSON.parse(await fileObj.text());
    } catch {
      return room.toast(t("badFile"), "error");
    }
    if (data?.format !== "whiteboard" || !Array.isArray(data.items)) return room.toast(t("badFile"), "error");
    const mapping = {};
    for (const [oldId, dataUrl] of Object.entries(data.images ?? {})) {
      try {
        const blob = await (await fetch(dataUrl)).blob();
        const result = await room.api("/images", { body: blob, type: blob.type });
        if (result.ok) mapping[oldId] = (await result.response.json()).id;
      } catch {}
    }
    const [cx, cy] = toWorld(innerWidth / 2, innerHeight / 2);
    const b = contentBounds(data.items.filter((i) => i && typeof i === "object")) ?? { x: 0, y: 0, w: 0, h: 0 };
    const dx = cx - (b.x + b.w / 2);
    const dy = cy - (b.y + b.h / 2);
    const items = data.items
      .filter((item) => item && typeof item === "object" && (item.type !== "image" || mapping[item.image]))
      .slice(0, 3000)
      .map((item) => ({ ...item, id: uid(), user_id: room.me, x: (item.x ?? 0) + dx, y: (item.y ?? 0) + dy, ...(item.type === "image" ? { image: mapping[item.image] } : {}) }));
    for (let i = 0; i < items.length; i += 150) doAdd(items.slice(i, i + 150));
    room.toast(t("imported"), "good");
    fitView();
  };

  const renderBars = () => {
    fill(
      els.boardBar,
      h(
        "button",
        { type: "button", class: "board-btn", onClick: () => openPanel("boards") },
        svg(ICONS.boards),
        h("span", { class: "board-name" }, S.board?.name ?? t("title")),
        svg(ICONS.chevron),
      ),
    );
    fill(els.shareBar, h("button", { type: "button", class: "btn primary small", onClick: () => openPanel("share") }, svg(ICONS.share), t("share")));
  };

  addEventListener("keydown", (event) => {
    if (S.editing || event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;
    const key = event.key.toLowerCase();
    const mod = event.ctrlKey || event.metaKey;
    if (key === " ") {
      spaceDown = true;
      canvas.classList.add("can-pan");
      event.preventDefault();
      return;
    }
    if (mod && key === "z") {
      event.preventDefault();
      if (event.shiftKey) redo();
      else undo();
    } else if (mod && key === "y") {
      event.preventDefault();
      redo();
    } else if (mod && key === "d") {
      event.preventDefault();
      duplicate();
    } else if (mod && key === "a") {
      event.preventDefault();
      setTool("select");
      S.selection = new Set(S.items.map((i) => i.id));
      draw();
    } else if ((key === "delete" || key === "backspace") && S.selection.size) {
      doDelete([...S.selection]);
      S.selection.clear();
      draw();
    } else if (key === "escape") {
      S.selection.clear();
      closePanel();
      draw();
    } else if (!mod) {
      const map = { v: "select", h: "hand", p: "pen", m: "highlighter", e: "eraser", t: "text", n: "note", r: "shape", i: "image", s: "sticker" };
      if (map[key]) setTool(map[key]);
      if (key === "+" || key === "=") zoomAt(1.25);
      if (key === "-") zoomAt(1 / 1.25);
      if (key === "0") fitView();
    }
  });
  addEventListener("keyup", (event) => {
    if (event.key === " ") {
      spaceDown = false;
      canvas.classList.remove("can-pan");
    }
  });

  const loadBoard = (data, refit) => {
    S.board = data.board;
    S.items = data.items ?? [];
    S.selection.clear();
    S.history = [];
    S.future = [];
    if (refit) fitView();
    renderBars();
    renderTools();
    draw();
  };

  room.on("hello", (data) => {
    const firstLoad = !S.ready;
    S.ready = true;
    loadBoard(data, firstLoad);
  });
  room.on("points", (data) => {
    let stroke = byId(data.id);
    if (!stroke) S.items.push((stroke = { id: data.id, type: "stroke", user_id: data.user_id, x: 0, y: 0, rotation: 0, scale: 1, color: data.color, size: data.size, opacity: data.opacity ?? 1, points: [] }));
    stroke.points.push(...data.points);
    draw();
  });
  room.on("add", (data) => {
    const items = data.items.filter((item) => !byId(item.id));
    S.items.splice(Math.min(data.index ?? S.items.length, S.items.length), 0, ...items);
    draw();
  });
  room.on("update", (data) => {
    for (const next of data.items) {
      const index = S.items.findIndex((item) => item.id === next.id);
      if (index !== -1) S.items[index] = next;
    }
    draw();
  });
  room.on("delete", (data) => {
    const ids = new Set(data.ids);
    S.items = S.items.filter((item) => !ids.has(item.id));
    for (const id of ids) S.selection.delete(id);
    draw();
  });
  room.on("order", (data) => {
    const order = new Map(data.ids.map((id, i) => [id, i]));
    S.items.sort((a, b) => (order.get(a.id) ?? 1e9) - (order.get(b.id) ?? 1e9));
    draw();
  });
  room.on("clear", () => {
    S.items = [];
    S.selection.clear();
    draw();
  });
  room.on("board", (data) => {
    loadBoard(data, true);
    room.toast(data.board?.name ?? "");
  });
  room.on("rename", (data) => {
    if (S.board?.id === data.id) S.board.name = data.name;
    renderBars();
  });
  room.on("cursor", (data) => {
    let cursor = S.cursors.get(data.user_id);
    if (!cursor) S.cursors.set(data.user_id, (cursor = { x: null, y: null }));
    cursor.x = data.x;
    cursor.y = data.y;
    placeCursor(data.user_id, cursor);
  });
  room.on("people", (people) => {
    for (const [userId, cursor] of S.cursors) {
      if (people.some((p) => p.id === userId)) continue;
      cursor.el?.remove();
      S.cursors.delete(userId);
    }
  });

  canvas.dataset.tool = S.tool;
  resize();
  renderTools();
  renderStyle();
  renderZoom();
  renderBars();
  fitView();
})();
