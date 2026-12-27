/*
 * Public website seasonal decorations (Halloween). Christmas uses site-christmas.js.
 * Loaded together with site-seasons.css only when Site settings selects an active
 * season. Never loaded by the chat client. Everything is purely decorative:
 * aria-hidden, pointer-events: none, and it respects prefers-reduced-motion.
 */
(function () {
  "use strict";

  var root = document.documentElement;
  var season = root.getAttribute("data-season");
  if (season !== "halloween") return;

  var reduce = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  var THEME = {
    page: "#f6f0fb",
    rim: "#f6d3aa",
    back: "rgba(205,182,228,.65)",
    wire: "#6a4f8a",
    cap: "#ff9d4f",
    capShade: "#b3571a",
  };

  /* ---------- helpers ---------- */
  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function n1(v) {
    return Math.round(v * 10) / 10;
  }

  /* smooth line through points using quadratic curves between midpoints */
  function smooth(pts) {
    var d = "M" + n1(pts[0][0]) + " " + n1(pts[0][1]);
    for (var i = 1; i < pts.length - 1; i++) {
      var mx = (pts[i][0] + pts[i + 1][0]) / 2;
      var my = (pts[i][1] + pts[i + 1][1]) / 2;
      d += " Q" + n1(pts[i][0]) + " " + n1(pts[i][1]) + " " + n1(mx) + " " + n1(my);
    }
    var l = pts[pts.length - 1];
    return d + " L" + n1(l[0]) + " " + n1(l[1]);
  }

  function hillPath(W, H, base, amp, seed) {
    var r = rng(seed);
    var pts = [[-30, base]];
    for (var x = 0; x <= W + 140; x += 120) pts.push([x, base + (r() - 0.5) * 2 * amp]);
    pts.push([W + 30, base]);
    return smooth(pts) + " L" + (W + 30) + " " + (H + 2) + " L-30 " + (H + 2) + "Z";
  }

  function ensurePositioned(el) {
    if (window.getComputedStyle(el).position === "static") el.style.position = "relative";
  }

  function make(tag, cls, html) {
    var el = document.createElement(tag);
    if (cls) el.className = cls;
    if (html) el.innerHTML = html;
    el.setAttribute("aria-hidden", "true");
    return el;
  }

  /* ---------- top garland: pumpkins, bats and ghosts ---------- */
  function pumpkin(blink, delay) {
    var inner =
      '<circle cx="0" cy="15" r="13" fill="#ff9d4f" opacity=".22"/>' +
      '<ellipse cx="0" cy="15" rx="9.5" ry="8.2" fill="#ff9d4f" stroke="#fff" stroke-width="1.6" paint-order="stroke"/>' +
      '<path d="M-3.2 8.2C-5.4 11-5.4 19 -3.2 22M3.2 8.2C5.4 11 5.4 19 3.2 22" fill="none" stroke="#e57a2c" stroke-width="1.1" stroke-linecap="round"/>' +
      '<path d="M-4.6 13.2L-2.2 11.2L-1.2 14ZM4.6 13.2L2.2 11.2L1.2 14Z" fill="#2a1730"/>' +
      '<path d="M-4.4 17.2Q0 21 4.4 17.2L3 18.4L1.5 17.6L0 18.8L-1.5 17.6L-3 18.4Z" fill="#2a1730"/>';
    return (
      '<path d="M0 0V7" stroke="' + THEME.wire + '" stroke-width="1.4" stroke-linecap="round"/>' +
      (blink ? '<g class="season-blink" style="animation-delay:-' + delay + 's">' + inner + "</g>" : inner) +
      '<path d="M0 7.4L1.6 4.4" stroke="#5aa05b" stroke-width="2.4" stroke-linecap="round"/>'
    );
  }

  function bat() {
    return (
      '<path d="M0 0V6" stroke="' + THEME.wire + '" stroke-width="1.4" stroke-linecap="round"/>' +
      '<path d="M0 9C-3 5-9 4.5-15 10C-12.5 10-11 11.6-9.4 14C-7.4 12-5 12-3 14.4L0 11.4L3 14.4C5 12 7.4 12 9.4 14C11 11.6 12.5 10 15 10C9 4.5 3 5 0 9Z" fill="#3b2a55" stroke="#fff" stroke-width="1.3" stroke-linejoin="round" paint-order="stroke"/>' +
      '<circle cx="-1.6" cy="9.6" r=".9" fill="#ffb36b"/><circle cx="1.6" cy="9.6" r=".9" fill="#ffb36b"/>'
    );
  }

  function ghost() {
    return (
      '<path d="M0 0V6" stroke="' + THEME.wire + '" stroke-width="1.4" stroke-linecap="round"/>' +
      '<path d="M-7 22V12C-7 4.5 7 4.5 7 12V22L4.6 19.6L2.3 22L0 19.6L-2.3 22L-4.6 19.6Z" fill="#fff" stroke="#cdb6e4" stroke-width="1.2" stroke-linejoin="round"/>' +
      '<circle cx="-2.4" cy="12.4" r="1.2" fill="#2a1730"/><circle cx="2.4" cy="12.4" r="1.2" fill="#2a1730"/>' +
      '<ellipse cx="0" cy="16" rx="1.2" ry="1.7" fill="#2a1730"/>'
    );
  }

  var band;
  var lastWidth = 0;
  var BAND_H = 52;

  function buildLights() {
    var W = Math.max(root.clientWidth || window.innerWidth || 1024, 320);
    if (band && Math.abs(W - lastWidth) < 4) return;
    lastWidth = W;
    var r = rng(29);
    var step = W < 700 ? 118 : 188;
    var segs = Math.ceil(W / step);
    var segW = W / segs;
    var wire = "";
    var items = "";

    for (var i = 0; i < segs; i++) {
      var x0 = i * segW;
      var x1 = x0 + segW;
      var sag = 7 + r() * 8;
      var cx = (x0 + x1) / 2;
      var cy = sag * 2;
      wire += "M" + n1(x0) + " 1Q" + n1(cx) + " " + n1(cy + 1) + " " + n1(x1) + " 1";
      var count = 2;
      for (var j = 0; j < count; j++) {
        var t = (j + 0.5 + (r() - 0.5) * 0.35) / count;
        var u = 1 - t;
        var px = u * u * x0 + 2 * u * t * cx + t * t * x1;
        var py = 1 + 2 * u * t * cy;
        var tx = 2 * u * (cx - x0) + 2 * t * (x1 - cx);
        var ty = 2 * u * cy + 2 * t * (0 - cy);
        var ang = (Math.atan2(ty, tx) * 180) / Math.PI;
        var rot = n1(ang * 0.55 + (r() - 0.5) * 9);
        var blink = !reduce && r() < 0.45;
        var delay = n1(r() * 5);
        var k = r();
        var inner = k < 0.5 ? pumpkin(blink, delay) : k < 0.82 ? bat() : ghost();
        items += '<g transform="translate(' + n1(px) + " " + n1(py) + ") rotate(" + rot + ')">' + inner + "</g>";
      }
    }

    var svg =
      '<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + BAND_H + '" viewBox="0 0 ' + W + " " + BAND_H + '">' +
      '<path d="' + wire + '" fill="none" stroke="' + THEME.wire + '" stroke-width="2.2" stroke-linecap="round"/>' +
      items +
      "</svg>";

    if (!band) {
      band = make("div", "season-lights");
      band.style.backgroundColor = "#120b1e";
      document.body.insertBefore(band, document.body.firstChild);
    }
    band.innerHTML = svg;
  }

  /* keep a fixed / absolute navbar under the lights instead of on top of them */
  function offsetHeader() {
    var header = document.querySelector(".site-header");
    if (!header || !band) return;
    var pos = window.getComputedStyle(header).position;
    if (pos === "fixed") {
      var apply = function () {
        header.style.top = Math.max(0, BAND_H - (window.pageYOffset || 0)) + "px";
      };
      apply();
      if (!header.getAttribute("data-season-scroll")) {
        header.setAttribute("data-season-scroll", "1");
        window.addEventListener("scroll", apply, { passive: true });
      }
    } else if (pos === "absolute") {
      header.style.top = BAND_H + "px";
    }
  }

  /* ---------- spooky hills at the bottom of a hero ---------- */
  function buildHills(host) {
    var W = 1400;
    var H = 100;
    var svg =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + " " + H + '" preserveAspectRatio="none">' +
      '<path d="' + hillPath(W, H, 36, 12, 13) + '" fill="' + THEME.back + '"/>' +
      '<path d="' + hillPath(W, H, 52, 8, 17) + '" fill="' + THEME.rim + '"/>' +
      '<path d="' + hillPath(W, H, 59, 8, 17) + '" fill="' + THEME.page + '"/>' +
      "</svg>";
    var hills = make("div", "season-hills", svg);
    host.appendChild(hills);
  }

  var PUMPKIN =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 90" width="70">' +
    '<g stroke="#fff" stroke-width="8" stroke-linejoin="round" paint-order="stroke">' +
    '<ellipse cx="50" cy="52" rx="42" ry="33" fill="#ff9d4f"/><path d="M50 20C50 12 54 8 60 6" fill="none" stroke="#5aa05b" stroke-width="9" stroke-linecap="round"/></g>' +
    '<path d="M32 24C18 36 18 68 32 80M68 24C82 36 82 68 68 80M50 20V84" fill="none" stroke="#e57a2c" stroke-width="3" stroke-linecap="round"/>' +
    '<path d="M27 44L38 34L42 50ZM73 44L62 34L58 50Z" fill="#2a1730"/>' +
    '<path d="M26 62Q50 82 74 62L66 66L58 62L50 68L42 62L34 66Z" fill="#2a1730"/></svg>';

  var TOMB =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 70 90" width="48">' +
    '<path d="M8 86V34C8 14 62 14 62 34V86Z" fill="#9b86b5" stroke="#fff" stroke-width="8" stroke-linejoin="round" paint-order="stroke"/>' +
    '<path d="M24 40H46M35 30V56" stroke="#e6dcf0" stroke-width="5" stroke-linecap="round"/></svg>';

  function buildProps(host) {
    var left = make("div", "season-props season-props--left", TOMB + PUMPKIN);
    var right = make("div", "season-props season-props--right", PUMPKIN + TOMB);
    host.appendChild(left);
    host.appendChild(right);
    return { left: left, right: right };
  }

  /* find the big screenshot / mock-up in the hero */
  function findPreview(hero) {
    var hr = hero.getBoundingClientRect();
    var best = null;
    var bestArea = 0;
    var list = hero.querySelectorAll("img, video, picture, [class*='preview'], [class*='mock'], [class*='screenshot'], [class*='window'], [class*='shot'], [class*='device'], [class*='frame']");
    Array.prototype.forEach.call(list, function (el) {
      if (el.closest(".season-hills, .season-props, .season-previewcap, .brand, .site-header")) return;
      var r = el.getBoundingClientRect();
      if (r.width < 320 || r.height < 160 || r.width > hr.width * 0.98) return;
      var area = r.width * r.height;
      if (area > bestArea) {
        best = el;
        bestArea = area;
      }
    });
    return best;
  }

  /* drip along the top edge of the preview + props beside it (never on top of it) */
  function layoutPreview(hero, props, cap, preview) {
    var hr = hero.getBoundingClientRect();
    var pr = preview ? preview.getBoundingClientRect() : null;
    if (pr && cap) {
      cap.style.display = "";
      cap.style.left = n1(pr.left - hr.left - 10) + "px";
      cap.style.width = n1(pr.width + 20) + "px";
      cap.style.top = n1(pr.top - hr.top - 22) + "px";
    } else if (cap) {
      cap.style.display = "none";
    }
    if (!props) return;
    var leftSpace = pr ? pr.left - hr.left : hr.width * 0.12;
    var rightSpace = pr ? hr.right - pr.right : hr.width * 0.12;
    var tree = 100;
    var gifts = 100;
    if (leftSpace >= tree + 16) {
      props.left.style.display = "flex";
      props.left.style.left = n1(Math.max(6, (leftSpace - tree) / 2)) + "px";
    } else props.left.style.display = "none";
    if (rightSpace >= gifts + 16) {
      props.right.style.display = "flex";
      props.right.style.right = n1(Math.max(6, (rightSpace - gifts) / 2)) + "px";
    } else props.right.style.display = "none";
  }

  /* ---------- rising embers ---------- */
  function particleField(host) {
    var canvas = make("canvas", "season-canvas embers");
    host.appendChild(canvas);
    var ctx = canvas.getContext("2d");
    if (!ctx) return;
    var W = 1;
    var H = 1;
    var dpr = 1;
    var items = [];
    var running = false;
    var visible = true;
    var last = 0;
    var clock = 0;

    function spawn(init) {
      return {
        x: Math.random() * W,
        y: init ? Math.random() * H : H + 10,
        r: 0.8 + Math.random() * 2,
        vy: -(0.2 + Math.random() * 0.55),
        ph: Math.random() * 6.28,
        amp: 5 + Math.random() * 16,
        sp: 0.35 + Math.random() * 0.8,
        a: 0.35 + Math.random() * 0.5,
        h: 150 + Math.random() * 40,
      };
    }

    function seed() {
      var n = Math.round(Math.min(70, Math.max(30, (W * H) / 15000)));
      items = [];
      for (var i = 0; i < n; i++) items.push(spawn(true));
    }

    function size() {
      var rect = host.getBoundingClientRect();
      W = Math.max(1, rect.width);
      H = Math.max(1, rect.height);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      seed();
      draw();
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      for (var i = 0; i < items.length; i++) {
        var p = items[i];
        var x = p.x + Math.sin(clock * p.sp + p.ph) * p.amp;
        var flick = 0.65 + 0.35 * Math.sin(clock * 3 + p.ph);
        ctx.fillStyle = "rgba(255," + Math.round(p.h) + ",70," + (p.a * flick).toFixed(2) + ")";
        ctx.beginPath();
        ctx.arc(x, p.y, p.r, 0, 6.2832);
        ctx.fill();
      }
    }

    function frame(now) {
      if (!running) return;
      var dt = Math.min(0.05, (now - last) / 1000 || 0.016);
      last = now;
      clock += dt;
      for (var i = 0; i < items.length; i++) {
        var p = items[i];
        p.y += p.vy * 60 * dt;
        p.x += 3 * dt;
        if (p.x > W + 20) p.x = -20;
        if (p.y < -10) items[i] = spawn(false);
      }
      draw();
      window.requestAnimationFrame(frame);
    }

    function start() {
      if (running || reduce || !visible || document.hidden) return;
      running = true;
      last = performance.now();
      window.requestAnimationFrame(frame);
    }

    function stop() {
      running = false;
    }

    size();
    if (window.ResizeObserver) new ResizeObserver(size).observe(host);
    else window.addEventListener("resize", size);
    if (window.IntersectionObserver) {
      new IntersectionObserver(function (entries) {
        visible = entries[0].isIntersecting;
        if (visible) start();
        else stop();
      }).observe(host);
    }
    document.addEventListener("visibilitychange", function () {
      if (document.hidden) stop();
      else start();
    });
    start();
  }

  /* ---------- slime drip along a top edge ---------- */
  function capSvg(seed) {
    var W = 1000;
    var d;
    var r2 = rng(seed + 4);
    var step = 44;
    d = "M-10 0L-10 7";
    for (var i = 0; i * step < W + 40; i++) {
      var x0 = i * step;
      var len = 12 + r2() * 20;
      d += " L" + (x0 + 8) + " 7C" + (x0 + 8) + " " + (7 + len) + " " + (x0 + step - 8) + " " + (7 + len) + " " + (x0 + step - 8) + " 7";
    }
    d += " L" + (W + 40) + " 7 L" + (W + 40) + " 0Z";
    return (
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' 36" preserveAspectRatio="none">' +
      '<path d="' + d + '" fill="' + THEME.capShade + '" transform="translate(0 3)"/>' +
      '<path d="' + d + '" fill="' + THEME.cap + '"/></svg>'
    );
  }

  function buildCap(card) {
    ensurePositioned(card);
    card.insertBefore(make("div", "season-cap", capSvg(5)), card.firstChild);
  }

  /* ---------- sticker wordmark with drips ---------- */
  function buildWordmark(el) {
    ensurePositioned(el);
    var text = el.textContent || "";
    if (el.children.length === 0 && text.trim() && el.childNodes.length === 1 && el.firstChild.nodeType === 3) {
      el.setAttribute("aria-label", text.trim());
      el.textContent = "";
      var r = rng(21);
      for (var i = 0; i < text.length; i++) {
        var ch = text.charAt(i);
        var s = document.createElement("span");
        s.className = "season-letter";
        s.setAttribute("aria-hidden", "true");
        s.textContent = ch;
        s.style.setProperty("--r", n1((r() - 0.5) * 12) + "deg");
        s.style.setProperty("--y", n1((r() - 0.5) * 0.09) + "em");
        el.appendChild(s);
      }
    }

    var W = 600;
    var r3 = rng(33);
    var count = 22;
    var w = W / count;
    var d = "M0 0L0 8";
    for (var k = 0; k < count; k++) {
      var x0 = k * w;
      var len = 12 + r3() * 26;
      d += " L" + n1(x0 + w * 0.2) + " 8C" + n1(x0 + w * 0.2) + " " + n1(8 + len) + " " + n1(x0 + w * 0.8) + " " + n1(8 + len) + " " + n1(x0 + w * 0.8) + " 8";
    }
    d += " L" + W + " 8L" + W + " 0Z";
    var svg =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' 44" preserveAspectRatio="none">' +
      '<path d="' + d + '" fill="#ff9d4f" stroke="#120b1e" stroke-width="3" vector-effect="non-scaling-stroke" stroke-linejoin="round"/></svg>';
    el.appendChild(make("span", "season-icicles", svg));
  }

  /* ---------- re-skin dark surfaces (cards, status rows, ...) for the light page ---------- */
  var ISLAND = ".hero, .page-hero, .mast-hero, .site-header, .site-footer .footer-card, .download-panel, .season-lights, .season-hills, .season-props, .season-previewcap";

  function parse(c) {
    var m = /rgba?\(([^)]+)\)/.exec(c || "");
    if (!m) return null;
    var p = m[1].split(/[\s,\/]+/).filter(Boolean).map(parseFloat);
    return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
  }

  function lum(c) {
    return (0.299 * c.r + 0.587 * c.g + 0.114 * c.b) / 255;
  }

  function isGreen(c) {
    return c.g > c.r + 25 && c.g > c.b + 15 && c.g > 110;
  }

  function effectiveLight(el) {
    for (var e = el; e && e !== document.documentElement; e = e.parentElement) {
      var bg = parse(window.getComputedStyle(e).backgroundColor);
      if (bg && bg.a > 0.5) return lum(bg) > 0.5;
    }
    return true;
  }

  function hasOwnText(el) {
    for (var n = el.firstChild; n; n = n.nextSibling) {
      if (n.nodeType === 3 && n.nodeValue.trim()) return true;
    }
    return false;
  }

  function lighten() {
    var all = document.body.querySelectorAll("*");
    var max = Math.min(all.length, 4500);
    for (var i = 0; i < max; i++) {
      var el = all[i];
      if (el.getAttribute("data-season-lit")) continue;
      if (el instanceof SVGElement || /^(SCRIPT|STYLE|IMG|CANVAS|VIDEO|PICTURE|SOURCE|LINK|META|NOSCRIPT)$/.test(el.tagName)) continue;
      if (el.closest(ISLAND)) continue;
      el.setAttribute("data-season-lit", "1");
      var cs = window.getComputedStyle(el);
      var bg = parse(cs.backgroundColor);
      if (bg && bg.a > 0.5) {
        if (lum(bg) < 0.22) {
          var inside = el.parentElement && el.parentElement.closest(".season-surface");
          el.classList.add(inside ? "season-sub" : "season-surface");
        } else if (isGreen(bg)) {
          el.classList.add("season-up");
        }
      }
      if (hasOwnText(el)) {
        var col = parse(cs.color);
        if (col) {
          if (isGreen(col)) el.classList.add("season-up-text");
          else if (lum(col) > 0.72 && effectiveLight(el)) el.classList.add("season-ink");
        }
      }
    }
  }

  /* ---------- run ---------- */
  function done(el, key) {
    if (el.getAttribute("data-season-" + key)) return true;
    el.setAttribute("data-season-" + key, "1");
    return false;
  }

  function safe(fn) {
    try {
      fn();
    } catch (e) {
      /* decoration must never break the page */
    }
  }

  function setupHero(hero) {
    ensurePositioned(hero);
    particleField(hero);
    if (!hero.classList.contains("hero")) return;
    buildHills(hero);
    var props = buildProps(hero);
    var cap = make("div", "season-previewcap", capSvg(8));
    hero.appendChild(cap);
    var preview = null;
    var layout = function () {
      if (!preview || !document.contains(preview)) preview = findPreview(hero);
      layoutPreview(hero, props, cap, preview);
    };
    layout();
    window.addEventListener("load", layout);
    window.addEventListener("resize", layout);
    Array.prototype.forEach.call(hero.querySelectorAll("img"), function (img) {
      if (!img.complete) img.addEventListener("load", layout);
    });
    if (window.ResizeObserver) new ResizeObserver(layout).observe(hero);
    window.setTimeout(layout, 600);
    window.setTimeout(layout, 1800);
  }

  function run() {
    if (!/\bpage-/.test(document.body.className || "")) return;

    safe(buildLights);
    safe(offsetHeader);

    var heroes = document.querySelectorAll(".hero, .page-hero, .mast-hero");
    Array.prototype.forEach.call(heroes, function (hero) {
      if (done(hero, "hero")) return;
      safe(function () {
        setupHero(hero);
      });
    });

    var caps = document.querySelectorAll(".download-panel");
    Array.prototype.forEach.call(caps, function (card) {
      if (done(card, "cap")) return;
      safe(function () {
        buildCap(card);
      });
    });

    var marks = document.querySelectorAll(".site-footer .footer-wordmark");
    Array.prototype.forEach.call(marks, function (mark) {
      if (done(mark, "mark")) return;
      safe(function () {
        buildWordmark(mark);
      });
    });

    safe(lighten);
  }

  var timer = 0;
  window.addEventListener("resize", function () {
    window.clearTimeout(timer);
    timer = window.setTimeout(function () {
      if (band) {
        safe(buildLights);
        safe(offsetHeader);
      }
    }, 200);
  });

  /* pages that render their content with JavaScript (status, docs, ...) */
  var moTimer = 0;
  function watch() {
    if (!window.MutationObserver) return;
    new MutationObserver(function () {
      window.clearTimeout(moTimer);
      moTimer = window.setTimeout(function () {
        safe(lighten);
        var marks = document.querySelectorAll(".site-footer .footer-wordmark");
        Array.prototype.forEach.call(marks, function (mark) {
          if (!done(mark, "mark")) safe(function () { buildWordmark(mark); });
        });
      }, 180);
    }).observe(document.body, { childList: true, subtree: true });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { run(); watch(); });
  else {
    run();
    watch();
  }
  window.addEventListener("load", run);
})();
