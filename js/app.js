/* ==========================================================================
   App — renders the pages described in content.js.
   You shouldn't need to edit this file to add projects or change text.
   Routes use the hash (#/portugtal) so the site works on any static host
   and straight from your computer, with no build step.
   ========================================================================== */
(() => {
  const S = window.SITE;
  const app = document.getElementById("app");
  const $ = (sel, root = document) => root.querySelector(sel);
  const esc = (s = "") => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const href = (to) => "#/" + to;

  /* ---------- Route lookup ---------- */
  function resolve(route) {
    // The home shows every project; "video" and "work" are the same page, filtered.
    if (route === "index" || route === "") return { kind: "home", id: "index", filter: null };
    if (S.galleries[route]) return { kind: "home", id: route, filter: route };
    if (S.projects[route]) return { kind: "project", id: route, data: S.projects[route] };
    if (S.pages[route]) return { kind: "page", id: route, data: S.pages[route] };
    return null;
  }
  const currentRoute = () => decodeURIComponent(location.hash.replace(/^#\/?/, "")) || S.home;

  /* ---------- Pictures (with automatic placeholder) ---------- */
  function picture(src, { alt = "", cls = "fill", label = "" } = {}) {
    if (!src) return placeholder(label);
    return `<img class="${cls}" src="${esc(src)}" alt="${esc(alt)}" loading="lazy" decoding="async" data-label="${esc(label)}">`;
  }
  function placeholder(label = "") {
    return `<div class="fill ph" role="img" aria-label="${esc(label || "Image placeholder")}">${label ? `<span class="ph-label">${esc(label)}</span>` : ""}</div>`;
  }
  // Any image that fails to load becomes a grey box with a cross.
  document.addEventListener("error", (e) => {
    const img = e.target;
    if (!(img instanceof HTMLImageElement) || img.dataset.failed) return;
    img.dataset.failed = "1";
    const box = document.createElement("div");
    box.className = (img.className || "fill") + " ph";
    box.setAttribute("role", "img");
    box.setAttribute("aria-label", img.alt || "Image unavailable");
    if (img.classList.contains("lb-img")) box.style.setProperty("--ratio", img.dataset.ratio || "3 / 2");
    img.replaceWith(box);
  }, true);

  /* ---------- Header / nav ---------- */
  function renderChrome(activeNav) {
    const links = S.nav.map(n => {
      const on = n.to === activeNav;
      // Clicking an active filter (Videographer / Photographer) clears it.
      const onHome = (resolve(currentRoute()) || {}).kind === "home";
      const to = on && onHome && S.galleries[n.to] ? "index" : n.to;
      return `<a href="${href(to)}" class="${on ? "active" : ""}"${on ? ' aria-current="page"' : ""}>${esc(n.label)}</a>`;
    }).join("");
    $("#site-nav").innerHTML = links;
    $("#mobile-links").innerHTML = links;
    const logo = $("#logo");
    logo.textContent = S.logo;
    logo.href = href(S.logoLinksTo);
    $("#footer-text").textContent = S.footer;
    const fn = $(".footer-name"); if (fn) fn.textContent = S.logo;
  }

  /* ---------- Project metadata (shown in the brutalist index) ---------- */
  function meta(p) {
    const photos = (p.modules || []).filter(m => m.type === "grid").reduce((n, m) => n + m.images.length, 0);
    const films = JSON.stringify(p.modules || []).split('"type":"video"').length - 1;
    const kind = p.gallery === "video" ? "Film" : "Photo";
    const count = photos ? photos + " photos" : films ? films + (films > 1 ? " films" : " film") : "";
    return { kind, count, year: p.year || "" };
  }

  /* ---------- Gallery: a type list (huge stacked titles, cover shown on hover) ---------- */
  function workList(ids, cls) {
    return `<ol class="${cls}">` + ids.map(id => {
      const p = S.projects[id], m = meta(p);
      return `<li><a class="work-row" href="${href(id)}">
          <span class="work-title">${esc(p.title)}</span>${p.year ? `<sup class="work-year">${esc(p.year)}</sup>` : ""}
          <span class="work-thumb" aria-hidden="true">${picture(p.cover, { label: p.title })}</span>
          <span class="visually-hidden">${esc(m.count)}</span>
        </a></li>`;
    }).join("") + `</ol>`;
  }
  function galleryView(g) {
    const ids = g.projects.filter(id => S.projects[id]);
    const years = [...new Set(ids.map(id => S.projects[id].year).filter(Boolean))].sort();
    return `
      <header class="index-head grid-12">
        <h1 class="label-strong">${esc(g.title)}</h1>
        <p class="label">${ids.length} projects</p>
        <p class="label">${esc(years.join("–"))}</p>
      </header>
      ${workList(ids, "work-list")}`;
  }

  /* ---------- Modules ---------- */
  let lightboxSet = [];   // images on the current page, for the lightbox

  function moduleHTML(m) {
    switch (m.type) {
      case "text": {
        const paras = String(m.text || "").split(/\n\s*\n/).map(t => `<p>${esc(t.trim())}</p>`).join("");
        const size = m.size || 20;
        const lh = m.lineHeight || Math.round(size * 1.34);
        // Brutalist version: sizes in content.js are ignored; large copy becomes a lead paragraph.
        void lh;
        const cls = ["module", "module-text", size >= 25 ? "lead" : "", m.narrow ? "narrow" : ""].join(" ");
        return `<div class="${cls}">${paras}</div>`;
      }
      case "video": {
        const [w, h] = String(m.ratio || "16/9").split("/").map(Number);
        const inner = m.embed
          ? `<iframe src="${esc(m.embed)}" title="${esc(m.label || "Video")}" loading="lazy" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe>`
          : placeholder(m.label || "Video");
        return `<div class="module module-video"><div class="video-frame" style="aspect-ratio:${w} / ${h}">${inner}</div></div>`;
      }
      case "image": {
        const i = lightboxSet.push(m) - 1;
        const ratio = m.w && m.h ? `aspect-ratio:${m.w} / ${m.h}` : "aspect-ratio:4 / 5";
        return `<div class="module module-image"><button type="button" data-lightbox="${i}" aria-label="Open image">
          <div class="frame" style="${ratio}">${picture(m.src, { alt: m.alt, label: m.alt })}</div></button></div>`;
      }
      case "grid": {
        const base = 260; // row height the grid aims for before stretching to fill
        const items = m.images.map(img => {
          const i = lightboxSet.push(img) - 1;
          const r = (img.w || 3) / (img.h || 2);
          return `<button type="button" class="grid-item" data-lightbox="${i}" aria-label="Open photo ${i + 1}"
                    style="width:${(r * base).toFixed(2)}px;flex-grow:${(r * base).toFixed(2)}">
                    <span class="filler" style="padding-bottom:${(100 / r).toFixed(4)}%"></span>
                    ${picture(img.src, { alt: img.alt || "" })}
                  </button>`;
        }).join("");
        return `<div class="module module-grid"><div class="grid">${items}</div></div>`;
      }
      case "row": {
        const [a, b] = String(m.split || "50/50").split("/").map(Number);
        const kids = m.items.map((it, k) =>
          `<div style="flex-grow:${k === 0 ? a : b}">${moduleHTML(it)}</div>`).join("");
        return `<div class="module module-row">${kids}</div>`;
      }
      case "form":
        return formHTML();
      default:
        return "";
    }
  }

  /* ---------- Project / page ---------- */
  function projectView(id, p, isProject) {
    lightboxSet = [];
    const modules = (p.modules || []).map(moduleHTML).join("");
    const hasGrid = (p.modules || []).some(m => m.type === "grid");
    const m = isProject ? meta(p) : null;
    const rows = m ? [["Type", m.kind], ["Year", m.year], ["Contents", m.count]].filter(r => r[1]) : [];
    const header = `
      <header class="page-header grid-12">
        <h1>${esc(p.title).replace(/\//g, "/<wbr>")}</h1>
        ${rows.map(([k, v]) => `<div class="meta"><span class="label dim">${k}</span><span class="label">${esc(v)}</span></div>`).join("")}
        ${hasGrid ? `<div class="meta"><span class="label dim">View</span><button type="button" class="seq-btn label" data-sequence aria-label="View photos as a sequence">Sequence</button></div>` : ""}
        ${p.description ? `<p class="description">${esc(p.description)}</p>` : ""}
      </header>`;
    const stage = hasGrid ? `
      <div class="sequence" aria-label="Photo sequence">
        <div class="sq-stage"></div>
        <button type="button" class="sq-zone prev" aria-label="Previous photo"></button>
        <button type="button" class="sq-zone next" aria-label="Next photo"></button>
        <div class="sq-counter"></div>
      </div>` : "";
    return `<div class="page-body">` + header + stage + `<div class="modules">${modules}</div></div>` + (isProject ? otherProjects(id, p) : "");
  }

  function otherProjects(id, p) {
    const pool = (S.galleries[p.gallery]?.projects || []).filter(x => x !== id && S.projects[x]);
    if (!pool.length) return "";
    const pick = pool.slice().sort(() => Math.random() - .5).slice(0, 3);
    return `<section class="other-projects grid-12"><h2 class="label dim">More work</h2>${workList(pick, "work-list small")}</section>`;
  }

  /* ---------- Contact form ---------- */
  function formHTML() {
    return `
      <div class="module module-form">
        <form class="contact-form" novalidate>
          <div class="form-input">
            <label for="f-name">Name *</label>
            <input id="f-name" type="text" name="name" placeholder="Your Name..." autocomplete="name" required>
            <div class="form-error">This field is required</div>
          </div>
          <div class="form-input">
            <label for="f-email">Email Address *</label>
            <input id="f-email" type="email" name="email" placeholder="Your Email Address..." autocomplete="email" required>
            <div class="form-error">This field is required</div>
          </div>
          <div class="form-input">
            <label for="f-message">Message *</label>
            <textarea id="f-message" name="message" placeholder="Your Message..." required></textarea>
            <div class="form-error">This field is required</div>
          </div>
          <button type="submit" class="submit-button">Submit</button>
          <p class="form-note" hidden></p>
        </form>
      </div>`;
  }

  function wireForm(root) {
    const form = $(".contact-form", root);
    if (!form) return;
    const validate = (field) => {
      const wrap = field.closest(".form-input");
      const err = $(".form-error", wrap);
      let msg = "";
      if (!field.value.trim()) msg = "This field is required";
      else if (field.type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(field.value.trim())) msg = "Please enter a valid email address";
      err.textContent = msg || err.textContent;
      wrap.classList.toggle("error", !!msg);
      return !msg;
    };
    form.querySelectorAll("input, textarea").forEach(f =>
      f.addEventListener("input", () => f.closest(".form-input").classList.contains("error") && validate(f)));

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fields = [...form.querySelectorAll("input, textarea")];
      const ok = fields.map(validate).every(Boolean);
      if (!ok) return;
      const data = Object.fromEntries(new FormData(form));
      const note = $(".form-note", form);
      const { formEndpoint, email, thankYou } = S.contact;
      const done = () => { form.outerHTML = `<div class="form-sent">${esc(thankYou || "Thank you!")}</div>`; };

      if (formEndpoint) {
        const btn = $(".submit-button", form);
        btn.disabled = true;
        try {
          const res = await fetch(formEndpoint, { method: "POST", headers: { Accept: "application/json" }, body: new FormData(form) });
          if (!res.ok) throw new Error(res.status);
          done();
        } catch {
          btn.disabled = false;
          note.hidden = false;
          note.textContent = "Sorry, that didn't send. Please try again in a moment.";
        }
      } else if (email) {
        const subject = encodeURIComponent("Portfolio enquiry from " + data.name);
        const body = encodeURIComponent(data.message + "\n\n— " + data.name + " (" + data.email + ")");
        location.href = `mailto:${email}?subject=${subject}&body=${body}`;
        done();
      } else {
        note.hidden = false;
        note.textContent = "This form isn't connected yet. Add an email or form endpoint in js/content.js.";
      }
    });
  }

  /* ---------- Lightbox ---------- */
  const lb = $("#lightbox");
  const stage = $(".lightbox-stage", lb);
  const counter = $(".counter", lb);
  let lbIndex = 0, lastFocus = null;

  function showLightbox(i) {
    lbIndex = (i + lightboxSet.length) % lightboxSet.length;
    const img = lightboxSet[lbIndex];
    const ratio = img.w && img.h ? `${img.w} / ${img.h}` : "3 / 2";
    stage.innerHTML = img.src
      ? `<img class="lb-img" src="${esc(img.src)}" alt="${esc(img.alt || "")}" data-ratio="${ratio}">`
      : `<div class="ph" style="--ratio:${ratio}"></div>`;
    counter.textContent = lightboxSet.length > 1 ? `${lbIndex + 1} / ${lightboxSet.length}` : "";
    $(".zone.prev", lb).hidden = $(".zone.next", lb).hidden = lightboxSet.length < 2;
  }
  function openLightbox(i) {
    lastFocus = document.activeElement;
    showLightbox(i);
    lb.classList.add("open");
    lb.setAttribute("aria-hidden", "false");
    document.body.classList.add("lightbox-open");
    $(".close", lb).focus();
  }
  function closeLightbox() {
    lb.classList.remove("open");
    lb.setAttribute("aria-hidden", "true");
    document.body.classList.remove("lightbox-open");
    lastFocus && lastFocus.focus();
  }
  $(".close", lb).addEventListener("click", closeLightbox);
  $(".zone.prev", lb).addEventListener("click", () => showLightbox(lbIndex - 1));
  $(".zone.next", lb).addEventListener("click", () => showLightbox(lbIndex + 1));
  document.addEventListener("keydown", (e) => {
    if (lb.classList.contains("open")) {
      if (e.key === "Escape") closeLightbox();
      if (e.key === "ArrowRight") showLightbox(lbIndex + 1);
      if (e.key === "ArrowLeft") showLightbox(lbIndex - 1);
    } else if (seq && seq.on && !document.body.classList.contains("menu-open")) {
      if (e.key === "ArrowRight") seqGo(1);
      if (e.key === "ArrowLeft") seqGo(-1);
      if (e.key === "Escape") seqMode(false);
    } else if (e.key === "Escape" && document.body.classList.contains("menu-open")) closeMenu();
  });
  // Swipe on phones
  let touchX = null;
  lb.addEventListener("touchstart", e => { touchX = e.touches[0].clientX; }, { passive: true });
  lb.addEventListener("touchend", e => {
    if (touchX === null) return;
    const dx = e.changedTouches[0].clientX - touchX;
    if (Math.abs(dx) > 50) showLightbox(lbIndex + (dx < 0 ? 1 : -1));
    touchX = null;
  });

  /* ---------- Light / dark theme ----------
     The inline script in <head> sets data-theme before first paint. */
  function syncThemeButtons() {
    const dark = document.documentElement.dataset.theme === "dark";
    document.querySelectorAll("[data-theme-toggle]").forEach(b => {
      b.textContent = dark ? "Light" : "Dark";
      b.setAttribute("aria-label", dark ? "Switch to light theme" : "Switch to dark theme");
    });
  }
  document.querySelectorAll("[data-theme-toggle]").forEach(b => b.addEventListener("click", () => {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem("theme", next); } catch {}
    syncThemeButtons();
  }));
  syncThemeButtons();

  /* ---------- Mobile menu ---------- */
  const menu = $("#mobile-nav");
  const openMenu = () => { menu.classList.add("open"); menu.setAttribute("aria-hidden", "false"); document.body.classList.add("menu-open"); $(".close", menu).focus(); };
  const closeMenu = () => { menu.classList.remove("open"); menu.setAttribute("aria-hidden", "true"); document.body.classList.remove("menu-open"); };
  $("#hamburger").addEventListener("click", openMenu);
  $(".close", menu).addEventListener("click", closeMenu);
  menu.addEventListener("click", e => { if (e.target.closest("a")) closeMenu(); });

  /* ---------- Back to top ---------- */
  $("#back-to-top").addEventListener("click", (e) => {
    e.preventDefault();
    window.scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  });

  /* ---------- Sequence view ----------
     The current photo sits in the middle of the stage (FG of its size).
     Going forward: the next photo grows out of the middle of the current one,
     while the current one grows to fill the stage and darkens into the background.
     Going back plays the same move in reverse. */
  /* Each layer is drawn at its BACKGROUND size (covering the stage) and only ever
     scaled down from there, so photos stay sharp at every frame: no upscaled,
     blurry textures. One image per layer, so there is no cross-fade ghosting.
     Timing, tuned frame by frame:
       every layer — the same gentle ease-in-out over 0.9s, no delay, no overshoot, so the
                     photo and the background start, travel and stop as one
       shade       — darkens on the same curve as the background grows */
  const SEQ = {
    box: [0.68, 0.76],        // centre photo fits inside 68% × 76% of the stage
    tiny: 0.12,               // incoming photo starts at 12% of its centre size
    dur: 900,
    delay: 0,                 // every layer moves together, as one locked unit
    // One gentle ease-in-out for every layer: a soft start that gets going quickly,
    // then a long deceleration to a firm stop. Nothing drifts or overshoots.
    out: "cubic-bezier(.55, 0, .25, 1)",
    land: "cubic-bezier(.55, 0, .25, 1)",
    in: "cubic-bezier(.55, 0, .25, 1)",
    // A photo shrinking away (going back) is quicker and accelerates out,
    // so it's gone before the background settles.
    vanish: "cubic-bezier(.55, 0, .9, .4)",
    vanishDur: 450
  };
  let seq = null;

  function seqLayer(img) {
    const el = document.createElement("div");
    el.className = "sq-layer";
    el._ratio = img && img.w && img.h ? img.w / img.h : 1.5;
    el.innerHTML = (img && img.src
      ? `<img class="sq-img" src="${esc(img.src)}" alt="${esc(img.alt || "")}" decoding="async">`
      : `<div class="sq-img ph"></div>`) + `<div class="sq-shade"></div>`;
    seqSize(el);
    return el;
  }
  // Size a layer to cover the stage; work out the scales for each state.
  function seqSize(el) {
    const W = seq.stage.clientWidth, H = seq.stage.clientHeight, r = el._ratio;
    let fw = W * SEQ.box[0], fh = fw / r;                     // centre size (contain)
    if (fh > H * SEQ.box[1]) { fh = H * SEQ.box[1]; fw = fh * r; }
    const cover = Math.max(W / fw, H / fh);                   // centre → fills stage
    const bw = fw * cover, bh = fh * cover;                   // drawn at this size
    Object.assign(el.style, { width: bw + "px", height: bh + "px", left: (W - bw) / 2 + "px", top: (H - bh) / 2 + "px" });
    const fg = 1 / cover;
    el._s = { bg: 1, fg, tiny: fg * SEQ.tiny, out: 0, gone: 1.06 };
  }
    const SHADE = { bg: 1, fg: 0, tiny: 0, out: 0, gone: 1 };
  function setLook(el, s) {
    el._state = s;
    el.style.transform = `scale(${el._s[s]})`;
    el.querySelector(".sq-shade").style.opacity = SHADE[s];
  }
  function animLook(el, from, to, { ease = SEQ.out, delay = 0, dur = SEQ.dur } = {}) {
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const D = reduce ? 1 : dur, d = reduce ? 0 : delay;
    const sh = el.querySelector(".sq-shade");
    const anims = [
      el.animate([{ transform: `scale(${el._s[from]})` }, { transform: `scale(${el._s[to]})` }],
        { duration: D, delay: d, easing: ease, fill: "backwards" }),
      sh.animate([{ opacity: SHADE[from] }, { opacity: SHADE[to] }],
        { duration: D, delay: d, easing: ease, fill: "backwards" })
    ];
    setLook(el, to);
    return Promise.all(anims.map(a => a.finished.catch(() => {})));
  }

  function seqFlush() {
    if (!seq) return;
    seq.stage.getAnimations({ subtree: true }).forEach(a => a.finish());
    seq.trash.forEach(el => el.remove());
    seq.trash = [];
  }
  const wrap = (i) => (i + seq.list.length) % seq.list.length;
  // Wait (briefly) for a photo to be decoded so the first frame never hitches.
  const ready = (el) => {
    const img = el.querySelector("img");
    if (!img || !img.decode) return Promise.resolve();
    return Promise.race([img.decode().catch(() => {}), new Promise(r => setTimeout(r, 400))]);
  };

  function seqStart() {
    const { stage, list } = seq;
    stage.innerHTML = "";
    seq.bg = null;
    if (list.length > 1) { seq.bg = seqLayer(list[wrap(seq.i - 1)]); setLook(seq.bg, "bg"); stage.append(seq.bg); }
    seq.fg = seqLayer(list[seq.i]); setLook(seq.fg, "fg"); stage.append(seq.fg);
    seqUpdate();
  }
  function seqUpdate() {
    seq.counter.textContent = `${seq.i + 1} / ${seq.list.length}`;
    [seq.list[wrap(seq.i + 1)], seq.list[wrap(seq.i - 2)]].forEach(img => {
      if (img && img.src) { const im = new Image(); im.src = img.src; im.decode && im.decode().catch(() => {}); }
    });
  }
  async function seqGo(dir) {
    if (!seq || seq.list.length < 2 || seq.loading) return;
    seqFlush();
    const { stage } = seq;
    const target = wrap(seq.i + dir);
    const fresh = seqLayer(seq.list[dir > 0 ? target : wrap(target - 1)]);
    seq.loading = true;
    setLook(fresh, dir > 0 ? "tiny" : "gone");
    dir > 0 ? stage.append(fresh) : stage.prepend(fresh);
    await ready(fresh);
    seq.loading = false;
    if (!fresh.isConnected) return;
    seq.i = target;
    let done;
    if (dir > 0) {
      if (seq.bg) seq.trash.push(seq.bg);
      done = Promise.all([
        animLook(seq.fg, "fg", "bg"),
        animLook(fresh, "tiny", "fg", { ease: SEQ.land, delay: SEQ.delay })
      ]);
      seq.bg = seq.fg; seq.fg = fresh;
    } else {
      seq.trash.push(seq.fg);
      done = Promise.all([
        animLook(seq.fg, "fg", "out", { ease: SEQ.vanish, dur: SEQ.vanishDur }),
        animLook(seq.bg, "bg", "fg", { ease: SEQ.land, delay: SEQ.delay }),
        animLook(fresh, "gone", "bg")
      ]);
      seq.fg = seq.bg; seq.bg = fresh;
    }
    const mine = seq;
    done.then(() => { if (seq === mine) { seq.trash.forEach(el => el.remove()); seq.trash = []; } });
    seqUpdate();
  }
  // Keep the geometry right when the window changes size.
  window.addEventListener("resize", () => {
    if (!seq || !seq.on) return;
    seqFlush();
    seq.stage.querySelectorAll(".sq-layer").forEach(el => { seqSize(el); setLook(el, el._state); });
  });
  function seqMode(on) {
    if (!seq) return;
    seq.on = on;
    seq.body.classList.toggle("is-sequence", on);
    seq.btn.setAttribute("aria-pressed", String(on));
    seq.btn.lastChild.textContent = on ? "Grid" : "Sequence";
    if (on) {
      // Fill the screen below the title: stage height = viewport minus where it starts.
      const top = seq.box.getBoundingClientRect().top + window.scrollY;
      seq.box.style.setProperty("--seq-offset", Math.round(top + 24) + "px");
      seq.i = 0; seqStart();
    } else { seqFlush(); seq.stage.innerHTML = ""; }
  }
  function wireSequence(root) {
    seq = null;
    const btn = $("[data-sequence]", root);
    if (!btn) return;
    const box = $(".sequence", root);
    seq = {
      on: false, i: 0, trash: [], btn, box,
      body: $(".page-body", root), stage: $(".sq-stage", box), counter: $(".sq-counter", box),
      list: lightboxSet.slice()
    };
    btn.addEventListener("click", () => seqMode(!seq.on));
    $(".sq-zone.prev", box).addEventListener("click", () => seqGo(-1));
    $(".sq-zone.next", box).addEventListener("click", () => seqGo(1));
    let x0 = null;
    box.addEventListener("touchstart", e => { x0 = e.touches[0].clientX; }, { passive: true });
    box.addEventListener("touchend", e => {
      if (x0 === null) return;
      const dx = e.changedTouches[0].clientX - x0;
      if (Math.abs(dx) > 50) { e.preventDefault(); seqGo(dx < 0 ? 1 : -1); }
      x0 = null;
    });
  }

  /* ---------- No widows ----------
     Binds the last two words of every paragraph, heading and title with a
     non-breaking space, so a line never ends with one word on its own. */
  const WIDOW_SEL = "p, h1, h2, h3, .title, .description, .module-text, .date, label, .form-sent";
  function fixWidows(root) {
    root.querySelectorAll(WIDOW_SEL).forEach(el => {
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      let last = null, n;
      while ((n = walker.nextNode())) if (n.nodeValue.trim()) last = n;
      if (!last) return;
      const v = last.nodeValue, trimmed = v.replace(/\s+$/, "");
      const i = trimmed.lastIndexOf(" ");
      if (i > 0 && trimmed.trim().split(/\s+/).length > 1) last.nodeValue = trimmed.slice(0, i) + "\u00A0" + trimmed.slice(i + 1) + v.slice(trimmed.length);
    });
  }

  /* ---------- Home: every project, one hero shot each ----------
     Titles on the left, hero shots stacked on the right. Scrolling (or hovering a
     title, or the arrow keys) moves through the projects: the active shot sits sharp
     in the centre, its neighbours wait above and below, smaller and blurred. Every title
     is listed at once, grouped by type, and the list stays still. */
  const HOME = { step: 0.55 };   // scroll distance per project, as a share of the screen height
  let home = null;

  function homeProjects(filter) {
    const order = filter ? [filter] : ["video", "work"];   // videos first, then photo
    return order.flatMap(g => (S.galleries[g]?.projects || []).map(id => ({ id, g, p: S.projects[id] }))).filter(x => x.p);
  }
  function heroOf(p) {
    const grid = (p.modules || []).find(m => m.type === "grid");
    return (grid && grid.images[0] && grid.images[0].src) || p.cover || "";
  }
  function homeView(filter) {
    const items = homeProjects(filter);
    // Every title is visible at once, grouped by type (videos first). The list never moves.
    let titles = "", group = null;
    items.forEach((x, i) => {
      if (!filter && x.g !== group) {
        group = x.g;
        titles += `<li class="home-group label">${x.g === "video" ? "Video" : "Photo"}</li>`;
      }
      titles += `<li><a class="home-title" href="${href(x.id)}" data-i="${i}">${esc(x.p.title)}</a></li>`;
    });
    const shots = items.map((x, i) =>
      `<a class="home-shot" href="${href(x.id)}" data-i="${i}" tabindex="-1" aria-hidden="true">${picture(heroOf(x.p), { alt: "", label: x.p.title })}</a>`).join("");
    const stops = items.map(() => `<div class="home-stop"></div>`).join("");
    return `
      <section class="home" style="--n:${items.length}" aria-label="Projects">
        <div class="home-stage">
          <div class="home-index">
            <ol class="home-list">${titles}</ol>
            <p class="home-meta label" aria-live="polite"></p>
          </div>
          <div class="home-media">${shots}</div>
        </div>
        <div class="home-stops">${stops}</div>
      </section>`;
  }

  function wireHome(root, filter) {
    home = null;
    const sec = $(".home", root);
    document.body.classList.toggle("is-home", !!sec);
    if (!sec) return;
    const items = homeProjects(filter);
    home = {
      sec, items, i: -1, hovering: false,
      list: $(".home-list", sec), titles: [...sec.querySelectorAll(".home-title")],
      shots: [...sec.querySelectorAll(".home-shot")], meta: $(".home-meta", sec)
    };
    const header = $(".site-header");
    document.documentElement.style.setProperty("--hh", header.offsetHeight + "px");
    // Hero shots load straight away (not lazily): the home is about seeing the work immediately.
    home.shots.forEach((a, k) => { const img = a.querySelector("img"); if (img) { img.loading = "eager"; if (k < 3) img.fetchPriority = "high"; } });

    home.titles.forEach(a => {
      a.addEventListener("mouseenter", () => homeSet(+a.dataset.i));
      a.addEventListener("focus", () => homeSet(+a.dataset.i, true));
    });
    // The list only re-centres once the pointer leaves it, so titles never slide out from under the cursor.
    home.list.addEventListener("mouseenter", () => { home.hovering = true; });
    home.list.addEventListener("mouseleave", () => {
      // Keep the project you hovered: move the scroll position to it (instantly), then follow scroll again.
      const top = home.sec.getBoundingClientRect().top + scrollY;
      scrollTo({ top: top + home.i * homeStep(), behavior: "instant" });
      home.hovering = false;
      homeSet(home.i, true);
    });
    home.shots.forEach(a => a.addEventListener("click", (e) => {
      const i = +a.dataset.i;
      if (i !== home.i) { e.preventDefault(); homeScrollTo(i); }   // a neighbour: bring it to the centre first
    }));
    homeSet(0, true);
  }
  const homeStep = () => innerHeight * HOME.step;
  function homeScrollTo(i) {
    if (!home) return;
    const top = home.sec.getBoundingClientRect().top + scrollY;
    scrollTo({ top: top + i * homeStep(), behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }
  function homeFromScroll(force) {
    if (!home) return;
    const into = -home.sec.getBoundingClientRect().top;
    const i = Math.max(0, Math.min(home.items.length - 1, Math.round(into / homeStep())));
    if (force) home.hovering = false;
    homeSet(i, true);
  }
  function homeSet(i, recenter) {
    if (!home) return;
    const changed = i !== home.i;
    home.i = i;
    home.shots.forEach((el, k) => {
      const d = Math.max(-3, Math.min(3, k - i));
      el.dataset.d = d;                      // -3 … 3: the CSS places, scales and blurs by distance
      el.classList.toggle("active", d === 0);
      el.tabIndex = d === 0 ? 0 : -1;
    });
    home.titles.forEach((a, k) => a.classList.toggle("active", k === i));
    if (changed) {
      const x = home.items[i];
      home.meta.textContent = `${x.g === "video" ? "Video" : "Photo"}${x.p.year ? " · " + x.p.year : ""}`;
    }
  }
  addEventListener("scroll", () => { if (home && !home.hovering) homeFromScroll(); }, { passive: true });
  addEventListener("resize", () => { if (home) homeSet(home.i, true); });
  document.addEventListener("keydown", (e) => {
    if (!home || e.target.closest("input, textarea") || document.body.classList.contains("menu-open") || lb.classList.contains("open")) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      homeScrollTo(Math.max(0, Math.min(home.items.length - 1, home.i + (e.key === "ArrowDown" ? 1 : -1))));
    }
    if (e.key === "Enter" && document.activeElement === document.body) location.hash = href(home.items[home.i].id);
  });

  /* ---------- Render ---------- */
  function render() {
    const route = currentRoute();
    const r = resolve(route) || resolve(S.home);
    let html, activeNav, title;

    if (r.kind === "home") {
      html = homeView(r.filter);
      activeNav = r.filter;
      title = S.title + (r.filter ? " - " + (S.galleries[r.filter].pageTitle || S.galleries[r.filter].title) : "");
    } else {
      html = projectView(r.id, r.data, r.kind === "project");
      activeNav = r.kind === "project" ? r.data.gallery : r.id;
      // The live site only highlights the nav on gallery pages; we also
      // highlight About/Contact so visitors know where they are.
      title = S.title + " - " + r.data.title;
    }
    document.title = title;
    renderChrome(activeNav);
    app.innerHTML = html;
    fixWidows(app);

    app.querySelectorAll("[data-lightbox]").forEach(btn =>
      btn.addEventListener("click", () => openLightbox(+btn.dataset.lightbox)));
    wireForm(app);
    wireSequence(app);
    window.scrollTo(0, 0);
    wireHome(app, r.kind === "home" ? r.filter : null);
  }

  // Pages swap instantly: nothing on the site fades.
  function navigate() {
    if (lb.classList.contains("open")) closeLightbox();
    render();
  }
  window.addEventListener("hashchange", navigate);
  navigate();
})();
