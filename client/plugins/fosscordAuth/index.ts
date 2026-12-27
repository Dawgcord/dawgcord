import definePlugin from "@utils/types";

import { FosscordAuthor } from "../fosscordCore/shared";

const LOGIN_PATHS = /^\/(login|reset|verify)/;
const EMAIL_AND_PHONE = /(e-?mail).*(phone|telefon)|(phone|telefon).*(e-?mail)/i;

let observer: MutationObserver | null = null;

function emailOnly(root: ParentNode) {
    if (!LOGIN_PATHS.test(location.pathname)) return;
    for (const label of root.querySelectorAll<HTMLElement>("form label, form h2, form h5")) {
        const text = label.firstChild?.nodeType === Node.TEXT_NODE ? label.firstChild : null;
        if (!text?.textContent || !EMAIL_AND_PHONE.test(text.textContent)) continue;
        text.textContent = /telefon/i.test(text.textContent) ? "E-mail-cím" : "Email";
        const id = label.getAttribute("for");
        const input = (id && document.getElementById(id)) || label.parentElement?.querySelector("input");
        if (input instanceof HTMLInputElement) {
            input.type = "email";
            input.autocomplete = "email";
            input.inputMode = "email";
        }
    }
}

export default definePlugin({
    name: "FosscordAuth",
    description: "Email-only sign-in label, and cancel pending passkey sign-in cleanly when the login screen changes or a password is submitted.",
    authors: [FosscordAuthor],
    required: true,
    start() {
        emailOnly(document);
        observer = new MutationObserver(() => emailOnly(document));
        observer.observe(document.body, { childList: true, subtree: true });
    },
    stop() {
        observer?.disconnect();
        observer = null;
    },
    patches: [
        {
            find: '"Login state reset"',
            replacement: {
                match: /(\i)\.abort\("(?:Login state reset|Starting password login|Transitioning to authenticated state)"\)/g,
                replace: "$1.abort()",
            },
        },
    ],
});
