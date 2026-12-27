(() => {
  const { h, fill } = Room;
  const room = Room.start({
    name: "Jigsaw",
    title: "title",
    strings: {
      en: {
        title: "Jigsaw Puzzle",
        tagline: "Pick a picture and build it together. Pieces snap to each other and to the board.",
        picture: "Picture",
        pieces: "Pieces",
        upload: "Use my image",
        uploading: "Uploading…",
        start: "Start puzzle",
        progress: "{done} / {total} pieces",
        preview: "Peek",
        fit: "Fit",
        done: "Puzzle complete!",
        took: "Finished in {time}",
        newPuzzle: "New puzzle",
        exit: "Exit puzzle",
        exitConfirm: "Click again to exit",
        held: "Someone else is holding that piece.",
        help: "Drag pieces with the left button. Drag the empty table or use the right button to pan, scroll to zoom.",
        sunset: "Sunset",
        mosaic: "Mosaic",
        galaxy: "Galaxy",
        ocean: "Ocean",
        bloom: "Bloom",
        city: "City",
        mine: "Your image",
      },
      hu: {
        title: "Kirakós",
        tagline: "Válassz egy képet és rakjátok ki együtt. A darabok egymáshoz és a táblához is illeszkednek.",
        picture: "Kép",
        pieces: "Darabszám",
        upload: "Saját kép",
        uploading: "Feltöltés…",
        start: "Kirakós indítása",
        progress: "{done} / {total} darab",
        preview: "Kép mutatása",
        fit: "Igazítás",
        done: "Kész a kirakós!",
        took: "Idő: {time}",
        newPuzzle: "Új kirakós",
        exit: "Kilépés",
        exitConfirm: "Kattints újra a kilépéshez",
        held: "Ezt a darabot épp más fogja.",
        help: "Bal gombbal húzd a darabokat. Az üres asztalt húzva vagy jobb gombbal mozgathatod a nézetet, görgővel nagyíthatsz.",
        sunset: "Naplemente",
        mosaic: "Mozaik",
        galaxy: "Galaxis",
        ocean: "Óceán",
        bloom: "Virágzás",
        city: "Város",
        mine: "Saját kép",
      },
    },
  });
  const { t } = room;
  const app = document.getElementById("app");
  const topbar = document.getElementById("topbar");
  const PRESETS = ["sunset", "mosaic", "galaxy", "ocean", "bloom", "city"];
  const isHost = () => room.state?.host === room.me;

  const mulberry = (seed) => () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let x = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };

  const paintPreset = (name, w, hgt) => {
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = hgt;
    const ctx = canvas.getContext("2d");
    const rand = mulberry(PRESETS.indexOf(name) * 7919 + 17);
    const grad = (stops, x0 = 0, y0 = 0, x1 = 0, y1 = hgt) => {
      const g = ctx.createLinearGradient(x0, y0, x1, y1);
      stops.forEach((c, i) => g.addColorStop(i / (stops.length - 1), c));
      return g;
    };
    if (name === "sunset") {
      ctx.fillStyle = grad(["#2b1055", "#d53369", "#fca311", "#ffd166"]);
      ctx.fillRect(0, 0, w, hgt);
      ctx.fillStyle = "#fff3b0";
      ctx.beginPath();
      ctx.arc(w * 0.62, hgt * 0.58, hgt * 0.14, 0, Math.PI * 2);
      ctx.fill();
      for (let layer = 0; layer < 4; layer++) {
        ctx.fillStyle = ["#5b2a86", "#3d1e6d", "#2a1454", "#140a33"][layer];
        ctx.beginPath();
        ctx.moveTo(0, hgt);
        let y = hgt * (0.55 + layer * 0.1);
        for (let x = 0; x <= w; x += w / 12) {
          y = Math.min(hgt * 0.95, Math.max(hgt * 0.35, y + (rand() - 0.5) * hgt * 0.18));
          ctx.lineTo(x, y);
        }
        ctx.lineTo(w, hgt);
        ctx.fill();
      }
    } else if (name === "mosaic") {
      const colors = ["#f94144", "#f3722c", "#f8961e", "#f9c74f", "#90be6d", "#43aa8b", "#577590", "#9b5de5", "#f15bb5"];
      const size = 60;
      for (let y = 0; y < hgt; y += size)
        for (let x = 0; x < w; x += size) {
          ctx.fillStyle = colors[Math.floor(rand() * colors.length)];
          ctx.fillRect(x, y, size, size);
          ctx.fillStyle = colors[Math.floor(rand() * colors.length)];
          ctx.beginPath();
          const kind = Math.floor(rand() * 3);
          if (kind === 0) ctx.arc(x + size / 2, y + size / 2, size * 0.32, 0, Math.PI * 2);
          else if (kind === 1) {
            ctx.moveTo(x, y);
            ctx.lineTo(x + size, y);
            ctx.lineTo(x, y + size);
          } else ctx.rect(x + size * 0.2, y + size * 0.2, size * 0.6, size * 0.6);
          ctx.fill();
        }
    } else if (name === "galaxy") {
      ctx.fillStyle = "#05030f";
      ctx.fillRect(0, 0, w, hgt);
      for (let i = 0; i < 5; i++) {
        const g = ctx.createRadialGradient(rand() * w, rand() * hgt, 0, rand() * w, rand() * hgt, w * 0.5);
        g.addColorStop(0, ["#7b2cbf88", "#3a86ff77", "#ff006e66", "#06d6a066", "#ffbe0b55"][i]);
        g.addColorStop(1, "#0000");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, hgt);
      }
      for (let i = 0; i < 900; i++) {
        ctx.fillStyle = `rgba(255,255,255,${0.3 + rand() * 0.7})`;
        const r = rand() * 1.8;
        ctx.beginPath();
        ctx.arc(rand() * w, rand() * hgt, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = "#ffb703";
      ctx.beginPath();
      ctx.arc(w * 0.25, hgt * 0.35, hgt * 0.12, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#fb8500";
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.ellipse(w * 0.25, hgt * 0.35, hgt * 0.22, hgt * 0.05, -0.3, 0, Math.PI * 2);
      ctx.stroke();
    } else if (name === "ocean") {
      ctx.fillStyle = grad(["#caf0f8", "#90e0ef"], 0, 0, 0, hgt * 0.4);
      ctx.fillRect(0, 0, w, hgt * 0.4);
      for (let i = 0; i < 14; i++) {
        const y = hgt * 0.38 + i * hgt * 0.045;
        ctx.fillStyle = ["#00b4d8", "#0096c7", "#0077b6", "#023e8a", "#03045e"][Math.min(4, Math.floor(i / 3))];
        ctx.beginPath();
        ctx.moveTo(0, hgt);
        ctx.lineTo(0, y);
        for (let x = 0; x <= w; x += 20) ctx.lineTo(x, y + Math.sin(x / (40 + i * 6) + i) * (8 + i));
        ctx.lineTo(w, hgt);
        ctx.fill();
      }
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.moveTo(w * 0.7, hgt * 0.42);
      ctx.lineTo(w * 0.76, hgt * 0.12);
      ctx.lineTo(w * 0.76, hgt * 0.42);
      ctx.fill();
      ctx.fillStyle = "#e63946";
      ctx.fillRect(w * 0.66, hgt * 0.42, w * 0.14, hgt * 0.04);
    } else if (name === "bloom") {
      ctx.fillStyle = grad(["#d8f3dc", "#95d5b2"]);
      ctx.fillRect(0, 0, w, hgt);
      for (let i = 0; i < 26; i++) {
        const x = rand() * w;
        const y = rand() * hgt;
        const r = 30 + rand() * 60;
        const color = ["#ff006e", "#fb5607", "#ffbe0b", "#8338ec", "#ff8fab", "#e63946"][Math.floor(rand() * 6)];
        for (let p = 0; p < 6; p++) {
          ctx.fillStyle = color;
          ctx.beginPath();
          const a = (p / 6) * Math.PI * 2 + rand();
          ctx.ellipse(x + Math.cos(a) * r * 0.5, y + Math.sin(a) * r * 0.5, r * 0.5, r * 0.28, a, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = "#ffd60a";
        ctx.beginPath();
        ctx.arc(x, y, r * 0.22, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      ctx.fillStyle = grad(["#0b132b", "#3a506b", "#f4a261"]);
      ctx.fillRect(0, 0, w, hgt);
      let x = 0;
      while (x < w) {
        const bw = 40 + rand() * 90;
        const bh = hgt * (0.25 + rand() * 0.55);
        ctx.fillStyle = ["#1b263b", "#0d1b2a", "#22223b", "#14213d"][Math.floor(rand() * 4)];
        ctx.fillRect(x, hgt - bh, bw, bh);
        for (let wy = hgt - bh + 10; wy < hgt - 10; wy += 18)
          for (let wx = x + 6; wx < x + bw - 10; wx += 14) {
            if (rand() < 0.45) continue;
            ctx.fillStyle = rand() < 0.8 ? "#ffd166" : "#90e0ef";
            ctx.fillRect(wx, wy, 7, 9);
          }
        x += bw + 2;
      }
    }
    return canvas;
  };

  const loadImage = (state) =>
    new Promise((resolve) => {
      if (state.image.kind === "preset") return resolve(paintPreset(state.image.id, state.width, state.height));
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        canvas.width = state.width;
        canvas.height = state.height;
        const ctx = canvas.getContext("2d");
        const scale = Math.max(state.width / img.width, state.height / img.height);
        ctx.drawImage(img, (state.width - img.width * scale) / 2, (state.height - img.height * scale) / 2, img.width * scale, img.height * scale);
        resolve(canvas);
      };
      img.onerror = () => resolve(paintPreset("mosaic", state.width, state.height));
      img.src = room.blobUrl(state.image.id);
    });

  const setupScreen = () => {
    const root = h("div", { class: "lobby setup" });
    let uploading = false;
    const thumbs = new Map(PRESETS.map((p) => [p, paintPreset(p, 240, 160).toDataURL("image/jpeg", 0.8)]));
    const upload = async (file) => {
      if (!file) return;
      uploading = true;
      update(room.state);
      try {
        const bitmap = await createImageBitmap(file);
        const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(bitmap.width * scale);
        canvas.height = Math.round(bitmap.height * scale);
        canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        const blob = await new Promise((r) => canvas.toBlob(r, "image/jpeg", 0.88));
        const id = await room.upload(blob);
        if (id) await room.send("setup", { image: { kind: "blob", id, width: canvas.width, height: canvas.height } });
      } catch {
        room.toast(t("failed", { status: "image" }), "error");
      }
      uploading = false;
      update(room.state);
    };
    const update = (state) => {
      const host = isHost();
      const fileInput = h("input", { type: "file", accept: "image/*", hidden: true, onChange: (e) => upload(e.target.files[0]) });
      fill(
        root,
        h("div", { class: "hero" }, h("div", { class: "emoji" }, "🧩"), h("h1", { class: "title" }, t("title")), h("p", { class: "subtitle" }, t("tagline"))),
        h(
          "div",
          { class: "card col" },
          h("strong", {}, t("picture")),
          h(
            "div",
            { class: "presets" },
            PRESETS.map((p) =>
              h(
                "button",
                { type: "button", class: `preset ${state.image.kind === "preset" && state.image.id === p ? "on" : ""}`, disabled: !host, onClick: () => room.send("setup", { image: { kind: "preset", id: p } }) },
                h("img", { src: thumbs.get(p), alt: "" }),
                h("span", {}, t(p)),
              ),
            ),
            state.image.kind === "blob"
              ? h("button", { type: "button", class: "preset on" }, h("img", { src: room.blobUrl(state.image.id), alt: "" }), h("span", {}, t("mine")))
              : null,
          ),
          host ? h("button", { type: "button", class: "btn", disabled: uploading, onClick: () => fileInput.click() }, uploading ? t("uploading") : t("upload")) : null,
          fileInput,
        ),
        h(
          "div",
          { class: "card col" },
          h(
            "div",
            { class: "field" },
            h("label", {}, t("pieces")),
            h(
              "div",
              { class: "segmented" },
              [12, 24, 48, 96, 150, 216, 300].map((n) => h("button", { type: "button", "aria-pressed": String(state.target === n), disabled: !host, onClick: () => room.send("setup", { pieces: n }) }, n)),
            ),
          ),
        ),
        host
          ? h("button", { type: "button", class: "btn primary big", onClick: () => room.send("start") }, t("start"))
          : h("p", { class: "muted", style: { textAlign: "center" } }, t("waitingHost", { name: room.person(state.host).name })),
      );
    };
    return { root, update };
  };

  const playScreen = (initial) => {
    const canvas = h("canvas", { class: "table-canvas" });
    const hud = h("div", { class: "hud" });
    const root = h("div", { class: "puzzle" }, canvas, hud);
    const ctx = canvas.getContext("2d");
    const st = { ...initial };
    const pw = st.width / st.cols;
    const ph = st.height / st.rows;
    const pad = Math.max(pw, ph) * 0.3;
    const rand = mulberry(st.seed);
    const hEdges = Array.from({ length: st.rows - 1 }, () => Array.from({ length: st.cols }, () => (rand() < 0.5 ? 1 : -1) * (0.85 + rand() * 0.3)));
    const vEdges = Array.from({ length: st.rows }, () => Array.from({ length: st.cols - 1 }, () => (rand() < 0.5 ? 1 : -1) * (0.85 + rand() * 0.3)));
    let pieceCanvases = [];
    let source = null;
    let peek = false;
    const camera = { x: 0, y: 0, zoom: 1 };
    const local = { groups: structuredClone(st.groups), piece: [...st.piece], dragging: null };

    const edge = (path, x0, y0, x1, y1, dir) => {
      if (!dir) return path.lineTo(x1, y1);
      const dx = x1 - x0;
      const dy = y1 - y0;
      const nx = -dy * dir;
      const ny = dx * dir;
      const p = (a, b) => [x0 + dx * a + nx * b, y0 + dy * a + ny * b];
      path.lineTo(...p(0.36, 0));
      path.bezierCurveTo(...p(0.42, 0.02), ...p(0.38, 0.22), ...p(0.5, 0.22));
      path.bezierCurveTo(...p(0.62, 0.22), ...p(0.58, 0.02), ...p(0.64, 0));
      path.lineTo(x1, y1);
    };

    const piecePath = (i) => {
      const col = i % st.cols;
      const row = Math.floor(i / st.cols);
      const path = new Path2D();
      const top = row > 0 ? -hEdges[row - 1][col] : 0;
      const bottom = row < st.rows - 1 ? hEdges[row][col] : 0;
      const left = col > 0 ? -vEdges[row][col - 1] : 0;
      const right = col < st.cols - 1 ? vEdges[row][col] : 0;
      path.moveTo(0, 0);
      edge(path, 0, 0, pw, 0, -top);
      edge(path, pw, 0, pw, ph, -right);
      edge(path, pw, ph, 0, ph, -bottom);
      edge(path, 0, ph, 0, 0, -left);
      path.closePath();
      return path;
    };

    const build = () => {
      pieceCanvases = [];
      for (let i = 0; i < st.cols * st.rows; i++) {
        const col = i % st.cols;
        const row = Math.floor(i / st.cols);
        const c = document.createElement("canvas");
        c.width = Math.ceil(pw + pad * 2);
        c.height = Math.ceil(ph + pad * 2);
        const pc = c.getContext("2d");
        pc.translate(pad, pad);
        const path = piecePath(i);
        pc.save();
        pc.clip(path);
        pc.drawImage(source, -col * pw, -row * ph);
        pc.restore();
        pc.lineWidth = 1.5;
        pc.strokeStyle = "rgba(0,0,0,0.35)";
        pc.stroke(path);
        pc.translate(-1, -1);
        pc.strokeStyle = "rgba(255,255,255,0.25)";
        pc.stroke(path);
        pieceCanvases.push(c);
      }
      draw();
    };

    const fit = () => {
      const rect = canvas.getBoundingClientRect();
      let [minX, minY, maxX, maxY] = [0, 0, st.width, st.height];
      local.piece.forEach((g, i) => {
        const group = local.groups[g];
        if (!group) return;
        const x = group.x + (i % st.cols) * pw;
        const y = group.y + Math.floor(i / st.cols) * ph;
        minX = Math.min(minX, x - pad);
        minY = Math.min(minY, y - pad);
        maxX = Math.max(maxX, x + pw + pad);
        maxY = Math.max(maxY, y + ph + pad);
      });
      camera.zoom = Math.min((rect.width - 24) / (maxX - minX), (rect.height - 90) / (maxY - minY));
      camera.x = rect.width / 2 - ((minX + maxX) / 2) * camera.zoom;
      camera.y = rect.height / 2 + 20 - ((minY + maxY) / 2) * camera.zoom;
      draw();
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      canvas.width = Math.round(rect.width * devicePixelRatio);
      canvas.height = Math.round(rect.height * devicePixelRatio);
      draw();
    };

    let frame = 0;
    const draw = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.setTransform(devicePixelRatio * camera.zoom, 0, 0, devicePixelRatio * camera.zoom, devicePixelRatio * camera.x, devicePixelRatio * camera.y);
        ctx.fillStyle = "rgba(255,255,255,0.05)";
        ctx.strokeStyle = "rgba(255,255,255,0.25)";
        ctx.lineWidth = 2 / camera.zoom;
        ctx.fillRect(0, 0, st.width, st.height);
        ctx.strokeRect(0, 0, st.width, st.height);
        if (source && peek) {
          ctx.globalAlpha = 0.35;
          ctx.drawImage(source, 0, 0);
          ctx.globalAlpha = 1;
        }
        if (!pieceCanvases.length) return;
        const groups = Object.values(local.groups).sort((a, b) => (a.locked === b.locked ? a.z - b.z : a.locked ? -1 : 1));
        const members = new Map();
        local.piece.forEach((g, i) => {
          if (!members.has(g)) members.set(g, []);
          members.get(g).push(i);
        });
        for (const group of groups) {
          const held = group.holder && group.holder !== room.me;
          if (group.holder) {
            ctx.shadowColor = held ? "rgba(255,180,0,0.9)" : "rgba(0,0,0,0.6)";
            ctx.shadowBlur = 18;
            ctx.shadowOffsetY = 6;
          }
          for (const i of members.get(group.id) ?? []) {
            const col = i % st.cols;
            const row = Math.floor(i / st.cols);
            ctx.drawImage(pieceCanvases[i], group.x + col * pw - pad, group.y + row * ph - pad);
          }
          ctx.shadowColor = "transparent";
          ctx.shadowBlur = 0;
          ctx.shadowOffsetY = 0;
          if (held) {
            const first = (members.get(group.id) ?? [])[0];
            if (first !== undefined) {
              ctx.fillStyle = "#f0b232";
              ctx.font = `${14 / camera.zoom}px sans-serif`;
              ctx.fillText(room.person(group.holder).name, group.x + (first % st.cols) * pw, group.y + Math.floor(first / st.cols) * ph - 6 / camera.zoom);
            }
          }
        }
      });
    };

    const toWorld = (event) => {
      const rect = canvas.getBoundingClientRect();
      return [(event.clientX - rect.left - camera.x) / camera.zoom, (event.clientY - rect.top - camera.y) / camera.zoom];
    };

    const hit = (x, y) => {
      const groups = Object.values(local.groups).sort((a, b) => b.z - a.z);
      for (const group of groups) {
        if (group.locked) continue;
        const col = Math.floor((x - group.x) / pw);
        const row = Math.floor((y - group.y) / ph);
        if (col < 0 || row < 0 || col >= st.cols || row >= st.rows) continue;
        if (local.piece[row * st.cols + col] === group.id) return group;
      }
      return null;
    };

    let pan = null;
    let moveTimer = null;
    canvas.addEventListener("contextmenu", (e) => e.preventDefault());
    canvas.addEventListener("pointerdown", (event) => {
      canvas.setPointerCapture(event.pointerId);
      const [x, y] = toWorld(event);
      const group = event.button === 0 && st.phase === "play" ? hit(x, y) : null;
      if (!group) {
        pan = { x: event.clientX, y: event.clientY, cx: camera.x, cy: camera.y };
        return;
      }
      if (group.holder && group.holder !== room.me) return room.toast(t("held"), "warn");
      group.holder = room.me;
      group.z = Math.max(...Object.values(local.groups).map((g) => g.z)) + 1;
      local.dragging = { id: group.id, ox: x - group.x, oy: y - group.y };
      room.send("grab", { group: group.id }, { quiet: true }).then((ok) => {
        if (!ok && local.dragging?.id === group.id) local.dragging = null;
      });
      draw();
    });
    canvas.addEventListener("pointermove", (event) => {
      if (pan) {
        camera.x = pan.cx + event.clientX - pan.x;
        camera.y = pan.cy + event.clientY - pan.y;
        draw();
        return;
      }
      if (!local.dragging) return;
      const [x, y] = toWorld(event);
      const group = local.groups[local.dragging.id];
      if (!group) return;
      group.x = Math.round(x - local.dragging.ox);
      group.y = Math.round(y - local.dragging.oy);
      draw();
      moveTimer ??= setTimeout(() => {
        moveTimer = null;
        if (local.dragging && local.groups[local.dragging.id]) room.send("move", { group: local.dragging.id, x: local.groups[local.dragging.id].x, y: local.groups[local.dragging.id].y }, { quiet: true });
      }, 60);
    });
    const release = () => {
      pan = null;
      if (!local.dragging) return;
      const group = local.groups[local.dragging.id];
      local.dragging = null;
      clearTimeout(moveTimer);
      moveTimer = null;
      if (group) room.send("drop", { group: group.id, x: group.x, y: group.y }, { quiet: true });
    };
    canvas.addEventListener("pointerup", release);
    canvas.addEventListener("pointercancel", release);
    canvas.addEventListener(
      "wheel",
      (event) => {
        event.preventDefault();
        const rect = canvas.getBoundingClientRect();
        const mx = event.clientX - rect.left;
        const my = event.clientY - rect.top;
        const factor = Math.exp(-event.deltaY * 0.0015);
        const zoom = Math.min(4, Math.max(0.1, camera.zoom * factor));
        camera.x = mx - ((mx - camera.x) * zoom) / camera.zoom;
        camera.y = my - ((my - camera.y) * zoom) / camera.zoom;
        camera.zoom = zoom;
        draw();
      },
      { passive: false },
    );
    new ResizeObserver(() => {
      resize();
      if (!fitted) {
        fitted = true;
        fit();
      }
    }).observe(canvas);
    let fitted = false;

    loadImage(st).then((img) => {
      source = img;
      build();
    });

    room.on("move", (data) => {
      const group = local.groups[data.group];
      if (!group || local.dragging?.id === data.group) return;
      group.x = data.x;
      group.y = data.y;
      group.holder = data.by;
      draw();
    });
    room.on("snap", () => room.beep("tick"));

    const fmt = (ms) => {
      const s = Math.floor(ms / 1000);
      return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
    };

    const update = (state) => {
      Object.assign(st, { phase: state.phase });
      const dragging = local.dragging ? local.groups[local.dragging.id] : null;
      local.groups = structuredClone(state.groups);
      local.piece = [...state.piece];
      if (dragging && local.groups[dragging.id]) Object.assign(local.groups[dragging.id], { x: dragging.x, y: dragging.y, holder: room.me });
      else if (dragging) local.dragging = null;
      const total = state.cols * state.rows;
      const done = state.piece.filter((g) => state.groups[g]?.locked).length;
      fill(
        hud,
        h("span", { class: "tag" }, t("progress", { done, total })),
        h("div", { class: "bar" }, h("span", { style: { width: `${(done / total) * 100}%` } })),
        h("span", { class: "faint" }, state.phase === "done" ? t("took", { time: fmt(state.finishedAt - state.startedAt) }) : h("span", { "data-elapsed": "" })),
        h(
          "button",
          {
            type: "button",
            class: "btn small",
            "aria-pressed": String(peek),
            onClick: () => {
              peek = !peek;
              draw();
            },
          },
          t("preview"),
        ),
        h("button", { type: "button", class: "btn small", onClick: fit }, t("fit")),
      );
      if (state.phase === "play" && isHost())
        hud.append(
          h(
            "button",
            {
              type: "button",
              class: "btn small danger",
              onClick: (event) => {
                const button = event.currentTarget;
                if (button.dataset.armed) return room.send("setup_again");
                button.dataset.armed = "1";
                button.textContent = t("exitConfirm");
                setTimeout(() => {
                  if (!button.isConnected) return;
                  delete button.dataset.armed;
                  button.textContent = t("exit");
                }, 3000);
              },
            },
            t("exit"),
          ),
        );
      if (state.phase === "done") {
        hud.append(h("strong", { class: "done" }, t("done")));
        if (isHost()) hud.append(h("button", { type: "button", class: "btn small primary", onClick: () => room.send("setup_again") }, t("newPuzzle")));
      }
      draw();
    };
    setInterval(() => {
      const el = root.querySelector("[data-elapsed]");
      if (el && room.state?.startedAt) el.textContent = fmt(room.now() - room.state.startedAt);
    }, 1000);
    root.append(h("p", { class: "help faint" }, t("help")));
    return { root, update };
  };

  let screenKey = null;
  let screen = null;
  let lastPhase = null;
  room.on("state", (state) => {
    const key = state.phase === "setup" ? "setup" : `play:${state.seed}`;
    if (key !== screenKey) {
      screenKey = key;
      screen = state.phase === "setup" ? setupScreen() : playScreen(state);
      fill(app, screen.root);
    }
    screen.update(state);
    if (state.phase === "done" && lastPhase === "play") {
      Room.confetti();
      room.beep("win");
    }
    lastPhase = state.phase;
    fill(topbar);
  });
})();
