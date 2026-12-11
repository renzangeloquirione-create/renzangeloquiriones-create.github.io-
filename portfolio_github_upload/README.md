# Renz Angelo T. Quiriones — Portfolio

A static, dependency-free portfolio for Renz Angelo T. Quiriones (BSEMC, 2nd Year,
State University of Northern Negros), plus a local content editor called **Studio**.

The site is built with plain HTML, CSS, and JavaScript. There is no build step, no npm
install, and no server-side code. It can be hosted on GitHub Pages as-is.

---

## 1. Quick start

From this folder:

```powershell
python -m http.server 4173
```

Then open:

- `http://127.0.0.1:4173/` — the public site
- `http://127.0.0.1:4173/?preview=1` — the site using the draft saved in Studio
- `http://127.0.0.1:4173/studio.html` — the standalone editor

Opening `index.html` directly from disk also works in modern browsers, but a local
server is recommended so relative paths and browser storage behave consistently.

### Opening Studio from the site

Studio is intentionally kept out of the primary navigation. On the public site it opens
as a full-screen overlay that keeps the site's background, type, and lighting. Any one of
these opens it:

- the small **Studio** link in the footer,
- `/?studio=1` or `/#studio` in the address bar,
- `Alt + Shift + S` on the keyboard.

The overlay loads `studio.html?embed=1` in a same-origin frame. Its **Close** button and
`Escape` close the overlay and return to the page without leaving it. `studio.html` also
works on its own as a fallback editor.

---

## 2. What is in the site

- **Home** — oversized name, short factual introduction, selected-work image, quick facts.
- **About** — profile portrait, introduction, working disciplines.
- **Selected Works** — four projects, each with a full-size viewer.
- **Artwork Gallery** — three drawings, presented at full scale with a lightbox.
- **Skills & Tools** — the disciplines and software evidenced by the work. No ratings.
- **Contact** — email/social area with an honest empty state until details are added.
- **Studio** — edit content, upload images, save a browser draft, preview it, and export
  a new `data/content.js` for publishing.

Navigation, the mobile menu, the lightbox, and Studio are keyboard accessible. The site
respects `prefers-reduced-motion`.

---

## 3. File structure

```text
quiriones_portfolio/
├─ index.html                 Public site
├─ studio.html                Local content editor (noindex)
├─ README.md
├─ data/
│  └─ content.js              Published content — the source of truth
├─ css/
│  ├─ base.css                Tokens, reset, shared primitives
│  ├─ styles.css              Public site layout and components
│  └─ studio.css              Editor layout and components
├─ js/
│  ├─ main.js                 Public rendering, nav, lightbox, preview mode
│  └─ studio.js               Editor state, uploads, save/export/import
└─ assets/
   ├─ favicon.svg
   ├─ img/                    Optimised images used by the site
   ├─ drawing/                Original drawings (untouched)
   ├─ profile/                Original profile photo (untouched)
   └─ project/                Original project captures (untouched)
```

The original files remain unchanged in `assets/drawing`, `assets/profile`, and
`assets/project`. The site reads only from `assets/` (mainly `assets/img/`). The
originals are kept for preservation and are not referenced by the site; you can exclude
those three folders from a deployment if you want a smaller published payload.

---

## 4. Asset mapping

| Original asset | Optimised copy | Used as |
| --- | --- | --- |
| `assets/profile/profile.jpe` | `assets/img/profile-renz-quiriones.webp` | About portrait |
| `assets/drawing/84860619-44eb-49bd-80d2-42d75dc03e43.jpe` | `assets/img/artwork-family-portrait.webp` | Artwork 01 |
| `assets/drawing/ddd0806c-64b8-4dd6-850a-f6ee58394375.jpe` | `assets/img/artwork-self-portrait.webp` | Artwork 02 and hero visual |
| `assets/drawing/drawing i.jpe` | `assets/img/artwork-split-portrait.webp` | Artwork 03 |
| `assets/project/31249d9d-8b88-497d-97d0-3e499f948ef6.jpe` | `assets/img/project-rise-esports-jersey.webp` | Project 01 |
| `assets/project/3d9d719e-ae15-40aa-a373-3e7fec48a8ea.jpe` | `assets/img/project-discover-quest-figma.webp` | Project 02 |
| `assets/project/c4e06ec2-1f88-4e5b-b703-df90b3a26ae6.jpe` | `assets/img/project-love-you-forever.webp` | Project 03 |
| `assets/project/edca4ad2-b702-4665-93eb-281f9d130522.jpe` | `assets/img/project-platformer-pygame.webp` | Project 04 |
| — | `assets/img/og-cover.jpg` | Social sharing image |
| — | `assets/img/apple-touch-icon.png` | Home-screen icon |

The jersey mockup is cut at the artboard bottom in the source image; the crop preserves
that. No content was added to the images.

---

## 5. Studio workflow

Studio is a **local** editor. It does not log in, does not write to GitHub, and does not
change the live site by itself.

1. Open Studio from the footer link, `/?studio=1`, or `Alt + Shift + S`; use
   `studio.html` directly if you prefer a separate page.
2. Edit the profile, projects, artworks, toolkit, and contact fields.
3. **Save changes** (or `Ctrl/Cmd + S`). This saves a draft to this browser's
   `localStorage` under `rq-portfolio-content-v1`.
4. Open **Preview draft** to check `index.html?preview=1`. Visitors without the preview
   parameter never see the draft; they always get `data/content.js`.
5. On the **Publish** tab, choose **Download content.js** (or **Save content.js to file…**
   in browsers that support the File System Access API).
6. Replace `data/content.js` with the downloaded file.
7. Commit and push. GitHub Pages will serve the updated file.

Other Publish actions:

- **Download JSON backup** — a plain JSON copy of the draft.
- **Import backup** — accepts a JSON backup or an exported `content.js`.
- **Load published content** — replaces the editor state with the current
  `data/content.js`.
- **Clear local draft** — removes the browser draft and returns to published content.

### Images in Studio

- **Upload image** resizes to 1400 px (profile) or 1600 px (projects/artworks) on the
  long edge, converts to WebP where supported, and embeds the result in the draft as a
  data URL.
- Embedded images count toward the browser's ~5 MB storage limit. The Publish tab shows
  the current draft size and warns as it approaches the limit.
- For a large archive, copy the image into `assets/img/` yourself and enter its path
  (for example `assets/img/my-work.webp`) in the image field instead of uploading it.
- The editor cannot write files into `assets/img/` on its own. That is a browser
  limitation, not a missing feature.

### Static hosting, honestly

GitHub Pages is static hosting. It serves files; it does not run a database or an
application server.

- Studio's draft lives only in the browser where it was saved.
- A different browser or device will not see that draft.
- Saving in Studio does **not** publish anything.
- Publishing means replacing `data/content.js` and committing it.
- Studio is marked `noindex, nofollow`, but if you deploy `studio.html`, anyone who knows
  the URL can open it. They can only edit their own browser's draft, not your live site.
  If you do not want the editor visible, remove `studio.html`, `css/studio.css`, and
  `js/studio.js` from the deployed folder and remove the Studio links in `index.html`.
- Never put passwords, API keys, or private data in `content.js` — it is public.

---

## 6. Deploying to GitHub Pages

1. Create a repository and push this folder's contents to the branch you want to publish
   (often `main`).
2. In the repository, open **Settings → Pages**.
3. Set **Source** to **Deploy from a branch**, choose the branch and the folder
   (`/ (root)` if these files are at the repository root).
4. Save. GitHub Pages will publish the site at the address it shows.

All paths are relative, so the site works both at a user site
(`username.github.io`) and at a project site (`username.github.io/repository/`).

After changing content in Studio, repeat the export → replace `data/content.js` →
commit → push cycle. No rebuild is required.

### Social sharing image

`index.html` references `assets/img/og-cover.jpg` with a relative path. Some social
platforms prefer an absolute URL. Once the final domain is known, change the `og:image`
value to the full URL (for example
`https://username.github.io/repository/assets/img/og-cover.jpg`).

---

## 7. Content still to fill

These fields were deliberately left blank rather than invented. Add them in Studio or
directly in `data/content.js`.

| Field | Current state | Where |
| --- | --- | --- |
| Profile biography | Empty; hidden on the public site | Studio → Profile |
| Project descriptions | Empty (4 projects); hidden publicly | Studio → Projects |
| Project years | Empty (4 projects) | Studio → Projects |
| Artwork descriptions | Empty (3 artworks); hidden publicly | Studio → Artworks |
| Artwork years | Empty (3 artworks) | Studio → Artworks |
| Contact email | Empty; public empty state | Studio → Contact |
| Contact note | Empty | Studio → Contact |
| Social/contact links | Empty list; hidden publicly | Studio → Contact |

Titles, categories, tools, mediums, alt text, course, year, school, location, and the
short introduction are populated from the supplied material. Project and artwork years
are intentionally blank because the source images did not state them.

---

## 8. Editing without Studio

`data/content.js` is a single global assignment:

```js
window.PORTFOLIO_CONTENT = {
  meta: { version: 1, updated: "YYYY-MM-DD" },
  profile: { /* … */ },
  projects: [ /* … */ ],
  artworks: [ /* … */ ],
  skills: { disciplines: [], tools: [] },
  contact: { email: "", note: "", links: [] }
};
```

Keep the same field names. Project objects use `tools`, `aspect`, and an optional `link`.
Artwork objects use `medium`. Both use `image`, `width`, `height`, and `alt`.

If you edit by hand, update `meta.updated` as well. Studio normalises older or partial
content, but hand-edited files should still match this shape.

---

## 9. Notes

- **Fonts:** Sora, Manrope, and Instrument Serif are loaded from Google Fonts.
  Offline, the system font fallbacks are used.
- **Images:** All site images are WebP (the social cover is JPEG). Width and height are
  set in the markup to reduce layout shift.
- **Accessibility:** Skip link, visible focus styles, labelled dialogs, alt text on
  content images, keyboard-operable lightbox (arrow keys and Escape), and a
  reduced-motion path.
- **Browser support:** Current Chrome, Edge, Firefox, and Safari. Studio's direct
  “Save content.js to file…” uses the File System Access API where available and falls
  back to a normal download elsewhere.
- **Privacy:** No analytics, trackers, cookies, or third-party scripts beyond the font
  stylesheet.

---

## 10. Troubleshooting

**Studio says “Could not save — browser storage may be full.”**
Remove an embedded upload or use an image path under `assets/img/`. Browser storage is
limited to roughly 5 MB.

**My changes are not on the live site.**
Saving in Studio only writes a local draft. Export `content.js`, replace
`data/content.js`, then commit and push.

**Preview shows my draft but the normal site does not.**
That is intended. `?preview=1` reads the local draft; the normal site reads
`data/content.js`.

**I cleared my browser data and lost the draft.**
Browser storage is not a backup. Use **Download JSON backup** for anything you want to
keep.

**The Studio link is visible on the deployed site.**
Studio is only reachable from the small footer link, `?studio=1`/`#studio`, or
`Alt + Shift + S`; it is not in the main navigation. Remove that footer link and the
three Studio files from the deployed copy if you want the editor to remain local-only.
