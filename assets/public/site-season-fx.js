(() => {
    "use strict";

    const root = document.documentElement;
    const season = root.getAttribute("data-season");
    if (season !== "christmas" && season !== "halloween" && season !== "summer") return;

    const SVG_NS = "http://www.w3.org/2000/svg";
    const HERO_SELECTOR = "body.page-home .hero, section.mast-hero, .legal-hero, .status-hero";
    const DESCENDERS = /[gjpqy,;\s]/i;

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

    const onResize = (elements, callback) => {
        let scheduled = 0;
        const run = () => {
            scheduled = 0;
            callback();
        };
        const schedule = () => {
            if (!scheduled) scheduled = window.requestAnimationFrame(run);
        };
        if (window.ResizeObserver) {
            const observer = new ResizeObserver(schedule);
            for (const element of elements) observer.observe(element);
        } else window.addEventListener("resize", schedule, { passive: true });
    };

    const glowGradients = (colors) =>
        colors
            .map(
                (color, index) =>
                    `<radialGradient id="fx-glow-${index}"><stop offset="0" stop-color="${color}" stop-opacity=".55"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>`,
            )
            .join("");

    const BULB_GLASS = "M-3.84 7.2C-4.96 11.2-7.6 14-7.36 19.2C-7.04 24.8-2.4 28 0 29.2C2.4 28 7.04 24.8 7.36 19.2C7.6 14 4.96 11.2 3.84 7.2Z";
    const BULB_CAP = "M-4 0H4L4.64 8.4H-4.64Z";

    const christmasBulb = (color, glowIndex) =>
        `<circle class="glow" cx="0" cy="19" r="17" fill="url(#fx-glow-${glowIndex})"/>` +
        `<path d="${BULB_GLASS}" fill="#fff" stroke="#fff" stroke-width="2.9" stroke-linejoin="round"/>` +
        `<path d="${BULB_CAP}" fill="#fff" stroke="#fff" stroke-width="2.9" stroke-linejoin="round"/>` +
        `<g class="lit"><path d="${BULB_GLASS}" fill="${color}"/><path d="M-4.64 18C-4.8 14.4-3.36 12-1.6 10.96" fill="none" stroke="#fff" stroke-width="2.08" stroke-linecap="round" opacity=".8"/></g>` +
        `<path d="${BULB_CAP}" fill="#2a345c"/>` +
        `<path d="M-4.32 2.88H4.32M-4.48 5.6H4.48" stroke="#3d4a78" stroke-width=".96"/>`;

    const halloweenPumpkin = (color, glowIndex) =>
        `<path d="M0 0V7" stroke="#0d0717" stroke-width="1.4" stroke-linecap="round"/>` +
        `<circle class="glow" cx="0" cy="16" r="18" fill="url(#fx-glow-${glowIndex})"/>` +
        `<g class="lit"><ellipse cx="0" cy="16" rx="10" ry="8.6" fill="${color}" stroke="#fff" stroke-width="2.2" paint-order="stroke"/>` +
        `<path d="M-3.4 8.8C-5.7 11.8-5.7 20.2-3.4 23.4M3.4 8.8C5.7 11.8 5.7 20.2 3.4 23.4" fill="none" stroke="#e57a2c" stroke-width="1.1" stroke-linecap="round"/>` +
        `<path d="M-4.8 14L-2.3 11.9L-1.3 14.8ZM4.8 14L2.3 11.9L1.3 14.8Z" fill="#2a1730"/>` +
        `<path d="M-4.6 18.2Q0 22.2 4.6 18.2L3.1 19.4L1.6 18.6L0 19.8L-1.6 18.6L-3.1 19.4Z" fill="#2a1730"/></g>` +
        `<path d="M0 7.6L1.7 4.4" stroke="#5aa05b" stroke-width="2.4" stroke-linecap="round"/>`;

    const halloweenBat = () =>
        `<path d="M0 0V6" stroke="#0d0717" stroke-width="1.4" stroke-linecap="round"/>` +
        `<path d="M0 9C-3 5-9 4.5-15 10C-12.5 10-11 11.6-9.4 14C-7.4 12-5 12-3 14.4L0 11.4L3 14.4C5 12 7.4 12 9.4 14C11 11.6 12.5 10 15 10C9 4.5 3 5 0 9Z" fill="#3b2a55" stroke="#fff" stroke-width="1.6" stroke-linejoin="round" paint-order="stroke"/>` +
        `<circle cx="-1.6" cy="9.6" r=".9" fill="#ffb36b"/><circle cx="1.6" cy="9.6" r=".9" fill="#ffb36b"/>`;

    const halloweenGhost = () =>
        `<path d="M0 0V5" stroke="#0d0717" stroke-width="1.4" stroke-linecap="round"/>` +
        `<path d="M-7 23V12C-7 4.5 7 4.5 7 12V23L4.6 20.6L2.3 23L0 20.6L-2.3 23L-4.6 20.6Z" fill="#fff" stroke="#cdb6e4" stroke-width="1.3" stroke-linejoin="round"/>` +
        `<circle cx="-2.4" cy="12.4" r="1.2" fill="#2a1730"/><circle cx="2.4" cy="12.4" r="1.2" fill="#2a1730"/><ellipse cx="0" cy="16.2" rx="1.2" ry="1.7" fill="#2a1730"/>`;

    const summerFlag = (color) =>
        `<path d="M-8 0H8L0 17Z" fill="${color}" stroke="#fff" stroke-width="2.2" stroke-linejoin="round" paint-order="stroke"/>` +
        `<path d="M-4.6 2.4H4.6" stroke="#fff" stroke-width="1.4" stroke-linecap="round" opacity=".7"/>`;

    const GARLANDS = {
        christmas: {
            wire: "#070c22",
            colors: ["#93aef0", "#8fe3bf", "#f59ccb", "#ffd58a", "#c4a3f2", "#ffb37a", "#a6dcff"],
            spacing: [64, 54],
            item: (random, color, glowIndex) => ({ markup: christmasBulb(color, glowIndex), blink: random() < 0.4, sway: false }),
        },
        summer: {
            wire: "#0c3a5c",
            colors: ["#ff7a59", "#ffd166", "#43b9cf", "#7bd59f", "#ff9ec4", "#ffffff"],
            spacing: [36, 32],
            item: (random, color) => ({ markup: summerFlag(color), blink: false, sway: true }),
        },
        halloween: {
            wire: "#0d0717",
            colors: ["#ff9d4f", "#ffb36b", "#ff8a3d", "#ffc06b"],
            spacing: [74, 60],
            item: (random, color, glowIndex) => {
                const roll = random();
                if (roll < 0.55) return { markup: halloweenPumpkin(color, glowIndex), blink: random() < 0.45, sway: false };
                if (roll < 0.82) return { markup: halloweenBat(), blink: false, sway: true };
                return { markup: halloweenGhost(), blink: false, sway: true };
            },
        },
    };

    const garlandMarkup = (width, style) => {
        const random = seededRandom(season === "christmas" ? 1225 : season === "summer" ? 621 : 1031);
        const compact = width <= 760;
        const scale = compact ? 0.78 : width < 1024 ? 0.9 : 1;
        const segmentCount = Math.max(2, Math.round(width / (compact ? 160 : 230)));
        const segmentWidth = (width + 8) / segmentCount;
        const height = 48;

        let wire = "";
        let items = "";
        let colorIndex = Math.floor(random() * style.colors.length);

        for (let segment = 0; segment < segmentCount; segment++) {
            const startX = segment * segmentWidth - 4;
            const endX = startX + segmentWidth;
            const sag = between(random, 11, 17) * (compact ? 0.8 : 1);
            const controlX = (startX + endX) / 2 + between(random, -10, 10);
            const controlY = sag * 2;
            wire += `M${round(startX)} 1.5Q${round(controlX)} ${round(controlY + 1.5)} ${round(endX)} 1.5`;

            const itemCount = Math.max(2, Math.round(segmentWidth / style.spacing[compact ? 1 : 0]));
            for (let index = 0; index < itemCount; index++) {
                const t = (index + 0.5 + between(random, -0.12, 0.12)) / itemCount;
                const inverse = 1 - t;
                const x = inverse * inverse * startX + 2 * inverse * t * controlX + t * t * endX;
                const y = 1.5 + 2 * inverse * t * controlY;
                const slopeX = 2 * inverse * (controlX - startX) + 2 * t * (endX - controlX);
                const slopeY = 2 * inverse * controlY - 2 * t * controlY;
                const angle = (Math.atan2(slopeY, slopeX) * 180) / Math.PI;
                const rotation = round(angle * 0.6 + between(random, -9, 9));
                colorIndex = (colorIndex + 1 + Math.floor(random() * 2)) % style.colors.length;
                const item = style.item(random, style.colors[colorIndex], colorIndex);
                const delay = round(random() * 7);
                const blinkAttributes = item.blink ? ` class="xb" style="--d:-${delay}s"` : "";
                const body = item.sway ? `<g class="sway" style="--d:-${delay}s">${item.markup}</g>` : item.markup;
                items += `<g transform="translate(${round(x)} ${round(y)}) rotate(${rotation}) scale(${scale})"${blinkAttributes}>${body}</g>`;
            }
        }

        return (
            `<svg xmlns="${SVG_NS}" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" focusable="false">` +
            `<defs>${glowGradients(style.colors)}</defs>` +
            `<path d="${wire}" fill="none" stroke="${style.wire}" stroke-width="2.2" stroke-linecap="round"/>` +
            items +
            `</svg>`
        );
    };

    const mountGarland = (header) => {
        if (header.querySelector(":scope > .fx-garland")) return;
        const style = GARLANDS[season];
        const holder = document.createElement("div");
        holder.className = "fx-garland";
        holder.setAttribute("aria-hidden", "true");
        header.prepend(holder);

        let renderedWidth = 0;
        const render = () => {
            const width = Math.round(header.clientWidth);
            if (!width || Math.abs(width - renderedWidth) < 2) return;
            renderedWidth = width;
            holder.innerHTML = garlandMarkup(width, style);
        };
        render();
        onResize([header], render);
    };

    const joinSky = (header, hero) => {
        const update = () => {
            const headerBox = header.getBoundingClientRect();
            const heroBox = hero.getBoundingClientRect();
            const touching = Math.abs(heroBox.top - headerBox.bottom) <= 2;
            hero.style.setProperty("--fx-head", touching ? `${Math.round(heroBox.top - headerBox.top)}px` : "0px");
            header.classList.toggle("fx-joined", touching);
        };
        update();
        onResize([header, hero], update);
        window.addEventListener("load", update, { once: true });
    };

    const makeSprite = (size, paint) => {
        const sprite = document.createElement("canvas");
        sprite.width = size;
        sprite.height = size;
        const context = sprite.getContext("2d");
        if (context) paint(context, size);
        return sprite;
    };

    const glowSprite = (stops) =>
        makeSprite(64, (context, size) => {
            const center = size / 2;
            const gradient = context.createRadialGradient(center, center, 0, center, center, center);
            for (const [offset, color] of stops) gradient.addColorStop(offset, color);
            context.fillStyle = gradient;
            context.fillRect(0, 0, size, size);
        });

    const snowScene = () => {
        const softFlake = glowSprite([
            [0, "rgba(255,255,255,1)"],
            [0.42, "rgba(255,255,255,.95)"],
            [0.55, "rgba(235,245,255,.35)"],
            [1, "rgba(235,245,255,0)"],
        ]);
        const crystalFlake = makeSprite(96, (context, size) => {
            const arm = size * 0.42;
            context.translate(size / 2, size / 2);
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
                for (const [at, reach] of [
                    [0.55, 0.26],
                    [0.28, 0.16],
                ]) {
                    context.moveTo(0, -arm * at);
                    context.lineTo(-arm * reach, -arm * (at + reach));
                    context.moveTo(0, -arm * at);
                    context.lineTo(arm * reach, -arm * (at + reach));
                }
                context.stroke();
                context.restore();
            }
        });
        const depths = [
            { share: 0.56, radius: [0.6, 1.25], speed: [14, 26], alpha: [0.3, 0.55], sway: [3, 9] },
            { share: 0.34, radius: [1.25, 2.2], speed: [26, 44], alpha: [0.55, 0.8], sway: [6, 15] },
            { share: 0.1, radius: [2.2, 3.3], speed: [44, 66], alpha: [0.75, 0.92], sway: [10, 22] },
        ];
        const pickDepth = (random) => {
            const roll = random();
            let total = 0;
            for (const depth of depths) {
                total += depth.share;
                if (roll <= total) return depth;
            }
            return depths[0];
        };

        return {
            counts: (width, height) => [Math.round(Math.min(170, Math.max(36, (width * height) / (width < 640 ? 11000 : 8000)))), Math.round(Math.min(7, Math.max(2, width / 260)))],
            createSmall: (random, width, height, anywhere) => {
                const depth = pickDepth(random);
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
            },
            createLarge: (random, width, height, anywhere) => ({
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
            }),
            step: (item, seconds, clock, width, height, large) => {
                const wind = 5 + Math.sin(clock * 0.11) * 4;
                item.y += item.speed * seconds;
                item.x += wind * (large ? 1 : item.radius / 2) * seconds;
                if (item.x > width + 40) item.x -= width + 80;
                return item.y < height + 20;
            },
            drawSmall: (context, item, clock) => {
                const fade = item.y < 0 ? 0 : Math.min(1, item.y / 24);
                const alpha = item.alpha * fade;
                if (alpha <= 0.01) return;
                const x = item.x + Math.sin(clock * item.frequency + item.phase) * item.sway + Math.sin(clock * 0.07) * 6;
                const size = item.radius * 4;
                context.globalAlpha = alpha;
                context.drawImage(softFlake, x - size / 2, item.y - size / 2, size, size);
            },
            drawLarge: (context, item, clock) => {
                const fade = item.y < 0 ? 0 : Math.min(1, item.y / 24);
                const alpha = item.alpha * fade;
                if (alpha <= 0.01) return;
                const x = item.x + Math.sin(clock * item.frequency + item.phase) * item.sway + Math.sin(clock * 0.07) * 6;
                context.globalAlpha = alpha;
                context.save();
                context.translate(x, item.y);
                context.rotate(item.rotation + clock * item.spin);
                context.drawImage(crystalFlake, -item.size / 2, -item.size / 2, item.size, item.size);
                context.restore();
            },
        };
    };

    const emberScene = () => {
        const sprites = [
            glowSprite([
                [0, "rgba(255,236,200,1)"],
                [0.25, "rgba(255,170,90,.95)"],
                [0.6, "rgba(255,120,40,.25)"],
                [1, "rgba(255,120,40,0)"],
            ]),
            glowSprite([
                [0, "rgba(255,250,220,1)"],
                [0.25, "rgba(255,206,110,.9)"],
                [0.6, "rgba(255,170,60,.2)"],
                [1, "rgba(255,170,60,0)"],
            ]),
            glowSprite([
                [0, "rgba(245,230,255,1)"],
                [0.25, "rgba(201,160,242,.85)"],
                [0.6, "rgba(160,110,230,.2)"],
                [1, "rgba(160,110,230,0)"],
            ]),
        ];

        const drawBat = (context, flap) => {
            const lift = flap * 7;
            context.beginPath();
            context.moveTo(0, -2);
            context.quadraticCurveTo(-7, -9 - lift, -16, -4 - lift);
            context.quadraticCurveTo(-12, -1 - lift * 0.3, -10, 3);
            context.quadraticCurveTo(-7, 0, -4.5, 3.5);
            context.quadraticCurveTo(-2.5, 1.5, 0, 4);
            context.quadraticCurveTo(2.5, 1.5, 4.5, 3.5);
            context.quadraticCurveTo(7, 0, 10, 3);
            context.quadraticCurveTo(12, -1 - lift * 0.3, 16, -4 - lift);
            context.quadraticCurveTo(7, -9 - lift, 0, -2);
            context.fill();
            context.beginPath();
            context.ellipse(0, 0.5, 2.6, 4, 0, 0, Math.PI * 2);
            context.fill();
        };

        return {
            counts: (width, height) => [Math.round(Math.min(80, Math.max(24, (width * height) / 16000))), width < 640 ? 2 : 3],
            createSmall: (random, width, height, anywhere) => ({
                x: random() * width,
                y: anywhere ? random() * height : height + between(random, 4, 40),
                radius: between(random, 0.7, 2.3),
                speed: between(random, 12, 38),
                alpha: between(random, 0.45, 0.9),
                sway: between(random, 4, 16),
                frequency: between(random, 0.3, 1),
                phase: random() * Math.PI * 2,
                flicker: between(random, 2, 5),
                sprite: random() < 0.18 ? 2 : random() < 0.5 ? 1 : 0,
            }),
            createLarge: (random, width, height, anywhere) => ({
                x: anywhere ? random() * width : -between(random, 60, width * 0.8),
                y: between(random, 0.12, 0.5) * height,
                size: between(random, 0.75, 1.2),
                speed: between(random, 38, 70),
                alpha: between(random, 0.55, 0.8),
                sway: between(random, 6, 16),
                frequency: between(random, 0.5, 1.1),
                phase: random() * Math.PI * 2,
                flap: between(random, 7, 10),
            }),
            step: (item, seconds, clock, width, height, large) => {
                if (large) {
                    item.x += item.speed * seconds;
                    return item.x < width + 60;
                }
                item.y -= item.speed * seconds;
                return item.y > -20;
            },
            drawSmall: (context, item, clock, width, height) => {
                const rise = Math.min(1, Math.max(0, (item.y / height) * 1.6));
                const flicker = 0.65 + 0.35 * Math.sin(clock * item.flicker + item.phase);
                const alpha = item.alpha * rise * flicker;
                if (alpha <= 0.01) return;
                const x = item.x + Math.sin(clock * item.frequency + item.phase) * item.sway;
                const size = item.radius * 5;
                context.globalAlpha = alpha;
                context.drawImage(sprites[item.sprite], x - size / 2, item.y - size / 2, size, size);
            },
            drawLarge: (context, item, clock) => {
                const y = item.y + Math.sin(clock * item.frequency + item.phase) * item.sway;
                context.globalAlpha = item.alpha;
                context.fillStyle = "#0d0717";
                context.save();
                context.translate(item.x, y);
                context.scale(item.size, item.size);
                drawBat(context, Math.sin(clock * item.flap + item.phase));
                context.restore();
            },
        };
    };

    const summerScene = () => {
        const bubble = makeSprite(64, (context, size) => {
            const center = size / 2;
            const gradient = context.createRadialGradient(center * 0.8, center * 0.7, size * 0.04, center, center, center * 0.95);
            gradient.addColorStop(0, "rgba(255,255,255,.55)");
            gradient.addColorStop(0.55, "rgba(255,255,255,.06)");
            gradient.addColorStop(0.86, "rgba(220,245,255,.38)");
            gradient.addColorStop(1, "rgba(220,245,255,0)");
            context.fillStyle = gradient;
            context.beginPath();
            context.arc(center, center, center * 0.95, 0, Math.PI * 2);
            context.fill();
            context.strokeStyle = "rgba(255,255,255,.75)";
            context.lineWidth = size * 0.035;
            context.beginPath();
            context.arc(center, center, center * 0.86, 0, Math.PI * 2);
            context.stroke();
        });

        return {
            counts: (width, height) => [Math.round(Math.min(46, Math.max(14, (width * height) / 26000))), width < 640 ? 1 : 2],
            createSmall: (random, width, height, anywhere) => ({
                x: random() * width,
                y: anywhere ? random() * height : height + between(random, 10, 60),
                radius: between(random, 2.5, 9),
                speed: between(random, 10, 26),
                alpha: between(random, 0.35, 0.75),
                sway: between(random, 6, 18),
                frequency: between(random, 0.25, 0.7),
                phase: random() * Math.PI * 2,
            }),
            createLarge: (random, width, height, anywhere) => ({
                x: anywhere ? random() * width : -between(random, 80, width * 0.9),
                y: between(random, 0.12, 0.42) * height,
                size: between(random, 0.8, 1.25),
                speed: between(random, 34, 56),
                alpha: between(random, 0.7, 0.9),
                sway: between(random, 6, 14),
                frequency: between(random, 0.3, 0.6),
                phase: random() * Math.PI * 2,
                flap: between(random, 3.5, 5),
            }),
            step: (item, seconds, clock, width, height, large) => {
                if (large) {
                    item.x += item.speed * seconds;
                    return item.x < width + 60;
                }
                item.y -= item.speed * seconds;
                return item.y > -20;
            },
            drawSmall: (context, item, clock, width, height) => {
                const rise = Math.min(1, Math.max(0, (item.y / height) * 1.4));
                const alpha = item.alpha * rise;
                if (alpha <= 0.01) return;
                const x = item.x + Math.sin(clock * item.frequency + item.phase) * item.sway;
                const size = item.radius * 2;
                context.globalAlpha = alpha;
                context.drawImage(bubble, x - size / 2, item.y - size / 2, size, size);
            },
            drawLarge: (context, item, clock) => {
                const y = item.y + Math.sin(clock * item.frequency + item.phase) * item.sway;
                const flap = Math.sin(clock * item.flap + item.phase) * 4;
                context.globalAlpha = item.alpha;
                context.strokeStyle = "#ffffff";
                context.lineWidth = 2.4;
                context.lineCap = "round";
                context.lineJoin = "round";
                context.save();
                context.translate(item.x, y);
                context.scale(item.size, item.size);
                context.beginPath();
                context.moveTo(-14, -2 - flap);
                context.quadraticCurveTo(-7, -7 - flap, 0, 1);
                context.quadraticCurveTo(7, -7 - flap, 14, -2 - flap);
                context.stroke();
                context.restore();
            },
        };
    };

    const mountSky = (host) => {
        if (host.querySelector(":scope > canvas.fx-sky")) return;
        const canvas = document.createElement("canvas");
        canvas.className = `fx-sky ${season === "christmas" ? "xmas" : season === "summer" ? "sunny" : "spooky"}`;
        canvas.setAttribute("aria-hidden", "true");
        host.prepend(canvas);
        const context = canvas.getContext("2d");
        if (!context) {
            canvas.remove();
            return;
        }

        const scene = season === "christmas" ? snowScene() : season === "summer" ? summerScene() : emberScene();
        const random = Math.random;
        let width = 0;
        let height = 0;
        const small = [];
        const large = [];
        let running = false;
        let inView = true;
        let lastTime = 0;
        let clock = 0;

        const balance = (list, target, create) => {
            while (list.length < target) list.push(create(random, width, height, true));
            if (list.length > target) list.length = target;
        };

        const draw = () => {
            context.clearRect(0, 0, width, height);
            for (const item of small) scene.drawSmall(context, item, clock, width, height);
            for (const item of large) scene.drawLarge(context, item, clock, width, height);
            context.globalAlpha = 1;
        };

        const resize = () => {
            const nextWidth = Math.max(1, Math.round(canvas.clientWidth));
            const nextHeight = Math.max(1, Math.round(canvas.clientHeight));
            const ratio = Math.min(window.devicePixelRatio || 1, 2);
            if (nextWidth === width && nextHeight === height && canvas.width === Math.round(nextWidth * ratio)) return;
            const scaleX = width ? nextWidth / width : 1;
            const scaleY = height ? nextHeight / height : 1;
            width = nextWidth;
            height = nextHeight;
            canvas.width = Math.round(width * ratio);
            canvas.height = Math.round(height * ratio);
            context.setTransform(ratio, 0, 0, ratio, 0, 0);
            for (const item of [...small, ...large]) {
                item.x *= scaleX;
                item.y *= scaleY;
            }
            const [smallCount, largeCount] = scene.counts(width, height);
            balance(small, smallCount, scene.createSmall);
            balance(large, largeCount, scene.createLarge);
            draw();
        };

        const advance = (seconds) => {
            for (let index = 0; index < small.length; index++) {
                if (!scene.step(small[index], seconds, clock, width, height, false)) small[index] = scene.createSmall(random, width, height, false);
            }
            for (let index = 0; index < large.length; index++) {
                if (!scene.step(large[index], seconds, clock, width, height, true)) large[index] = scene.createLarge(random, width, height, false);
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
        onResize([canvas], resize);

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
        document.querySelectorAll(".site-footer .footer-wordmark[data-letters]:not([data-fx])").forEach((wordmark) => {
            wordmark.setAttribute("data-fx", "1");
            const random = seededRandom(31);
            let eligible = 0;
            wordmark.querySelectorAll(".fw-l").forEach((letter) => {
                if (DESCENDERS.test(letter.textContent || "")) return;
                if (eligible++ % 2) return;
                letter.classList.add("fx-accent");
                letter.style.setProperty("--fx-accent-size", String(round(between(random, 0.7, 1.15))));
            });
        });
    };

    const setup = () => {
        if (!/\bpage-/.test(document.body.className || "")) return;
        const header = document.querySelector(".site-header");
        const hero = document.querySelector(HERO_SELECTOR);
        if (header) mountGarland(header);
        if (header && hero) joinSky(header, hero);
        if (hero) mountSky(hero);
        decorateWordmark();
    };

    if (document.readyState === "complete") setup();
    else {
        document.addEventListener("DOMContentLoaded", setup, { once: true });
        window.addEventListener("load", decorateWordmark, { once: true });
    }
})();
