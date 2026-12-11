/* ============================================================
   STUDIO RUNTIME
   Local-only content editor. Drafts live in localStorage; the
   published site reads data/content.js. Export replaces that file.
   ============================================================ */

(function () {
  "use strict";

  const STORAGE_KEY = "rq-portfolio-content-v1";
  const PUBLISHED = window.PORTFOLIO_CONTENT || {};
  const TABS = ["profile", "projects", "artworks", "toolkit", "contact", "publish"];
  const ASPECTS = ["portrait", "landscape", "wide", "square"];

  const $ = (selector, root) => (root || document).querySelector(selector);
  const $$ = (selector, root) => Array.from((root || document).querySelectorAll(selector));

  let toastTimer = 0;
  let metaTimer = 0;
  let dirty = false;
  let source = "published";
  let draft = loadInitial();

  /* ---------- small utilities ---------- */

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function str(value) {
    return value === undefined || value === null ? "" : String(value);
  }

  function num(value) {
    const parsed = Number(value);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  }

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function uid(prefix) {
    return (
      prefix +
      "-" +
      Date.now().toString(36) +
      "-" +
      Math.random().toString(36).slice(2, 6)
    );
  }

  function today() {
    return new Date().toISOString().slice(0, 10);
  }

  function getPath(object, path) {
    return path.split(".").reduce((current, key) => {
      return current === undefined || current === null ? undefined : current[key];
    }, object);
  }

  function setPath(object, path, value) {
    const parts = path.split(".");
    let current = object;
    for (let i = 0; i < parts.length - 1; i += 1) {
      const key = parts[i];
      if (current[key] === undefined || current[key] === null) {
        current[key] = /^\d+$/.test(parts[i + 1]) ? [] : {};
      }
      current = current[key];
    }
    current[parts[parts.length - 1]] = value;
  }

  /* ---------- normalization ---------- */

  function normalize(raw) {
    const base = PUBLISHED || {};
    const data = raw && typeof raw === "object" ? raw : {};
    const baseProfile = base.profile || {};
    const dataProfile = data.profile || {};
    const baseSkills = base.skills || {};
    const dataSkills = data.skills || {};
    const baseContact = base.contact || {};
    const dataContact = data.contact || {};

    const profile = Object.assign(
      {
        name: "",
        course: "",
        courseShort: "",
        year: "",
        school: "",
        schoolShort: "",
        location: "",
        intro: "",
        bio: "",
        photo: "",
        photoAlt: ""
      },
      baseProfile,
      dataProfile
    );

    const projectSource = Array.isArray(data.projects)
      ? data.projects
      : Array.isArray(base.projects)
        ? base.projects
        : [];

    const projects = projectSource.map((item) => ({
      id: str(item && item.id) || uid("project"),
      title: str(item && item.title),
      category: str(item && item.category),
      tools: str(item && item.tools),
      year: str(item && item.year),
      description: str(item && item.description),
      image: str(item && item.image),
      width: num(item && item.width),
      height: num(item && item.height),
      alt: str(item && item.alt),
      aspect: ASPECTS.includes(item && item.aspect) ? item.aspect : "landscape",
      link: str(item && item.link)
    }));

    const artworkSource = Array.isArray(data.artworks)
      ? data.artworks
      : Array.isArray(base.artworks)
        ? base.artworks
        : [];

    const artworks = artworkSource.map((item) => ({
      id: str(item && item.id) || uid("artwork"),
      title: str(item && item.title),
      category: str(item && item.category),
      medium: str(item && item.medium),
      year: str(item && item.year),
      description: str(item && item.description),
      image: str(item && item.image),
      width: num(item && item.width),
      height: num(item && item.height),
      alt: str(item && item.alt)
    }));

    function normalizeSkills(list) {
      return (Array.isArray(list) ? list : []).map((item) => ({
        id: str(item && item.id) || uid("skill"),
        label: str(item && item.label),
        note: str(item && item.note)
      }));
    }

    const skills = {
      disciplines: normalizeSkills(
        Array.isArray(dataSkills.disciplines) ? dataSkills.disciplines : baseSkills.disciplines
      ),
      tools: normalizeSkills(
        Array.isArray(dataSkills.tools) ? dataSkills.tools : baseSkills.tools
      )
    };

    const links = (Array.isArray(dataContact.links)
      ? dataContact.links
      : Array.isArray(baseContact.links)
        ? baseContact.links
        : []
    ).map((item) => ({
      id: str(item && item.id) || uid("link"),
      label: str(item && item.label),
      url: str(item && item.url)
    }));

    return {
      meta: Object.assign({ version: 1, updated: today() }, base.meta || {}, data.meta || {}),
      profile: profile,
      projects: projects,
      artworks: artworks,
      skills: skills,
      contact: {
        email: str(dataContact.email !== undefined ? dataContact.email : baseContact.email),
        note: str(dataContact.note !== undefined ? dataContact.note : baseContact.note),
        links: links
      }
    };
  }

  function loadInitial() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        source = "draft";
        return normalize(JSON.parse(raw));
      }
    } catch (error) {
      console.warn("Could not load the local draft.", error);
    }
    source = "published";
    return normalize(PUBLISHED);
  }

  /* ---------- status + toast ---------- */

  const statusEl = $("#save-status");

  function setStatus(text, className) {
    if (!statusEl) return;
    statusEl.textContent = text;
    statusEl.className = "save-status" + (className ? " " + className : "");
  }

  function toast(message, isError) {
    const node = $("#toast");
    if (!node) return;
    node.textContent = message;
    node.classList.toggle("is-error", Boolean(isError));
    node.classList.add("is-visible");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      node.classList.remove("is-visible");
    }, 4400);
  }

  function scheduleMeta() {
    window.clearTimeout(metaTimer);
    metaTimer = window.setTimeout(() => {
      renderChecklist();
      renderPublishSummary();
    }, 220);
  }

  function markDirty() {
    dirty = true;
    setStatus("Unsaved changes", "is-dirty");
    scheduleMeta();
  }

  function markSaved() {
    dirty = false;
    setStatus("Saved locally", "is-saved");
  }

  /* ---------- field builders ---------- */

  function textField(label, path, options) {
    const opts = options || {};
    const wrap = el("label", "field" + (opts.full ? " field--full" : ""));
    wrap.append(el("span", null, label));

    let input;
    if (opts.multiline) {
      input = document.createElement("textarea");
      input.rows = opts.rows || 4;
    } else {
      input = document.createElement("input");
      input.type = opts.type || "text";
    }
    input.dataset.bind = path;
    input.value = str(getPath(draft, path));
    if (opts.placeholder) input.placeholder = opts.placeholder;
    wrap.append(input);

    if (opts.hint) wrap.append(el("small", null, opts.hint));
    return wrap;
  }

  function selectField(label, path, options) {
    const wrap = el("label", "field");
    wrap.append(el("span", null, label));
    const select = document.createElement("select");
    select.dataset.bind = path;
    options.forEach((option) => {
      const node = document.createElement("option");
      node.value = option.value;
      node.textContent = option.label;
      if (str(getPath(draft, path)) === option.value) node.selected = true;
      select.append(node);
    });
    wrap.append(select);
    return wrap;
  }

  function imageField(path, label, hintText) {
    const value = str(getPath(draft, path));
    const wrap = el("div", "image-field");
    wrap.dataset.imageField = path;

    const preview = el("div", "image-preview" + (value ? "" : " is-empty"));
    const img = document.createElement("img");
    img.alt = "";
    img.addEventListener("load", () => preview.classList.remove("is-empty"));
    img.addEventListener("error", () => preview.classList.add("is-empty"));
    if (value) img.src = value;
    preview.append(img, el("span", "image-empty", "No image"));

    const controls = el("div", "image-controls");
    const actions = el("div", "image-actions");

    const uploadLabel = el("label", "btn btn-ghost btn-small", "Upload image");
    const fileInput = document.createElement("input");
    fileInput.type = "file";
    fileInput.accept = "image/*";
    fileInput.className = "visually-hidden";
    fileInput.dataset.upload = path;
    fileInput.setAttribute("aria-label", "Upload " + label);
    uploadLabel.append(fileInput);

    const removeButton = el("button", "btn btn-ghost btn-small", "Remove");
    removeButton.type = "button";
    removeButton.dataset.action = "clear-image";
    removeButton.dataset.path = path;

    actions.append(uploadLabel, removeButton);
    controls.append(actions);

    const field = el("label", "field");
    field.append(el("span", null, "Image path or upload"));
    const pathInput = document.createElement("input");
    pathInput.type = "text";
    pathInput.dataset.bind = path;
    pathInput.dataset.imagePath = path;
    pathInput.placeholder = "assets/img/your-image.webp — or upload";
    if (value && !value.startsWith("data:")) pathInput.value = value;
    if (value && value.startsWith("data:")) {
      pathInput.placeholder = "Embedded upload — replace or remove";
    }
    field.append(pathInput);
    field.append(
      el(
        "small",
        null,
        hintText ||
          "Use a path under assets/img, or upload an optimised copy. Uploads are embedded in content.js."
      )
    );
    controls.append(field);

    wrap.append(preview, controls);
    return wrap;
  }

  function updateImagePreview(wrap, value) {
    if (!wrap) return;
    const preview = $(".image-preview", wrap);
    const img = $("img", preview);
    if (!preview || !img) return;

    if (value) {
      img.src = value;
      preview.classList.remove("is-empty");
    } else {
      img.removeAttribute("src");
      preview.classList.add("is-empty");
    }
  }

  function syncImageField(wrap, value) {
    if (!wrap) return;
    const input = $("input[data-image-path]", wrap);
    if (input) {
      if (value && value.startsWith("data:")) {
        input.value = "";
        input.placeholder = "Embedded upload — replace or remove";
      } else {
        input.value = value || "";
        input.placeholder = "assets/img/your-image.webp — or upload";
      }
    }
    updateImagePreview(wrap, value);
  }

  function iconButton(symbol, label, data) {
    const button = el("button", "icon-btn" + (data.action === "delete" ? " icon-btn--danger" : ""), symbol);
    button.type = "button";
    button.title = label;
    button.setAttribute("aria-label", label);
    Object.keys(data).forEach((key) => {
      button.dataset[key] = String(data[key]);
    });
    return button;
  }

  function rowActions(type, index, label) {
    const wrap = el("div", "row-actions");
    wrap.append(
      iconButton("↑", "Move " + label + " up", { action: "move-up", type: type, index: index }),
      iconButton("↓", "Move " + label + " down", { action: "move-down", type: type, index: index }),
      iconButton("×", "Delete " + label, { action: "delete", type: type, index: index })
    );
    return wrap;
  }

  function emptyNote(text) {
    return el("p", "empty-note", text);
  }

  /* ---------- profile ---------- */

  function renderProfileImage() {
    const container = $("#profile-photo-field");
    if (!container) return;
    container.textContent = "";
    container.append(
      imageField(
        "profile.photo",
        "profile photo",
        "A portrait works best at 4:5. Uploads are resized to 1400 px on the long edge."
      )
    );
  }

  function hydrateProfile() {
    $$("[data-bind]").forEach((input) => {
      if (input.closest(".image-field")) return;
      const value = getPath(draft, input.dataset.bind);
      input.value = value === undefined || value === null ? "" : String(value);
    });
  }

  /* ---------- projects ---------- */

  function renderProjects() {
    const container = $("#projects-list");
    if (!container) return;
    container.textContent = "";

    const count = $("#projects-count");
    if (count) {
      count.textContent =
        draft.projects.length + (draft.projects.length === 1 ? " project" : " projects");
    }

    if (!draft.projects.length) {
      container.append(emptyNote("No projects yet. Add one to start the selected works section."));
      return;
    }

    draft.projects.forEach((project, index) => {
      const details = el("details", "item-card");
      if (index === 0) details.open = true;

      const summary = document.createElement("summary");
      summary.append(el("span", "item-num", String(index + 1).padStart(2, "0")));
      summary.append(el("span", "item-title", project.title || "Untitled project"));
      summary.append(el("span", "item-meta", project.category || "No category"));
      summary.append(rowActions("projects", index, "project"));
      details.append(summary);

      const body = el("div", "item-body");
      body.append(
        imageField(
          "projects." + index + ".image",
          "project image",
          "Screenshots and mockups work best. Uploads are resized to 1600 px on the long edge."
        )
      );

      const grid = el("div", "item-grid");
      grid.append(
        textField("Title", "projects." + index + ".title", {
          full: true,
          placeholder: "Project title"
        }),
        textField("Category", "projects." + index + ".category", {
          placeholder: "e.g. UI / UX Design"
        }),
        textField("Year", "projects." + index + ".year", {
          placeholder: "Leave blank until you know the year"
        }),
        textField("Tools", "projects." + index + ".tools", {
          placeholder: "e.g. Adobe Photoshop, Figma"
        }),
        selectField("Image shape", "projects." + index + ".aspect", [
          { value: "portrait", label: "Portrait (4:5)" },
          { value: "landscape", label: "Landscape (4:3)" },
          { value: "wide", label: "Wide (16:10)" },
          { value: "square", label: "Square (1:1)" }
        ]),
        textField("External link (optional)", "projects." + index + ".link", {
          type: "url",
          placeholder: "https://…",
          full: true
        }),
        textField("Alt text", "projects." + index + ".alt", {
          full: true,
          placeholder: "Describe what the image shows for screen readers."
        }),
        textField("Description", "projects." + index + ".description", {
          multiline: true,
          rows: 5,
          full: true,
          placeholder: "Write your own project description."
        })
      );
      body.append(grid);
      details.append(body);
      container.append(details);
    });
  }

  /* ---------- artworks ---------- */

  function renderArtworks() {
    const container = $("#artworks-list");
    if (!container) return;
    container.textContent = "";

    const count = $("#artworks-count");
    if (count) {
      count.textContent =
        draft.artworks.length + (draft.artworks.length === 1 ? " artwork" : " artworks");
    }

    if (!draft.artworks.length) {
      container.append(emptyNote("No artworks yet. Add drawings or studies to the gallery."));
      return;
    }

    draft.artworks.forEach((artwork, index) => {
      const details = el("details", "item-card");
      if (index === 0) details.open = true;

      const summary = document.createElement("summary");
      summary.append(el("span", "item-num", String(index + 1).padStart(2, "0")));
      summary.append(el("span", "item-title", artwork.title || "Untitled artwork"));
      summary.append(el("span", "item-meta", artwork.medium || "No medium"));
      summary.append(rowActions("artworks", index, "artwork"));
      details.append(summary);

      const body = el("div", "item-body");
      body.append(
        imageField(
          "artworks." + index + ".image",
          "artwork image",
          "Photograph or scan the work straight-on. Uploads are resized to 1600 px on the long edge."
        )
      );

      const grid = el("div", "item-grid");
      grid.append(
        textField("Title", "artworks." + index + ".title", {
          full: true,
          placeholder: "Artwork title"
        }),
        textField("Category", "artworks." + index + ".category", {
          placeholder: "e.g. Traditional Drawing"
        }),
        textField("Medium", "artworks." + index + ".medium", {
          placeholder: "e.g. Graphite on paper"
        }),
        textField("Year", "artworks." + index + ".year", {
          placeholder: "Leave blank until you know the year"
        }),
        textField("Alt text", "artworks." + index + ".alt", {
          full: true,
          placeholder: "Describe the artwork for screen readers."
        }),
        textField("Description", "artworks." + index + ".description", {
          multiline: true,
          rows: 5,
          full: true,
          placeholder: "Write your own description. It appears in the full-size viewer."
        })
      );
      body.append(grid);
      details.append(body);
      container.append(details);
    });
  }

  /* ---------- skills ---------- */

  function renderSkillList(containerId, list, type) {
    const container = document.getElementById(containerId);
    if (!container) return;
    container.textContent = "";

    if (!list.length) {
      container.append(
        emptyNote(
          type === "disciplines"
            ? "No disciplines yet. Add the ones that appear in your work."
            : "No software yet. Add the tools that appear in your work."
        )
      );
      return;
    }

    list.forEach((item, index) => {
      const row = el("div", "list-row");

      const label = document.createElement("input");
      label.type = "text";
      label.dataset.bind = "skills." + type + "." + index + ".label";
      label.value = item.label;
      label.placeholder = type === "disciplines" ? "Discipline name" : "Software name";
      label.setAttribute("aria-label", "Name");

      const note = document.createElement("input");
      note.type = "text";
      note.dataset.bind = "skills." + type + "." + index + ".note";
      note.value = item.note;
      note.placeholder = "Note (optional)";
      note.setAttribute("aria-label", "Note");

      row.append(label, note, rowActions(type, index, type === "disciplines" ? "discipline" : "software"));
      container.append(row);
    });
  }

  function renderSkills() {
    renderSkillList("disciplines-editor", draft.skills.disciplines, "disciplines");
    renderSkillList("tools-editor", draft.skills.tools, "tools");
  }

  /* ---------- contact links ---------- */

  function renderLinks() {
    const container = $("#contact-links-editor");
    if (!container) return;
    container.textContent = "";

    if (!draft.contact.links.length) {
      container.append(emptyNote("No links yet. Add an account only when you want it public."));
      return;
    }

    draft.contact.links.forEach((link, index) => {
      const row = el("div", "list-row list-row--links");

      const label = document.createElement("input");
      label.type = "text";
      label.dataset.bind = "contact.links." + index + ".label";
      label.value = link.label;
      label.placeholder = "Label (e.g. Instagram)";
      label.setAttribute("aria-label", "Link label");

      const url = document.createElement("input");
      url.type = "url";
      url.dataset.bind = "contact.links." + index + ".url";
      url.value = link.url;
      url.placeholder = "https://…";
      url.setAttribute("aria-label", "Link URL");

      row.append(label, url, rowActions("links", index, "link"));
      container.append(row);
    });
  }

  /* ---------- checklist ---------- */

  function renderChecklist() {
    const container = $("#checklist");
    if (!container) return;
    container.textContent = "";

    const projectDescribed = draft.projects.filter((item) => item.description).length;
    const artworkDescribed = draft.artworks.filter((item) => item.description).length;
    const projectYears = draft.projects.filter((item) => item.year).length;
    const artworkYears = draft.artworks.filter((item) => item.year).length;

    const checks = [
      {
        label: "Profile biography",
        done: Boolean(draft.profile.bio),
        state: draft.profile.bio ? "Done" : "To fill",
        tab: "profile"
      },
      {
        label: "Contact email",
        done: Boolean(draft.contact.email),
        state: draft.contact.email ? "Done" : "To fill",
        tab: "contact"
      },
      {
        label: "Social or contact link",
        done: draft.contact.links.some((item) => item.label && item.url),
        state: draft.contact.links.some((item) => item.label && item.url) ? "Done" : "Optional",
        tab: "contact"
      },
      {
        label: "Project descriptions",
        done: draft.projects.length > 0 && projectDescribed === draft.projects.length,
        state: projectDescribed + " / " + draft.projects.length,
        tab: "projects"
      },
      {
        label: "Artwork descriptions",
        done: draft.artworks.length > 0 && artworkDescribed === draft.artworks.length,
        state: artworkDescribed + " / " + draft.artworks.length,
        tab: "artworks"
      },
      {
        label: "Years",
        done:
          (draft.projects.length === 0 || projectYears === draft.projects.length) &&
          (draft.artworks.length === 0 || artworkYears === draft.artworks.length),
        state: projectYears + artworkYears + " / " + (draft.projects.length + draft.artworks.length),
        tab: "projects"
      }
    ];

    checks.forEach((check) => {
      const row = el("li", "check-item" + (check.done ? " is-done" : ""));
      row.append(el("span", "check-label", check.label));

      const right = el("div", "check-right");
      right.append(el("span", "check-state", check.state));

      const edit = el("button", "check-edit", "Edit");
      edit.type = "button";
      edit.dataset.tabLink = check.tab;
      right.append(edit);
      row.append(right);
      container.append(row);
    });

    const doneCount = checks.filter((check) => check.done).length;
    const summary = $("#checklist-summary");
    if (summary) {
      summary.textContent = doneCount + " of " + checks.length + " complete";
    }
  }

  /* ---------- publish summary ---------- */

  function storageAvailable() {
    try {
      const key = "__rq_studio_test__";
      window.localStorage.setItem(key, "1");
      window.localStorage.removeItem(key);
      return true;
    } catch (error) {
      return false;
    }
  }

  function renderPublishSummary() {
    const container = $("#publish-summary");
    if (!container) return;
    container.textContent = "";

    const serialized = JSON.stringify(draft);
    const bytes = new Blob([serialized]).size;
    const kb = bytes / 1024;
    const sizeLabel = kb >= 1024 ? (kb / 1024).toFixed(2) + " MB" : Math.round(kb) + " KB";
    const embedded =
      draft.projects.filter((item) => str(item.image).startsWith("data:")).length +
      draft.artworks.filter((item) => str(item.image).startsWith("data:")).length +
      (str(draft.profile.photo).startsWith("data:") ? 1 : 0);

    const head = el("div", "card-head");
    head.append(el("h2", null, "Draft summary"));
    head.append(el("span", "card-meta", "Updated " + (draft.meta.updated || today())));
    container.append(head);

    const grid = el("div", "summary-grid");
    [
      ["Projects", String(draft.projects.length)],
      ["Artworks", String(draft.artworks.length)],
      ["Embedded images", String(embedded)],
      ["Content size", sizeLabel]
    ].forEach((pair) => {
      const stat = el("div", "summary-stat");
      stat.append(el("span", null, pair[0]), el("strong", null, pair[1]));
      grid.append(stat);
    });
    container.append(grid);

    const note = el(
      "p",
      "summary-note" + (kb > 3800 ? " is-warning" : ""),
      kb > 3800
        ? "This draft is close to the browser storage limit (about 5 MB). Remove or compress embedded images, or use image paths under assets/img."
        : "Browser storage is limited to roughly 5 MB. Embedded uploads count toward that limit."
    );
    container.append(note);

    if (!storageAvailable()) {
      container.append(
        el(
          "p",
          "summary-note is-warning",
          "This browser is blocking local storage. Saving will not work until storage is enabled."
        )
      );
    }
  }

  /* ---------- render all ---------- */

  function renderAll() {
    hydrateProfile();
    renderProfileImage();
    renderProjects();
    renderArtworks();
    renderSkills();
    renderLinks();
    renderChecklist();
    renderPublishSummary();
  }

  /* ---------- save / export / import ---------- */

  function saveDraft() {
    try {
      draft.meta.updated = today();
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(draft));
      markSaved();
      renderPublishSummary();
      toast("Saved in this browser. Export content.js to publish.");
    } catch (error) {
      console.error(error);
      toast(
        "Could not save — browser storage may be full. Remove an embedded image or use an image path.",
        true
      );
    }
  }

  function serializedContent() {
    const output = clone(draft);
    output.meta = Object.assign({}, output.meta, { updated: today() });
    return (
      "/* ============================================================\n" +
      "   PORTFOLIO CONTENT\n" +
      "   Exported from Studio on " +
      today() +
      ".\n" +
      "   Replace data/content.js with this file to publish.\n" +
      "   ============================================================ */\n\n" +
      "window.PORTFOLIO_CONTENT = " +
      JSON.stringify(output, null, 2) +
      ";\n"
    );
  }

  function downloadText(filename, text, type) {
    const blob = new Blob([text], { type: type || "text/plain" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1200);
  }

  async function saveContentFile() {
    const text = serializedContent();
    if ("showSaveFilePicker" in window) {
      try {
        const handle = await window.showSaveFilePicker({
          suggestedName: "content.js",
          types: [
            {
              description: "JavaScript content file",
              accept: { "text/javascript": [".js"] }
            }
          ]
        });
        const writable = await handle.createWritable();
        await writable.write(text);
        await writable.close();
        toast("content.js saved. Replace data/content.js and commit the change.");
        return;
      } catch (error) {
        if (error && error.name === "AbortError") return;
        console.warn("Direct save unavailable; falling back to a download.", error);
      }
    }
    downloadText("content.js", text, "text/javascript");
    toast("Downloaded content.js. Replace data/content.js and commit the change.");
  }

  async function importFile(file) {
    try {
      let text = await file.text();
      text = text.replace(/^\uFEFF/, "").trim();
      const marker = text.indexOf("window.PORTFOLIO_CONTENT");
      if (marker !== -1) {
        const equals = text.indexOf("=", marker);
        if (equals === -1) throw new Error("No assignment found.");
        text = text.slice(equals + 1);
      }
      text = text.trim().replace(/;\s*$/, "");
      const parsed = JSON.parse(text);
      if (!parsed || typeof parsed !== "object") throw new Error("Invalid content.");
      draft = normalize(parsed);
      dirty = true;
      renderAll();
      setStatus("Imported — unsaved", "is-dirty");
      switchTab("profile");
      toast("Backup imported. Save to keep it in this browser.");
    } catch (error) {
      console.error(error);
      toast("That file could not be read as portfolio content.", true);
    }
  }

  /* ---------- image upload ---------- */

  function compressImage(file, maxEdge) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("The file could not be read."));
      reader.onload = () => {
        const image = new Image();
        image.onerror = () => reject(new Error("The image could not be decoded."));
        image.onload = () => {
          const scale = Math.min(1, maxEdge / Math.max(image.naturalWidth, image.naturalHeight));
          const width = Math.max(1, Math.round(image.naturalWidth * scale));
          const height = Math.max(1, Math.round(image.naturalHeight * scale));
          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;
          const context = canvas.getContext("2d");
          context.imageSmoothingEnabled = true;
          context.imageSmoothingQuality = "high";
          context.drawImage(image, 0, 0, width, height);
          let dataUrl = canvas.toDataURL("image/webp", 0.82);
          if (!dataUrl.startsWith("data:image/webp")) {
            dataUrl = canvas.toDataURL("image/jpeg", 0.86);
          }
          resolve({ dataUrl: dataUrl, width: width, height: height });
        };
        image.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  async function handleUpload(fileInput) {
    const path = fileInput.dataset.upload;
    const file = fileInput.files && fileInput.files[0];
    if (!path || !file) return;

    if (!file.type.startsWith("image/")) {
      toast("Choose an image file (JPEG, PNG, WebP, or similar).", true);
      fileInput.value = "";
      return;
    }

    if (file.size > 15 * 1024 * 1024) {
      toast("That image is over 15 MB. Use a smaller file or enter an image path.", true);
      fileInput.value = "";
      return;
    }

    try {
      toast("Optimising image…");
      const maxEdge = path.startsWith("profile.") ? 1400 : 1600;
      const result = await compressImage(file, maxEdge);
      setPath(draft, path, result.dataUrl);

      if (path.startsWith("projects.")) {
        setPath(draft, path.replace(/\.image$/, ".width"), result.width);
        setPath(draft, path.replace(/\.image$/, ".height"), result.height);
      }
      if (path.startsWith("artworks.")) {
        setPath(draft, path.replace(/\.image$/, ".width"), result.width);
        setPath(draft, path.replace(/\.image$/, ".height"), result.height);
      }

      markDirty();
      const wrap = fileInput.closest(".image-field");
      syncImageField(wrap, result.dataUrl);
      toast("Image added. Save to keep it, then export content.js to publish.");
    } catch (error) {
      console.error(error);
      toast("That image could not be processed. Try a different file.", true);
    }

    fileInput.value = "";
  }

  /* ---------- item actions ---------- */

  function blankProject() {
    return {
      id: uid("project"),
      title: "",
      category: "",
      tools: "",
      year: "",
      description: "",
      image: "",
      width: 0,
      height: 0,
      alt: "",
      aspect: "landscape",
      link: ""
    };
  }

  function blankArtwork() {
    return {
      id: uid("artwork"),
      title: "",
      category: "",
      medium: "",
      year: "",
      description: "",
      image: "",
      width: 0,
      height: 0,
      alt: ""
    };
  }

  function openLastItem(containerId) {
    const container = document.getElementById(containerId);
    if (!container) return;
    const cards = $$(".item-card", container);
    const last = cards[cards.length - 1];
    if (!last) return;
    last.open = true;
    last.scrollIntoView({ behavior: "smooth", block: "center" });
    const input = last.querySelector("input[data-bind]");
    if (input) input.focus({ preventScroll: true });
  }

  function moveItem(list, from, to) {
    if (to < 0 || to >= list.length || from === to) return false;
    const item = list.splice(from, 1)[0];
    list.splice(to, 0, item);
    return true;
  }

  function addItem(type) {
    if (type === "projects") {
      draft.projects.push(blankProject());
      renderProjects();
      renderChecklist();
      renderPublishSummary();
      markDirty();
      openLastItem("projects-list");
      return;
    }
    if (type === "artworks") {
      draft.artworks.push(blankArtwork());
      renderArtworks();
      renderChecklist();
      renderPublishSummary();
      markDirty();
      openLastItem("artworks-list");
      return;
    }
    if (type === "disciplines" || type === "tools") {
      draft.skills[type].push({ id: uid("skill"), label: "", note: "" });
      renderSkills();
      renderChecklist();
      renderPublishSummary();
      markDirty();
      const container = document.getElementById(
        type === "disciplines" ? "disciplines-editor" : "tools-editor"
      );
      const inputs = $$("input", container);
      if (inputs.length) inputs[inputs.length - 2].focus();
      return;
    }
    if (type === "links") {
      draft.contact.links.push({ id: uid("link"), label: "", url: "" });
      renderLinks();
      renderChecklist();
      renderPublishSummary();
      markDirty();
      const container = document.getElementById("contact-links-editor");
      const inputs = $$("input", container);
      if (inputs.length) inputs[inputs.length - 2].focus();
    }
  }

  /* ---------- tabs ---------- */

  function switchTab(name, updateHash) {
    const tab = TABS.includes(name) ? name : "profile";
    $$(".studio-tab").forEach((button) => {
      button.classList.toggle("is-active", button.dataset.tab === tab);
    });
    $$(".panel").forEach((panel) => {
      panel.classList.toggle("is-active", panel.dataset.panel === tab);
    });
    if (updateHash !== false) {
      window.history.replaceState(null, "", "#" + tab);
    }
    if (window.scrollY > 120) {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  /* ---------- events ---------- */

  document.addEventListener("click", (event) => {
    const tabButton = event.target.closest("[data-tab]");
    if (tabButton) {
      switchTab(tabButton.dataset.tab);
      return;
    }

    const tabLink = event.target.closest("[data-tab-link]");
    if (tabLink) {
      switchTab(tabLink.dataset.tabLink);
      return;
    }

    const addButton = event.target.closest("[data-add]");
    if (addButton) {
      addItem(addButton.dataset.add);
      return;
    }

    const actionButton = event.target.closest("[data-action]");
    if (!actionButton) return;

    event.preventDefault();
    event.stopPropagation();

    const action = actionButton.dataset.action;
    const type = actionButton.dataset.type;
    const index = Number(actionButton.dataset.index);

    if (action === "clear-image") {
      const path = actionButton.dataset.path;
      if (!path) return;
      setPath(draft, path, "");
      if (path.startsWith("projects.")) {
        setPath(draft, path.replace(/\.image$/, ".width"), 0);
        setPath(draft, path.replace(/\.image$/, ".height"), 0);
      }
      if (path.startsWith("artworks.")) {
        setPath(draft, path.replace(/\.image$/, ".width"), 0);
        setPath(draft, path.replace(/\.image$/, ".height"), 0);
      }
      markDirty();
      syncImageField(actionButton.closest(".image-field"), "");
      return;
    }

    if (!type || !Number.isInteger(index)) return;

    const lists = {
      projects: draft.projects,
      artworks: draft.artworks,
      disciplines: draft.skills.disciplines,
      tools: draft.skills.tools,
      links: draft.contact.links
    };
    const list = lists[type];
    if (!list) return;

    if (action === "move-up" || action === "move-down") {
      const target = action === "move-up" ? index - 1 : index + 1;
      if (!moveItem(list, index, target)) return;
      if (type === "projects") {
        renderProjects();
        const cards = $$(".item-card", $("#projects-list"));
        if (cards[target]) cards[target].open = true;
      } else if (type === "artworks") {
        renderArtworks();
        const cards = $$(".item-card", $("#artworks-list"));
        if (cards[target]) cards[target].open = true;
      } else if (type === "disciplines" || type === "tools") {
        renderSkills();
      } else {
        renderLinks();
      }
      markDirty();
      return;
    }

    if (action === "delete") {
      if (type === "projects" || type === "artworks") {
        const label = type === "projects" ? "project" : "artwork";
        if (!window.confirm("Delete this " + label + " from the draft?")) return;
      }
      list.splice(index, 1);
      if (type === "projects") renderProjects();
      else if (type === "artworks") renderArtworks();
      else if (type === "disciplines" || type === "tools") renderSkills();
      else renderLinks();
      renderChecklist();
      renderPublishSummary();
      markDirty();
      toast("Removed from the draft. Save to keep the change.");
    }
  });

  document.addEventListener("input", (event) => {
    const target = event.target;
    if (!target.matches("[data-bind]")) return;

    setPath(draft, target.dataset.bind, target.value);

    if (target.dataset.imagePath) {
      updateImagePreview(target.closest(".image-field"), target.value.trim());
    }

    if (target.dataset.bind.endsWith(".title")) {
      const card = target.closest(".item-card");
      const title = card && $(".item-title", card);
      if (title) title.textContent = target.value || "Untitled";
    }

    markDirty();
  });

  document.addEventListener("change", (event) => {
    const target = event.target;

    if (target.matches("[data-upload]")) {
      handleUpload(target);
      return;
    }

    if (target.matches("select[data-bind]")) {
      setPath(draft, target.dataset.bind, target.value);
      markDirty();
    }
  });

  const saveButton = $("#save-btn");
  if (saveButton) saveButton.addEventListener("click", saveDraft);

  const exportJs = $("#export-js");
  if (exportJs) {
    exportJs.addEventListener("click", () => {
      downloadText("content.js", serializedContent(), "text/javascript");
      toast("Downloaded content.js. Replace data/content.js and commit the change.");
    });
  }

  const saveFile = $("#save-file");
  if (saveFile) saveFile.addEventListener("click", saveContentFile);

  const exportJson = $("#export-json");
  if (exportJson) {
    exportJson.addEventListener("click", () => {
      downloadText(
        "portfolio-content-backup.json",
        JSON.stringify(draft, null, 2),
        "application/json"
      );
      toast("Downloaded a JSON backup of this draft.");
    });
  }

  const importButton = $("#import-json");
  const importInput = $("#import-file");
  if (importButton && importInput) {
    importButton.addEventListener("click", () => importInput.click());
    importInput.addEventListener("change", () => {
      const file = importInput.files && importInput.files[0];
      if (file) importFile(file);
      importInput.value = "";
    });
  }

  const resetButton = $("#reset-published");
  if (resetButton) {
    resetButton.addEventListener("click", () => {
      if (
        !window.confirm(
          "Load the published content.js into the editor? Unsaved local edits will be replaced."
        )
      ) {
        return;
      }
      draft = normalize(PUBLISHED);
      dirty = true;
      renderAll();
      setStatus("Published content loaded — unsaved", "is-dirty");
      toast("Published content loaded into the editor.");
    });
  }

  const clearButton = $("#clear-draft");
  if (clearButton) {
    clearButton.addEventListener("click", () => {
      if (
        !window.confirm(
          "Delete the draft stored in this browser and return to the published content?"
        )
      ) {
        return;
      }
      try {
        window.localStorage.removeItem(STORAGE_KEY);
      } catch (error) {
        console.warn(error);
      }
      draft = normalize(PUBLISHED);
      dirty = false;
      renderAll();
      setStatus("Published content", "");
      toast("Local draft cleared.");
    });
  }

  const embedded = window.self !== window.top;
  const closeStudioButton = $("#studio-close");
  if (closeStudioButton) {
    closeStudioButton.addEventListener("click", (event) => {
      if (!embedded) return;
      event.preventDefault();
      window.parent.postMessage({ type: "studio-close" }, "*");
    });
  }

  if (embedded) {
    document.querySelectorAll('a[href="index.html"]').forEach((link) => {
      if (link === closeStudioButton || link.target === "_blank") return;
      link.addEventListener("click", (event) => {
        event.preventDefault();
        window.parent.postMessage({ type: "studio-close" }, "*");
      });
    });
  }

  window.addEventListener("keydown", (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
      event.preventDefault();
      saveDraft();
    }

    if (
      event.key === "Escape" &&
      window.self !== window.top &&
      !document.querySelector("dialog[open]")
    ) {
      window.parent.postMessage({ type: "studio-close" }, "*");
    }
  });

  window.addEventListener("beforeunload", (event) => {
    if (!dirty) return;
    event.preventDefault();
    event.returnValue = "";
  });

  window.addEventListener("hashchange", () => {
    const name = window.location.hash.replace("#", "");
    if (TABS.includes(name)) switchTab(name, false);
  });

  /* ---------- boot ---------- */

  renderAll();

  if (source === "draft") {
    setStatus("Local draft loaded", "is-saved");
  } else {
    setStatus("Published content", "");
  }

  const initialTab = window.location.hash.replace("#", "");
  if (TABS.includes(initialTab)) switchTab(initialTab, false);
})();
