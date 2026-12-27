(() => {
  const $ = (selector) => document.querySelector(selector);
  const search = $("#post-search");
  const listingTitle = document.title;
  const listingDescription = document.querySelector('meta[name="description"]')?.content || "Dawgcord updates, product improvements and announcements.";
  const POST_ROOTS = ["updates", "changelog", "changelogs", "blog"];
  const firstSegment = () => location.pathname.split("/").filter(Boolean)[0] || "";
  const isPostRoot = (segment) => POST_ROOTS.includes(segment);
  const listingPath = (() => {
    const first = firstSegment();
    return isPostRoot(first) && first !== "blog" ? `/${first}` : "/updates";
  })();
  const setPageMeta = (title, description, path = listingPath) => {
    const canonicalUrl = new URL(path, location.origin).href;
    document.title = title;
    const values = [
      ['meta[name="description"]', description],
      ['meta[property="og:title"]', title],
      ['meta[property="og:description"]', description],
      ['meta[property="og:url"]', canonicalUrl],
      ['meta[name="twitter:title"]', title],
      ['meta[name="twitter:description"]', description],
    ];
    for (const [selector, value] of values) {
      const node = document.querySelector(selector);
      if (node) node.setAttribute("content", String(value || "").slice(0, 300));
    }
    const canonical = document.querySelector('link[rel="canonical"]');
    if (canonical) canonical.href = canonicalUrl;
  };
  const main = $("#main");
  const pageHero = $(".page-hero");
  const languageSelect = $("#blog-language");
  let posts = [];
  let activePost = null;

  const dictionaries = {
    en: {home:"Home",blog:"Updates",features:"Features",download:"Download",status:"Status",signIn:"Sign in",createAccount:"Create account",developers:"Developers",backHome:"Back home",backUpdates:"All updates",kicker:"From the Dawgcord team",titleStart:"What’s new",titleEmphasis:"at Dawgcord.",lead:"Product notes, improvements, and little things worth knowing — all in one place.",searchPlaceholder:"Search updates",latest:"Latest updates",latestDescription:"The latest news and releases, straight from our What's New editor.",loadingTitle:"Gathering the latest stories",loadingBody:"Just a moment while the feed loads.",emptyTitle:"No stories just yet",emptyBody:"There aren't any public updates at the moment. Check back soon for notes from the Dawgcord team.",errorTitle:"The feed is taking a breather",errorBody:"We couldn't load the updates. Please try again in a little while.",noSearchTitle:"No matching stories",noSearchBody:"Try a different title or keyword.",updated:"DAWGCORD UPDATE",read:"Read story",count:(n)=>`${n} ${n===1?"story":"stories"}`,footerMade:"Made for your people.",docs:"Documentation",privacy:"Privacy",articleDate:"PUBLISHED",close:"Close article"},
    hu: {home:"Kezdőlap",blog:"Updates",features:"Funkciók",download:"Letöltés",status:"Állapot",signIn:"Bejelentkezés",createAccount:"Fiók létrehozása",developers:"Fejlesztők",backHome:"Vissza a főoldalra",backUpdates:"Minden frissítés",kicker:"A Dawgcord csapatától",titleStart:"Újdonságok",titleEmphasis:"a Dawgcordon.",lead:"Fejlesztési hírek, javítások és fontos apróságok — mind egy helyen.",searchPlaceholder:"Frissítések keresése",latest:"Legújabb frissítések",latestDescription:"A legfrissebb hírek közvetlenül az Újdonságok szerkesztőből.",loadingTitle:"Legújabb hírek betöltése",loadingBody:"Egy pillanat, amíg betöltjük a feedet.",emptyTitle:"Még nincsenek bejegyzések",emptyBody:"Jelenleg nincsenek nyilvános frissítések. Nézz vissza később a csapat híreiért.",errorTitle:"A hírfolyam most pihen",errorBody:"Nem sikerült betölteni a frissítéseket. Próbáld újra később.",noSearchTitle:"Nincs találat",noSearchBody:"Próbálj más címet vagy kulcsszót.",updated:"DAWGCORD-FRISSÍTÉS",read:"Bejegyzés megnyitása",count:(n)=>`${n} bejegyzés`,footerMade:"A ti közösségeteknek készült.",docs:"Dokumentáció",privacy:"Adatvédelem",articleDate:"KÖZZÉTÉVE",close:"Bejegyzés bezárása"},
    de: {home:"Startseite",blog:"Updates",features:"Funktionen",download:"Herunterladen",status:"Status",signIn:"Anmelden",createAccount:"Konto erstellen",developers:"Entwickler",backHome:"Zurück zur Startseite",backUpdates:"Alle Updates",kicker:"Vom Dawgcord-Team",titleStart:"Neu bei",titleEmphasis:"Dawgcord.",lead:"Produktneuigkeiten, Verbesserungen und Wissenswertes — alles an einem Ort.",searchPlaceholder:"Updates suchen",latest:"Neueste Updates",latestDescription:"Neuigkeiten direkt aus unserem What's-New-Editor.",loadingTitle:"Neuigkeiten werden geladen",loadingBody:"Einen Moment, während der Feed geladen wird.",emptyTitle:"Noch keine Beiträge",emptyBody:"Im Moment gibt es keine öffentlichen Updates. Schau bald wieder vorbei.",errorTitle:"Der Feed macht gerade Pause",errorBody:"Updates konnten nicht geladen werden. Bitte versuche es später erneut.",noSearchTitle:"Keine passenden Beiträge",noSearchBody:"Versuche einen anderen Titel oder Suchbegriff.",updated:"DAWGCORD-UPDATE",read:"Beitrag lesen",count:(n)=>`${n} Beiträge`,footerMade:"Für eure Leute gemacht.",docs:"Dokumentation",privacy:"Datenschutz",articleDate:"VERÖFFENTLICHT",close:"Beitrag schließen"},
    es: {home:"Inicio",blog:"Updates",features:"Funciones",download:"Descargar",status:"Estado",signIn:"Iniciar sesión",createAccount:"Crear cuenta",developers:"Desarrolladores",backHome:"Volver al inicio",backUpdates:"Todas las novedades",kicker:"Del equipo de Dawgcord",titleStart:"Novedades",titleEmphasis:"de Dawgcord.",lead:"Novedades del producto, mejoras y detalles que vale la pena conocer, todo en un solo lugar.",searchPlaceholder:"Buscar novedades",latest:"Últimas novedades",latestDescription:"Noticias y lanzamientos directamente desde nuestro editor de novedades.",loadingTitle:"Cargando las últimas historias",loadingBody:"Un momento mientras cargamos el feed.",emptyTitle:"Todavía no hay historias",emptyBody:"No hay novedades públicas por ahora. Vuelve pronto.",errorTitle:"El feed está descansando",errorBody:"No pudimos cargar las novedades. Inténtalo de nuevo más tarde.",noSearchTitle:"No hay historias coincidentes",noSearchBody:"Prueba con otro título o palabra clave.",updated:"ACTUALIZACIÓN DE DAWGCORD",read:"Leer artículo",count:(n)=>`${n} historias`,footerMade:"Hecho para vuestra gente.",docs:"Documentación",privacy:"Privacidad",articleDate:"PUBLICADO",close:"Cerrar artículo"},
    fr: {home:"Accueil",blog:"Updates",features:"Fonctionnalités",download:"Télécharger",status:"Statut",signIn:"Connexion",createAccount:"Créer un compte",developers:"Développeurs",backHome:"Retour à l’accueil",backUpdates:"Toutes les nouveautés",kicker:"De l’équipe Dawgcord",titleStart:"Du nouveau",titleEmphasis:"chez Dawgcord.",lead:"Actualités du produit, améliorations et informations utiles, réunies au même endroit.",searchPlaceholder:"Rechercher des nouveautés",latest:"Dernières nouveautés",latestDescription:"Les nouvelles et sorties directement depuis notre éditeur d’actualités.",loadingTitle:"Chargement des dernières actualités",loadingBody:"Un instant pendant le chargement du fil.",emptyTitle:"Aucun article pour le moment",emptyBody:"Il n’y a pas encore de nouveautés publiques. Revenez bientôt.",errorTitle:"Le fil fait une pause",errorBody:"Impossible de charger les nouveautés. Réessayez un peu plus tard.",noSearchTitle:"Aucun article correspondant",noSearchBody:"Essayez un autre titre ou mot-clé.",updated:"MISE À JOUR DAWGCORD",read:"Lire l’article",count:(n)=>`${n} articles`,footerMade:"Pensé pour vos proches.",docs:"Documentation",privacy:"Confidentialité",articleDate:"PUBLIÉ LE",close:"Fermer l’article"},
    pt: {home:"Início",blog:"Updates",features:"Recursos",download:"Baixar",status:"Status",signIn:"Entrar",createAccount:"Criar conta",developers:"Desenvolvedores",backHome:"Voltar ao início",backUpdates:"Todas as novidades",kicker:"Da equipe Dawgcord",titleStart:"Novidades",titleEmphasis:"no Dawgcord.",lead:"Notas de produto, melhorias e detalhes importantes, tudo em um só lugar.",searchPlaceholder:"Buscar novidades",latest:"Últimas novidades",latestDescription:"Notícias e lançamentos direto do nosso editor de novidades.",loadingTitle:"Carregando as últimas histórias",loadingBody:"Só um momento enquanto o feed carrega.",emptyTitle:"Ainda não há publicações",emptyBody:"Não há novidades públicas no momento. Volte em breve.",errorTitle:"O feed está descansando",errorBody:"Não foi possível carregar as novidades. Tente novamente mais tarde.",noSearchTitle:"Nenhuma publicação encontrada",noSearchBody:"Tente outro título ou palavra-chave.",updated:"ATUALIZAÇÃO DAWGCORD",read:"Ler publicação",count:(n)=>`${n} publicações`,footerMade:"Feito para sua gente.",docs:"Documentação",privacy:"Privacidade",articleDate:"PUBLICADO EM",close:"Fechar publicação"}
  };
  const dict = () => dictionaries[languageSelect?.value || "en"] || dictionaries.en;
  const escapeHTML = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
  const safeUrl = (value) => {
    try {
      const url = new URL(String(value || ""), location.origin);
      return url.protocol === "https:" || url.origin === location.origin ? url.href : null;
    } catch { return null; }
  };
  const dateValue = (post) => post.published_at || post.created_at;
  const formatDate = (value) => {
    if (!value) return "";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    return date.toLocaleDateString(languageSelect?.value || document.documentElement.lang || "en", { year: "numeric", month: "long", day: "numeric" });
  };
  const excerpt = (body) => String(body || "").replace(/^\s{0,3}#{1,6}\s+/gm, "").replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").replace(/[>*_`#]/g, "").replace(/^-\s+/gm, "").replace(/\s+/g, " ").trim();

  const inlineMarkdown = (text) => {
    const source = String(text || "");
    const links = [];
    let markerPrefix = "__DWG_LINK_BLOCK_";
    while (source.includes(markerPrefix)) markerPrefix += "_";
    const withLinks = source.replace(/\[([^\]]+)\]\((https:\/\/[^\s)]+|\/(?!\/)[^\s)]*)\)/g, (match, label, destination) => {
      const url = safeUrl(destination);
      if (!url) return label;
      const marker = `${markerPrefix}${links.length}__`;
      links.push(`<a href="${escapeHTML(url)}" target="_blank" rel="noopener noreferrer">${escapeHTML(label)}</a>`);
      return marker;
    });
    let html = escapeHTML(withLinks)
      .replace(/`([^`]+)`/g, "<code>$1</code>")
      .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
      .replace(/\*(.+?)\*/g, "<em>$1</em>")
      .replace(/~~(.+?)~~/g, "<del>$1</del>");
    links.forEach((value, index) => { html = html.replace(`${markerPrefix}${index}__`, value); });
    return html;
  };
  const renderMarkdown = (source) => {
    const lines = String(source || "").replace(/\r/g, "").split("\n");
    const out = [];
    let paragraph = [];
    let list = false;
    let quote = false;
    const flushParagraph = () => { if (paragraph.length) { out.push(`<p>${paragraph.map(inlineMarkdown).join("<br>")}</p>`); paragraph = []; } };
    const flushList = () => { if (list) { out.push("</ul>"); list = false; } };
    const flushQuote = () => { if (quote) { out.push("</blockquote>"); quote = false; } };
    for (const line of lines) {
      if (!line.trim()) { flushParagraph(); flushList(); flushQuote(); continue; }
      const heading = line.match(/^\s{0,3}(#{1,3})\s+(.+)$/);
      const item = line.match(/^\s*[-*]\s+(.+)$/);
      if (heading) { flushParagraph(); flushList(); flushQuote(); const level = heading[1].length; out.push(`<h${level + 1}>${inlineMarkdown(heading[2])}</h${level + 1}>`); continue; }
      if (item) { flushParagraph(); flushQuote(); if (!list) { out.push("<ul>"); list = true; } out.push(`<li>${inlineMarkdown(item[1])}</li>`); continue; }
      if (/^\s*>/.test(line)) { flushParagraph(); flushList(); if (!quote) { out.push("<blockquote>"); quote = true; } out.push(`<p>${inlineMarkdown(line.replace(/^\s*>\s?/, ""))}</p>`); continue; }
      flushList(); flushQuote(); paragraph.push(line.trim());
    }
    flushParagraph(); flushList(); flushQuote();
    return out.join("\n");
  };

  const showStatus = (title, body) => {
    const target = document.querySelector("#post-list") || document.querySelector("#post-grid") || main;
    if (!target) return;
    target.innerHTML = `<div class="status"><span class="status-icon" aria-hidden="true">✦</span><div><h3>${escapeHTML(title)}</h3><p>${escapeHTML(body)}</p></div></div>`;
    const count = $("#result-count");
    if (count) count.textContent = "";
  };
  const renderPosts = () => {
    const language = dict();
    const query = (search?.value || "").trim().toLocaleLowerCase();
    const visible = posts
      .filter((post) => `${post.title || ""} ${post.subtitle || ""} ${post.body || ""}`.toLocaleLowerCase().includes(query))
      .slice()
      .sort((a, b) => new Date(dateValue(b) || 0).getTime() - new Date(dateValue(a) || 0).getTime());
    const count = $("#result-count");
    const target = $("#post-list") || $("#post-grid");
    if (count) count.textContent = language.count(visible.length);
    if (!target) return;
    if (!visible.length) return showStatus(query ? language.noSearchTitle : language.emptyTitle, query ? language.noSearchBody : language.emptyBody);

    const levelOf = (heading, index) => {
      const key = String(heading).replace(/&[a-z]+;/g, " ").trim().toLowerCase();
      if (/^(new|added)\b|\bnew\b|\badded\b|\bready\b|\bintroduc/.test(key)) return "new";
      if (/^(better|improved|improvements)\b|\bimprov|\bpolish|\bfaster\b/.test(key)) return "better";
      if (/^(fixed|fixes)\b|\bfix(es|ed)?\b|\bbug fixes\b/.test(key)) return "fixed";
      return `t${(index % 5) + 1}`;
    };
    const bodyHTML = (post) => {
      let current = "";
      let headingIndex = 0;
      return renderMarkdown(post.body).replace(/<h([2-4])>(.*?)<\/h\1>|<ul>/g, (match, level, text) => {
        if (!level) return `<ul class="dots${current ? ` ${current}` : ""}">`;
        current = levelOf(text.replace(/<[^>]+>/g, ""), headingIndex++);
        return `<h3 class="${current}">${text}</h3>`;
      });
    };
    const toc = visible.map((post, index) => {
      const date = dateValue(post);
      return `<a href="#post-${escapeHTML(post.id)}" data-post="${escapeHTML(post.id)}" ${index === 0 ? 'aria-current="true"' : ""}><span>${escapeHTML(post.title || "Update")}</span>${escapeHTML(formatDate(date))}</a>`;
    }).join("");
    const sheet = visible.map((post, index) => {
      const imageURL = safeUrl(post.banner_url);
      const image = imageURL ? `<img class="update-banner" src="${escapeHTML(imageURL)}" alt="" loading="lazy" />` : "";
      const date = dateValue(post);
      const subtitle = post.subtitle ? `<p class="update-subtitle">${escapeHTML(post.subtitle)}</p>` : "";
      const social = Array.isArray(post.social_links) ? post.social_links.map((entry) => {
        const url = safeUrl(entry.url);
        return url && entry.label ? `<a href="${escapeHTML(url)}" target="_blank" rel="noopener noreferrer">${escapeHTML(entry.label)} ↗</a>` : "";
      }).join("") : "";
      return `<section class="update-section" id="post-${escapeHTML(post.id)}">
        <h2><span class="ver">${escapeHTML(post.title || "Dawgcord update")}</span>${index === 0 ? '<span class="latest">Latest</span>' : ""}<time datetime="${escapeHTML(date || "")}">${escapeHTML(formatDate(date))}</time></h2>
        ${subtitle}${image}
        <div class="update-body">${bodyHTML(post)}</div>
        ${social ? `<nav class="social-links" aria-label="Related links">${social}</nav>` : ""}
      </section>`;
    }).join("");
    target.innerHTML = `<div class="changelog-layout">
      <nav class="date-toc" aria-label="Updates"><span class="date-toc-title">Updates</span>${toc}</nav>
      <article class="changelog-sheet">${sheet}</article>
    </div>`;
    if (!("IntersectionObserver" in window)) return;
    const links = [...target.querySelectorAll(".date-toc a")];
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const id = entry.target.id.replace(/^post-/, "");
        links.forEach((link) => link.toggleAttribute("aria-current", link.dataset.post === id));
      }
    }, { rootMargin: "-20% 0px -70% 0px" });
    target.querySelectorAll(".update-section").forEach((node) => observer.observe(node));
  };

  const scrollToPost = (id) => {
    const node = id ? document.getElementById(`post-${id}`) : null;
    if (node) requestAnimationFrame(() => node.scrollIntoView({ behavior: "smooth", block: "start" }));
  };

  const openPost = (post, updateURL = true) => {
    if (!post) return;
    activePost = post;
    const language = dict();
    const imageURL = safeUrl(post.banner_url);
    const banner = imageURL ? `<img class="article-banner" src="${escapeHTML(imageURL)}" alt="" />` : "";
    const social = Array.isArray(post.social_links) ? post.social_links.map((entry) => {
      const url = safeUrl(entry.url);
      return url && entry.label ? `<a href="${escapeHTML(url)}" target="_blank" rel="noopener noreferrer">${escapeHTML(entry.label)} ↗</a>` : "";
    }).join("") : "";
    if (pageHero) pageHero.hidden = true;
    document.body.classList.add("article-view");
    if (!main) return;
    main.classList.add("article-mode");
    main.innerHTML = `<div class="article-page"><a class="back-link" href="${listingPath}">← ${escapeHTML(language.backUpdates || "All updates")}</a><article class="article-content"><p class="article-meta">${escapeHTML(language.articleDate)} · ${escapeHTML(formatDate(dateValue(post)))}</p><h1 id="article-title">${escapeHTML(post.title || "Dawgcord update")}</h1>${post.subtitle ? `<p class="article-subtitle">${escapeHTML(post.subtitle)}</p>` : ""}${banner}<div class="article-body">${renderMarkdown(post.body)}</div>${social ? `<nav class="social-links" aria-label="Related links">${social}</nav>` : ""}</article></div>`;
    const postTitle = post.title || "Dawgcord update";
    const postDescription = (post.subtitle || excerpt(post.body) || "News, improvements and releases from the Dawgcord team.").slice(0, 300);
    const nextURL = `${listingPath}/${encodeURIComponent(post.id)}`;
    setPageMeta(`${postTitle} · Dawgcord Updates`, postDescription, nextURL);
    if (updateURL) {
      if (location.pathname !== nextURL) history.pushState({ dawgcordPostId: String(post.id) }, "", nextURL);
    }
  };

  const applyLanguage = () => {
    const language = dict();
    document.documentElement.lang = languageSelect?.value || "en";
    document.querySelectorAll("[data-i18n]").forEach((node) => {
      const value = language[node.dataset.i18n] ?? dictionaries.en[node.dataset.i18n];
      if (value) node.textContent = value;
    });
    document.querySelectorAll("[data-i18n-placeholder]").forEach((node) => {
      const value = language[node.dataset.i18nPlaceholder] ?? dictionaries.en[node.dataset.i18nPlaceholder];
      if (value) node.setAttribute("placeholder", value);
    });
    try { if (languageSelect) localStorage.setItem("dawgcord-site-language", languageSelect.value); } catch {}
    if (activePost && document.body.classList.contains("article-view")) openPost(activePost, false);
    else if (posts.length) renderPosts();
  };

  try {
    const saved = localStorage.getItem("dawgcord-site-language");
    if (saved && dictionaries[saved] && languageSelect) {
      languageSelect.value = saved;
      languageSelect.dispatchEvent(new Event("change", { bubbles: true }));
    }
  } catch {}
  languageSelect?.addEventListener("change", applyLanguage);
  search?.addEventListener("input", renderPosts);
  const year = $("#year");
  if (year) year.textContent = new Date().getFullYear();
  applyLanguage();

  const handlePostClick = (event) => {
    const target = event.target instanceof Element ? event.target : event.target?.parentElement;
    const link = target?.closest(POST_ROOTS.map((root) => `a[href^="/${root}/"]`).join(", "));
    if (!link) return;
    let id;
    try { id = decodeURIComponent(new URL(link.href, location.origin).pathname.split("/").filter(Boolean)[1] || ""); } catch { return; }
    if (!posts.some((entry) => String(entry.id) === String(id))) return;
    event.preventDefault();
    scrollToPost(id);
  };
  main?.addEventListener("click", handlePostClick);

  const renderListingShell = () => {
    document.body.classList.remove("article-view");
    setPageMeta(listingTitle, listingDescription, listingPath);
    if (pageHero) pageHero.hidden = false;
    if (!main) return;
    main.classList.remove("article-mode");
    main.innerHTML = `<div class="feed-top"><div><h2 data-i18n="latest">Latest updates</h2><p data-i18n="latestDescription">The latest news and releases, straight from our What's New editor.</p></div></div><div id="post-list" aria-live="polite"></div>`;
    applyLanguage();
  };
  window.addEventListener("popstate", () => {
    const parts = location.pathname.split("/").filter(Boolean);
    let id = null;
    try { id = parts.length > 1 && isPostRoot(parts[0]) ? decodeURIComponent(parts[1]) : null; } catch { id = null; }
    if (!id) { activePost = null; renderListingShell(); return; }
    if (posts.some((entry) => String(entry.id) === String(id))) scrollToPost(id);
  });

  fetch("/api/v9/whats-new-feed", { credentials: "same-origin", cache: "no-store" })
    .then((response) => { if (!response.ok) throw new Error("feed unavailable"); return response.json(); })
    .then((data) => {
      posts = Array.isArray(data.posts) ? data.posts : data.post ? [data.post] : [];
      const pathParts = location.pathname.split("/").filter(Boolean);
      const pathPostId = pathParts.length > 1 && isPostRoot(pathParts[0]) ? decodeURIComponent(pathParts[1]) : null;
      const legacyPostId = new URLSearchParams(location.search).get("post");
      const requestedPostId = pathPostId || legacyPostId;
      if (requestedPostId) {
        const requestedPost = posts.find((post) => String(post.id) === String(requestedPostId));
        if (requestedPost) { renderPosts(); scrollToPost(requestedPostId); }
        else {
          if (pageHero) pageHero.hidden = true;
          document.body.classList.add("article-view");
          if (main) main.classList.add("article-mode");
          setPageMeta(`Story not found · ${listingTitle}`, "This Dawgcord update may have been unpublished or removed. Browse the latest public updates.", listingPath);
          if (main) main.innerHTML = `<div class="article-page"><a class="back-link" href="${listingPath}">← Back to all updates</a><div class="status"><div><h3>Story not found</h3><p>This update may have been unpublished or removed. Browse the latest posts instead.</p></div></div></div>`;
        }
      } else renderPosts();
      if (!posts.length && !requestedPostId) showStatus(dict().emptyTitle, dict().emptyBody);
    })
    .catch(() => {
      const pathParts = location.pathname.split("/").filter(Boolean);
      if (pathParts.length > 1 && isPostRoot(pathParts[0])) {
        if (pageHero) pageHero.hidden = true;
        document.body.classList.add("article-view");
        if (!main) return;
        main.classList.add("article-mode");
        setPageMeta(dict().errorTitle + " · " + listingTitle, dict().errorBody, listingPath);
        main.innerHTML = `<div class="article-page"><a class="back-link" href="${listingPath}">← ${escapeHTML(dict().backUpdates || "All updates")}</a><div class="status"><div><h3>${escapeHTML(dict().errorTitle)}</h3><p>${escapeHTML(dict().errorBody)}</p></div></div></div>`;
      } else showStatus(dict().errorTitle, dict().errorBody);
    });
})();
