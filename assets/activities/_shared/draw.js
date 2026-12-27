(() => {
  const { h, svg } = Room;
  const SCALE = 2;
  const COLORS = [
    "#000000", "#4b4b4b", "#9a9a9a", "#ffffff", "#7a3b12", "#c46a2c",
    "#e03131", "#f76707", "#fab005", "#ffe066", "#2f9e44", "#94d82d",
    "#1971c2", "#4dabf7", "#15aabf", "#5f3dc4", "#ae3ec9", "#f783ac",
  ];
  const SIZES = [3, 6, 12, 24, 42];
  const ICONS = {
    pen: '<svg viewBox="0 0 24 24"><path d="M4 20l4-1 11-11-3-3L5 16z"/><path d="M14 6l3 3"/></svg>',
    eraser: '<svg viewBox="0 0 24 24"><path d="M15.5 4.5 20 9a1.5 1.5 0 0 1 0 2.1L12.6 18.5H8.4L4 14.1a1.5 1.5 0 0 1 0-2.1L13.4 4.5a1.5 1.5 0 0 1 2.1 0Z"/><path d="M9 9.5 15 15.5M12.6 18.5H20"/></svg>',
    fill: '<svg viewBox="0 0 24 24"><path d="M5 11 12 4l7 7-7 7z"/><path d="M19 15s2 2.4 2 3.5a2 2 0 0 1-4 0c0-1.1 2-3.5 2-3.5z"/></svg>',
    undo: '<svg viewBox="0 0 24 24"><path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg>',
    clear: '<svg viewBox="0 0 24 24"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/></svg>',
  };

  const paintStroke = (ctx, stroke, from = 0) => {
    const p = stroke.p;
    const count = p.length / 2;
    if (!count) return;
    ctx.globalCompositeOperation = stroke.e ? "destination-out" : "source-over";
    ctx.strokeStyle = stroke.c;
    ctx.fillStyle = stroke.c;
    ctx.lineWidth = stroke.s;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    if (count === 1) {
      ctx.beginPath();
      ctx.arc(p[0], p[1], stroke.s / 2, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    ctx.beginPath();
    for (let i = Math.max(1, from); i < count; i++) {
      const x0 = p[(i - 1) * 2];
      const y0 = p[(i - 1) * 2 + 1];
      const x1 = p[i * 2];
      const y1 = p[i * 2 + 1];
      const sx = i >= 2 ? (p[(i - 2) * 2] + x0) / 2 : x0;
      const sy = i >= 2 ? (p[(i - 2) * 2 + 1] + y0) / 2 : y0;
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(x0, y0, (x0 + x1) / 2, (y0 + y1) / 2);
      ctx.lineTo(x1, y1);
    }
    ctx.stroke();
  };

  const hexToRgb = (hex) => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];

  const floodFill = (ctx, x, y, color) => {
    const { width, height } = ctx.canvas;
    x = Math.floor(x);
    y = Math.floor(y);
    if (x < 0 || y < 0 || x >= width || y >= height) return;
    const image = ctx.getImageData(0, 0, width, height);
    const data = image.data;
    const start = (y * width + x) * 4;
    const target = [data[start], data[start + 1], data[start + 2], data[start + 3]];
    const [r, g, b] = hexToRgb(color);
    const tolerance = 48;
    const matches = (i) =>
      Math.abs(data[i] - target[0]) <= tolerance && Math.abs(data[i + 1] - target[1]) <= tolerance && Math.abs(data[i + 2] - target[2]) <= tolerance && Math.abs(data[i + 3] - target[3]) <= tolerance;
    if (target[3] > 250 && Math.abs(target[0] - r) < 3 && Math.abs(target[1] - g) < 3 && Math.abs(target[2] - b) < 3) return;
    const seen = new Uint8Array(width * height);
    const stack = [x, y];
    while (stack.length) {
      const py = stack.pop();
      let px = stack.pop();
      let i = py * width + px;
      while (px >= 0 && !seen[i] && matches(i * 4)) {
        px--;
        i--;
      }
      px++;
      i++;
      let up = false;
      let down = false;
      while (px < width && !seen[i] && matches(i * 4)) {
        seen[i] = 1;
        data[i * 4] = r;
        data[i * 4 + 1] = g;
        data[i * 4 + 2] = b;
        data[i * 4 + 3] = 255;
        if (py > 0) {
          const above = i - width;
          if (!seen[above] && matches(above * 4)) {
            if (!up) {
              stack.push(px, py - 1);
              up = true;
            }
          } else up = false;
        }
        if (py < height - 1) {
          const below = i + width;
          if (!seen[below] && matches(below * 4)) {
            if (!down) {
              stack.push(px, py + 1);
              down = true;
            }
          } else down = false;
        }
        px++;
        i++;
      }
    }
    for (let i = 0; i < seen.length; i++) {
      if (seen[i]) continue;
      if (seen[i - 1] === 1 || seen[i + 1] === 1 || seen[i - width] === 1 || seen[i + width] === 1) {
        data[i * 4] = r;
        data[i * 4 + 1] = g;
        data[i * 4 + 2] = b;
        data[i * 4 + 3] = 255;
      }
    }
    ctx.putImageData(image, 0, 0);
  };

  const renderAll = (ctx, strokes, scale) => {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    for (const stroke of strokes) {
      if (stroke.f) {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        floodFill(ctx, stroke.p[0] * scale, stroke.p[1] * scale, stroke.c);
        ctx.setTransform(scale, 0, 0, scale, 0, 0);
      } else paintStroke(ctx, stroke);
    }
    ctx.globalCompositeOperation = "source-over";
  };

  const layer = (strokes, width, height, scale = SCALE) => {
    const canvas = document.createElement("canvas");
    canvas.width = width * scale;
    canvas.height = height * scale;
    renderAll(canvas.getContext("2d", { willReadFrequently: true }), strokes ?? [], scale);
    return canvas;
  };

  const toCanvas = (strokes, width, height, scale = SCALE, below = []) => {
    const canvas = document.createElement("canvas");
    canvas.width = width * scale;
    canvas.height = height * scale;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    for (const under of below) ctx.drawImage(layer(under, width, height, scale), 0, 0);
    ctx.drawImage(layer(strokes, width, height, scale), 0, 0);
    return canvas;
  };

  const create = (container, options) => {
    const width = options.width ?? 800;
    const height = options.height ?? 450;
    const base = document.createElement("canvas");
    base.width = width * SCALE;
    base.height = height * SCALE;
    const baseCtx = base.getContext("2d", { willReadFrequently: true });
    const view = h("canvas", { class: "drawpad-canvas" });
    const viewCtx = view.getContext("2d");
    const frame = h("div", { class: "drawpad" }, view);
    container.append(frame);

    const pad = {
      strokes: [],
      color: "#000000",
      size: 6,
      tool: "pen",
      editable: options.editable !== false,
      element: frame,
      canvas: view,
    };

    let underlays = [];
    const blit = () => {
      viewCtx.setTransform(1, 0, 0, 1, 0, 0);
      viewCtx.globalAlpha = 1;
      viewCtx.fillStyle = "#ffffff";
      viewCtx.fillRect(0, 0, view.width, view.height);
      for (const under of underlays) {
        viewCtx.globalAlpha = under.alpha;
        viewCtx.drawImage(under.canvas, 0, 0, view.width, view.height);
      }
      viewCtx.globalAlpha = 1;
      if (!pad.blind) viewCtx.drawImage(base, 0, 0, view.width, view.height);
    };

    const fit = () => {
      const rect = frame.getBoundingClientRect();
      const w = Math.max(1, Math.min(rect.width, (rect.height * width) / height));
      view.style.width = `${w}px`;
      view.style.height = `${(w * height) / width}px`;
      view.width = Math.round(w * devicePixelRatio);
      view.height = Math.round(((w * height) / width) * devicePixelRatio);
      blit();
    };
    new ResizeObserver(fit).observe(frame);

    const redraw = () => {
      renderAll(baseCtx, pad.strokes, SCALE);
      blit();
    };

    const paint = (stroke, from) => {
      if (stroke.f) {
        baseCtx.setTransform(1, 0, 0, 1, 0, 0);
        floodFill(baseCtx, stroke.p[0] * SCALE, stroke.p[1] * SCALE, stroke.c);
      } else {
        baseCtx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
        paintStroke(baseCtx, stroke, from);
      }
      blit();
    };

    pad.setStrokes = (strokes) => {
      pad.strokes = strokes.map((s) => ({ ...s, p: [...s.p] }));
      redraw();
    };
    pad.addRemote = (stroke) => {
      pad.strokes.push({ ...stroke, p: [...stroke.p] });
      paint(pad.strokes.at(-1), 0);
    };
    pad.appendRemote = (points) => {
      const last = pad.strokes.at(-1);
      if (!last || last.f) return;
      const from = last.p.length / 2;
      last.p.push(...points);
      paint(last, from);
    };
    pad.undoRemote = () => {
      pad.strokes.pop();
      redraw();
    };
    pad.clearRemote = () => {
      pad.strokes = [];
      redraw();
    };
    pad.setUnderlays = (list) => {
      underlays = list.filter((u) => u?.strokes).map((u) => ({ alpha: u.alpha ?? 1, canvas: layer(u.strokes, width, height) }));
      blit();
    };
    pad.setBlind = (value) => {
      pad.blind = value;
      frame.classList.toggle("blind", value);
      blit();
    };
    pad.setEditable = (value) => {
      pad.editable = value;
      frame.classList.toggle("editable", value);
    };
    pad.toBlob = () => Room.canvasBlob(toCanvas(pad.strokes, width, height));
    pad.pointCount = () => pad.strokes.reduce((sum, s) => sum + s.p.length / 2, 0);

    const toLogical = (event) => {
      const rect = view.getBoundingClientRect();
      return [
        Math.round(Math.min(width, Math.max(0, ((event.clientX - rect.left) / rect.width) * width)) * 10) / 10,
        Math.round(Math.min(height, Math.max(0, ((event.clientY - rect.top) / rect.height) * height)) * 10) / 10,
      ];
    };

    let active = null;
    let pending = [];
    let flushTimer = null;
    const flush = () => {
      flushTimer = null;
      if (!pending.length) return;
      const points = pending;
      pending = [];
      options.onAppend?.(points);
    };

    view.addEventListener("pointerdown", (event) => {
      if (!pad.editable || event.button !== 0) return;
      if (options.maxPoints && pad.pointCount() >= options.maxPoints) return options.onFull?.();
      const point = toLogical(event);
      if (pad.tool === "fill") {
        const stroke = { c: pad.color, s: 1, p: point, f: true };
        pad.strokes.push(stroke);
        paint(stroke, 0);
        options.onAdd?.(stroke);
        options.onChange?.();
        return;
      }
      view.setPointerCapture(event.pointerId);
      active = pad.tool === "eraser" ? { c: "#ffffff", s: Math.max(pad.size * 2, 16), p: point, e: true } : { c: pad.color, s: pad.size, p: point };
      pad.strokes.push(active);
      paint(active, 0);
      options.onAdd?.({ ...active, p: [...point] });
    });
    view.addEventListener("pointermove", (event) => {
      if (!active) return;
      const from = active.p.length / 2;
      for (const sample of event.getCoalescedEvents?.() ?? [event]) {
        const [x, y] = toLogical(sample);
        const lx = active.p[active.p.length - 2];
        const ly = active.p[active.p.length - 1];
        if (Math.hypot(x - lx, y - ly) < 1.2) continue;
        if (options.maxPoints && pad.pointCount() >= options.maxPoints) break;
        active.p.push(x, y);
        pending.push(x, y);
      }
      paint(active, from);
      if (options.onAppend && pending.length >= 600) flush();
      else if (options.onAppend) flushTimer ??= setTimeout(flush, 60);
    });
    const end = () => {
      if (!active) return;
      active = null;
      clearTimeout(flushTimer);
      flush();
      options.onChange?.();
    };
    view.addEventListener("pointerup", end);
    view.addEventListener("pointercancel", end);

    pad.undo = () => {
      if (!pad.strokes.length) return;
      pad.strokes.pop();
      redraw();
      options.onUndo?.();
      options.onChange?.();
    };
    pad.clear = () => {
      pad.strokes = [];
      redraw();
      options.onClear?.();
      options.onChange?.();
    };

    pad.toolbar = (t = (k) => k) => {
      const bar = h("div", { class: "drawpad-tools" });
      const sync = () => {
        for (const button of bar.querySelectorAll("[data-color]")) button.setAttribute("aria-pressed", String(pad.tool !== "eraser" && pad.color === button.dataset.color));
        for (const button of bar.querySelectorAll("[data-size]")) button.setAttribute("aria-pressed", String(pad.size === Number(button.dataset.size)));
        for (const button of bar.querySelectorAll("[data-tool]")) button.setAttribute("aria-pressed", String(pad.tool === button.dataset.tool));
      };
      const tool = (name, label) =>
        h(
          "button",
          {
            type: "button",
            class: "dt",
            dataset: { tool: name },
            title: label,
            "aria-label": label,
            onClick: () => {
              pad.tool = name;
              sync();
            },
          },
          svg(ICONS[name]),
        );
      bar.append(
        h(
          "div",
          { class: "dt-colors" },
          COLORS.map((color) =>
            h("button", {
              type: "button",
              class: "dt-color",
              dataset: { color },
              style: { background: color },
              "aria-label": color,
              onClick: () => {
                pad.color = color;
                if (pad.tool === "eraser") pad.tool = "pen";
                sync();
              },
            }),
          ),
        ),
        h(
          "div",
          { class: "dt-group" },
          SIZES.map((size) =>
            h(
              "button",
              {
                type: "button",
                class: "dt",
                dataset: { size },
                "aria-label": `${size}px`,
                onClick: () => {
                  pad.size = size;
                  sync();
                },
              },
              h("span", { class: "dt-dot", style: { width: `${Math.min(22, 3 + size / 2)}px`, height: `${Math.min(22, 3 + size / 2)}px` } }),
            ),
          ),
        ),
        h(
          "div",
          { class: "dt-group" },
          tool("pen", t("pen")),
          tool("fill", t("fill")),
          tool("eraser", t("eraser")),
          h("button", { type: "button", class: "dt", title: t("undo"), "aria-label": t("undo"), onClick: () => pad.undo() }, svg(ICONS.undo)),
          h("button", { type: "button", class: "dt", title: t("clear"), "aria-label": t("clear"), onClick: () => pad.clear() }, svg(ICONS.clear)),
        ),
      );
      sync();
      return bar;
    };

    addEventListener("keydown", (event) => {
      if (!pad.editable || !frame.isConnected) return;
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "z") {
        event.preventDefault();
        pad.undo();
      }
    });

    pad.setEditable(pad.editable);
    redraw();
    return pad;
  };

  window.DrawPad = { create, toCanvas, layer, render: renderAll };
})();
