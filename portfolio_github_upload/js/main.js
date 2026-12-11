/* ============================================================
   SITE RUNTIME
   Renders data/content.js, handles navigation, reveals, the
   lightbox, the mobile menu, and the integrated Studio layer.
   ============================================================ */

(function () {
  "use strict";

  const STORAGE_KEY = "rq-portfolio-content-v1";
  const FALLBACK_NAME = "Renz Angelo T. Quiriones";
  const params = new URLSearchParams(window.location.search);
  const isPreview = params.has("preview");

  const $ = (selector, root) => (root || document).querySelector(selector);
  const $$ = (selector, root) => Array.from((root || document).querySelectorAll(selector));

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function normalize(raw) {
    const base = window.PORTFOLIO_CONTENT || {};
    const data = raw && typeof raw === "object" ? raw : {};
    const profile = Object.assign({}, base.profile || {}, data.profile || {});
    return {
      meta: Object.assign({}, base.meta || {}, data.meta || {}),
      profile: profile,
      projects: Array.isArray(data.projects)
        ? data.projects
        : Array.isArray(base.projects)
          ? base.projects
          : [],
      artworks: Array.isArray(data.artworks)
        ? data.artworks
        : Array.isArray(base.artworks)
          ? base.artworks
          : [],
      skills: Object.assign({}, base.skills || {}, data.skills || {}),
      contact: Object.assign({}, base.contact || {}, data.contact || {})
    };
  }

  let content = normalize(window.PORTFOLIO_CONTENT);

  if (isPreview) {
    try {
      const draft = window.localStorage.getItem(STORAGE_KEY);
      if (draft) content = normalize(JSON.parse(draft));
    } catch (error) {
      console.warn("Could not read the local Studio draft.", error);
    }
  }

  const profile = content.profile;
  const skills = content.skills || {};
  const contact = content.contact || {};
  const disciplines = Array.isArray(skills.disciplines) ? skills.disciplines : [];
  const tools = Array.isArray(skills.tools) ? skills.tools : [];

  const projects = (Array.isArray(content.projects) ? content.projects : []).filter(
    (item) => item && (item.image || isPreview)
  );
  const artworks = (Array.isArray(content.artworks) ? content.artworks : []).filter(
    (item) => item && (item.image || isPreview)
  );

  /* ---------- helpers ---------- */

  function setText(id, value, fallback) {
    const node = document.getElementById(id);
    if (!node) return;
    const text = value === undefined || value === null || value === "" ? fallback : value;
    if (text !== undefined && text !== null) node.textContent = text;
  }

  function safeUrl(value) {
    if (!value) return "";
    const raw = String(value).trim();
    if (!raw) return "";
    try {
      const url = new URL(raw, window.location.href);
      if (["http:", "https:", "mailto:"].includes(url.protocol)) return url.href;
    } catch (error) {
      return "";
    }
    return "";
  }

  function imageAttrs(img, item, fallbackAlt) {
    img.src = item.image || "";
    img.alt = item.alt || fallbackAlt || item.title || "Portfolio image";
    img.loading = "lazy";
    img.decoding = "async";
    if (Number(item.width) > 0 && Number(item.height) > 0) {
      img.width = Number(item.width);
      img.height = Number(item.height);
    }
    img.addEventListener(
      "error",
      function () {
        img.classList.add("is-missing");
      },
      { once: true }
    );
  }

  function paragraphs(container, text) {
    if (!container) return;
    container.textContent = "";
    String(text || "")
      .split(/\n\s*\n/)
      .map((part) => part.trim())
      .filter(Boolean)
      .forEach((part) => {
        container.append(el("p", null, part));
      });
  }

  function previewHint(container, text) {
    if (!isPreview || !container) return;
    container.append(el("p", "field-hint", text));
  }

  function pad(number) {
    return String(number).padStart(2, "0");
  }

  function syncBodyLock() {
    const hasOpenDialog = Boolean($("dialog[open]"));
    document.body.classList.toggle("is-locked", hasOpenDialog);
  }

  /* ---------- hero + profile ---------- */

  function renderHeroTitle() {
    const title = document.getElementById("hero-title");
    if (!title) return;

    const name = (profile.name || FALLBACK_NAME).trim();
    title.setAttribute("aria-label", name);

    const words = name.split(/\s+/).filter(Boolean);
    const first = words.shift() || FALLBACK_NAME;
    const last = words.length ? words.pop() : "";
    const middle = words;

    const lines = [first, middle.join(" "), last].filter(Boolean);

    title.textContent = "";
    lines.forEach((lineText) => {
      const line = el("span", "hero-line");
      const inner = el("span", "hero-line-inner", lineText);
      line.append(inner);
      title.append(line);
    });
  }

  function renderProfile() {
    renderHeroTitle();

    setText("hero-kicker", [profile.courseShort || profile.course, profile.year].filter(Boolean).join(" — "));
    setText("hero-intro", profile.intro);

    const heroPhoto = document.getElementById("hero-photo");
    const heroArtIndex = artworks.findIndex(
      (item) => item.id === "self-portrait" && item.image
    );
    const heroArt =
      (heroArtIndex >= 0 && artworks[heroArtIndex]) || artworks.find((item) => item.image);

    if (heroPhoto) {
      if (heroArt) {
        heroPhoto.src = heroArt.image;
        heroPhoto.alt = heroArt.alt || heroArt.title || "Selected artwork";
        if (Number(heroArt.width) > 0 && Number(heroArt.height) > 0) {
          heroPhoto.width = Number(heroArt.width);
          heroPhoto.height = Number(heroArt.height);
        }
        setText("hero-caption-title", heroArt.title, "Selected artwork");
        setText(
          "hero-caption-spec",
          [heroArt.medium, heroArt.category].filter(Boolean).join(" · "),
          "Artwork"
        );
        setText(
          "hero-index",
          "Featured / " + pad((heroArtIndex >= 0 ? heroArtIndex : 0) + 1)
        );
        const heroIndex = $(".hero-index");
        if (heroIndex) {
          heroIndex.textContent =
            "Featured / " + pad((heroArtIndex >= 0 ? heroArtIndex : 0) + 1);
        }
      } else if (profile.photo) {
        heroPhoto.src = profile.photo;
        heroPhoto.alt = profile.photoAlt || "Portrait";
        setText("hero-caption-title", "Portrait");
        setText("hero-caption-spec", "Profile photograph");
        const heroIndex = $(".hero-index");
        if (heroIndex) heroIndex.textContent = "Featured / Portrait";
      }
    }

    const aboutPhoto = document.getElementById("about-photo");
    if (aboutPhoto) {
      const photo = profile.photo || (heroArt && heroArt.image);
      if (photo) {
        aboutPhoto.src = photo;
        aboutPhoto.alt = profile.photoAlt || "Portrait";
      } else {
        const portrait = $(".about-portrait");
        if (portrait) portrait.hidden = true;
      }
    }

    setText("about-name", profile.name, FALLBACK_NAME);
    setText("about-course", profile.course);
    setText("about-year", profile.year);
    setText("about-school", profile.school);
    setText("about-statement", profile.intro);
    setText("about-signature-name", profile.name, FALLBACK_NAME);

    const bio = document.getElementById("about-bio");
    if (bio) {
      paragraphs(bio, profile.bio);
      if (!profile.bio) {
        if (isPreview) previewHint(bio, "Add a longer biography in Studio.");
        bio.hidden = !isPreview;
      } else {
        bio.hidden = false;
      }
    }

    const focus = document.getElementById("about-focus");
    const focusWrap = $(".about-focus-wrap");
    if (focus) {
      focus.textContent = "";
      disciplines.slice(0, 6).forEach((item) => {
        if (item && item.label) focus.append(el("span", "focus-tag", item.label));
      });
      const hasFocus = Boolean(focus.children.length);
      focus.hidden = !hasFocus;
      if (focusWrap) focusWrap.hidden = !hasFocus;
    }

    setText("stat-projects", pad(projects.length));
    setText("stat-artworks", pad(artworks.length));
    setText("contact-name", profile.name, FALLBACK_NAME);
    setText("contact-course", profile.courseShort || profile.course);
    setText("contact-school", profile.school);
    setText("contact-location", profile.location);
    setText("footer-year", String(new Date().getFullYear()));
  }

  /* ---------- projects ---------- */

  const ASPECT_CLASS = {
    portrait: "media-portrait",
    landscape: "media-landscape",
    wide: "media-wide",
    square: "media-square"
  };

  function renderProjects() {
    const grid = document.getElementById("works-grid");
    if (!grid) return;
    grid.textContent = "";

    if (!projects.length) {
      grid.append(el("p", "empty-state", "Project entries will appear here once they are added."));
      return;
    }

    projects.forEach((project, index) => {
      const article = el("article", "work reveal");
      article.dataset.delay = String(index % 3);

      const media = el(
        "button",
        "work-media " + (ASPECT_CLASS[project.aspect] || "media-landscape")
      );
      media.type = "button";
      media.dataset.open = "project";
      media.dataset.index = String(index);
      media.setAttribute("aria-label", "View " + (project.title || "project") + " capture");

      if (Number(project.width) > 0 && Number(project.height) > 0) {
        media.style.aspectRatio = Number(project.width) + " / " + Number(project.height);
      }

      if (project.image) {
        const img = el("img");
        imageAttrs(img, project, project.title || "Project capture");
        media.append(img);
      } else {
        media.append(el("span", "media-placeholder", "Image pending"));
      }

      media.append(el("span", "work-index", pad(index + 1)));
      media.append(el("span", "work-view", "View capture ↗"));
      article.append(media);

      const body = el("div", "work-body");
      const top = el("div", "work-top");
      top.append(el("span", "work-category", project.category || "Project"));
      top.append(
        el("span", "work-count", pad(index + 1) + " / " + pad(projects.length))
      );
      body.append(top);

      const title = el("h3", "work-title");
      const link = safeUrl(project.link);
      if (link) {
        const anchor = el("a", null, project.title || "Untitled project");
        anchor.href = link;
        anchor.target = "_blank";
        anchor.rel = "noopener noreferrer";
        title.append(anchor);
      } else {
        title.append(document.createTextNode(project.title || "Untitled project"));
      }
      body.append(title);

      if (project.description) {
        body.append(el("p", "work-desc", project.description));
      } else {
        previewHint(body, "Add a project description in Studio.");
      }

      const specs = el("dl", "work-specs");
      if (project.tools) {
        const row = el("div", "work-spec");
        row.append(el("dt", null, "Tools"), el("dd", null, project.tools));
        specs.append(row);
      }
      if (project.year) {
        const row = el("div", "work-spec");
        row.append(el("dt", null, "Year"), el("dd", null, project.year));
        specs.append(row);
      }
      if (specs.children.length) body.append(specs);

      const actions = el("div", "work-actions");
      if (project.image) {
        const view = el("button", "work-link");
        view.type = "button";
        view.dataset.open = "project";
        view.dataset.index = String(index);
        view.append(document.createTextNode("Open capture "), el("span", null, "↗"));
        actions.append(view);
      }
      if (link) {
        const visit = el("a", "work-link");
        visit.href = link;
        visit.target = "_blank";
        visit.rel = "noopener noreferrer";
        visit.append(document.createTextNode("Visit project "), el("span", null, "↗"));
        actions.append(visit);
      }
      if (actions.children.length) body.append(actions);

      article.append(body);
      grid.append(article);
    });
  }

  /* ---------- gallery ---------- */

  function renderGallery() {
    const grid = document.getElementById("gallery-grid");
    if (!grid) return;
    grid.textContent = "";

    if (!artworks.length) {
      grid.append(el("p", "empty-state", "Artwork entries will appear here once they are added."));
      return;
    }

    artworks.forEach((artwork, index) => {
      const figure = el("figure", "art reveal");
      figure.dataset.delay = String(index % 3);

      const media = el("button", "art-media");
      media.type = "button";
      media.dataset.open = "artwork";
      media.dataset.index = String(index);
      media.setAttribute("aria-label", "Open " + (artwork.title || "artwork") + " full size");

      if (artwork.image) {
        const img = el("img");
        imageAttrs(img, artwork, artwork.title || "Artwork");
        media.append(img);
      } else {
        media.append(el("span", "media-placeholder", "Image pending"));
      }
      media.append(el("span", "art-open", "View work ↗"));
      figure.append(media);

      const caption = el("figcaption", "art-caption");
      caption.append(el("span", "art-num", pad(index + 1)));

      const text = el("div");
      text.append(el("h3", "art-title", artwork.title || "Untitled artwork"));
      text.append(
        el(
          "p",
          "art-spec",
          [artwork.medium, artwork.category].filter(Boolean).join(" · ") || "Artwork"
        )
      );
      caption.append(text);

      if (artwork.year) caption.append(el("span", "art-year", artwork.year));
      figure.append(caption);
      grid.append(figure);
    });
  }

  /* ---------- skills ---------- */

  function renderSkillList(containerId, list) {
    const container = document.getElementById(containerId);
    if (!container) return;
    container.textContent = "";

    list.forEach((item, index) => {
      if (!item || !item.label) return;
      const row = el("li", "skill");
      row.append(el("span", "skill-num", pad(index + 1)));
      row.append(el("span", "skill-label", item.label));
      if (item.note) row.append(el("span", "skill-note", item.note));
      container.append(row);
    });

    if (!list.length) {
      container.append(el("li", "empty-state", "Add entries in Studio."));
    }
  }

  function renderSkills() {
    renderSkillList("disciplines-list", disciplines);
    renderSkillList("tools-list", tools);

    setText("discipline-count", pad(disciplines.length));
    setText("tool-count", pad(tools.length));
    setText("discipline-count-2", pad(disciplines.length));
    setText("tool-count-2", pad(tools.length));
  }

  /* ---------- contact ---------- */

  function renderContact() {
    const slot = document.getElementById("contact-email-slot");
    if (slot) {
      slot.textContent = "";
      const email = String(contact.email || "").trim();
      if (email) {
        const anchor = el("a", "contact-email");
        anchor.href = "mailto:" + email.replace(/^mailto:/i, "");
        anchor.append(document.createTextNode(email), el("span", null, "↗"));
        slot.append(anchor);
      } else {
        const empty = el("p", "contact-empty", "Contact details will be published here.");
        if (isPreview) {
          empty.append(document.createTextNode(" "));
          const link = el("a", null, "Add an email in Studio.");
          link.href = "studio.html";
          link.dataset.openStudio = "true";
          empty.append(link);
        }
        slot.append(empty);
      }
    }

    const note = document.getElementById("contact-note");
    if (note) {
      note.textContent = contact.note || "";
      note.hidden = !contact.note;
    }

    const linkList = document.getElementById("contact-links");
    if (linkList) {
      linkList.textContent = "";
      const links = Array.isArray(contact.links) ? contact.links : [];
      links.forEach((item) => {
        const url = safeUrl(item && item.url);
        if (!url || !item.label) return;
        const anchor = el("a");
        anchor.href = url;
        anchor.target = "_blank";
        anchor.rel = "noopener noreferrer";
        anchor.append(el("span", null, item.label), el("span", "link-arrow", "Visit ↗"));
        linkList.append(anchor);
      });
      linkList.hidden = !linkList.children.length;
    }
  }

  /* ---------- reveal ---------- */

  function observeReveals() {
    const items = $$(".reveal");
    if (!("IntersectionObserver" in window)) {
      items.forEach((item) => item.classList.add("is-in"));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-in");
          observer.unobserve(entry.target);
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -6% 0px" }
    );

    items.forEach((item) => {
      const delay = Number(item.dataset.delay || 0);
      item.style.setProperty("--delay", String(delay * 80) + "ms");
      observer.observe(item);
    });
  }

  function revealVisible() {
    $$(".reveal:not(.is-in)").forEach((item) => {
      const rect = item.getBoundingClientRect();
      if (rect.top < window.innerHeight * 1.02 && rect.bottom > -40) {
        item.classList.add("is-in");
      }
    });
  }

  /* ---------- lightbox ---------- */

  const lightbox = document.getElementById("lightbox");
  const lightboxImg = document.getElementById("lightbox-img");
  const lightboxKind = document.getElementById("lightbox-kind");
  const lightboxTitle = document.getElementById("lightbox-title");
  const lightboxSpec = document.getElementById("lightbox-spec");
  const lightboxDesc = document.getElementById("lightbox-desc");
  const lightboxCount = document.getElementById("lightbox-count");
  const lightboxPrev = document.getElementById("lightbox-prev");
  const lightboxNext = document.getElementById("lightbox-next");
  const lightboxClose = document.getElementById("lightbox-close");

  let lightboxGroup = "project";
  let lightboxIndex = 0;
  let lastTrigger = null;

  function lightboxItems() {
    return lightboxGroup === "artwork" ? artworks : projects;
  }

  function renderLightbox() {
    const items = lightboxItems();
    const item = items[lightboxIndex];
    if (!item) return;

    lightboxImg.src = item.image || "";
    lightboxImg.alt = item.alt || item.title || "Portfolio image";
    lightboxKind.textContent = lightboxGroup === "artwork" ? "Artwork archive" : "Selected work";
    lightboxTitle.textContent = item.title || "Untitled";

    const specParts =
      lightboxGroup === "artwork"
        ? [item.medium, item.category, item.year]
        : [item.category, item.tools, item.year];
    lightboxSpec.textContent = specParts.filter(Boolean).join(" · ");
    lightboxSpec.hidden = !lightboxSpec.textContent;

    lightboxDesc.textContent = "";
    if (item.description) {
      paragraphs(lightboxDesc, item.description);
    } else if (isPreview) {
      previewHint(lightboxDesc, "Add a description in Studio.");
    }
    lightboxDesc.hidden = !lightboxDesc.children.length;

    lightboxCount.textContent = lightboxIndex + 1 + " / " + items.length;
    lightboxPrev.disabled = lightboxIndex === 0;
    lightboxNext.disabled = lightboxIndex === items.length - 1;
  }

  function openLightbox(group, index, trigger) {
    if (!lightbox) return;
    lightboxGroup = group;
    lightboxIndex = index;
    lastTrigger = trigger || null;
    renderLightbox();

    if (!lightbox.open) {
      lightbox.showModal();
      syncBodyLock();
      window.setTimeout(() => {
        if (lightboxClose) lightboxClose.focus();
      }, 30);
    }
  }

  function stepLightbox(direction) {
    const items = lightboxItems();
    const next = lightboxIndex + direction;
    if (next < 0 || next >= items.length) return;
    lightboxIndex = next;
    renderLightbox();
  }

  function closeLightbox() {
    if (lightbox && lightbox.open) {
      lightbox.close();
      syncBodyLock();
    }
  }

  if (lightbox) {
    lightbox.addEventListener("click", (event) => {
      if (event.target === lightbox) closeLightbox();
    });

    lightbox.addEventListener("close", () => {
      syncBodyLock();
      if (lastTrigger && typeof lastTrigger.focus === "function") lastTrigger.focus();
    });

    lightbox.addEventListener("keydown", (event) => {
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        stepLightbox(-1);
      }
      if (event.key === "ArrowRight") {
        event.preventDefault();
        stepLightbox(1);
      }
    });

    if (lightboxClose) lightboxClose.addEventListener("click", closeLightbox);
    if (lightboxPrev) lightboxPrev.addEventListener("click", () => stepLightbox(-1));
    if (lightboxNext) lightboxNext.addEventListener("click", () => stepLightbox(1));
  }

  document.addEventListener("click", (event) => {
    const trigger = event.target.closest("[data-open]");
    if (!trigger) return;
    const group = trigger.dataset.open;
    const index = Number(trigger.dataset.index);
    if ((group === "project" || group === "artwork") && Number.isInteger(index)) {
      openLightbox(group, index, trigger);
    }
  });

  /* ---------- mobile menu ---------- */

  const menu = document.getElementById("mobile-menu");
  const menuToggle = document.getElementById("menu-toggle");
  const menuClose = document.getElementById("menu-close");

  function openMenu() {
    if (!menu) return;
    if (!menu.open) {
      menu.showModal();
      syncBodyLock();
    }
    if (menuClose) menuClose.focus();
  }

  function closeMenu() {
    if (menu && menu.open) {
      menu.close();
      syncBodyLock();
    }
  }

  if (menuToggle) menuToggle.addEventListener("click", openMenu);
  if (menuClose) menuClose.addEventListener("click", closeMenu);

  if (menu) {
    menu.addEventListener("close", () => {
      syncBodyLock();
      if (menuToggle) menuToggle.focus();
    });

    $$("a", menu).forEach((link) => {
      link.addEventListener("click", () => {
        window.setTimeout(closeMenu, 10);
      });
    });
  }

  /* ---------- integrated Studio ---------- */

  const studioLayer = document.getElementById("studio-layer");
  const studioFrame = document.getElementById("studio-frame");
  const studioClose = document.getElementById("studio-layer-close");
  let lastStudioTrigger = null;

  function openStudio(trigger) {
    if (!studioLayer || !studioFrame) {
      window.location.href = "studio.html";
      return;
    }
    lastStudioTrigger = trigger || null;
    if (!studioFrame.getAttribute("src")) {
      studioFrame.src = "studio.html?embed=1";
    }
    if (!studioLayer.open) {
      studioLayer.showModal();
      syncBodyLock();
      window.setTimeout(() => {
        if (studioClose) studioClose.focus();
      }, 40);
    }
  }

  function closeStudio() {
    if (studioLayer && studioLayer.open) {
      studioLayer.close();
      syncBodyLock();
    }
    const url = new URL(window.location.href);
    let changed = false;
    if (url.searchParams.has("studio")) {
      url.searchParams.delete("studio");
      changed = true;
    }
    if (url.hash === "#studio") {
      url.hash = "";
      changed = true;
    }
    if (changed) {
      window.history.replaceState(null, "", url.pathname + url.search + url.hash);
    }
  }

  document.addEventListener("click", (event) => {
    const trigger = event.target.closest("[data-open-studio]");
    if (!trigger) return;
    event.preventDefault();
    openStudio(trigger);
  });

  if (studioClose) studioClose.addEventListener("click", closeStudio);

  if (studioLayer) {
    studioLayer.addEventListener("close", () => {
      syncBodyLock();
      if (lastStudioTrigger && typeof lastStudioTrigger.focus === "function") {
        lastStudioTrigger.focus();
      }
    });

    studioLayer.addEventListener("click", (event) => {
      if (event.target === studioLayer) closeStudio();
    });
  }

  window.addEventListener("message", (event) => {
    if (!studioFrame || event.source !== studioFrame.contentWindow) return;
    if (event.data && event.data.type === "studio-close") closeStudio();
  });

  window.addEventListener("keydown", (event) => {
    const isStudioShortcut =
      event.altKey && event.shiftKey && event.key.toLowerCase() === "s";
    if (isStudioShortcut) {
      event.preventDefault();
      openStudio(null);
    }
  });

  window.addEventListener("hashchange", () => {
    if (window.location.hash === "#studio") openStudio(null);
  });

  /* ---------- header, progress, scrollspy ---------- */

  const header = document.getElementById("site-header");
  const progressBar = document.getElementById("scroll-progress-bar");
  const navLinks = $$(".nav a");
  const sections = $$("main section[id]");
  let ticking = false;

  function onScroll() {
    const scrollTop = window.scrollY || document.documentElement.scrollTop;
    if (header) header.classList.toggle("is-scrolled", scrollTop > 10);

    if (progressBar) {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const ratio = max > 0 ? Math.min(1, Math.max(0, scrollTop / max)) : 0;
      progressBar.style.width = String(ratio * 100) + "%";
    }

    revealVisible();
    ticking = false;
  }

  window.addEventListener(
    "scroll",
    () => {
      revealVisible();
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(onScroll);
    },
    { passive: true }
  );
  onScroll();

  if ("IntersectionObserver" in window && sections.length) {
    const spy = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const id = entry.target.id;
          navLinks.forEach((link) => {
            const active = link.getAttribute("href") === "#" + id;
            if (active) link.setAttribute("aria-current", "true");
            else link.removeAttribute("aria-current");
          });
        });
      },
      { rootMargin: "-42% 0px -52% 0px", threshold: 0 }
    );
    sections.forEach((section) => spy.observe(section));
  }

  /* ---------- preview badge ---------- */

  if (isPreview) {
    const badge = el("a", "preview-badge");
    badge.href = "studio.html";
    badge.dataset.openStudio = "true";
    badge.append(el("span", "preview-dot"), document.createTextNode("Draft preview — open Studio"));
    document.body.append(badge);
  }

  /* ---------- boot ---------- */

  renderProfile();
  renderProjects();
  renderGallery();
  renderSkills();
  renderContact();
  observeReveals();
  revealVisible();

  window.addEventListener("load", () => {
    revealVisible();
    window.setTimeout(revealVisible, 120);
  });

  window.addEventListener("hashchange", () => {
    revealVisible();
    window.setTimeout(revealVisible, 80);
  });

  /* Studio can be opened directly with ?studio=1 or #studio.
     It stays out of the public navigation. */
  if (params.has("studio") || window.location.hash === "#studio") {
    window.setTimeout(() => openStudio(null), 220);
  }
})();
