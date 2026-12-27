export type Pick = { height: number | null; fps: number };

const KEY = "fosscordGoLiveQuality";
const RESOLUTIONS: [number | null, string][] = [
    [480, "480p"],
    [720, "720p"],
    [1080, "1080p"],
    [1440, "1440p"],
    [null, "Source"],
];
const RATES = [15, 30, 60];

export function remembered(): Pick {
    try {
        const saved = JSON.parse(localStorage.getItem(KEY) ?? "null");
        if (saved && RATES.includes(saved.fps) && RESOLUTIONS.some(([h]) => h === saved.height)) return saved;
    } catch {}
    return { height: 720, fps: 30 };
}

function remember(pick: Pick) {
    try {
        localStorage.setItem(KEY, JSON.stringify(pick));
    } catch {}
}

const STYLE = `
.fosscord-golive-shade{position:fixed;inset:0;z-index:2147483646;display:grid;place-items:center;background:rgba(0,0,0,.7);animation:fosscord-golive-in .12s ease-out}
.fosscord-golive{width:min(440px,calc(100vw - 32px));padding:24px;border-radius:16px;background:var(--modal-background,var(--background-base-low,#2b2d31));color:var(--text-default,var(--text-normal,#dbdee1));box-shadow:0 12px 48px rgba(0,0,0,.45);font-family:var(--font-primary,inherit);animation:fosscord-golive-pop .16s ease-out}
.fosscord-golive h2{margin:0 0 4px;font-size:20px;font-weight:700;color:var(--header-primary,#f2f3f5)}
.fosscord-golive p{margin:0 0 18px;font-size:14px;color:var(--text-muted,#b5bac1)}
.fosscord-golive h3{margin:16px 0 8px;font-size:12px;font-weight:700;letter-spacing:.02em;text-transform:uppercase;color:var(--header-secondary,#b5bac1)}
.fosscord-golive-opts{display:flex;flex-wrap:wrap;gap:8px}
.fosscord-golive-opt{flex:1 1 0;min-width:64px;height:40px;border:1px solid var(--border-subtle,rgba(255,255,255,.08));border-radius:8px;background:var(--background-mod-subtle,rgba(255,255,255,.04));color:inherit;font:inherit;font-size:14px;font-weight:600;cursor:pointer}
.fosscord-golive-opt[aria-checked="true"]{border-color:var(--brand-500,#5865f2);background:color-mix(in srgb,var(--brand-500,#5865f2) 22%,transparent);color:var(--white,#fff)}
.fosscord-golive-actions{display:flex;justify-content:flex-end;gap:8px;margin-top:24px}
.fosscord-golive-actions button{height:38px;padding:0 18px;border:0;border-radius:8px;font:inherit;font-size:14px;font-weight:600;cursor:pointer}
.fosscord-golive-go{background:var(--brand-500,#5865f2);color:#fff}
.fosscord-golive-cancel{background:transparent;color:var(--text-default,#dbdee1)}
@keyframes fosscord-golive-in{from{opacity:0}}
@keyframes fosscord-golive-pop{from{opacity:0;transform:scale(.96)}}
`;

export function chooseQuality(): Promise<Pick | null> {
    const pick = remembered();
    return new Promise((resolve) => {
        const shade = document.createElement("div");
        shade.className = "fosscord-golive-shade";
        const style = document.createElement("style");
        style.textContent = STYLE;
        const box = document.createElement("div");
        box.className = "fosscord-golive";
        box.setAttribute("role", "dialog");
        box.setAttribute("aria-modal", "true");
        box.setAttribute("aria-label", "Screen share quality");
        const title = document.createElement("h2");
        title.textContent = "Screen share quality";
        const hint = document.createElement("p");
        hint.textContent = "Pick the resolution and frame rate, then choose what to share in the next window.";
        box.append(title, hint);

        const group = <T,>(label: string, items: [T, string][], value: () => T, set: (v: T) => void) => {
            const heading = document.createElement("h3");
            heading.textContent = label;
            const row = document.createElement("div");
            row.className = "fosscord-golive-opts";
            row.setAttribute("role", "radiogroup");
            row.setAttribute("aria-label", label);
            const buttons = items.map(([v, text]) => {
                const button = document.createElement("button");
                button.type = "button";
                button.className = "fosscord-golive-opt";
                button.setAttribute("role", "radio");
                button.textContent = text;
                button.onclick = () => {
                    set(v);
                    buttons.forEach((b, i) => b.setAttribute("aria-checked", String(items[i][0] === value())));
                };
                button.setAttribute("aria-checked", String(v === value()));
                return button;
            });
            row.append(...buttons);
            box.append(heading, row);
        };
        group("Resolution", RESOLUTIONS, () => pick.height, (v) => (pick.height = v));
        group("Frame rate", RATES.map((r) => [r, `${r} FPS`] as [number, string]), () => pick.fps, (v) => (pick.fps = v));

        const actions = document.createElement("div");
        actions.className = "fosscord-golive-actions";
        const cancel = document.createElement("button");
        cancel.type = "button";
        cancel.className = "fosscord-golive-cancel";
        cancel.textContent = "Cancel";
        const go = document.createElement("button");
        go.type = "button";
        go.className = "fosscord-golive-go";
        go.textContent = "Go Live";
        actions.append(cancel, go);
        box.append(actions);
        shade.append(style, box);

        const done = (result: Pick | null) => {
            removeEventListener("keydown", keys, true);
            shade.remove();
            if (result) remember(result);
            resolve(result);
        };
        const keys = (event: KeyboardEvent) => {
            if (event.key === "Escape") {
                event.stopPropagation();
                done(null);
            }
            if (event.key === "Enter") {
                event.stopPropagation();
                done({ ...pick });
            }
        };
        cancel.onclick = () => done(null);
        go.onclick = () => done({ ...pick });
        shade.addEventListener("mousedown", (event) => event.target === shade && done(null));
        addEventListener("keydown", keys, true);
        document.body.append(shade);
        go.focus();
    });
}
