/* SPDX-License-Identifier: AGPL-3.0-only */
(() => {
    const dictionaries = {
        en: {
            skip: "Skip to downloads", chooseDownload: "Choose download", windowsX64: "x64", windowsArm64: "ARM64", sideStore: "SideStore", altStore: "AltStore", ipa: "IPA", navHome: "Home", navDownload: "Download", navGuides: "Install guides", navStatus: "Status", openBrowser: "Open in browser",
            kicker: "Download", title: 'Get <span class="gradient-text">{name}.</span>', lead: "On your computer, on your phone, or right in your browser. Same account, same servers, everywhere.",
            allTitle: "Every platform.", allSub: "Sign in with the same account on all of them. Each one has a step-by-step guide.",
            faq1q: "Is it safe?", faq1a: "Only download {name} from this page. Your device may warn that the app comes from the internet or an unknown developer, because it isn't sold through an app store; the guides show which button to press.",
            faq2q: "How do updates work?", faq2a: "Windows and Linux update themselves, Android and Mac tell you when a new version is out, and iPhone updates come through SideStore or AltStore.",
            faq3q: "Nothing to install?", faq3a: 'The browser always works, on any computer or phone. <a href="/app">Open {name} in your browser</a> and sign in.',
            windows: "Windows", macos: "macOS", linux: "Linux", android: "Android", ios: "iPhone & iPad", web: "Browser",
            windowsReq: "Windows 10 and 11", macosReq: "Intel and Apple silicon", linuxReq: "AppImage, Flatpak, .deb and .rpm", androidReq: "Android 8 and newer", iosReq: "iOS 17 and newer", webReq: "Any modern browser",
            windowsDesc: "The desktop app with notifications, a tray icon, game activity and automatic updates.",
            macosDesc: "A disk image for any Mac. Dawgcord tells you when a new version is out.",
            linuxDesc: "The AppImage runs on almost every distribution and updates itself. Flatpak and packages are below.",
            androidDesc: "The full app with push notifications, calls and screen sharing.",
            iosDesc: "Installed with SideStore, AltStore or Sideloadly and a free Apple Account. The guide has every way to do it, with and without a computer.",
            webDesc: "Nothing to install: open it in Chrome, Firefox, Safari or Edge on any computer or phone.",
            version: "Version", yourDevice: "Your device", guide: "Step-by-step guide", allGuides: "Which one do I need?", notYet: "Not available yet. The browser works in the meantime.",
            addSideStore: "Add to SideStore", addAltStore: "Add to AltStore", sourceLink: "Source address",
            docs: "Documentation", terms: "Terms of Service", privacy: "Privacy Policy",
            dlwindows: "Download for Windows", dlmacos: "Download for Mac", dllinux: "Download for Linux", dlandroid: "Download for Android", dlios: "Get it for iPhone & iPad", dlweb: "Open in your browser",
            noteWeb: "No download needed. Apps for every platform are below.", noteIos: "installed with SideStore or AltStore", linuxPrimary: "AppImage for most distributions",
        },
        hu: {
            skip: "Ugrás a letöltésekhez", chooseDownload: "Letöltés kiválasztása", sideStore: "SideStore", altStore: "AltStore", ipa: "IPA", navHome: "Főoldal", navDownload: "Letöltés", navGuides: "Telepítési útmutatók", navStatus: "Állapot", openBrowser: "Megnyitás böngészőben",
            kicker: "Letöltés", title: 'Töltsd le: <span class="gradient-text">{name}.</span>', lead: "A gépeden, a telefonodon vagy egyenesen a böngésződben. Ugyanaz a fiók, ugyanazok a szerverek, mindenhol.",
            allTitle: "Minden platformra.", allSub: "Mindegyiken ugyanazzal a fiókkal jelentkezel be. Mindegyikhez van lépésről lépésre útmutató.",
            faq1q: "Biztonságos?", faq1a: "A(z) {name} alkalmazást csak erről az oldalról töltsd le. Az eszközöd figyelmeztethet, hogy az app az internetről vagy ismeretlen fejlesztőtől származik, mert nem alkalmazásboltból jön; az útmutatók megmutatják, melyik gombot kell megnyomni.",
            faq2q: "Hogyan frissül?", faq2a: "Windowson és Linuxon magától frissül, Androidon és Macen szól, ha új verzió jött ki, iPhone-on pedig a SideStore vagy az AltStore hozza a frissítést.",
            faq3q: "Nem akarsz semmit telepíteni?", faq3a: 'A böngésző mindig működik, bármilyen gépen vagy telefonon. <a href="/app">Nyisd meg a(z) {name} oldalt a böngésződben</a>, és jelentkezz be.',
            windows: "Windows", macos: "macOS", linux: "Linux", android: "Android", ios: "iPhone és iPad", web: "Böngésző",
            windowsReq: "Windows 10 és 11", macosReq: "Intel és Apple processzor", linuxReq: "AppImage, Flatpak, .deb és .rpm", androidReq: "Android 8 vagy újabb", iosReq: "iOS 17 vagy újabb", webReq: "Bármilyen modern böngésző",
            windowsDesc: "Az asztali app értesítésekkel, tálcaikonnal, játékaktivitással és automatikus frissítéssel.",
            macosDesc: "Lemezkép bármilyen Machez. A Dawgcord szól, ha új verzió jött ki.",
            linuxDesc: "Az AppImage szinte minden disztribúción fut, és magától frissül. A Flatpak és a csomagok lent vannak.",
            androidDesc: "A teljes app push-értesítésekkel, hívásokkal és képernyőmegosztással.",
            iosDesc: "SideStore-ral, AltStore-ral vagy Sideloadly-vel és egy ingyenes Apple-fiókkal telepíthető. Az útmutatóban minden módszer benne van, géppel és gép nélkül is.",
            webDesc: "Nem kell telepíteni semmit: nyisd meg Chrome-ban, Firefoxban, Safariban vagy Edge-ben bármilyen gépen vagy telefonon.",
            version: "Verzió", yourDevice: "A te eszközöd", guide: "Lépésről lépésre útmutató", allGuides: "Melyik kell nekem?", notYet: "Még nem érhető el. Addig a böngésző működik.",
            addSideStore: "Hozzáadás a SideStore-hoz", addAltStore: "Hozzáadás az AltStore-hoz", sourceLink: "Forrás címe",
            docs: "Dokumentáció", terms: "Felhasználási feltételek", privacy: "Adatvédelmi irányelvek",
            dlwindows: "Letöltés Windowsra", dlmacos: "Letöltés Macre", dllinux: "Letöltés Linuxra", dlandroid: "Letöltés Androidra", dlios: "iPhone-ra és iPadre", dlweb: "Megnyitás a böngészőben",
            noteWeb: "Nem kell letölteni semmit. Lent minden platformhoz van app.", noteIos: "SideStore-ral vagy AltStore-ral telepíthető", linuxPrimary: "AppImage a legtöbb disztribúcióra",
        },
        de: {
            chooseDownload: "Download auswählen", sideStore: "SideStore", altStore: "AltStore", ipa: "IPA", navHome: "Startseite", navDownload: "Download", navGuides: "Installationsanleitungen", openBrowser: "Im Browser öffnen", kicker: "Download",
            title: 'Hol dir <span class="gradient-text">{name}.</span>', lead: "Auf dem Computer, auf dem Handy oder direkt im Browser. Ein Konto, dieselben Server, überall.",
            allTitle: "Jede Plattform.", allSub: "Melde dich überall mit demselben Konto an. Für jede gibt es eine Schritt-für-Schritt-Anleitung.",
            ios: "iPhone & iPad", web: "Browser", version: "Version", yourDevice: "Dein Gerät", guide: "Schritt-für-Schritt-Anleitung", allGuides: "Was brauche ich?",
            dlwindows: "Für Windows herunterladen", dlmacos: "Für Mac herunterladen", dllinux: "Für Linux herunterladen", dlandroid: "Für Android herunterladen", dlios: "Für iPhone & iPad", dlweb: "Im Browser öffnen",
            addSideStore: "Zu SideStore hinzufügen", addAltStore: "Zu AltStore hinzufügen", docs: "Dokumentation",
        },
        es: {
            chooseDownload: "Elegir descarga", sideStore: "SideStore", altStore: "AltStore", ipa: "IPA", navHome: "Inicio", navDownload: "Descargar", navGuides: "Guías de instalación", openBrowser: "Abrir en el navegador", kicker: "Descargar",
            title: 'Consigue <span class="gradient-text">{name}.</span>', lead: "En tu ordenador, en tu móvil o directamente en el navegador. La misma cuenta y los mismos servidores en todas partes.",
            allTitle: "Todas las plataformas.", allSub: "Inicia sesión con la misma cuenta en todas. Cada una tiene una guía paso a paso.",
            web: "Navegador", version: "Versión", yourDevice: "Tu dispositivo", guide: "Guía paso a paso", allGuides: "¿Cuál necesito?",
            dlwindows: "Descargar para Windows", dlmacos: "Descargar para Mac", dllinux: "Descargar para Linux", dlandroid: "Descargar para Android", dlios: "Para iPhone y iPad", dlweb: "Abrir en el navegador",
            addSideStore: "Añadir a SideStore", addAltStore: "Añadir a AltStore", docs: "Documentación",
        },
        fr: {
            chooseDownload: "Choisir un téléchargement", sideStore: "SideStore", altStore: "AltStore", ipa: "IPA", navHome: "Accueil", navDownload: "Télécharger", navGuides: "Guides d’installation", openBrowser: "Ouvrir dans le navigateur", kicker: "Télécharger",
            title: 'Obtenez <span class="gradient-text">{name}.</span>', lead: "Sur votre ordinateur, votre téléphone ou directement dans votre navigateur. Le même compte, les mêmes serveurs, partout.",
            allTitle: "Toutes les plateformes.", allSub: "Connectez-vous avec le même compte partout. Chacune a son guide pas à pas.",
            web: "Navigateur", version: "Version", yourDevice: "Votre appareil", guide: "Guide pas à pas", allGuides: "Lequel me faut-il ?",
            dlwindows: "Télécharger pour Windows", dlmacos: "Télécharger pour Mac", dllinux: "Télécharger pour Linux", dlandroid: "Télécharger pour Android", dlios: "Pour iPhone et iPad", dlweb: "Ouvrir dans le navigateur",
            addSideStore: "Ajouter à SideStore", addAltStore: "Ajouter à AltStore", docs: "Documentation",
        },
        pt: {
            chooseDownload: "Escolher download", sideStore: "SideStore", altStore: "AltStore", ipa: "IPA", navHome: "Início", navDownload: "Baixar", navGuides: "Guias de instalação", openBrowser: "Abrir no navegador", kicker: "Baixar",
            title: 'Baixe o <span class="gradient-text">{name}.</span>', lead: "No computador, no celular ou direto no navegador. A mesma conta e os mesmos servidores em todo lugar.",
            allTitle: "Todas as plataformas.", allSub: "Entre com a mesma conta em todas. Cada uma tem um guia passo a passo.",
            web: "Navegador", version: "Versão", yourDevice: "Seu dispositivo", guide: "Guia passo a passo", allGuides: "Qual eu preciso?",
            dlwindows: "Baixar para Windows", dlmacos: "Baixar para Mac", dllinux: "Baixar para Linux", dlandroid: "Baixar para Android", dlios: "Para iPhone e iPad", dlweb: "Abrir no navegador",
            addSideStore: "Adicionar ao SideStore", addAltStore: "Adicionar ao AltStore", docs: "Documentação",
        },
    };

    let data = { current: "web", releases: [] };
    try {
        data = JSON.parse(document.getElementById("releases").textContent);
    } catch {}
    const name = document.querySelector(".brand > span:not(.brand-icon-seasonal-wrap)")?.textContent?.trim() || "Dawgcord";
    const select = document.getElementById("language");
    const text = (key) => {
        const lang = (select && select.value) || "en";
        return ((dictionaries[lang] || {})[key] ?? dictionaries.en[key] ?? "").replaceAll("{name}", name);
    };
    const format = (bytes) => (!bytes ? "" : bytes >= 1048576 ? `${(bytes / 1048576).toFixed(bytes >= 104857600 ? 0 : 1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);

    const detectClientPlatform = () => {
        const ua = navigator.userAgent || "";
        const platform = navigator.userAgentData?.platform || navigator.platform || "";
        if (/iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1)) return "ios";
        if (/android/i.test(ua)) return "android";
        if (/cros/i.test(ua)) return "web";
        if (/windows/i.test(ua) || /^win/i.test(platform)) return "windows";
        if (/macintosh|mac os x/i.test(ua) || /^mac/i.test(platform)) return "macos";
        if (/linux|x11/i.test(ua) || /linux/i.test(platform)) return "linux";
        return "web";
    };
    const detectedPlatform = detectClientPlatform();
    const current = detectedPlatform !== "web" &&
        (detectedPlatform === "ios" || detectedPlatform === "android" || data.releases.some((release) => release.id === detectedPlatform))
        ? detectedPlatform
        : "web";

    const primary = document.getElementById("primary");
    const note = document.getElementById("primary-note");
    const icons = {};
    document.querySelectorAll(".card").forEach((card) => {
        if (card.id) icons[card.id] = card.querySelector(".os-icon svg")?.outerHTML ?? "";
    });
    // The Browser card is intentionally not rendered; preserve its icon from the server-rendered hero CTA.
    if (!icons.web) icons.web = primary?.querySelector("svg:first-of-type")?.outerHTML ?? "";
    const arrow = primary?.querySelector("svg:last-of-type")?.outerHTML ?? "";

    const renderPrimary = () => {
        if (!primary) return;
        const release = data.releases.find((r) => r.id === current);
        const file = release?.files?.[0];
        let platform = current;
        let href = "/app";
        let download = false;
        let line = text("noteWeb");
        if (current === "ios") {
            // iOS is a guided sideloading flow, not a binary release. Keep the device-specific CTA
            // even when the release manifest has no downloadable IPA entry.
            href = "https://docs.dawgcord.lol/install/ios";
            line = [release?.version ? `${text("version")} ${release.version}` : "", text("iosReq"), text("noteIos")].filter(Boolean).join(" · ");
        } else if (current === "android" && (!release || !file)) {
            href = "https://docs.dawgcord.lol/install/android";
            line = text("androidReq");
        } else if (current === "web" || !release || !file) platform = "web";
        else {
            href = file.href;
            download = !file.open;
            line = [`${text("version")} ${release.version}`, text(current === "linux" ? "linuxPrimary" : `${current}Req`), format(file.size)].filter(Boolean).join(" · ");
        }
        primary.href = href;
        if (download) primary.setAttribute("download", "");
        else primary.removeAttribute("download");
        primary.innerHTML = `${icons[platform] ?? ""}<span>${text(`dl${platform}`)}</span>${arrow}`;
        document.getElementById("secondary")?.toggleAttribute("hidden", platform === "web");
        if (note) note.textContent = line;
    };

    const markCurrent = () => {
        document.querySelectorAll(".card").forEach((card) => {
            const mine = card.id === current;
            card.toggleAttribute("data-current", mine);
            const tag = card.querySelector(".tag");
            if (mine && !tag) card.insertAdjacentHTML("afterbegin", `<span class="tag" data-i18n="yourDevice">${text("yourDevice")}</span>`);
            if (!mine && tag) tag.remove();
        });
        document.querySelectorAll(".pill").forEach((p) => p.toggleAttribute("data-current", p.getAttribute("href") === `#${current}`));
    };

    const translate = (lang) => {
        document.documentElement.lang = lang;
        document.querySelectorAll("[data-i18n]").forEach((node) => {
            const value = text(node.dataset.i18n);
            if (value) node.innerHTML = value;
        });
        renderPrimary();
        try {
            localStorage.setItem("dawgcord-site-language", lang);
        } catch {}
    };

    document.querySelectorAll('a[href^="sidestore://"], a[href^="altstore://"]').forEach((a) => {
        const [scheme, query] = a.getAttribute("href").split("?url=");
        const target = decodeURIComponent(query ?? "");
        if (target.startsWith("/")) a.setAttribute("href", `${scheme}?url=${encodeURIComponent(location.origin + target)}`);
    });

    let saved = null;
    try {
        saved = localStorage.getItem("dawgcord-site-language");
    } catch {}
    const browser = (navigator.language || "en").slice(0, 2);
    if (select) {
        select.value = saved && dictionaries[saved] ? saved : dictionaries[browser] ? browser : "en";
        select.addEventListener("change", () => translate(select.value));
    }
    markCurrent();
    translate((select && select.value) || "en");
    const year = document.getElementById("year");
    if (year) year.textContent = String(new Date().getFullYear());
})();
