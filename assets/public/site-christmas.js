(() => {
    "use strict";

    const root = document.documentElement;
    if (root.getAttribute("data-season") !== "christmas") return;

    const SVG_NS = "http://www.w3.org/2000/svg";
    const BULB_COLORS = ["#93aef0", "#8fe3bf", "#f59ccb", "#ffd58a", "#c4a3f2", "#ffb37a", "#a6dcff"];
    const BULB_GLASS = "M-3.84 7.2C-4.96 11.2-7.6 14-7.36 19.2C-7.04 24.8-2.4 28 0 29.2C2.4 28 7.04 24.8 7.36 19.2C7.6 14 4.96 11.2 3.84 7.2Z";
    const BULB_CAP = "M-4 0H4L4.64 8.4H-4.64Z";
    const BULB_SHINE = "M-4.64 18C-4.8 14.4-3.36 12-1.6 10.96";
    const WIRE_COLOR = "#070c22";
    const DESCENDERS = /[gjpqy,;\s]/i;
    const HERO_SELECTOR = "body.page-home .hero, section.mast-hero, .legal-hero, .status-hero";

    const reducedMotion = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
    const prefersReducedMotion = () => Boolean(reducedMotion && reducedMotion.matches);

    const seededRandom = (seed) => {
        let state = seed >>> 0;
        return () => {
            state = (state + 0x6d2b79f5) >>> 0;
            let value = state;
            value = Math.imul(value ^ (value >>> 15), value | 1);
            value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
            return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
        };
    };

    const round = (value) => Math.round(value * 10) / 10;
    const between = (random, min, max) => min + random() * (max - min);

    const onResize = (element, callback) => {
        let scheduled = 0;
        const run = () => {
            scheduled = 0;
            callback();
        };
        const schedule = () => {
            if (!scheduled) scheduled = window.requestAnimationFrame(run);
        };
        if (window.ResizeObserver) new ResizeObserver(schedule).observe(element);
        else window.addEventListener("resize", schedule, { passive: true });
    };

    const lightsMarkup = (width) => {
        const random = seededRandom(1225);
        const compact = width <= 760;
        const scale = compact ? 0.78 : width < 1024 ? 0.9 : 1;
        const segmentCount = Math.max(2, Math.round(width / (compact ? 160 : 230)));
        const segmentWidth = (width + 8) / segmentCount;
        const height = 48;
        const gradients = BULB_COLORS.map(
            (color, index) =>
                `<radialGradient id="xmas-glow-${index}"><stop offset="0" stop-color="${color}" stop-opacity=".55"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>`,
        ).join("");

        let wire = "";
        let bulbs = "";
        let colorIndex = Math.floor(random() * BULB_COLORS.length);

        for (let segment = 0; segment < segmentCount; segment++) {
            const startX = segment * segmentWidth - 4;
            const endX = startX + segmentWidth;
            const sag = between(random, 11, 17) * (compact ? 0.8 : 1);
            const controlX = (startX + endX) / 2 + between(random, -10, 10);
            const controlY = sag * 2;
            wire += `M${round(startX)} 1.5Q${round(controlX)} ${round(controlY + 1.5)} ${round(endX)} 1.5`;

            const bulbCount = Math.max(2, Math.round(segmentWidth / (compact ? 54 : 64)));
            for (let index = 0; index < bulbCount; index++) {
                const t = (index + 0.5 + between(random, -0.12, 0.12)) / bulbCount;
                const inverse = 1 - t;
                const x = inverse * inverse * startX + 2 * inverse * t * controlX + t * t * endX;
                const y = 1.5 + 2 * inverse * t * controlY;
                const slopeX = 2 * inverse * (controlX - startX) + 2 * t * (endX - controlX);
                const slopeY = 2 * inverse * controlY - 2 * t * controlY;
                const angle = (Math.atan2(slopeY, slopeX) * 180) / Math.PI;
                const rotation = round(angle * 0.6 + between(random, -9, 9));
                colorIndex = (colorIndex + 1 + Math.floor(random() * 2)) % BULB_COLORS.length;
                const color = BULB_COLORS[colorIndex];
                const blinking = random() < 0.4;
                const blinkAttributes = blinking ? ` class="xb" style="--d:-${round(random() * 7)}s"` : "";
                bulbs +=
                    `<g transform="translate(${round(x)} ${round(y)}) rotate(${rotation}) scale(${scale})"${blinkAttributes}>` +
                    `<circle class="glow" cx="0" cy="19" r="17" fill="url(#xmas-glow-${colorIndex})"/>` +
                    `<path d="${BULB_GLASS}" fill="#fff" stroke="#fff" stroke-width="2.9" stroke-linejoin="round"/>` +
                    `<path d="${BULB_CAP}" fill="#fff" stroke="#fff" stroke-width="2.9" stroke-linejoin="round"/>` +
                    `<g class="lit"><path d="${BULB_GLASS}" fill="${color}"/><path d="${BULB_SHINE}" fill="none" stroke="#fff" stroke-width="2.08" stroke-linecap="round" opacity=".8"/></g>` +
                    `<path d="${BULB_CAP}" fill="#2a345c"/>` +
                    `<path d="M-4.32 2.88H4.32M-4.48 5.6H4.48" stroke="#3d4a78" stroke-width=".96"/>` +
                    `</g>`;
            }
        }

        return (
            `<svg xmlns="${SVG_NS}" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" focusable="false">` +
            `<defs>${gradients}</defs>` +
            `<path d="${wire}" fill="none" stroke="${WIRE_COLOR}" stroke-width="2.2" stroke-linecap="round"/>` +
            bulbs +
            `</svg>`
        );
    };

    const mountLights = (header) => {
        if (header.querySelector(":scope > .xmas-lights")) return;
        const holder = document.createElement("div");
        holder.className = "xmas-lights";
        holder.setAttribute("aria-hidden", "true");
        header.prepend(holder);

        let renderedWidth = 0;
        const render = () => {
            const width = Math.round(header.clientWidth);
            if (!width || Math.abs(width - renderedWidth) < 2) return;
            renderedWidth = width;
            holder.innerHTML = lightsMarkup(width);
        };
        render();
        onResize(header, render);
    };

    const makeSprite = (size, paint) => {
        const sprite = document.createElement("canvas");
        sprite.width = size;
        sprite.height = size;
        const context = sprite.getContext("2d");
        if (context) paint(context, size);
        return sprite;
    };

    const softFlake = makeSprite(64, (context, size) => {
        const center = size / 2;
        const gradient = context.createRadialGradient(center, center, 0, center, center, center);
        gradient.addColorStop(0, "rgba(255,255,255,1)");
        gradient.addColorStop(0.42, "rgba(255,255,255,.95)");
        gradient.addColorStop(0.55, "rgba(235,245,255,.35)");
        gradient.addColorStop(1, "rgba(235,245,255,0)");
        context.fillStyle = gradient;
        context.fillRect(0, 0, size, size);
    });

    const crystalFlake = makeSprite(96, (context, size) => {
        const center = size / 2;
        const arm = size * 0.42;
        context.translate(center, center);
        context.strokeStyle = "rgba(255,255,255,.95)";
        context.lineCap = "round";
        context.lineWidth = size * 0.045;
        context.shadowColor = "rgba(190,225,255,.8)";
        context.shadowBlur = size * 0.06;
        for (let index = 0; index < 6; index++) {
            context.save();
            context.rotate((index * Math.PI) / 3);
            context.beginPath();
            context.moveTo(0, 0);
            context.lineTo(0, -arm);
            context.moveTo(0, -arm * 0.55);
            context.lineTo(-arm * 0.26, -arm * 0.8);
            context.moveTo(0, -arm * 0.55);
            context.lineTo(arm * 0.26, -arm * 0.8);
            context.moveTo(0, -arm * 0.28);
            context.lineTo(-arm * 0.16, -arm * 0.44);
            context.moveTo(0, -arm * 0.28);
            context.lineTo(arm * 0.16, -arm * 0.44);
            context.stroke();
            context.restore();
        }
    });

    const DEPTHS = [
        { share: 0.56, radius: [0.6, 1.25], speed: [14, 26], alpha: [0.3, 0.55], sway: [3, 9] },
        { share: 0.34, radius: [1.25, 2.2], speed: [26, 44], alpha: [0.55, 0.8], sway: [6, 15] },
        { share: 0.1, radius: [2.2, 3.3], speed: [44, 66], alpha: [0.75, 0.92], sway: [10, 22] },
    ];

    const mountSnow = (host) => {
        if (host.querySelector(":scope > canvas.xmas")) return;
        const canvas = document.createElement("canvas");
        canvas.className = "xmas";
        canvas.setAttribute("aria-hidden", "true");
        host.prepend(canvas);
        const context = canvas.getContext("2d");
        if (!context) {
            canvas.remove();
            return;
        }

        const random = Math.random;
        let width = 0;
        let height = 0;
        let flakes = [];
        let crystals = [];
        let running = false;
        let inView = true;
        let lastTime = 0;
        let clock = 0;

        const pickDepth = () => {
            const roll = random();
            let total = 0;
            for (const depth of DEPTHS) {
                total += depth.share;
                if (roll <= total) return depth;
            }
            return DEPTHS[0];
        };

        const createFlake = (anywhere) => {
            const depth = pickDepth();
            return {
                x: random() * width,
                y: anywhere ? random() * height : -between(random, 6, 40),
                radius: between(random, depth.radius[0], depth.radius[1]),
                speed: between(random, depth.speed[0], depth.speed[1]),
                alpha: between(random, depth.alpha[0], depth.alpha[1]),
                sway: between(random, depth.sway[0], depth.sway[1]),
                frequency: between(random, 0.25, 0.9),
                phase: random() * Math.PI * 2,
            };
        };

        const createCrystal = (anywhere) => ({
            x: random() * width,
            y: anywhere ? random() * height : -between(random, 20, 120),
            size: between(random, 9, 15),
            speed: between(random, 22, 36),
            alpha: between(random, 0.55, 0.85),
            sway: between(random, 14, 30),
            frequency: between(random, 0.2, 0.45),
            phase: random() * Math.PI * 2,
            rotation: random() * Math.PI * 2,
            spin: between(random, -0.5, 0.5),
        });

        const targetCounts = () => {
            const area = width * height;
            const flakeCount = Math.round(Math.min(170, Math.max(36, area / (width < 640 ? 11000 : 8000))));
            const crystalCount = Math.round(Math.min(7, Math.max(2, width / 260)));
            return [flakeCount, crystalCount];
        };

        const balance = (list, target, create) => {
            while (list.length < target) list.push(create(true));
            if (list.length > target) list.length = target;
        };

        const resize = () => {
            const rect = host.getBoundingClientRect();
            const nextWidth = Math.max(1, Math.round(rect.width));
            const nextHeight = Math.max(1, Math.round(rect.height));
            const ratio = Math.min(window.devicePixelRatio || 1, 2);
            if (nextWidth === width && nextHeight === height && canvas.width === Math.round(nextWidth * ratio)) return;
            const scaleX = width ? nextWidth / width : 1;
            const scaleY = height ? nextHeight / height : 1;
            width = nextWidth;
            height = nextHeight;
            canvas.width = Math.round(width * ratio);
            canvas.height = Math.round(height * ratio);
            context.setTransform(ratio, 0, 0, ratio, 0, 0);
            for (const flake of flakes) {
                flake.x *= scaleX;
                flake.y *= scaleY;
            }
            for (const crystal of crystals) {
                crystal.x *= scaleX;
                crystal.y *= scaleY;
            }
            const [flakeCount, crystalCount] = targetCounts();
            balance(flakes, flakeCount, createFlake);
            balance(crystals, crystalCount, createCrystal);
            draw();
        };

        const edgeFade = (y) => {
            if (y < 0) return 0;
            return y < 56 ? y / 56 : 1;
        };

        const draw = () => {
            context.clearRect(0, 0, width, height);
            const drift = Math.sin(clock * 0.07) * 6;
            for (const flake of flakes) {
                const alpha = flake.alpha * edgeFade(flake.y);
                if (alpha <= 0.01) continue;
                const x = flake.x + Math.sin(clock * flake.frequency + flake.phase) * flake.sway + drift;
                const size = flake.radius * 4;
                context.globalAlpha = alpha;
                context.drawImage(softFlake, x - size / 2, flake.y - size / 2, size, size);
            }
            for (const crystal of crystals) {
                const alpha = crystal.alpha * edgeFade(crystal.y);
                if (alpha <= 0.01) continue;
                const x = crystal.x + Math.sin(clock * crystal.frequency + crystal.phase) * crystal.sway + drift;
                context.globalAlpha = alpha;
                context.save();
                context.translate(x, crystal.y);
                context.rotate(crystal.rotation + clock * crystal.spin);
                context.drawImage(crystalFlake, -crystal.size / 2, -crystal.size / 2, crystal.size, crystal.size);
                context.restore();
            }
            context.globalAlpha = 1;
        };

        const advance = (seconds) => {
            const wind = 5 + Math.sin(clock * 0.11) * 4;
            for (let index = 0; index < flakes.length; index++) {
                const flake = flakes[index];
                flake.y += flake.speed * seconds;
                flake.x += wind * (flake.radius / 2) * seconds;
                if (flake.x > width + 30) flake.x -= width + 60;
                if (flake.y > height + 10) flakes[index] = createFlake(false);
            }
            for (let index = 0; index < crystals.length; index++) {
                const crystal = crystals[index];
                crystal.y += crystal.speed * seconds;
                crystal.x += wind * seconds;
                if (crystal.x > width + 40) crystal.x -= width + 80;
                if (crystal.y > height + 20) crystals[index] = createCrystal(false);
            }
        };

        const tick = (now) => {
            if (!running) return;
            const seconds = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
            lastTime = now;
            clock += seconds;
            advance(seconds);
            draw();
            window.requestAnimationFrame(tick);
        };

        const start = () => {
            if (running || !inView || document.hidden || prefersReducedMotion()) return;
            running = true;
            lastTime = performance.now();
            window.requestAnimationFrame(tick);
        };

        const stop = () => {
            running = false;
        };

        resize();
        onResize(host, resize);

        if (window.IntersectionObserver) {
            new IntersectionObserver((entries) => {
                inView = entries.some((entry) => entry.isIntersecting);
                if (inView) start();
                else stop();
            }).observe(host);
        }

        document.addEventListener("visibilitychange", () => {
            if (document.hidden) stop();
            else start();
        });

        if (reducedMotion) {
            const onMotionChange = () => {
                if (prefersReducedMotion()) {
                    stop();
                    draw();
                } else start();
            };
            if (reducedMotion.addEventListener) reducedMotion.addEventListener("change", onMotionChange);
            else if (reducedMotion.addListener) reducedMotion.addListener(onMotionChange);
        }

        start();
    };

    const decorateWordmark = () => {
        document.querySelectorAll(".site-footer .footer-wordmark[data-letters]:not([data-xmas])").forEach((wordmark) => {
            wordmark.setAttribute("data-xmas", "1");
            const random = seededRandom(31);
            let eligible = 0;
            wordmark.querySelectorAll(".fw-l").forEach((letter) => {
                if (DESCENDERS.test(letter.textContent || "")) return;
                if (eligible++ % 2) return;
                letter.classList.add("xmas-icicle");
                letter.style.setProperty("--xmas-icicle", String(round(between(random, 0.7, 1.15))));
            });
        });
    };

    const setup = () => {
        if (!/\bpage-/.test(document.body.className || "")) return;
        const header = document.querySelector(".site-header");
        if (header) mountLights(header);
        const hero = document.querySelector(HERO_SELECTOR);
        if (hero) mountSnow(hero);
        decorateWordmark();
    };

    if (document.readyState === "complete") setup();
    else {
        document.addEventListener("DOMContentLoaded", setup, { once: true });
        window.addEventListener("load", decorateWordmark, { once: true });
    }
})();
