(() => {
  const $ = (id) => document.getElementById(id);
  const VIEWS = ["home", "films", "photos", "music", "apps", "typing", "about"];
  let data = { films: [], photos: [], music: [], downloads: [] };

  const el = (tag, props = {}, ...kids) => {
    const n = Object.assign(document.createElement(tag), props);
    kids.flat().forEach((k) => n.append(k));
    return n;
  };
  const url = (p) => encodeURI(p);
  const fmtSize = (b) => (b >= 1e9 ? (b / 1e9).toFixed(1) + " GB" : b >= 1e6 ? (b / 1e6).toFixed(1) + " MB" : Math.max(1, Math.round(b / 1e3)) + " KB");
  const fmtDate = (d) => (d ? new Date(d).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" }) : "");
  const fmtTime = (s) => (isFinite(s) ? Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0") : "0:00");

  /* ---------- Theme ---------- */
  const THEMES = [
    ["violet", "Violet", "#7a5cff", "#2b7fe8"], ["midnight", "Midnight", "#1a56e0", "#0f86c4"], ["ember", "Ember", "#ff5a3c", "#ffb347"],
    ["ash-lavender", "Ash + lavender", "#c4b5fd", "#a5b4fc"], ["ash-mint", "Ash + mint", "#a7f3d0", "#99f6e4"],
    ["ash-peach", "Ash + peach", "#ffb89a", "#ffd9a0"], ["ash-rose", "Ash + rose", "#f9a8d4", "#fbcfe8"],
  ];
  const theme = { a1: "#7a5cff", a2: "#3aa0ff", a3: "#ff6ad5", shape: "#1c1745" };
  const box = $("themes");
  function setTheme(name) {
    document.documentElement.dataset.theme = name;
    const cs = getComputedStyle(document.documentElement);
    ["a1", "a2", "a3", "shape"].forEach((k) => (theme[k] = cs.getPropertyValue("--" + k).trim()));
    box.querySelectorAll(".sw").forEach((b) => b.setAttribute("aria-pressed", b.dataset.t === name));
    try { localStorage.setItem("theme", name); } catch (e) {}
  }
  THEMES.forEach(([id, label, c1, c2]) => {
    const b = el("button", { type: "button", className: "sw", title: label, ariaLabel: label + " theme" });
    b.style.setProperty("--s1", c1);
    b.style.setProperty("--s2", c2);
    b.dataset.t = id;
    b.addEventListener("click", () => setTheme(id));
    box.append(b);
  });
  setTheme((() => { try { const s = localStorage.getItem("theme"); return THEMES.some((x) => x[0] === s) ? s : "violet"; } catch (e) { return "violet"; } })());

  /* ---------- Routing ---------- */
  function route() {
    const v = VIEWS.includes(location.hash.slice(1)) ? location.hash.slice(1) : "home";
    VIEWS.forEach((n) => ($("view-" + n).hidden = n !== v));
    document.querySelectorAll(".nav").forEach((a) => a.classList.toggle("active", a.dataset.view === v));
    window.scrollTo(0, 0);
  }
  window.addEventListener("hashchange", route);

  /* Hide nav tabs and links for sections with nothing in them */
  function hideEmptySections() {
    ["films", "photos", "music"].forEach((k) => {
      if (!data[k].length) document.querySelectorAll(`a[href="#${k}"]`).forEach((a) => (a.hidden = true));
    });
  }

  /* ---------- Empty states ---------- */
  function empty(id, title, folder, exts) {
    const box = $(id);
    box.hidden = false;
    box.replaceChildren(
      el("h2", { textContent: title }),
      el("p", {}, "Drop ", exts, " files into ", el("code", { textContent: folder }), " then run ", el("code", { textContent: "node scripts/update-media.mjs" }), "."),
    );
  }

  /* ---------- Films ---------- */
  function renderFilms() {
    if (!data.films.length) return empty("films-empty", "No films yet", "media/films", ".mp4 / .webm");
    $("films-grid").replaceChildren(
      ...data.films.map((f, i) => {
        const thumb = el("div", { className: "card-thumb" });
        if (f.youtube) thumb.append(el("img", { src: `https://i.ytimg.com/vi/${f.youtube}/hqdefault.jpg`, alt: "", loading: "lazy" }));
        else thumb.append(el("video", { src: url(f.path) + "#t=0.5", preload: "metadata", muted: true, playsInline: true }));
        thumb.append(el("div", { className: "play-chip", textContent: "▶" }));
        const card = el("button", { className: "card", type: "button" }, thumb,
          el("div", { className: "card-title", textContent: f.title }),
          el("div", { className: "card-meta", textContent: [f.size ? fmtSize(f.size) : "", fmtDate(f.date)].filter(Boolean).join(" · ") }));
        card.addEventListener("click", () => openLightbox(data.films, i, "film"));
        return card;
      }),
    );
  }

  /* ---------- Photos ---------- */
  function photoButton(list, i, kind) {
    const p = list[i];
    const b = el("button", { className: "photo", type: "button", ariaLabel: p.title }, el("img", { src: url(p.path), alt: p.title, loading: "lazy" }));
    b.addEventListener("click", () => openLightbox(list, i, kind));
    return b;
  }
  function renderPhotos() {
    if (!data.photos.length) return empty("photos-empty", "No photos yet", "media/photos", ".jpg / .png / .webp");
    $("photos-grid").replaceChildren(...data.photos.map((_, i) => photoButton(data.photos, i, "photo")));
    const latest = data.photos.slice(0, 6);
    $("latest").hidden = false;
    $("latest-grid").replaceChildren(...latest.map((_, i) => photoButton(latest, i, "photo")));
  }

  /* ---------- Lightbox ---------- */
  const lb = { list: [], i: 0, kind: "photo" };
  function showLb() {
    const it = lb.list[lb.i];
    const stage = $("lb-stage");
    stage.replaceChildren();
    if (lb.kind === "film") {
      stage.append(it.youtube
        ? el("iframe", { src: `https://www.youtube-nocookie.com/embed/${encodeURIComponent(it.youtube)}?autoplay=1`, allow: "autoplay; fullscreen", allowFullscreen: true })
        : el("video", { src: url(it.path), controls: true, autoplay: true }));
    } else stage.append(el("img", { src: url(it.path), alt: it.title }));
    $("lb-cap").replaceChildren(el("b", { textContent: it.title }), it.description ? ` — ${it.description}` : "");
    const multi = lb.list.length > 1;
    $("lb-prev").hidden = $("lb-next").hidden = !multi;
  }
  function openLightbox(list, i, kind) {
    Object.assign(lb, { list, i, kind });
    $("lightbox").hidden = false;
    document.body.style.overflow = "hidden";
    showLb();
  }
  function closeLightbox() {
    $("lightbox").hidden = true;
    $("lb-stage").replaceChildren(); // stops any playing video
    document.body.style.overflow = "";
  }
  const step = (d) => { lb.i = (lb.i + d + lb.list.length) % lb.list.length; showLb(); };
  $("lb-close").addEventListener("click", closeLightbox);
  $("lb-prev").addEventListener("click", () => step(-1));
  $("lb-next").addEventListener("click", () => step(1));
  $("lightbox").addEventListener("click", (e) => { if (e.target === $("lightbox") || e.target === $("lb-stage")) closeLightbox(); });
  document.addEventListener("keydown", (e) => {
    if ($("lightbox").hidden) return;
    if (e.key === "Escape") closeLightbox();
    if (e.key === "ArrowLeft") step(-1);
    if (e.key === "ArrowRight") step(1);
  });

  /* ---------- Music ---------- */
  const audio = $("audio");
  let cur = -1;
  function renderMusic() {
    if (!data.music.length) return empty("music-empty", "No songs yet", "media/music", ".mp3 / .wav / .m4a");
    const hs = $("home-songs");
    if (hs) {
      hs.parentElement.hidden = false;
      hs.replaceChildren(...data.music.map((tr, i) => {
        const b = el("button", { className: "mini-track", type: "button", textContent: tr.title });
        b.addEventListener("click", () => (cur === i ? toggle() : play(i)));
        return b;
      }));
    }
    $("tracks").replaceChildren(
      ...data.music.map((t, i) => {
        const b = el("button", { className: "track", type: "button" },
          el("span", { className: "tno", textContent: i + 1 }),
          el("span", {}, el("div", { textContent: t.title }), el("div", { className: "tmeta", textContent: t.description || fmtDate(t.date) })),
          el("span", { className: "tmeta", textContent: t.size ? fmtSize(t.size) : "" }));
        b.addEventListener("click", () => (cur === i ? toggle() : play(i)));
        return el("li", {}, b);
      }),
    );
  }
  function play(i) {
    cur = i;
    const t = data.music[i];
    audio.src = url(t.path);
    audio.play().catch(() => {});
    $("player").hidden = false;
    $("p-title").textContent = t.title;
    markPlaying();
  }
  function toggle() { audio.paused ? audio.play() : audio.pause(); }
  function markPlaying() {
    document.querySelectorAll(".track").forEach((b, i) => {
      b.classList.toggle("playing", i === cur);
      b.querySelector(".tno").textContent = i === cur && !audio.paused ? "★" : i + 1;
    });
    document.querySelectorAll(".mini-track").forEach((b, i) => b.classList.toggle("playing", i === cur));
    $("p-toggle").classList.toggle("playing", !audio.paused);
  }
  $("p-toggle").addEventListener("click", toggle);
  $("p-prev").addEventListener("click", () => play((cur - 1 + data.music.length) % data.music.length));
  $("p-next").addEventListener("click", () => play((cur + 1) % data.music.length));
  audio.addEventListener("play", markPlaying);
  audio.addEventListener("pause", markPlaying);
  audio.addEventListener("ended", () => play((cur + 1) % data.music.length));
  audio.addEventListener("timeupdate", () => {
    $("p-cur").textContent = fmtTime(audio.currentTime);
    $("p-dur").textContent = fmtTime(audio.duration);
  });
  function makeSlider(el, onInput) {
    let v = 0, drag = false;
    const set = (x, fire) => {
      v = Math.min(1, Math.max(0, x));
      el.style.setProperty("--p", v);
      el.setAttribute("aria-valuenow", Math.round(v * 100));
      if (fire) onInput(v);
    };
    const at = (e) => { const r = el.getBoundingClientRect(); return (e.clientX - r.left) / r.width; };
    el.addEventListener("pointerdown", (e) => { drag = true; el.setPointerCapture(e.pointerId); el.classList.add("grab"); set(at(e), true); });
    el.addEventListener("pointermove", (e) => { if (drag) set(at(e), true); });
    const up = () => { drag = false; el.classList.remove("grab"); };
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    el.addEventListener("keydown", (e) => {
      const d = e.key === "ArrowRight" || e.key === "ArrowUp" ? 0.05 : e.key === "ArrowLeft" || e.key === "ArrowDown" ? -0.05 : 0;
      if (d) { set(v + d, true); e.preventDefault(); }
    });
    return { set: (x) => set(x, false), get dragging() { return drag; } };
  }
  const seek = makeSlider($("p-seek"), (v) => { if (audio.duration) audio.currentTime = v * audio.duration; });
  const vol = makeSlider($("p-vol"), (v) => { audio.volume = v; });
  audio.volume = 0.5;
  vol.set(0.5);

  /* ---------- Visualizer (Web Audio + canvas, one draw per display frame) ---------- */
  const cv = $("viz"), cx = cv.getContext("2d");
  let analyser, bins, filter, duck;
  const MUFFLE_HZ = 600, OPEN_HZ = 20000, MUFFLE_GAIN = 0.45; // lowpass: 20 kHz lets everything through
  let muffled = false;
  try { muffled = localStorage.getItem("muffle") === "1"; } catch (e) {}
  const muffleBtn = $("p-muffle");
  function applyMuffle() {
    muffleBtn.setAttribute("aria-pressed", String(muffled));
    if (filter) filter.frequency.setTargetAtTime(muffled ? MUFFLE_HZ : OPEN_HZ, filter.context.currentTime, 0.08);
    if (duck) duck.gain.setTargetAtTime(muffled ? MUFFLE_GAIN : 1, duck.context.currentTime, 0.08);
    try { localStorage.setItem("muffle", muffled ? "1" : "0"); } catch (e) {}
  }
  muffleBtn.addEventListener("click", () => { muffled = !muffled; applyMuffle(); });
  applyMuffle();
  function initAudioGraph() {
    if (analyser) return;
    const ac = new (window.AudioContext || window.webkitAudioContext)();
    const src = ac.createMediaElementSource(audio);
    analyser = ac.createAnalyser();
    analyser.fftSize = 512;
    analyser.smoothingTimeConstant = 0.55;
    bins = new Uint8Array(analyser.frequencyBinCount);
    filter = ac.createBiquadFilter();
    filter.type = "lowpass";
    filter.Q.value = 0.7;
    filter.frequency.value = muffled ? MUFFLE_HZ : OPEN_HZ;
    src.connect(analyser); // the LEDs always see the full sound
    src.connect(filter);
    duck = ac.createGain(); // lowers the level when muffled, separate from the volume slider
    duck.gain.value = muffled ? MUFFLE_GAIN : 1;
    filter.connect(duck);
    duck.connect(ac.destination);
    const quiet = ac.createGain(); // keeps the analyser in the graph without doubling the audio
    quiet.gain.value = 0;
    analyser.connect(quiet);
    quiet.connect(ac.destination);
    audio.addEventListener("play", () => ac.resume());
  }
  audio.addEventListener("play", initAudioGraph);
  /* Segmented LED columns in the player window. */
  const COLS = 24, SEGS = 16, TOP = SEGS - 2; // bars never use the top two segments
  const lvl = new Float32Array(COLS), peaks = new Float32Array(COLS);
  function draw() {
    requestAnimationFrame(draw);
    const live = analyser && !audio.paused;
    if (live) analyser.getByteFrequencyData(bins);
    if ($("player").hidden) return;
    if (!seek.dragging && audio.duration) seek.set(audio.currentTime / audio.duration);
    const dpr = window.devicePixelRatio || 1;
    const w = cv.clientWidth, h = cv.clientHeight;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cx.clearRect(0, 0, w, h);
    const usable = live ? Math.floor(bins.length * 0.7) : 0;
    let prev = 0;
    for (let k = 0; k < COLS; k++) {
      const hi = Math.max(prev + 1, Math.round(Math.pow(usable, (k + 1) / COLS)));
      let m = 0;
      for (let j = prev; j < hi && j < usable; j++) m = Math.max(m, bins[j]);
      prev = hi;
      lvl[k] = Math.max(Math.pow(m / 255, 1.6) * (1 + 0.3 * (1 - k / COLS)), lvl[k] * 0.9);
      peaks[k] = Math.max(Math.min(TOP, lvl[k] * TOP), peaks[k] - 0.12);
    }
    const padX = 8, padY = 6, slot = (w - padX * 2) / COLS, seg = (h - padY * 2) / SEGS;
    const bw = slot - 2, bh = seg - 1.5;
    const g = cx.createLinearGradient(padX, 0, w - padX, 0);
    g.addColorStop(0, theme.a1);
    g.addColorStop(0.5, theme.a2);
    g.addColorStop(1, theme.a3);
    for (let i = 0; i < COLS; i++) {
      const on = Math.round(Math.min(1, lvl[i]) * TOP), pk = Math.min(TOP, Math.round(peaks[i]));
      for (let s = 0; s < SEGS; s++) {
        const x = padX + i * slot + 1, y = h - padY - (s + 1) * seg + 0.75;
        if (s < on) { cx.fillStyle = g; cx.shadowColor = theme.a2; cx.shadowBlur = 5; }
        else if (s === pk && pk > 0) { cx.fillStyle = theme.a3; cx.shadowColor = theme.a3; cx.shadowBlur = 6; }
        else { cx.fillStyle = "rgb(255 255 255 / .07)"; cx.shadowBlur = 0; }
        cx.fillRect(x, y, bw, bh);
      }
    }
    cx.shadowBlur = 0;
  }
  requestAnimationFrame(draw);

  /* ---------- Player window: drag it by the title bar, it tilts while you hold it ---------- */
  const win = $("player"), bar = $("pl-bar");
  let grab = null, tilt = 0;
  bar.addEventListener("pointerdown", (e) => {
    if (e.target.closest("button")) return;
    const r = win.getBoundingClientRect();
    win.style.left = r.left + "px"; win.style.top = r.top + "px"; win.style.bottom = "auto";
    grab = { dx: e.clientX - r.left, dy: e.clientY - r.top };
    tilt = 0;
    win.classList.add("grabbed");
    win.style.transform = "rotate(-2deg) scale(1.03)";
    bar.setPointerCapture(e.pointerId);
  });
  bar.addEventListener("pointermove", (e) => {
    if (!grab) return;
    const x = Math.min(Math.max(0, e.clientX - grab.dx), innerWidth - win.offsetWidth);
    const y = Math.min(Math.max(0, e.clientY - grab.dy), innerHeight - win.offsetHeight);
    win.style.left = x + "px"; win.style.top = y + "px";
    tilt += (Math.max(-12, Math.min(12, e.movementX * 1.2)) - tilt) * 0.25;
    win.style.transform = `rotate(${tilt - 2}deg) scale(1.03)`;
  });
  const drop = () => { if (!grab) return; grab = null; win.classList.remove("grabbed"); win.style.transform = ""; };
  bar.addEventListener("pointerup", drop);
  bar.addEventListener("pointercancel", drop);

  /* ---------- Background shapes: faint outlines drifting in the dead space ---------- */
  const sc = $("shapes"), sx = sc.getContext("2d");
  const shapes = Array.from({ length: 46 }, () => ({ x: Math.random(), y: Math.random(), s: 10 + Math.random() * 26, t: Math.floor(Math.random() * 4), r: Math.random() * 6.28, vr: (Math.random() - 0.5) * 0.003, vy: 0.00012 + Math.random() * 0.00028, ph: Math.random() * 6.28, sw: 0.006 + Math.random() * 0.014 }));
  function shapePath(t, s) {
    sx.beginPath();
    if (t === 0) sx.rect(-s / 2, -s / 2, s, s);
    else if (t === 1) { sx.moveTo(0, -s * 0.6); sx.lineTo(s * 0.55, s * 0.4); sx.lineTo(-s * 0.55, s * 0.4); sx.closePath(); }
    else if (t === 2) sx.arc(0, 0, s / 2, 0, 6.283);
    else { for (let i = 0; i < 10; i++) { const a = -1.5708 + (i * Math.PI) / 5, r = i % 2 ? s * 0.25 : s * 0.55; if (i) sx.lineTo(Math.cos(a) * r, Math.sin(a) * r); else sx.moveTo(Math.cos(a) * r, Math.sin(a) * r); } sx.closePath(); }
  }
  /* A plain, slow upward drift. Not connected to the audio. */
  function drawShapes() {
    requestAnimationFrame(drawShapes);
    if (document.hidden) return;
    const dpr = window.devicePixelRatio || 1, w = sc.clientWidth, h = sc.clientHeight;
    if (sc.width !== Math.round(w * dpr) || sc.height !== Math.round(h * dpr)) { sc.width = Math.round(w * dpr); sc.height = Math.round(h * dpr); }
    sx.setTransform(dpr, 0, 0, dpr, 0, 0);
    sx.clearRect(0, 0, w, h);
    sx.strokeStyle = theme.a1;
    sx.globalAlpha = 0.17;
    sx.lineWidth = 2;
    shapes.forEach((p) => {
      p.y -= p.vy * 0.2;
      p.r += p.vr * 0.2;
      p.ph += 0.0008;
      if (p.y < -0.05) { p.y = 1.05; p.x = Math.random(); }
      sx.setTransform(dpr, 0, 0, dpr, (p.x + Math.sin(p.ph) * p.sw) * w * dpr, p.y * h * dpr);
      sx.rotate(p.r);
      shapePath(p.t, p.s);
      sx.stroke();
    });
  }
  drawShapes();

  /* ---------- Typing test ---------- */
  const WORDS = "the of and to in is it you that he was for on are with as his they be at one have this from or had by hot but some what there we can out other were all your when up use word how said an each she which do their time if will way about many then them write would like so these her long make thing see him two has look more day could go come did my sound no most number who over know water than call first people may down side been now find any new work part take get place made live where after back little only round man year came show every good me give our under name very through just form much great think say help low line before turn cause same mean move right boy old too does tell set three want air well also play small end put home read hand large add even land here must big high such follow act why ask men change went light kind off need house try us again point world near build self earth father head stand own page should country found answer school grow study still learn plant cover food sun four between state keep eye never last let thought city tree cross farm hard start might story far sea draw left late run while press close night real life few north open seem together next white begin walk example paper group always music those both mark often letter until river car feet care second book carry took science eat room friend idea fish mountain stop once base hear horse cut sure watch color face wood main enough plain girl usual young ready above ever red list though feel talk bird soon body dog family song door black short class wind question happen complete ship area half rock order fire problem piece told knew pass since top whole king space heard best hour better true during hundred five remember step early hold west ground reach fast sing listen six table travel less morning ten simple several toward war lay against pattern slow center love person money serve appear road map rain rule pull cold notice voice unit power town fine certain fly fall lead cry dark machine note wait plan figure star box rest correct able done beauty drive stood front teach week final gave green quick develop ocean warm free minute strong special mind behind clear tail produce fact street nothing course stay wheel full force blue object decide surface deep moon island foot system busy test record boat common gold possible plane dry wonder laugh thousand ago ran check game shape heat snow tire bring yes distant fill east paint language among bike ride code bass beat loop".split(" ");
  const T = { time: 30, left: 30, words: [], wi: 0, typed: 0, correct: 0, started: false, timer: null, done: false };
  const tw = $("t-words"), ti = $("t-input");
  let best = +localStorage.getItem("typingBest") || 0;
  $("t-best").textContent = best;
  function tStats() {
    const mins = (T.time - T.left) / 60;
    $("t-time").textContent = T.left;
    $("t-wpm").textContent = mins > 0 ? Math.round(T.correct / 5 / mins) : 0;
    $("t-acc").textContent = T.typed ? Math.round((T.correct / T.typed) * 100) : 100;
  }
  function tReset() {
    clearInterval(T.timer);
    Object.assign(T, { left: T.time, wi: 0, typed: 0, correct: 0, started: false, done: false, words: Array.from({ length: 80 }, () => WORDS[Math.floor(Math.random() * WORDS.length)]) });
    tw.replaceChildren(...T.words.map((w, i) => el("span", { className: i === 0 ? "cur" : "", textContent: w + " " })));
    tw.scrollTop = 0;
    ti.value = ""; ti.disabled = false;
    tStats();
  }
  function tEnd() {
    clearInterval(T.timer);
    T.done = true; ti.disabled = true;
    const wpm = Math.round(T.correct / 5 / ((T.time - T.left || T.time) / 60));
    $("t-wpm").textContent = wpm;
    if (wpm > best) { best = wpm; localStorage.setItem("typingBest", best); $("t-best").textContent = best; }
  }
  ti.addEventListener("input", () => {
    if (T.done) return;
    if (!T.started) {
      T.started = true;
      T.timer = setInterval(() => { T.left--; tStats(); if (T.left <= 0) tEnd(); }, 1000);
    }
    const spans = tw.children;
    const word = T.words[T.wi];
    if (ti.value.endsWith(" ")) {
      const typed = ti.value.trim();
      T.typed += word.length + 1;
      if (typed === word) T.correct += word.length + 1;
      spans[T.wi].className = typed === word ? "ok" : "bad";
      T.wi++;
      ti.value = "";
      if (T.wi >= T.words.length) return tEnd();
      spans[T.wi].className = "cur";
      tw.scrollTop = Math.max(0, spans[T.wi].offsetTop - 34);
      tStats();
    } else {
      spans[T.wi].className = word.startsWith(ti.value) ? "cur" : "cur wrong";
    }
  });
  $("t-reset").addEventListener("click", () => { tReset(); ti.focus(); });
  tReset();

  /* ---------- Apps ---------- */
  function renderApps() {
    const app = data.app || { name: "ClipDeck", tagline: "", platform: "Windows" };
    const box = $("apps-list");
    const hosted = (app.downloads || []).map((d) => el("a", { className: "btn" + (d.primary ? " primary" : ""), href: d.url }, `${d.label}${d.size ? ` (${fmtSize(d.size)})` : ""}`));
    const local = (data.downloads || []).map((f) => el("a", { className: "btn", href: url(f.path), download: "" }, `Download ${f.path.split("/").pop()} (${fmtSize(f.size)})`));
    const files = [...hosted, ...local];
    const dl = files.length
      ? files
      : [el("span", { className: "muted", textContent: app.releaseUrl ? "" : "Installer coming soon." })];
    if (app.releaseUrl) dl.push(el("a", { className: "btn", href: app.releaseUrl, target: "_blank", rel: "noopener", textContent: "All releases" }));
    box.replaceChildren(
      el("div", { className: "app-card" },
        el("img", { src: "assets/clipdeck.png", alt: app.name + " icon" }),
        el("div", {},
          el("h2", { textContent: app.name }),
          el("p", { className: "muted", textContent: app.tagline }),
          el("p", { className: "small muted", textContent: [app.version && "v" + app.version, app.platform].filter(Boolean).join(" · ") }),
          el("div", { className: "row dl-row" }, dl),
          el("p", { className: "small muted", style: "margin-top:10px", textContent: "Windows may show a SmartScreen warning because the installer isn't code-signed yet. Choose More info, then Run anyway." }),
        )),
    );
  }

  /* ---------- Editable text (content/site.json, edited via Pages CMS) ---------- */
  function applyContent(c) {
    document.querySelectorAll("[data-cms]").forEach((n) => {
      const v = c[n.dataset.cms];
      if (typeof v === "string" && v) n.textContent = v;
    });
    const t = document.querySelector("[data-cms-details]");
    const rows = c[t && t.dataset.cmsDetails];
    if (t && Array.isArray(rows) && rows.length) {
      t.replaceChildren(...rows.map((r) => {
        const tr = document.createElement("tr");
        [r.label, r.value].forEach((x) => { const td = document.createElement("td"); td.textContent = x || ""; tr.appendChild(td); });
        return tr;
      }));
    }
  }
  fetch("content/site.json", { cache: "no-cache" })
    .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
    .then(applyContent)
    .catch(() => {})
    .finally(() => {
      if (location.hostname === "localhost" && location.search.includes("edit")) {
        const s = document.createElement("script");
        s.src = "edit.js";
        document.body.appendChild(s);
      }
    });

  /* ---------- Boot ---------- */
  route();
  renderApps();
  fetch("media.json", { cache: "no-cache" })
    .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
    .then((j) => { data = Object.assign(data, j); })
    .catch(() => {})
    .finally(() => { renderFilms(); renderPhotos(); renderMusic(); renderApps(); hideEmptySections(); });
})();
