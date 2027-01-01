const fmt = (n, d = 4) => (n == null ? "unpriced" : "$" + n.toFixed(d));
// Value of one item: very cheap ones (like Gold) get extra decimals instead of showing as $0.0000
const fmtUnit = n => n > 0 && n < 0.001 ? "$" + n.toFixed(6) : fmt(n);

// Loading the sheet and working out item values live in values.js, shared with other sites
const { num, parseCSV, table, unitValues } = window.KSValues;
// The popups tab is for packs that belong to an event. Any other pack goes in the packs tab, so one left here is skipped.
// A pack priced 0 is not for sale: it is a free reward for buying the others, with one row per item you can pick
const get = async name => {
  const d = await window.KSValues.get(name);
  if (name !== "popups") return d;
  const own = d.popups.filter(p => p.event || p.recurring);
  return { popups: own.filter(p => p.price !== 0), rewards: own.filter(p => p.price === 0) };
};

window.addEventListener("unhandledrejection", e => {
  clearSkeleton();
  document.querySelector("main").insertAdjacentHTML("afterbegin",
    `<p class="bad">Couldn't load the data: ${e.reason.message}. Check the links in config.js.</p>`);
});

const slug = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

// Item pictures in images/: item name as written in the sheets (any case) -> file name without .png
const ITEM_IMAGES = {
  "advanced taming mark": "advancedtaming",
  "common taming mark": "commontaming",
  "1h const. speedup": "constructionspeed",
  "forgehammer": "forgehammer",
  "gems": "gems",
  "mythic general hero shard": "generalmythic",
  "promotion medallion": "medallion",
  "mithril": "mithril",
  "1h training speed": "trainingspeed",
  "5m training speed": "trainingspeed",
  "truegold": "truegold",
  "truegold dust": "truegolddust",
  "charm guide": "charmguide",
  "charm design": "charmdesign",
  "artisans vision": "artisans",
  "gilded threads": "threads",
  "satin": "satin",
  "mystery badge": "mysterybadge",
  "masters manuscript": "mastermanuscript",
  "elite spices": "elitespice",
  "silver goblet": "goblet",
  "general master emblem": "generalmasteremblem",
  "pet adv. mats chest": "petadvmatchest",
  "lucky hero gear chest": "luckyherochest",
  "custom mythic hero gear chest": "custommythicherochest",
  "1hr general speed": "generalspeed",
  "3hr general speed": "generalspeed",
  "5m general speed": "generalspeed",
  "1m general speed": "generalspeed",
  "gold": "gold",
  "governor gear mats chest": "govmatschest",
  "growth manual": "growthmanual",
  "1h learning speed": "learningspeed",
  "3h learning speed": "learningspeed",
  "nutrient potion": "nutrientpotion",
  "pet food": "petfood",
  "1h research speed": "researchspeed",
  "100 xp enhancement": "xpenhancement",
  "gen 5 custom hero widget": "gen5widget",
  "deployment capacity boost ii (12hrs)": "deployboost",
  "troop damage up ii (12hrs)": "lethalityup",
  "troop attack up ii (12hrs)": "attackup",
  "troops defense up ii (12hrs)": "defenseup",
  "troops health up ii (12hrs)": "healthup",
  "enemy troops attack down ii (12hrs)": "enemyatkdown",
  "enemy troops defense down ii (12hrs)": "enemydefdown",
  "feast bag": "feastbag",
  "random governor charm material chest": "randomcharmchest",
  "adventure supply": "adventuresupply",
  "mythic general hero lucky chest": "mythicgneralherochest"
};
// Item name with its picture in front; items without one get an empty slot so names stay lined up
// Items without a picture yet get the "idk" placeholder; pass strict=true to get "" instead
const itemImg = (name, strict) => { const f = ITEM_IMAGES[String(name).trim().toLowerCase()]; return f ? `images/${f}.png` : strict ? "" : "images/idk.png"; };
function itemName(name) {
  const src = itemImg(name);
  return `<span class="item-name">${src ? `<img class="item-img" src="${src}" alt="" width="28" height="28" loading="lazy">` : `<span class="item-img"></span>`}<span>${esc(name)}</span></span>`;
}

const ICONS = {
  list: '<path d="M4 6h16M4 12h16M4 18h10"/>',
  bag: '<path d="M5 8h14l-1 12H6L5 8z"/><path d="M9 8a3 3 0 016 0"/>',
  gift: '<rect x="4" y="9" width="16" height="11" rx="2"/><path d="M12 9v11M4 14h16M12 9C8 9 8 4 10.5 5S12 9 12 9zm0 0c4 0 4-5 1.5-4S12 9 12 9z"/>',
  bars: '<path d="M6 20V11M12 20V5M18 20v-6"/>',
  gem: '<path d="M12 3l8 6-8 12L4 9z"/><path d="M4 9h16"/>',
  calc: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8 12h1M12 12h1M16 12h0M8 16h1M12 16h1M16 16h0"/>',
  link: '<path d="M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1"/>',
  repeat: '<path d="M17 2l4 4-4 4"/><path d="M3 11V9a3 3 0 013-3h15"/><path d="M7 22l-4-4 4-4"/><path d="M21 13v2a3 3 0 01-3 3H3"/>',
  star: '<path d="M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.5 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z"/>',
  dice: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8.5 8.5h0M15.5 8.5h0M12 12h0M8.5 15.5h0M15.5 15.5h0" stroke-width="2.6"/>',
  forecast: '<path d="M4 4v14.5A1.5 1.5 0 005.5 20H20"/><path d="M7.5 15.5l3.2-4 3 2.5 3.3-4"/><path d="M18.5 2.5l.9 2.6 2.6.9-2.6.9-.9 2.6-.9-2.6L15 6l2.6-.9z" fill="currentColor" stroke-width=".8"/>',
  cal: '<rect x="4" y="5" width="16" height="15" rx="2.5"/><path d="M4 10h16M9 3v4M15 3v4"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  home: '<path d="M4 11l8-7 8 7v9a1 1 0 01-1 1h-4v-6H9v6H5a1 1 0 01-1-1z"/>',
  go: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  down: '<path d="M6 9l6 6 6-6"/>',
  box: '<path d="M4 8l8-4 8 4v8l-8 4-8-4z"/><path d="M4 8l8 4 8-4M12 12v8"/>',
  search: '<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5"/>',
  info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 7.8h0"/>',
  ext: '<path d="M14 4h6v6M20 4l-9 9"/><path d="M18 14v5a1 1 0 01-1 1H5a1 1 0 01-1-1V7a1 1 0 011-1h5"/>'
};
const icon = k => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[k]}</svg>`;
const hue = s => "c" + ([...String(s)].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7) % 5);

// The castle at dusk behind each page title (images/castle-dusk*.webp), with lanterns floating on the water.
// The dashboard gets the big version
// [left %, px below the waterline, width px, seconds per bob, head start]
const lantern = ([x, y, w, t, d]) => `<i class="lan" style="--x:${x}%;--y:${y};--w:${w};--t:${t}s;--d:-${d}s"><svg viewBox="0 0 60 110" aria-hidden="true"><use href="#float"/></svg></i>`;
function sky(full) {
  const lans = full
    ? [[5, 6, 15, 6, 1], [15, 14, 20, 5, 3], [27, 5, 13, 7, 2], [36, 20, 24, 5.5, 4], [43, 7, 14, 6.5, 1.5], [59, 9, 16, 7.5, 5], [69, 24, 26, 5.2, 2.6], [79, 6, 14, 6.4, .6], [88, 18, 22, 6.8, 3.4], [96, 5, 13, 5.6, 2], [47, 62, 42, 7, 4.4], [61, 92, 54, 8, 2.2]]
    : [[44, 5, 11, 6, 2], [52, 14, 18, 5.5, 1], [73, 8, 13, 6.5, 3], [81, 24, 27, 7, 2], [93, 10, 16, 5, 4]];
  const stars = full ? [[5, 67, 20], [14, 17, 13], [27, 50, 24], [77, 14, 20], [71, 60, 12], [94, 64, 20]] : [[60, 28, 14], [87, 50, 12]];
  return `<div class="sky" aria-hidden="true"><svg width="0" height="0" style="position:absolute"><defs>
      <linearGradient id="flo-g" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#d94a72"/><stop offset=".5" stop-color="#ff93a5"/><stop offset="1" stop-color="#ffe1d8"/></linearGradient>
      <linearGradient id="ref-g" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#ffa9b8" stop-opacity=".85"/><stop offset="1" stop-color="#e8557f" stop-opacity="0"/></linearGradient>
      <symbol id="float" viewBox="0 0 60 110"><path d="M14 68H46L42 80H48L38 90H44L30 108L18 92H23L13 80H18Z" fill="url(#ref-g)"/><path d="M10 12Q30 4 50 12L46 60Q30 65 14 60Z" fill="url(#flo-g)"/><path d="M30 8V63M20 9.500L22 62M40 9.500L38 62M11.500 28Q30 34 48.500 28M13 45Q30 51 47 45" fill="none" stroke="#a8431f" stroke-opacity=".42" stroke-width="1.500"/><path d="M9 13Q30 4 51 13L50 8Q30 0 10 8Z" fill="#5b2a1c"/><path d="M4 60Q30 67 56 60L51 69Q30 74 9 69Z" fill="#3a1d1a"/></symbol>
      <symbol id="spark" viewBox="0 0 20 20"><path d="M10 0Q10.800 9.200 20 10Q10.800 10.800 10 20Q9.200 10.800 0 10Q9.200 9.200 10 0Z" fill="#ffe3e8"/></symbol>
      <symbol id="plus" viewBox="0 0 20 20"><path d="M10 4V16M4 10H16" stroke="#ff9db3" stroke-width="3.400" stroke-linecap="round"/></symbol></defs></svg>
    <span class="scene"></span>
    ${stars.map(([x, y, w], i) => `<svg class="spark" style="--x:${x}%;--y:${y / 100};--w:${w}px;--d:-${i * 1.3}s"><use href="#${i % 2 ? "plus" : "spark"}"/></svg>`).join("")}
    ${lans.map(lantern).join("")}
    <svg class="ridge" viewBox="0 0 1200 52" preserveAspectRatio="none"><path class="front" d="M0 40Q260 18 560 38T1200 30V52H0Z"/></svg></div>`;
}
// Dashboard: tap a lantern and it lifts off the water and drifts up into the sky, then a new one settles in its place
function lanternPlay(head) {
  const sky = head.querySelector(".sky"), calm = matchMedia("(prefers-reduced-motion:reduce)");
  // The lantern under the pointer, with a little room around it because the far ones are tiny
  const at = e => {
    let hit = null, near = 16;
    if (!e.target.closest("a, button, input")) for (const l of sky.querySelectorAll(".lan:not(.away, .fly)")) {
      const r = l.getBoundingClientRect(), d = Math.hypot(Math.max(r.left - e.clientX, 0, e.clientX - r.right), Math.max(r.top - e.clientY, 0, e.clientY - r.bottom));
      if (d < near) { near = d; hit = l; }
    }
    return hit;
  };
  // A short-lived decoration at x, y (px inside the sky)
  const bit = (cls, x, y, w, frames, opts) => {
    const b = document.createElement("i");
    b.className = cls; b.style.cssText = `left:${x}px;top:${y}px;width:${w}px`;
    sky.append(b);
    b.animate(frames, { fill: "both", ...opts }).finished.then(() => b.remove());
  };
  const ripple = (x, y, w, n) => { for (let i = 0; i < n; i++) bit("ripple", x, y, w * 3.4, [{ transform: "translate(-50%,-50%) scale(.2)", opacity: .9 }, { transform: "translate(-50%,-50%) scale(1)", opacity: 0 }], { duration: 1500, delay: i * 260, easing: "ease-out" }); };
  const spot = l => { const r = l.getBoundingClientRect(), s = sky.getBoundingClientRect(); return { x: r.left - s.left + r.width / 2, y: r.top - s.top, w: r.width, h: r.height }; };

  const launch = lan => {
    if (calm.matches) { lan.animate([{ filter: "none" }, { filter: "brightness(1.6)" }, { filter: "none" }], 900); return; }
    const p = spot(lan), m = new DOMMatrix(getComputedStyle(lan).transform), up = p.y + p.h, side = Math.random() < .5 ? -1 : 1, size = Math.max(p.w, 18);
    const fly = lan.cloneNode(true);
    fly.classList.add("fly");
    fly.querySelector("svg").setAttribute("viewBox", "0 0 60 73"); // leaves its reflection behind
    lan.classList.add("away");
    sky.append(fly);
    const go = (x, y, more = "") => `translate(${m.e + x * side}px,${m.f + y}px) ${more}`;
    const trip = fly.animate([
      { transform: go(0, 0), easing: "ease-out" },
      { transform: go(0, 5, "scale(1.14,.86)"), offset: .05, easing: "ease-out" },
      { transform: go(0, -size * .5, "scale(.94,1.1)"), offset: .13, easing: "ease-in-out" },
      { transform: go(size * .7, -up * .36, "rotate(" + 7 * side + "deg)"), offset: .42, easing: "ease-in-out" },
      { transform: go(-size * .6, -up * .7, "scale(.84) rotate(" + -6 * side + "deg)"), opacity: 1, offset: .74, easing: "ease-in-out" },
      { transform: go(size * .4, -up, "scale(.62)"), opacity: 0 }
    ], { duration: 4200, fill: "forwards" });
    ripple(p.x, p.y + p.h * .62, size, 3);
    // Petals and sparkles pop out of the splash
    for (let i = 0; i < 14; i++) {
      const a = -Math.PI * (.08 + .84 * Math.random()), d = size * (1 + Math.random() * 1.3) + 14, x = Math.cos(a) * d, y = Math.sin(a) * d, r = Math.random() * 360;
      bit(i % 2 ? "petal" : "glint", p.x, p.y + p.h * .4, 5 + Math.random() * 5, [
        { transform: `translate(-50%,-50%) rotate(${r}deg) scale(.3)`, opacity: 1, easing: "cubic-bezier(.1,.8,.3,1)" },
        { transform: `translate(${x}px,${y}px) rotate(${r + 120}deg) scale(1)`, opacity: 1, offset: .45, easing: "ease-in" },
        { transform: `translate(${x * 1.25}px,${y + 34}px) rotate(${r + 260}deg) scale(.7)`, opacity: 0 }
      ], { duration: 1300 + Math.random() * 700 });
    }
    // Sparkles fall behind it on the way up
    const trail = setInterval(() => { const q = spot(fly); bit("glint", q.x + (Math.random() - .5) * q.w * .7, q.y + q.h * .6, 4 + Math.random() * 4, [{ transform: "none", opacity: .95 }, { transform: "translateY(26px) scale(.3)", opacity: 0 }], { duration: 1000 }); }, 170);
    trip.finished.then(() => { clearInterval(trail); fly.remove(); });
    setTimeout(() => {
      lan.classList.remove("away");
      lan.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 1100, easing: "ease-out" });
      const q = spot(lan); ripple(q.x, q.y + q.h * .62, q.w, 1);
    }, 3000);
  };
  head.addEventListener("pointermove", e => { head.style.cursor = at(e) ? "pointer" : ""; });
  head.addEventListener("click", e => { const l = at(e); if (l) launch(l); });
}
function header(active) {
  document.body.classList.add("t3", "story");
  const pages = [
    ["index.html", "Home", "home", "Track what Kingshot packs, shops and events are really worth."],
    ["event.html", "Seasonal events", "star", "Holiday and limited-time events, each with its currency shop and pop-up packs."],
    ["recurring.html", "Recurring events", "repeat", "Events that come back on a rotation, with their currency shops ranked by dollars of value per token and their pop-up packs."],
    ["shops.html", "Permanent event shops", "bag", "Currency shops that are always available, ranked by dollars of value per token."],
    ["packs.html", "Regular packs", "box", "Every regular pack and what is inside. A base pack sets the value of an item."],
    ["finder.html", "Item finder", "search", "Pick an item to find the best value pack and shop for it right now."],
    ["build.html", "Pack builder", "calc", "Search for a pack's items, add the price, and see how it compares with regular packs."],
    ["masterlist.html", "Masterlist", "list", "What every upgrade item is worth in dollars, based on regular packs."],
    ["others.html", "Other Pages by Mira", "link", "More Kingshot tools I built.", true],
    ["https://mirakingshot.github.io/eventsim/", "Mira’s Value Sim", "forecast", ""],
    ["https://mirakingshot.github.io/", "My other projects", "ext", ""]
  ];
  const cur = pages.find(p => p[0] === active);
  // Side menu
  const link = (h, t) => `<a href="${h}"${h === active ? " aria-current=page" : ""}${/^https?:/.test(h) ? ' class="ext" target="_blank" rel="noopener"' : ""}>${icon(pages.find(p => p[0] === h)[2])}${t}</a>`;
  const group = (name, links) => `<div class="nav-group" role="group" aria-label="${esc(name)}"><p aria-hidden="true">${esc(name)}</p>${links.map(l => link(...l)).join("")}</div>`;
  const logo = `<svg class="logo" viewBox="0 0 32 32" aria-hidden="true"><path d="M16 3l11 8-11 18L5 11z" fill="#c2335f"/><path d="M5 11h22L16 29z" fill="#ffb3c3"/><path d="M16 3l5 8H11z" fill="#f0708f"/></svg>`;
  document.body.insertAdjacentHTML("afterbegin",
    `<aside class="side"><div class="brand">${logo}<span>Mira’s KS<small>Value Guide</small></span></div>
    <button type="button" class="menu-btn" aria-expanded="false" aria-controls="site-nav" aria-label="Menu">${icon("menu")}</button>
    <nav id="site-nav" aria-label="Pages">${link("index.html", "Home")}${group("Events", [["shops.html", "Permanent"], ["recurring.html", "Recurring"], ["event.html", "Seasonal"]])}${group("Items & Packs", [["packs.html", "All Packs"], ["build.html", "Pack Builder"], ["masterlist.html", "All Items"], ["finder.html", "Item Finder"]])}${group("Other", [["https://mirakingshot.github.io/eventsim/", "Mira’s Value Sim"], ["https://mirakingshot.github.io/", "My other projects"]])}</nav>
    <p class="tagline">built on #1584 pack data</p></aside>`);
  // Phones show the painting behind the page (.peek); wider screens show it in the title banner
  const petals = `<span class="petals" aria-hidden="true">${"<i></i>".repeat(6)}</span>`;
  document.querySelector("main").insertAdjacentHTML("afterbegin",
    `${active === "index.html" ? "" : `<div class="peek" aria-hidden="true">${petals}</div>`}<header class="page-head">${active === "index.html" ? "" : petals}<p class="eyebrow">Mira’s KS Value Guide</p><h1>${cur[1]}</h1><p class="sub">${cur[3]}</p></header>`);
  document.querySelector("main").insertAdjacentHTML("beforeend", `<footer class="credits">made with love by <a href="https://mirakingshot.github.io/">Mira [238339221]</a></footer>`);
  // Phones: the page links sit behind the menu button
  const side = document.querySelector(".side"), menu = side.querySelector(".menu-btn");
  const setMenu = o => { side.classList.toggle("open", o); menu.setAttribute("aria-expanded", String(o)); };
  menu.addEventListener("click", () => setMenu(!side.classList.contains("open")));
  document.addEventListener("click", e => { if (!e.target.closest(".menu-btn, #site-nav")) setMenu(false); });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && side.classList.contains("open")) { setMenu(false); menu.focus(); } });
  // The search bar folds into a round button once you scroll
  const fold = () => document.body.classList.toggle("scrolled", scrollY > 30);
  addEventListener("scroll", fold, { passive: true }); fold();
  eventBell();
  siteSearch(pages.filter(p => !p[4] && !/^https?:/.test(p[0])).map(p => ({ name: p[1], href: p[0], kind: "Page" })));
  skeleton(active);
}

// Placeholder tiles while the sheet loads. They use the same classes as the real tiles, so nothing jumps when those replace them.
// Words that are always the same (titles, sort buttons, search boxes) are shown right away; only what comes from the sheet is a gray bar
function skeleton(page) {
  const params = new URLSearchParams(location.search), $ = id => document.getElementById(id);
  const times = (n, s) => Array(n).fill(s).join("");
  const txt = s => `<b class="sk">${s}</b>`;
  const seg = (labels, on = 0, arrow = "↓") => `<div class="seg">${labels.map((l, i) => `<button type="button" disabled aria-pressed="${i === on}">${l} <span>${i === on ? arrow : ""}</span></button>`).join("")}</div>`;
  const head = (title, note, search, sorts) => `<div class="tiles-head"><div><h2>${title}</h2><p>${note}</p></div>${sorts ? `<input type="search" placeholder="${search}" disabled>${sorts}` : ""}</div>`;
  const circles = n => `<div class="shop-row">${times(n, `<a><span class="sk-disc"></span>${txt("Item name")}</a>`)}</div>`;
  const rows = n => `<ul class="inside ranks">${times(n, `<li><a><i class="sk place"></i><i class="sk item-img"></i><span class="what"><strong>${txt("Name of the item")}</strong><span class="dim">${txt("1,000 tokens")}</span></span><span class="score"><strong>${txt("100%")}</strong><span class="bar"></span><span class="dim">${txt("0.0000")}</span></span></a></li>`)}</ul>`;
  const list = (n, sorts, title = txt("Name of shop"), note = "A token is worth up to " + txt("$0.000000")) => `<section class="card shop-view"><div class="shop-top"><div><h2>${title}</h2><p>${note}</p></div>${sorts}</div>${rows(n)}</section>`;
  const packs = (n, title, sorts, cats) => head(title, "Tap a pack to choose an item and price, and see what it is worth.", "Search packs or items", sorts) +
    (cats ? `<div class="cat-row">${["All 26", "Rotational Pack 8", "Weekly Cards 5", "Deals Pack 6", "Regular Pack 6", "Event Pack 1"].map(c => `<button type="button" class="chip blank" disabled>${c}</button>`).join("")}</div>` : "") +
    `<ul class="item-tiles">${times(n, `<li class="item-tile pack-tile"><span class="pic sk-disc"></span><span class="name${cats ? " tall" : ""}">${txt("Name of pack")}</span><span class="src">${txt("3 options")}</span><div class="foot"><strong>${txt("$4.99")}</strong><span class="ratio">${txt("1.00x")}</span></div></li>`)}</ul>`;
  const events = (n, title, note) => {
    if (!params.get("e")) return head("Choose an event", note) +
      `<div class="event-tiles">${times(n, `<div class="event-tile past">${paperBoat()}<strong>${txt("Event name")}</strong><span class="holds">${txt("1 shop, 2 packs")}</span><span class="when">${txt("Ended Jan 1")}</span></div>`)}</div>`;
    // One event: its name is in the address, so the title banner has its final size from the start
    document.querySelector("h1").textContent = params.get("e");
    document.querySelector(".eyebrow").innerHTML = `<a href="${page}">${title}</a> / ${esc(params.get("e"))}`;
    document.querySelector(".sub").textContent = "Valued at regular pack prices.";
    if (TILE_EVENTS.includes(params.get("e").trim().toLowerCase())) return head("Packs", "Tap a pack to see what is inside and what it is worth.") + packs(5).replace(/^.*?(?=<ul)/s, "").replace("item-tiles", "item-tiles few");
    return list(10, '<div class="seg blank"></div>', undefined, txt("What is inside this one"));
  };
  // The loading note is read out by screen readers; the placeholder shapes are not
  const put = (el, html) => { el.innerHTML = `<div class="skel"><span class="skel-note" role="status">Loading…</span><div aria-hidden="true">${html}</div></div>`; el.hidden = false; };
  ({
    "index.html": () => {
      $("now").querySelector(".banners").innerHTML = '<span class="skel-note" role="status">Loading events…</span>' + times(2, `<div class="slide has-shop skel" aria-hidden="true"><span class="market photo"><span class="slide-text"><strong>${txt("Name of event")}</strong><span class="ends">${txt("2d 10h left")}</span></span></span><span class="rewards"><span class="rewards-best"><span class="rewards-name">${txt("Top value")}</span><span class="rewards-pics">${times(3, '<i class="sk"></i>')}</span></span><span class="rewards-btns"><span class="shop-btn"><span class="lab"><span>Shop</span></span></span><span class="sim-btn"><span class="lab"><span>Simulator</span></span></span></span></span></div>`);
      put($("top-packs"), `<div class="row-head"><h2>Best packs right now</h2><a>See all</a></div><ul class="pack-cards">${times(4, `<li><div class="pack-card"><span class="disc sk-disc"></span><span class="worth">${txt("2.00x")}</span><strong>${txt("Name of pack")}</strong><span>${txt("$4.99")}</span></div></li>`)}</ul>`);
      put($("shop-strip"), `<div class="row-head"><h2>Permanent event shops</h2><a>See all</a></div><div class="shop-row">${times(7, `<a><span class="sk-disc"></span><b>${txt("Shop name")}<small>${txt("Best buy: name of item")}</small></b></a>`)}</div>`);
    },
    "event.html": () => put($("body"), events(5, "Seasonal events", "Each one has its currency shop and pop-up packs.")),
    "recurring.html": () => put($("body"), events(10, "Recurring events", "These come back on a rotation, each with its currency shop or pop-up packs.")),
    "shops.html": () => put($("shops"), circles(7) + list(8, seg(["Best value", "Tokens", "Name"]))),
    "packs.html": () => put($("packs"), packs(20, "All packs", seg(["Name", "Price", "Best ratio"], 0, "↑"), true)),
    "finder.html": () => {
      put($("quick"), times(10, `<a><span class="sk-disc"></span>${txt("Item name")}</a>`));
      if (params.get("item")) put($("result"), `<section class="item-head"><span class="disc sk-disc"></span><div><h2>${txt("Name of item")}</h2><p class="each"><strong>${txt("$0.0000")}</strong></p><p>${txt("Set by the base pack")}</p></div>${seg(["Available now", "All"], params.get("show") === "all" ? 1 : 0, "")}</section>
        <div class="found">${list(8, seg(["Ratio", "Units", "Price", "Share"]), "Best packs", txt("28 packs") + (params.get("show") === "all" ? " with it, on sale now or coming back." : " on sale with it.") + " Tap one to see inside.")}${list(3, seg(["Best value", "Shop"]), "Best shops", txt("5 open offers") + ". The score compares it with the best item in that shop.")}</div>`);
    },
    "build.html": () => {
      put($("found"), '<h3 class="quick-add">Quick Add:</h3>' + circles(10));
      put($("rows"), times(2, `<div class="build-row"><span class="well"><i class="sk"></i></span><span class="text"><span class="name">${txt("Name of item")}</span><span class="src">${txt("$0.0000 each")}</span></span><label class="qty"><input disabled></label><strong>${txt("$0.00")}</strong><span class="soft-btn drop"></span></div>`));
      put($("result"), `<p class="score-line"><strong>${txt("1.00x")}</strong></p><p class="sum-line two">${txt("About as much as regular packs")}</p><dl><div><dt>Fair price for these items</dt><dd>${txt("$0.00")}</dd></div><div><dt>Difference</dt><dd>${txt("$0.00")}</dd></div></dl>`);
      $("pack-note").textContent = "This is an example. Add an item to start your own.";
    },
    "masterlist.html": () => put($("t"), head("Item values", "Tap an arrow to find the best place to get that item, or <strong>?</strong> on a chest to see what is inside.", "Search items", seg(["Name", "Value", "Source"], 0, "↑")) +
      `<ul class="soft-rows">${times(24, `<li class="soft-row"><span class="well sk-disc"></span><span class="text"><span class="name">${txt("Name of item")}</span><span class="src">${txt("Name of base pack")}</span></span><strong>${txt("$0.00")}</strong><span class="acts"><span class="soft-btn"></span></span></li>`)}</ul>`)
  }[page] || (() => {}))();
}
// Takes away placeholders that nothing replaced, because the data did not load or there is nothing to show there
function clearSkeleton() {
  document.querySelectorAll(".skel,.skel-note").forEach(x => { const p = x.parentElement; x.remove(); if (p && p.matches("#top-packs,#shop-strip")) p.hidden = true; });
}

// cols: [{key, label, text:(row)=>html, num:true}]; sortable, searchable on col 0
function render(el, cols, rows, search, head, init, expand) {
  let key = init ? init[0] : cols[0].key, dir = init ? init[1] : 1, q = "";
  const open = new Set();
  // expand.can (optional) limits which rows expand; expand.button (optional) replaces the chevron with that text
  const can = r => !!expand && (!expand.can || expand.can(r));
  const btn = o => expand.button
    ? `<button class="chev qmark" aria-expanded="${!!o}" aria-label="Show what is inside">${expand.button}</button>`
    : `<button class="chev" aria-expanded="${!!o}" aria-label="Show breakdown"></button>`;
  const val = (r, c) => (c.sort ? c.sort(r) : r[c.key]);
  function draw() {
    const c = cols.find(c => c.key === key);
    const list = rows.filter(r => String(r[cols[0].key]).toLowerCase().includes(q))
      .sort((a, b) => {
        const x = val(a, c), y = val(b, c);
        if (x == null) return 1; if (y == null) return -1;
        return (x > y ? 1 : x < y ? -1 : 0) * dir;
      });
    el.querySelector("tbody").innerHTML = list.map(r => {
      const e = can(r), o = e && open.has(r);
      const cells = cols.map((c, i) => `<td data-label="${c.label}"${c.hero ? ' class="hero"' : c.wide ? ' class="wide"' : ""}>${i === 0 && e && !expand.button ? btn(o) : ""}${c.text(r)}${i === 0 && e && expand.button ? btn(o) : ""}</td>`).join("");
      const cls = [e ? "exp" : "", r.rowCls || ""].filter(Boolean).join(" ");
      return `<tr${cls ? ` class="${cls}"` : ""}${e ? ` data-i="${rows.indexOf(r)}"` : ""}>${cells}</tr>` +
        (o ? `<tr class="detail"><td colspan="${cols.length}">${expand(r)}</td></tr>` : "");
    }).join("");
    el.querySelectorAll("th button").forEach(b => {
      const on = b.dataset.k === key;
      b.querySelector(".arrow").textContent = on ? (dir === 1 ? "▲" : "▼") : "↕";
      b.classList.toggle("on", on);
      b.parentElement.setAttribute("aria-sort", on ? (dir === 1 ? "ascending" : "descending") : "none");
    });
  }
  const input = search ? `<input type="search" placeholder="Search items" aria-label="Search items">` : "";
  const tbl = `<div class="wrap"><table class="rt${cols.some(c => c.hero) ? " has-hero" : ""}"><thead><tr>${cols.map(c => `<th><button data-k="${c.key}">${c.label}<span class="arrow" aria-hidden="true"></span></button></th>`).join("")}</tr></thead><tbody></tbody></table></div>`;
  el.innerHTML = head
    ? `<div class="card"><div class="card-head"><div><h2>${head[0]}</h2><p>${head[1]}</p></div>${input}</div>${tbl}</div>`
    : input + tbl;
  el.addEventListener("click", e => {
    const k = e.target.closest("button[data-k]")?.dataset.k;
    if (k) { dir = k === key ? -dir : 1; key = k; draw(); return; }
    const tr = expand && e.target.closest("tr.exp");
    if (tr) {
      const i = tr.dataset.i, r = rows[+i];
      open.has(r) ? open.delete(r) : open.add(r);
      draw();
      el.querySelector(`tr[data-i="${i}"] .chev`)?.focus();
    }
  });
  if (search) el.querySelector("input").addEventListener("input", e => { q = e.target.value.toLowerCase(); draw(); });
  draw();
}

const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

function scorePacks(m, popups) {
  return popups.map(p => {
    let worth = 0;
    const lines = p.contents.map(c => {
      // A packs-tab row with its own value and no base mark (like "Other") is worth exactly that
      const fixed = !c.base && isFinite(c.value);
      const u = fixed ? (c.qty ? c.value / c.qty : null) : m[c.item] ? m[c.item].unit : null;
      const w = fixed ? c.value : u == null ? null : u * c.qty;
      if (w != null) worth += w;
      return { item: c.item, qty: c.qty, unit: u, worth: w, base: !!c.base };
    });
    return { name: p.name, sample: p.sample, price: p.price, limit: p.limit, event: p.event, recurring: p.recurring || "", category: p.category || "", group: p.group || "", available: !!p.available, worth, ratio: worth / p.price, lines, missing: lines.filter(l => l.worth == null).map(l => l.item) };
  });
}
const verdict = r => r.ratio >= 2 ? ["Great", "green"] : r.ratio >= 1.5 ? ["Good", "c1"] : r.ratio >= 0.9 ? ["Fair", "amber"] : ["Poor", "rose"];

function bigLink(href, ic, title, desc, badge, cls = "", pillCls = "amber") {
  const url = /^\s*javascript:/i.test(href) ? "#" : href;
  const ext = /^https?:/i.test(url);
  return `<a class="big-link ${cls}" href="${esc(url)}"${ext ? ' target="_blank" rel="noopener"' : ""}><span class="tile">${icon(ic)}</span>` +
    `<strong>${esc(title)}</strong><span class="desc">${esc(desc || "")}</span>` +
    `<span class="go">${badge ? `<span class="pill ${pillCls}">${esc(badge)}</span>` : "<span></span>"}<span class="go-arrow">${icon("go")}</span></span></a>`;
}

function packDetail(r) {
  const unpriced = '<span class="pill amber">unpriced</span>';
  const body = r.lines.map(l => {
    const share = l.worth != null && r.worth ? l.worth / r.worth : null;
    return `<tr><td>${itemName(l.item)}${l.base ? ` <span class="pill green" title="This pack sets the value of ${esc(l.item)}">base</span>` : ""}</td><td>${l.qty.toLocaleString()}</td><td>${l.unit == null ? unpriced : fmt(l.unit)}</td>` +
      `<td>${l.worth == null ? unpriced : `<span class="strong">${fmt(l.worth, 2)}</span>`}</td>` +
      `<td>${share == null ? '<span class="dim">-</span>' : Math.round(share * 100) + `%<span class="meter" style="width:${Math.round(share * 60)}px"></span>`}</td></tr>`;
  }).join("");
  const diff = r.worth - r.price;
  const miss = r.missing.length
    ? `<p class="dim">${r.missing.length === 1 ? "1 item has" : r.missing.length + " items have"} no pack price yet (${esc(r.missing.join(", "))}), so the total is partial and the real ratio is higher.</p>` : "";
  return `<div class="breakdown"><p class="dim">${r.limit ? "Limit " + esc(r.limit) + ". " : ""}Every item is valued at what regular packs charge for it.</p>` +
    `<table><thead><tr><th>Item</th><th>Qty</th><th>$ each</th><th>Worth</th><th>Share of worth</th></tr></thead><tbody>${body}</tbody>` +
    `<tfoot><tr><td>Total at regular pack rates</td><td></td><td></td><td>${fmt(r.worth, 2)}</td><td></td></tr>` +
    `<tr><td>Pack price</td><td></td><td></td><td>${fmt(r.price, 2)}</td><td></td></tr>` +
    `<tr><td>Difference</td><td></td><td></td><td><span class="${diff >= 0 ? "pos" : "neg"}">${diff >= 0 ? "+" : "-"}${fmt(Math.abs(diff), 2)}</span></td><td>${r.ratio.toFixed(2)}x</td></tr></tfoot></table>${miss}</div>`;
}

const packCols = [
  { key: "name", label: "Pack", text: r => esc(r.name) + (r.sample ? '<span class="tag">sample</span>' : "") },
  { key: "price", label: "Price", text: r => fmt(r.price, 2) },
  { key: "worth", label: "Worth at pack rates", text: r => fmt(r.worth, 2) + (r.missing.length ? ` <span class="dim" title="Unpriced: ${esc(r.missing.join(", "))}">(partial)</span>` : "") },
  { key: "ratio", label: "Ratio", text: r => `<span class="strong">${r.ratio.toFixed(2)}x</span>` },
  { key: "v", label: "Verdict", hero: true, sort: r => r.ratio, text: r => { const [t, c] = verdict(r); return `<span class="pill ${c}">${t}</span>`; } }
];

// Pack families: variations you pick one of at each price. Packs share a family when they have the same "group" column,
// or when two or more are named "Family - Option" (or "Family ~ Option"). Takes scorePacks rows, returns one row per family.
// mergeTiers (optional) also joins families that are the same pack sold at another price, see joinTiers.
function packFamilies(scored, mergeTiers) {
  const cut = n => { const i = n.search(/ [-~–] /); return i > 0 ? i : -1; };
  const prefix = n => cut(n) > 0 ? n.slice(0, cut(n)).trim() : "";
  const count = {};
  scored.forEach(r => { const p = prefix(r.name); if (p) count[p] = (count[p] || 0) + 1; });
  const fams = new Map();
  scored.forEach(r => {
    const g = r.group || (count[prefix(r.name)] > 1 ? prefix(r.name) : r.name);
    if (!fams.has(g)) fams.set(g, { name: g, category: r.category || "Other", variants: [] });
    const option = r.name !== g && r.name.startsWith(g) ? r.name.slice(g.length).replace(/^\s*[-–~:]\s*/, "") : r.name;
    // "Pack ~ Tier - Option": the middle part is what the game calls that price, shown on its price button
    const named = mergeTiers && r.name.includes(" ~ ") && option.match(/^(.+?) - (.+)$/);
    fams.get(g).variants.push({ ...r, option: named ? named[2].trim() : option || r.name, ...(named && { tier: named[1].trim() }) });
  });
  return (mergeTiers ? joinTiers([...fams.values()]) : [...fams.values()]).map(f => {
    const prices = f.variants.map(v => v.price).filter(isFinite), worths = f.variants.map(v => v.worth);
    const items = [...new Set(f.variants.flatMap(v => v.lines.map(l => l.item)))];
    const top = f.variants.reduce((a, v) => (v.ratio || 0) > (a.ratio || 0) ? v : a, f.variants[0]);
    // One price level per distinct price, cheapest first; you pick one option in each
    const levels = [...new Set(prices)].sort((a, b) => a - b).map(p => ({ price: p, variants: f.variants.filter(v => v.price === p) }));
    return { ...f, items, top, levels, lo: Math.min(...prices), hi: Math.max(...prices), wlo: Math.min(...worths), whi: Math.max(...worths),
      best: top.ratio || 0, ratio: top.ratio || 0, missing: [...new Set(f.variants.flatMap(v => v.missing))],
      base: [...new Set(f.variants.flatMap(v => v.lines.filter(l => l.base).map(l => l.item)))],
      find: [f.name, ...f.variants.map(v => v.name), ...items].join(" | ").toLowerCase() };
  });
}
// "Epic Weekly Benefits Card" and "Mythic Weekly Benefits Card" are one pack at two prices. Families whose names match apart
// from a rarity at the front or a number at the end become one, as long as no price appears in more than one of them.
// Each variant keeps the part that differs as its tier name.
function joinTiers(fams) {
  const split = n => { const a = n.match(/^(Common|Uncommon|Rare|Epic|Mythic|Legendary)\s+(.+)$/i), b = n.match(/^(.+?)\s+(\d+|[IVX]+)$/); return a ? [a[2], a[1]] : b ? [b[1], b[2]] : [n, ""]; };
  const by = new Map();
  fams.forEach(f => { const k = split(f.name)[0].toLowerCase(); by.set(k, [...(by.get(k) || []), f]); });
  return [...by.values()].flatMap(g => {
    const prices = g.flatMap(f => [...new Set(f.variants.map(v => v.price))]);
    if (g.length < 2 || new Set(prices).size < prices.length) return g;
    return [{ ...g[0], name: split(g[0].name)[0], variants: g.flatMap(f => f.variants.map(v => ({ ...v, option: v.option === f.name ? split(f.name)[0] : v.option, tier: split(f.name)[1] }))) }];
  });
}
const money = n => "$" + n.toFixed(2);
const range = (lo, hi) => lo === hi ? money(lo) : `${money(lo)} – ${money(hi)}`;
const itemChips = lines => lines.map(l => `<span class="ct"><img src="${itemImg(l.item)}" alt="" width="20" height="20" loading="lazy"><b>${l.qty.toLocaleString()}</b> ${esc(l.item)}${l.base ? ' <span class="pill green">base</span>' : ""}</span>`).join("");
// Short label under a family's name, e.g. "pick 1 of 10" or "2 prices · 5 options"
const famSummary = r => r.variants.length < 2 ? "" : r.levels.length === 1 ? `pick 1 of ${r.variants.length}` : `${r.levels.length} prices · ${r.variants.length} options`;
// Expanded family row: one pack shows its full breakdown; several show the options side by side, one block per price
function famDetail(f) {
  if (f.variants.length === 1) return packDetail(f.variants[0]);
  const lim = f.variants[0].limit, multi = f.levels.length > 1;
  const row = (v, best) => { const [t, c] = verdict(v); return `<tr${best ? ' class="best"' : ""}><td>${esc(v.option)}</td><td><div class="cts">${itemChips(v.lines)}</div></td><td>${money(v.price)}</td>` +
    `<td>${fmt(v.worth, 2)}${v.missing.length ? ` <span class="dim" title="Unpriced: ${esc(v.missing.join(", "))}">(partial)</span>` : ""}</td><td><span class="strong">${v.ratio.toFixed(2)}x</span> <span class="pill ${c}">${t}</span></td></tr>`; };
  const body = f.levels.map(L => {
    const top = Math.max(...L.variants.map(v => v.ratio || 0)), differ = L.variants.some(v => v.ratio < top);
    const head = multi ? `<tr class="lvl"><td colspan="5"><span class="pill grey">${money(L.price)}</span> ${L.variants.length > 1 ? `pick 1 of ${L.variants.length}` : "1 option"}</td></tr>` : "";
    return `<tbody>${head}${L.variants.map(v => row(v, differ && v.ratio === top)).join("")}</tbody>`;
  }).join("");
  const intro = multi ? `You can pick one option at each price${lim ? ` (limit ${esc(lim)} each)` : ""}.` : `Pick one of ${f.variants.length} options${lim ? ` (limit ${esc(lim)})` : ""}.`;
  return `<div class="breakdown"><p class="dim">${intro} The best value${multi ? " at each price" : ""} is marked when the options differ.</p>` +
    `<table class="opts"><thead><tr><th>Option</th><th>What's inside</th><th>Price</th><th>Worth</th><th>Ratio</th></tr></thead>${body}</table></div>`;
}
// Columns for event and pop-up pack tables, one row per family. The first column also carries the search text.
const famName = r => `<span class="stack"><span>${esc(r.name)}${r.variants.some(v => v.sample) ? '<span class="tag">sample</span>' : ""}</span>${famSummary(r) ? `<span class="dim">${famSummary(r)}</span>` : ""}</span>`;
const famCols = [
  { key: "find", label: "Pack", sort: r => r.name.toLowerCase(), text: famName },
  { key: "lo", label: "Price", text: r => range(r.lo, r.hi) },
  { key: "whi", label: "Worth at pack rates", text: r => range(r.wlo, r.whi) + (r.missing.length ? ` <span class="dim" title="Unpriced: ${esc(r.missing.join(", "))}">(partial)</span>` : "") },
  { key: "ratio", label: "Ratio", text: r => `${r.variants.length > 1 ? '<span class="dim">best </span>' : ""}<span class="strong">${r.ratio.toFixed(2)}x</span>` },
  { key: "v", label: "Verdict", hero: true, sort: r => r.ratio, text: r => { const [t, c] = verdict(r); return `<span class="pill ${c}">${t}</span>`; } }
];

function shopView(m, s) {
  const rows = s.items.map(x => {
    const u = m[x.item] ? m[x.item].unit : null;
    const qty = x.qty || 1, value = u == null ? null : u * qty;
    return { item: x.item, tier: x.tier, tokens: x.tokens, qty, unit: u, value, perToken: value == null ? null : value / x.tokens, pick: !!x.pick, f2p: !!x.f2p, limit: x.limit || "" };
  });
  const best = Math.max(0, ...rows.map(r => r.perToken || 0));
  rows.forEach(r => (r.pct = r.perToken == null ? null : r.perToken / best));
  // Rank by value (ties share a rank); top 3 are highlighted, under 50% of best is faded
  const ranked = rows.filter(r => r.perToken != null).sort((a, b) => b.perToken - a.perToken);
  ranked.forEach((r, i) => {
    r.rank = i && r.perToken === ranked[i - 1].perToken ? ranked[i - 1].rank : i + 1;
    r.rowCls = r.rank <= 3 ? "top" : r.pct < 0.5 && !r.pick && !r.f2p ? "low" : "";  // picks never fade
  });
  return { name: s.name, event: s.event, rows, best, unpriced: rows.filter(r => r.perToken == null).length };
}

// Mira's own suggestions from the pick / f2p columns of the shops tab, shown whatever the value ranking says
const pickTags = r => (r.pick ? `<span class="mpick" title="Mira's suggested pick from this shop">${icon("star")}Mira's pick</span>` : "") +
  (r.f2p ? `<span class="mpick f2p" title="Mira's suggested pick for free-to-play players">${icon("star")}Mira's F2P pick</span>` : "");

// Splits a shop's items by tier, in the order tiers first appear in the sheet. A shop with no tiers is one group with tier "".
function shopTiers(s) {
  const g = new Map();
  for (const x of s.items) {
    if (!g.has(x.tier)) g.set(x.tier, []);
    g.get(x.tier).push(x);
  }
  return [...g].map(([tier, items]) => ({ tier, items }));
}

// A shop ready for shopList: every item ranked together, and per tier when it has more than one. "order" is best first
function shopData(m, s) {
  const tiers = shopTiers(s).map(g => ({ tier: g.tier || "Other", ...shopView(m, { ...s, items: g.items }) })), all = shopView(m, s);
  return { name: s.name, tiers: tiers.length > 1 ? tiers : [], all, order: [...all.rows].sort((a, b) => (a.rank || Infinity) - (b.rank || Infinity)) };
}
// How many times a shop item can be bought, from the limits column of the shops tab; nothing when it is blank
const buyLimit = r => r.limit ? `, limit ${isFinite(r.limit) ? (+r.limit).toLocaleString() : esc(r.limit)}` : "";
// The numbered item list used by the permanent and event shops. show(shopData) fills the view; the chosen sort is kept
function shopList(view) {
  const sorts = [["perToken", "Best value", -1], ["tokens", "Tokens", 1], ["item", "Name", 1]];
  let shop, tier = -1, key = "perToken", dir = -1;
  const paint = () => {
    const v = tier < 0 ? shop.all : shop.tiers[tier], x = r => key === "item" ? r.item.toLowerCase() : r[key];
    const cost = r => `${r.tokens.toLocaleString()} tokens${r.qty !== 1 ? " for " + r.qty.toLocaleString() : ""}${tier < 0 && r.tier ? ", " + esc(r.tier) : ""}${buyLimit(r)}`;
    const tags = r => r.pick || r.f2p ? `<span class="mpicks">${pickTags(r)}</span>` : "";
    const link = r => "finder.html?item=" + encodeURIComponent(r.item);
    const list = [...v.rows].sort((a, b) => x(a) == null ? 1 : x(b) == null ? -1 : (x(a) > x(b) ? 1 : x(a) < x(b) ? -1 : 0) * dir);
    view.innerHTML = `<div class="shop-top"><div><h2>${esc(shop.name)}</h2><p>${v.best ? `A token is worth up to <strong>${fmt(v.best, 6)}</strong>` : "Nothing here has a price yet"}</p></div>
        <div class="seg" role="group" aria-label="Sort by">${sorts.map(([k, l]) => `<button type="button" data-k="${k}" aria-pressed="${k === key}">${l} <span aria-hidden="true">${k === key ? (dir === 1 ? "↑" : "↓") : ""}</span></button>`).join("")}</div></div>
      ${shop.tiers.length ? `<div class="prices" role="group" aria-label="Tier">${shop.tiers.map((t, n) => [t.tier, n]).concat([["All tiers", -1]]).map(([l, n]) => `<button type="button" class="price" data-tier="${n}" aria-pressed="${n === tier}">${esc(l)}</button>`).join("")}</div>` : ""}
      <ul class="inside ranks">${list.map(r => `<li${r.rowCls === "low" ? ' class="low"' : ""}><a href="${link(r)}"><span class="place${r.rank && r.rank <= 3 ? " p" + r.rank : ""}" aria-label="${r.rank ? "Rank " + r.rank : "Unranked"}">${r.rank || "–"}</span><img class="item-img" src="${itemImg(r.item)}" alt=""><span class="what"><strong>${esc(r.item)}</strong><span class="dim">${cost(r)}</span>${tags(r)}</span>
        <span class="score">${r.pct == null ? '<span class="pill amber">unpriced</span>' : `<strong>${Math.round(r.pct * 100)}%</strong><span class="bar"><i style="width:${Math.round(r.pct * 100)}%"></i></span><span class="dim">${fmt(r.perToken, 6)}</span>`}</span></a></li>`).join("")}</ul>`;
  };
  view.addEventListener("click", e => {
    const b = e.target.closest(".seg button"), p = e.target.closest(".price");
    if (b) { const k = b.dataset.k; dir = k === key ? -dir : sorts.find(x => x[0] === k)[2]; key = k; paint(); view.querySelector(`[data-k="${k}"]`).focus({ preventScroll: true }); }
    if (p) { tier = +p.dataset.tier; paint(); view.querySelector('.price[aria-pressed="true"]').focus({ preventScroll: true }); }
  });
  return { show: data => { shop = data; tier = data.tiers.length ? 0 : -1; paint(); } };
}

// Adds one event shop to the page as its own card; returns its overall view (best, rows)
function shopCard(el, m, s) {
  const sec = document.createElement("section"), data = shopData(m, s);
  sec.className = "card shop-view";
  sec.setAttribute("aria-label", s.name);
  el.appendChild(sec);
  shopList(sec).show(data);
  return data.all;
}

// Events with their own picture, such as their token; add a line here (lowercase name) for a new one
const EVENT_IMAGES = { "winter of plenty": "images/wintertoken.png", "harvest festival": "images/feastbag.png" };
// Wide pictures for an event's dashboard tile, about 3 times as wide as tall with the subject on the right and a calm left side; without one the tile shows a drawn market stall
const EVENT_SCENES = {
  "winter of plenty": "images/event-winter-of-plenty.webp",
  "finders fortune": "images/event-finders-fortune.webp",
  "alchemy junction": "images/event-alchemy-junction.webp",
  "buccaneer bounty": "images/event-buccaneer-bounty.webp",
  "blizzard brawl": "images/event-blizzard-brawl.webp",
  "adventure stall": "images/event-adventure-stall.webp",
  "fantasy theater": "images/event-fantasy-theater.webp",
  "icefire showdown": "images/event-icefire-showdown.webp",
  "new year event": "images/event-new-year.webp",
  "treasure cove": "images/event-treasure-cove.webp"
};
// Events (lowercase name) with a message above their shop, for when the real values are not in the sheet yet: "event name": ["Heading", "Text"]
const SHOP_NOTICES = {};
// Minor events (lowercase name) get a half-width tile after the others. Their picture is 3:2, with the subject at the lower right, and has copies 300, 450, 640 and 900 wide (event-<name>-300.webp) because a browser shrinking the big one that far leaves jagged outlines
const HALF_EVENTS = ["treasure cove"];
// Events (lowercase name) whose page shows its packs as tiles instead of a table
const TILE_EVENTS = ["treasure cove"];
// Pictures that stand for an event {name, shops, packs}: its own picture, then its best shop items, then the top items of its best packs
function eventPics(e, m) {
  const items = [...e.shops.flatMap(s => shopData(m, s).order), ...[...e.packs].sort((a, b) => b.ratio - a.ratio).flatMap(p => [...p.lines].sort((a, b) => (b.worth || 0) - (a.worth || 0)))];
  return [...new Set([EVENT_IMAGES[e.name.toLowerCase()], ...items.map(x => itemImg(x.item, true))].filter(Boolean))];
}
// Short date tag for an event, e.g. "Until Dec 28"
function eventWhen(st) {
  const day = d => d.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
  return st.state === "past" ? "Ended " + day(st.end) : st.state === "upcoming" ? "Starts " + day(st.start) : st.end ? "Until " + day(st.end) : "On now";
}
// The night market on a running event's dashboard tile: a stall with a treasure chest holding the event's picture.
// Events with "winter", "snow", "blizzard" or "ice" in the name get snow; the rest get green hills and stars
function eventScene(name, pic) {
  const snow = /winter|snow|blizzard|ice|christmas/i.test(name), id = "sc" + Math.random().toString(36).slice(2, 8);
  const [far, near, tree, ground, shade] = snow ? ["#8fa2dc", "#b9c7ee", "#54689f", "#fff", "#dde5f8"] : ["#5f7a86", "#6f9180", "#3f5f63", "#8fb08a", "#7a9c78"];
  const pine = (x, y, s, c) => `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-4" y="-6" width="8" height="12" fill="#6b4a3f"/>${[[0, 30], [-22, 25], [-42, 19]].map(([dy, r]) => `<path d="M0 ${dy - 34}L${r} ${dy - 4}Q0 ${dy + 3} ${-r} ${dy - 4}Z" fill="${c}"/>${snow ? `<path d="M0 ${dy - 34}L${r * .5} ${dy - 19}Q${r * .28} ${dy - 14} ${r * .12} ${dy - 19}Q${-r * .1} ${dy - 13} ${-r * .24} ${dy - 18}Q${-r * .38} ${dy - 15} ${-r * .5} ${dy - 19}Z" fill="#fff"/>` : ""}`).join("")}</g>`;
  const flake = (x, y, r) => `<g stroke="#fff" stroke-width="${r / 6}" stroke-linecap="round" opacity=".9">${[0, 60, 120].map(a => `<path d="M${x - r} ${y}H${x + r}M${x + r * .85} ${y - r * .32}L${x + r * .5} ${y}L${x + r * .85} ${y + r * .32}M${x - r * .85} ${y - r * .32}L${x - r * .5} ${y}L${x - r * .85} ${y + r * .32}" fill="none" transform="rotate(${a} ${x} ${y})"/>`).join("")}</g>`;
  const star = (x, y, r) => `<path d="M${x} ${y - r}Q${x + r * .15} ${y - r * .15} ${x + r} ${y}Q${x + r * .15} ${y + r * .15} ${x} ${y + r}Q${x - r * .15} ${y + r * .15} ${x - r} ${y}Q${x - r * .15} ${y - r * .15} ${x} ${y - r}Z" fill="#ffe2a0"/>`;
  const bit = snow ? flake : star, dots = [[206, 60], [172, 24], [252, 74], [300, 14], [140, 40], [96, 18], [384, 40], [226, 104], [-30, 30], [-90, 60], [-150, 24], [60, 70], [20, 104], [-220, 80]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${i % 2 ? 1.6 : 2.4}" fill="#fff" opacity=".8"/>`).join("");
  return `<svg class="nightmarket" viewBox="0 0 400 220" preserveAspectRatio="xMaxYMax slice" overflow="visible" aria-hidden="true"><defs><radialGradient id="${id}"><stop offset="0" stop-color="#fff3c4"/><stop offset=".45" stop-color="#ffd980" stop-opacity=".75"/><stop offset="1" stop-color="#ffc861" stop-opacity="0"/></radialGradient></defs>
    ${dots}${bit(266, 28, 12)}${bit(282, 62, 7)}${bit(222, 66, 6)}${bit(378, 26, 9)}
    <path d="M-700 190Q-520 130 -330 172T0 176Q90 140 190 166T400 146V220H-700Z" fill="${far}" opacity=".45"/>${pine(262, 178, 1.2, tree)}${pine(236, 184, .75, tree)}${pine(394, 170, 1.4, tree)}
    <path d="M-700 200Q-460 160 -240 190T0 194Q110 166 220 182T400 176V220H-700Z" fill="${near}"/>
    <g transform="translate(76 37) scale(.81)"><g><path d="M262 92H384V190H262Z" fill="#7d4a3c"/><path d="M262 92H384V116H262Z" fill="#5f352d"/><path d="M262 84h8v108h-8zM376 84h8v108h-8z" fill="#a9694c"/>
      <circle cx="322" cy="140" r="66" fill="url(#${id})"/>
      <path d="M323 34L398 92H248Z" fill="#c9443a"/><path d="M323 34L286 92H248ZM323 34L342 92H305ZM323 34L398 92H378Z" fill="#dd6552"/>
      <path d="M246 90h154v8q-9.500 13 -19 0q-9.500 13 -19.500 0q-9.500 13 -19 0q-9.500 13 -19.500 0q-9.500 13 -19 0q-9.500 13 -19.500 0q-9.500 13 -19 0q-9.500 13 -19.500 0z" fill="#b2382f"/>${snow ? '<path d="M323 28L352 52Q344 60 336 53Q328 63 320 54Q312 62 304 55Q298 58 294 52Z" fill="#fff"/><path d="M244 92Q262 76 280 86Q262 90 252 97ZM402 92Q386 76 368 86Q386 90 394 97Z" fill="#fff"/>' : ""}
      <path d="M323 34V14" stroke="#a9694c" stroke-width="3"/><path d="M323 13l20 6l-20 7z" fill="#f5c15a"/></g>
    <g><path d="M243 128V186" stroke="#7d4a3c" stroke-width="4" stroke-linecap="round"/><circle cx="243" cy="122" r="26" fill="url(#${id})"/><path d="M236 114h14l-2 17h-10z" fill="#ffd980" stroke="#7d4a3c" stroke-width="2.500" stroke-linejoin="round"/><path d="M233 114l10 -8l10 8z" fill="#7d4a3c"/></g>
    <g class="chest"><path d="M280 152Q280 128 298 126H348Q366 128 366 152Z" fill="#8a4a2b"/><path d="M286 152Q287 134 300 132H346Q359 134 360 152Z" fill="#4e2a20"/><circle cx="323" cy="140" r="44" fill="url(#${id})"/>${pic ? `<image href="${pic}" x="293" y="100" width="60" height="60"/>` : ""}
      <rect x="278" y="152" width="90" height="42" rx="6" fill="#b06a3c"/><path d="M278 158q0 -6 6 -6h78q6 0 6 6v5h-90z" fill="#f0b84c"/><path d="M288 163h9v31h-9zM349 163h9v31h-9z" fill="#f0b84c"/><rect x="314" y="156" width="18" height="18" rx="5" fill="#ffd980" stroke="#8a4a2b" stroke-width="2"/><circle cx="323" cy="164" r="2.600" fill="#8a4a2b"/></g></g>
    <path d="M150 220Q190 192 250 194Q300 186 330 194T400 188V220Z" fill="${ground}"/><path d="M-700 212Q-420 190 -200 206T0 206Q120 190 240 208T400 206V220H-700Z" fill="${shade}"/></svg>`;
}
// The paper boat on an event tile, carrying the event's picture. Awake while the event is on, asleep otherwise
function paperBoat(pic, live) {
  const cloud = (x, y, s) => `<g class="cloud" transform="translate(${x} ${y}) scale(${s})"><circle cx="-24" cy="4" r="12"/><circle cx="-6" cy="-5" r="16"/><circle cx="16" cy="0" r="13"/><rect x="-36" y="0" width="66" height="16" rx="8"/></g>`;
  const face = live ? '<g class="eye"><circle cx="85" cy="112" r="3.1"/><circle cx="115" cy="112" r="3.1"/></g><path d="M95 115Q100 121 105 115"/>' : '<path d="M81 112q4 4 8 0M111 112q4 4 8 0M97 117q3 2.500 6 0"/>';
  return `<svg class="boat" viewBox="0 0 200 152" aria-hidden="true">${cloud(38, 30, .6)}${cloud(168, 46, .5)}<path class="twinkle1" d="M160 10Q161 15 166 16Q161 17 160 22Q159 17 154 16Q159 15 160 10Z"/><circle class="sun" cx="100" cy="58" r="46"/>
    <g class="afloat">${pic ? `<image href="${pic}" x="66" y="27" width="68" height="68"/>` : ""}<path class="hull" d="M34 94H166L142 136H58Z"/><path class="fold" d="M34 94L72 104L100 94L128 104L166 94L142 136H58Z"/><g class="face">${face}</g><g class="blush"><ellipse cx="75" cy="119" rx="5.500" ry="3.500"/><ellipse cx="125" cy="119" rx="5.500" ry="3.500"/></g></g>
    <path class="sea" d="M8 130q12 -10 24 0t24 0t24 0t24 0t24 0t24 0t24 0t16 0V144q0 8 -8 8H16q-8 0 -8 -8Z"/><path class="crest" d="M20 142q9 -6 18 0M92 142q9 -6 18 0M150 142q9 -6 18 0"/></svg>`;
}
// Tiles for the Seasonal and Recurring events pages. list: [{name, shops, packs, st, undated}], page: the html file each tile opens.
// Other tiles show a picture from the event: its best shop item, or the top item of its best pack, different on every tile
function eventTiles(list, m, page) {
  const faces = new Set();
  const face = e => {
    const pics = eventPics(e, m), pic = EVENT_IMAGES[e.name.toLowerCase()] || pics.find(p => !faces.has(p)) || pics[0] || "images/idk.png";
    faces.add(pic);
    return pic;
  };
  const count = (n, w) => n ? n + " " + w + (n === 1 ? "" : "s") : "";
  const holds = e => [count(e.shops.length, "shop"), count(e.shops.reduce((n, s) => n + shopTiers(s).filter(g => g.tier).length, 0), "tier"), count(e.packs.length, "pack")].filter(Boolean).join(", ");
  return `<div class="event-tiles">${list.map(e => `<a class="event-tile ${e.undated ? "undated" : e.st.state}" href="${page}?e=${encodeURIComponent(e.name)}">${paperBoat(face(e), !e.undated && e.st.state === "active")}<strong>${esc(e.name)}</strong><span class="holds">${holds(e)}</span>${e.undated ? "" : `<span class="when" title="${esc(e.st.label)}">${eventWhen(e.st)}</span>`}</a>`).join("")}</div>`;
}

// The item that stands for a pack: its base item, else the one worth the most, preferring items with a picture
const leadItem = v => [...v.lines].sort((a, b) => !!itemImg(b.item, true) - !!itemImg(a.item, true) || b.base - a.base || (b.worth || 0) - (a.worth || 0))[0].item;
const optKey = v => v.option.toLowerCase();
// Works out what a pack family's tile and panel need: its distinct options, up to three pictures and a short summary
function packExtras(r) {
  r.options = [...new Map(r.variants.map(v => [optKey(v), v])).values()];
  // Every option has its own price (like Intel Monthly Card): one choice covers both
  r.paired = r.options.length > 1 && r.levels.length === r.variants.length && r.options.length === r.variants.length;
  r.pics = [...new Set(r.variants.map(v => itemImg(leadItem(v))))].slice(0, 3);
  r.sum = r.variants.length < 2 ? "" : r.paired ? `${r.levels.length} price tiers` : r.options.length < 2 ? `${r.levels.length} prices` : `${r.options.length} options${r.levels.length > 1 ? `, ${r.levels.length} prices` : ""}`;
  return r;
}
// The panel that opens for a pack: a header with the chosen version, then the choices, then what is inside.
// link(variant) (optional) returns {href, text} for the button; onShow(variant or null) (optional) runs on every change and on close
function packSheet(host, link, onShow) {
  const sheet = document.createElement("dialog");
  sheet.className = "sheet pack-sheet";
  sheet.setAttribute("aria-labelledby", "pack-h");
  host.appendChild(sheet);
  const pill = v => { const [t, c] = verdict(v); return `<span class="pill ${c}">${t}</span>`; };
  let fam, cur;
  const paint = () => {
    const v = cur, item = leadItem(v), to = link ? link(v) : { href: "finder.html?item=" + encodeURIComponent(item), text: "Compare every deal on " + item }, diff = v.worth - v.price, multi = fam.levels.length > 1;
    const same = fam.variants.filter(x => x.price === v.price), top = Math.max(...same.map(x => x.ratio || 0)), differ = same.some(x => (x.ratio || 0) < top);
    const at = o => fam.variants.find(x => optKey(x) === optKey(o) && x.price === v.price);
    const card = (o, x, note) => `<button type="button" class="pick" data-opt="${esc(optKey(o))}" aria-pressed="${optKey(o) === optKey(v)}"><img src="${itemImg(leadItem(x || o))}" alt="" width="44" height="44"><strong>${esc(o.option)}</strong><span>${note}</span></button>`;
    const options = fam.options.length < 2 ? "" : `<h3>${fam.paired ? "Choose a tier" : "Choose an option"}</h3><div class="picks">${(fam.paired ? fam.levels.map(l => l.variants[0]) : fam.options).map(o => {
      const x = at(o);
      return card(o, x, fam.paired ? money(o.price) : !x ? "Other price only" : x.ratio.toFixed(2) + "x" + (differ && x.ratio === top ? " · best" : ""));
    }).join("")}</div>`;
    const prices = !multi || fam.paired ? "" : `<h3>Price tier</h3><div class="prices">${fam.levels.map(l => `<button type="button" class="price" data-price="${l.price}" aria-pressed="${l.price === v.price}">${money(l.price)}${l.variants[0].tier ? `<span>${esc(l.variants[0].tier)}</span>` : ""}</button>`).join("")}</div>`;
    const lines = v.lines.map(l => `<li><img class="item-img" src="${itemImg(l.item)}" alt=""><span class="what"><strong>${esc(l.item)}</strong><span class="dim">${isFinite(l.qty) ? "× " + l.qty.toLocaleString() : ""}${l.base ? ' <span class="pill green" title="This pack sets the value of this item">base</span>' : ""}</span></span><span class="amt">${l.worth == null ? '<span class="pill amber">unpriced</span>' : fmt(l.worth, 2)}</span></li>`).join("");
    sheet.innerHTML = `<div class="pack-hero"><div><h2 id="pack-h">${esc(fam.name)}</h2><p class="hero-price">${money(v.price)}</p>${fam.rota ? `<p class="rota-now${fam.rota.on ? " on" : ""}">${fam.rota.text}</p>` : ""}${v.limit ? `<p>Limit ${esc(v.limit)}</p>` : ""}</div><span class="moon"${glow(itemImg(item))}><img src="${itemImg(item)}" alt="" width="86" height="86"></span><button type="button" class="evpop-x" aria-label="Close">${icon("close")}</button></div>
      <div class="pack-body">${options}${prices}<h3>What’s inside</h3><ul class="inside">${lines}</ul>
      ${v.missing.length ? `<p class="dim">${esc(v.missing.join(", "))} ${v.missing.length === 1 ? "has" : "have"} no price yet, so the real ratio is higher.</p>` : ""}
      <div class="tally" aria-live="polite"><div><span>Worth at regular prices</span><strong>${fmt(v.worth, 2)}</strong></div><div><span>${Math.abs(diff) < 0.005 ? "Same as the price" : `${money(Math.abs(diff))} ${diff > 0 ? "more" : "less"} than the price`}</span><strong>${v.ratio.toFixed(2)}x ${pill(v)}</strong></div></div>
      <a class="btn" href="${esc(to.href)}">${esc(to.text)}</a></div>`;
    if (onShow) onShow(v);
  };
  // Keep the other choice when that combination exists, otherwise take the closest one that does
  const choose = (list, sel) => { const off = x => Math.abs(x.price - cur.price); cur = [...list].sort((a, b) => off(a) - off(b) || (optKey(b) === optKey(cur)) - (optKey(a) === optKey(cur)))[0]; paint(); sheet.querySelector(sel)?.focus({ preventScroll: true }); };
  sheet.addEventListener("click", e => {
    const o = e.target.closest(".pick"), pr = e.target.closest(".price");
    if (o) choose(fam.variants.filter(x => optKey(x) === o.dataset.opt), '.pick[aria-pressed="true"]');
    if (pr) choose(fam.variants.filter(x => x.price === +pr.dataset.price), '.price[aria-pressed="true"]');
    if (e.target === sheet || e.target.closest(".evpop-x")) sheet.close();
  });
  if (onShow) sheet.addEventListener("close", () => onShow(null));
  return (f, v) => { fam = f; cur = v; paint(); sheet.showModal(); sheet.scrollTop = 0; };
}
// The twinkle on the value pill of packs worth 2.00x or more (Great)
const twinkle = `<svg class="twinkle" viewBox="0 0 20 20" aria-hidden="true"><path d="M10 0Q11 9 20 10Q11 11 10 20Q9 11 0 10Q9 9 10 0Z"/></svg>`;
// The glow behind an item takes the main colour of its picture, so new pictures work by themselves. Reds lean to peach
const GLOW = {};
function glowOf(img) {
  const c = Object.assign(document.createElement("canvas"), { width: 24, height: 24 }).getContext("2d", { willReadFrequently: true });
  c.drawImage(img, 0, 0, 24, 24);
  const d = c.getImageData(0, 0, 24, 24).data;
  let x = 0, y = 0, sum = 0, solid = 0;
  for (let i = 0; i < d.length; i += 4) {
    const [r, g, b] = [d[i], d[i + 1], d[i + 2]], w = (Math.max(r, g, b) - Math.min(r, g, b)) * d[i + 3] / 65025;
    const a = Math.atan2(Math.sqrt(3) * (g - b), 2 * r - g - b);
    x += w * Math.cos(a); y += w * Math.sin(a); sum += w; solid += d[i + 3] / 255;
  }
  let h = Math.round(Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
  if (h < 24 || h > 330) h = 24;
  return [h, Math.round(Math.min(80, 25 + 130 * sum / (solid || 1))) + "%"];
}
// Toggle buttons: the navy pill slides from the old choice to the new one. Most lists redraw their buttons on a click, so the old
// place is noted first and the slide plays on whatever toggle is there afterwards. Clicking again mid-slide carries on from where the pill is
document.addEventListener("click", e => {
  const seg = e.target.closest?.(".seg"), on = '[aria-pressed="true"]';
  if (!seg || !e.target.closest("button") || matchMedia("(prefers-reduced-motion:reduce)").matches) return;
  const place = (s, el) => { const a = s.getBoundingClientRect(), b = el.getBoundingClientRect(); return { x: b.left - a.left, y: b.top - a.top, w: b.width, h: b.height }; };
  const all = () => [...document.querySelectorAll(".seg")], nth = all().indexOf(seg), old = seg.querySelector(on);
  if (!old) return;
  const from = place(seg, seg.querySelector(".thumb") || old), was = [...seg.querySelectorAll("button")].indexOf(old), rest = getComputedStyle(seg.querySelector(`button:not(${on})`) || old).color;
  requestAnimationFrame(() => {
    const now = all()[nth], next = now?.querySelector(on);
    if (!next) return;
    const buttons = [...now.querySelectorAll("button")];
    if (buttons.indexOf(next) === was) return;
    now.querySelector(".thumb")?.remove();
    const to = place(now, next), thumb = document.createElement("i"), time = { duration: 340, easing: "cubic-bezier(.32,.72,0,1)" };
    const at = p => ({ transform: `translate(${p.x}px,${p.y}px)`, width: p.w + "px", height: p.h + "px" });
    thumb.className = "thumb";
    now.prepend(thumb);
    now.classList.add("sliding");
    next.animate({ color: [rest, "#fff"] }, time);
    buttons[was]?.animate({ color: ["#fff", rest] }, time);
    thumb.animate([at(from), at(to)], { ...time, fill: "forwards" }).onfinish = () => {
      if (!thumb.isConnected) return;
      thumb.remove(); now.classList.remove("sliding");
    };
  });
}, true);
// Goes inside the tag of a circle that holds an item picture. Known colours are there from the start, new ones arrive with the picture
const glow = src => ` data-glow="${esc(src)}"${GLOW[src] ? ` style="--h:${GLOW[src][0]};--s:${GLOW[src][1]}"` : ""}`;
document.addEventListener("load", e => {
  const src = e.target.matches?.("[data-glow] > img") && e.target.getAttribute("src");
  if (!src || GLOW[src] || src !== e.target.parentNode.dataset.glow) return;
  try { GLOW[src] = glowOf(e.target); } catch { return; }
  document.querySelectorAll("[data-glow]").forEach(p => { if (p.dataset.glow === src) { p.style.setProperty("--h", GLOW[src][0]); p.style.setProperty("--s", GLOW[src][1]); } });
}, true);
// Pack tiles with search, sorting and category chips, used by the Regular packs page. rows: packFamilies(scored, true).
// ?pack=NAME&price=N in the address opens that pack straight away. plain (optional) is for an event with a few packs: no search or sorting,
// and a pack without choices opens downward in its tile instead of in the panel
function packShelf(root, rows, title, sort, plain) {
  rows.forEach(packExtras);
  const cats = [...new Set(rows.map(r => r.category))], sorts = [["name", "Name", 1], ["lo", "Price", 1], ["best", "Best ratio", -1]];
  let cat = "", key = sort, dir = sorts.find(x => x[0] === sort)[2], q = "";
  root.innerHTML = `<div class="tiles-head"><div><h2>${title}</h2><p>${plain ? "Tap a pack to see what is inside and what it is worth." : "Tap a pack to choose an item and price, and see what it is worth."}</p></div>
    ${plain ? '<button type="button" class="fold-all">Expand all</button>' : `<input type="search" placeholder="Search packs or items" aria-label="Search packs or items">
    <div class="seg" role="group" aria-label="Sort by">${sorts.map(([k, l]) => `<button type="button" data-k="${k}">${l} <span aria-hidden="true"></span></button>`).join("")}</div>`}</div>
    ${cats.length > 1 ? `<div class="cat-row" role="group" aria-label="Filter by category">${["", ...cats].map(c => `<button type="button" class="chip" data-cat="${esc(c)}">${c ? esc(c) : "All"} <span class="dim">${c ? rows.filter(r => r.category === c).length : rows.length}</span></button>`).join("")}</div>` : ""}
    <ul class="item-tiles${plain ? " few" : ""}"></ul>`;
  const grid = root.querySelector(".item-tiles");

  const folds = r => plain && r.variants.length === 1;
  // What is inside, for a tile that opens downward
  const inside = v => `<div class="more" id="in-${slug(v.name)}"><div><p class="key"><span>What’s inside</span><span>Worth at regular prices</span></p><ul>${v.lines.map(l => `<li><img src="${itemImg(l.item)}" alt="" width="28" height="28" loading="lazy"><span><strong>${esc(l.item)}</strong><span>× ${l.qty.toLocaleString()}<b>${l.worth == null ? "unpriced" : money(l.worth)}</b></span></span></li>`).join("")}</ul>
    <p>Total worth <b>${money(v.worth)}${v.missing.length ? "+" : ""}</b></p></div></div>`;
  const draw = () => {
    const list = rows.filter(r => (!cat || r.category === cat) && r.find.includes(q))
      .sort((a, b) => (key === "name" ? a.name.localeCompare(b.name, "en", { numeric: true }) : a[key] - b[key]) * dir || a.name.localeCompare(b.name));
    grid.innerHTML = list.map(r => `<li class="item-tile pack-tile"><span class="pic n${r.pics.length}"${glow(r.pics[0])}>${r.pics.map(s => `<img src="${s}" alt="" width="60" height="60" loading="lazy">`).join("")}</span>
      <button type="button" class="name" data-i="${rows.indexOf(r)}" ${folds(r) ? `aria-expanded="false" aria-controls="in-${slug(r.variants[0].name)}"` : 'aria-haspopup="dialog"'}>${esc(r.name)}</button>${folds(r) ? `<span class="soft-btn fold" aria-hidden="true">${icon("down")}</span>` : ""}
      <span class="src">${r.sum || (plain ? r.items.length + " items" : cats.length > 1 ? esc(r.category) : "One option")}</span>
      <span class="foot"><strong>${range(r.lo, r.hi)}</strong><span class="ratio${r.best >= 1.5 ? " good" : ""}">${r.best >= 2 ? twinkle : ""}${r.best.toFixed(2)}x</span></span>${folds(r) ? inside(r.variants[0]) : ""}</li>`).join("") || '<li class="dim none">No packs match that search.</li>';
    root.querySelectorAll(".seg button").forEach(b => { const on = b.dataset.k === key; b.setAttribute("aria-pressed", on); b.lastElementChild.textContent = on ? (dir === 1 ? "↑" : "↓") : ""; });
    root.querySelectorAll(".chip").forEach(c => c.dataset.cat === cat ? c.setAttribute("aria-current", "true") : c.removeAttribute("aria-current"));
  };
  // On an event's page the address keeps the event
  const e = new URLSearchParams(location.search).get("e"), at = e ? `?e=${encodeURIComponent(e)}` : "";
  const openPack = packSheet(root, null, v => history.replaceState(null, "", v ? `${at ? at + "&" : "?"}pack=${encodeURIComponent(v.name)}&price=${v.price}` : location.pathname + at));

  // Opens or closes tiles, and keeps the "Expand all" button in step
  const all = root.querySelector(".fold-all"), names = () => [...grid.querySelectorAll(".name[aria-expanded]")], isOpen = b => b.getAttribute("aria-expanded") === "true";
  const fold = (list, on) => { list.forEach(b => b.setAttribute("aria-expanded", on)); all.textContent = names().every(isOpen) ? "Collapse all" : "Expand all"; };
  all?.addEventListener("click", () => fold(names(), !names().every(isOpen)));

  root.querySelector("input")?.addEventListener("input", e => { q = e.target.value.trim().toLowerCase(); draw(); });
  root.addEventListener("click", e => {
    const s = e.target.closest(".seg button"), c = e.target.closest(".chip"), t = e.target.closest(".pack-tile .name");
    if (s) { const k = s.dataset.k; dir = k === key ? -dir : sorts.find(x => x[0] === k)[2]; key = k; draw(); }
    if (c) { cat = c.dataset.cat; draw(); }
    if (t && t.hasAttribute("aria-expanded")) fold([t], !isOpen(t));
    else if (t) { const r = rows[+t.dataset.i]; openPack(r, r.levels[0]?.variants[0] || r.variants[0]); }
  });
  draw();
  // The same name can be sold at several prices: use the price in the link, else the one that sets an item's value
  const params = new URLSearchParams(location.search);
  const open = (want, price) => {
    const hit = want && rows.find(r => r.variants.some(v => v.name === want));
    if (hit && folds(hit)) fold([grid.querySelector(`[data-i="${rows.indexOf(hit)}"]`)], true);
    else if (hit) { const same = hit.variants.filter(v => v.name === want); openPack(hit, same.find(v => v.price === price) || same.find(v => v.lines.some(l => l.base)) || same[0]); }
  };
  open(params.get("pack"), +params.get("price"));
  return open;
}

// The free reward for buying every pack of an event: what you can pick, with the most valuable one marked. A number in its name
// ("Buy all 5 days") is how many packs that takes; once they are all in the sheet, the total for the whole set is shown too
function rewardCard(el, reward, packs) {
  const need = +(reward.name.match(/\d+/) || [packs.length])[0], top = Math.max(0, ...reward.lines.map(l => l.worth || 0));
  const differ = reward.lines.some(l => (l.worth || 0) < top), paid = packs.reduce((a, p) => a + p.price, 0), all = packs.reduce((a, p) => a + p.worth, 0) + top;
  el.innerHTML = `<section class="card reward"><h2>${esc(reward.name)}, get a free reward</h2><p>${reward.lines.length > 1 ? "Pick one of these once you have every pack." : "You get this once you have every pack."} The dollar amount is what it is worth at regular prices.</p>
    <ul class="pack-cards">${reward.lines.map(l => { const best = differ && l.worth === top; return `<li><a class="pack-card" href="finder.html?item=${encodeURIComponent(l.item)}"><span class="disc"${glow(itemImg(l.item))}><img src="${itemImg(l.item)}" alt="" width="54" height="54"></span><span class="worth${best ? " good" : ""}">${l.worth == null ? "unpriced" : (best ? "Best, " : "") + money(l.worth)}</span><strong>${esc(l.item)}</strong><span>× ${l.qty.toLocaleString()}</span></a></li>`; }).join("")}</ul>
    ${packs.length >= need && top ? `<p class="set">All ${need} packs cost <b>${money(paid)}</b> and are worth <b>${money(all)}</b> with the best reward, or <b>${(all / paid).toFixed(2)}x</b>.</p>` : ""}</section>`;
}

// When the rotational packs are in and out of the store. rules: rows of data/rotation.csv (pack, start, end, every), one per pack:
// any one run of it and how often that comes back. This has nothing to do with the events tab.
// fams: the pack families on the page. Each one that rotates gets .rota = {on, text, back}; its pop-up shows the text under the price
const ROTA_AHEAD = 6; // months
function rotationPacks(fams, rules) {
  const k = s => String(s || "").trim().toLowerCase(), day = 864e5, now = Date.now();
  const today = new Date(now), until = Date.UTC(today.getUTCFullYear(), today.getUTCMonth() + ROTA_AHEAD + 1, 1);
  const wd = d => d.toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" });
  const packs = fams.filter(f => /rotat/i.test(f.category)).map(f => ({ name: f.name, fam: f, runs: [] }));
  rules.forEach(r => {
    const start = parseDate(r.start), end = parseDate(r.end, true);
    if (!r.pack || !start) return;
    const n = k(r.pack), fam = fams.find(f => k(f.name) === n) || fams.find(f => f.variants.some(v => k(v.name).startsWith(n)));
    let p = packs.find(p => fam ? p.fam === fam : k(p.name) === n);
    if (!p) packs.push(p = { name: fam ? fam.name : r.pack, fam, runs: [] });
    // "2 weeks" or a number of days; blank means it does not come back
    const every = num(r.every) * (/w/i.test(r.every) ? 7 : 1);
    if (!(every >= 1) || !end) return p.runs.push({ start, end });
    p.repeats = true;
    // Back before it leaves: it never goes out, it only resets
    if (every * day <= end - start + 1) p.always = "Resets every " + (every === 7 ? wd(start) : every + " days");
    p.cadence = (every % 7 ? `Every ${every} days` : every === 7 ? "Every week" : `Every ${every / 7} weeks`) + (every % 7 ? "" : wd(start) === wd(end) ? ", " + wd(start) : `, ${wd(start)} to ${wd(end)}`);
    for (let t = 0; +start + t < until; t += every * day) p.runs.push({ start: new Date(+start + t), end: new Date(+end + t) });
  });
  const short = d => d.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
  let tone = 0;
  packs.forEach(p => {
    p.tone = p.always ? "none" : tone++ % 8; p.runs.sort((a, b) => a.start - b.start);
    const on = p.runs.find(r => r.start <= now && (!r.end || r.end >= now)), next = p.runs.find(r => r.start > now), last = p.runs.filter(r => r.end && r.end < now).pop();
    p.on = !!on;
    p.status = p.always && on ? "Always in the store" : on ? (on.end ? "In rotation until " + short(on.end) : "In rotation since " + short(on.start)) : next ? "Out, back " + short(next.start) : last ? "Out since " + shortDate(last.end) : "No dates yet";
    if (p.fam && p.runs.length) p.fam.rota = { on: p.on, back: next && !on ? "back " + short(next.start) : "", text: p.always && on ? "Always in the store." : on ? "In the store now" + (on.end ? `, until ${short(on.end)}.` : ".") : "Not in the store right now." + (next ? ` Back ${short(next.start)}.` : "") };
  });
  return packs.sort((a, b) => !!a.always - !!b.always || b.on - a.on || a.name.localeCompare(b.name));
}
// Their calendar, only on the Regular packs page. packs: from rotationPacks; open(name) opens a pack
function rotationCalendar(el, packs, open) {
  if (!packs.length) return;
  const day = 864e5, now = Date.now(), short = d => d.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

  // A run with no end date is drawn up to today
  const stop = r => r.end || new Date(Math.max(now, +r.start)), all = packs.flatMap(p => p.runs), month = d => { d = new Date(d); return d.getUTCFullYear() * 12 + d.getUTCMonth(); };
  const lo = Math.min(month(now), ...all.map(r => month(r.start))), hi = Math.max(month(now) + (packs.some(p => p.repeats) ? ROTA_AHEAD : 0), ...packs.filter(p => !p.repeats).flatMap(p => p.runs).map(r => month(stop(r))));
  let cur = month(now);
  el.className = "card rota";
  el.setAttribute("aria-labelledby", "rota-h");
  el.innerHTML = `<div class="card-head"><div><h2 id="rota-h">Rotational packs</h2><p>These packs come and go on a regular schedule. Upcoming dates are worked out from that pattern.</p></div></div>
    <div class="rota-in"><div class="rota-cal"><div class="rota-nav"><button type="button" class="soft-btn prev" aria-label="Month before">${icon("go")}</button><strong aria-live="polite"></strong><button type="button" class="soft-btn next" aria-label="Month after">${icon("go")}</button></div><div class="rota-days" aria-hidden="true"></div></div><ul class="rota-list"></ul></div>`;
  const paint = () => {
    const y = Math.floor(cur / 12), mo = cur % 12, first = Date.UTC(y, mo, 1), days = new Date(Date.UTC(y, mo + 1, 0)).getUTCDate(), lead = new Date(first).getUTCDay();
    el.querySelector(".rota-nav strong").textContent = new Date(first).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
    el.querySelector(".prev").disabled = cur <= lo; el.querySelector(".next").disabled = cur >= hi;
    // Only packs that are in this month take up a line in the day boxes
    const inMonth = r => r.start < first + days * day && stop(r) >= first, lanes = [];
    // Packs that are never in on the same day share a line, so the calendar stays small. One that never goes out needs no line
    packs.map(p => p.always ? [] : p.runs.filter(inMonth)).forEach((runs, i) => {
      if (!runs.length) return;
      const free = lanes.find(l => !l.some(x => runs.some(r => r.start <= stop(x.r) && x.r.start <= stop(r))));
      const own = runs.map(r => ({ r, p: packs[i] }));
      free ? free.push(...own) : lanes.push(own);
    });
    el.querySelector(".rota-days").innerHTML = ["S", "M", "T", "W", "T", "F", "S"].map(d => `<b>${d}</b>`).join("") + "<span></span>".repeat(lead) +
      Array.from({ length: days }, (_, i) => {
        const at = first + i * day, today = now >= at && now < at + day;
        return `<div${today ? ' class="today"' : ""}><em>${i + 1}</em>${lanes.map(l => {
          const { r, p } = l.find(({ r }) => r.start < at + day && stop(r) >= at) || {};
          return `<i class="${r ? `tone${p.tone}${+r.start === at ? " from" : ""}${r.end && r.end < at + day ? " to" : ""}` : ""}"></i>`;
        }).join("")}</div>`;
      }).join("");
    el.querySelector(".rota-list").innerHTML = packs.map(p => {
      const here = p.runs.filter(inMonth).map(r => `${short(r.start)} – ${r.end ? short(r.end) : "now"}`).join(", ");
      return `<li><i class="tone${p.tone}"></i><div>${p.fam ? `<button type="button" data-pack="${esc(p.fam.variants[0].name)}">${esc(p.name)}</button>` : `<strong>${esc(p.name)}</strong>`}<span${p.on ? ' class="on"' : ""}>${p.status}</span>${p.cadence ? `<span>${p.always || p.cadence}</span>` : ""}${here && !p.always ? `<span>This month: ${here}</span>` : ""}</div></li>`;
    }).join("").replaceAll("This month:", cur === month(now) ? "This month:" : new Date(first).toLocaleDateString("en-US", { month: "long", timeZone: "UTC" }) + ":");
  };
  el.addEventListener("click", e => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.pack) return open(b.dataset.pack);
    cur += b.classList.contains("next") ? 1 : -1; paint();
  });
  paint();
}

// Shops with their own picture; add a line here (lowercase name) for a new one. A round picture named images/shop-... fills its whole circle
const SHOP_IMAGES = { "arena": "images/shop-arena.webp", "alliance championship": "images/shop-alliancechamp.webp", "swordland": "images/shop-swordland.webp", "tidal shop": "images/shop-tidalshop.webp", "kingdom of power": "images/shop-kingdomofpower.webp", "trial shop": "images/shop-trialshop.webp", "prestige shop": "images/shop-prestige.webp" };
// One picture per shop: its own picture, else its best item that no earlier shop in the list is using, so the pictures stay different. shops: [shopData]
function shopFaces(shops) {
  const used = new Set();
  return shops.map(s => {
    const pics = s.order.map(r => itemImg(r.item)), face = pics.find(p => !used.has(p)) || pics[0];
    used.add(face);
    return SHOP_IMAGES[String(s.name).trim().toLowerCase()] || face;
  });
}

// Event dates follow the game's UTC reset: a start date begins at 00:00 UTC, an end date runs until 23:59 UTC
function parseDate(v, endOfDay) {
  if (!v) return null;
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(v.trim());
  const p = iso ? null : new Date(v);
  if (p && isNaN(p)) return null;
  const [y, m, day] = iso ? [+iso[1], +iso[2] - 1, +iso[3]] : [p.getFullYear(), p.getMonth(), p.getDate()];
  return new Date(endOfDay ? Date.UTC(y, m, day, 23, 59, 59, 999) : Date.UTC(y, m, day));
}
const shortDate = d => d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

// meta: a row from the events tab (or undefined). Returns {state: active|upcoming|past, label, start, end}
function eventStatus(meta) {
  const start = meta ? parseDate(meta.start) : null, end = meta ? parseDate(meta.end, true) : null;
  const now = new Date();
  if (end && now > end) return { state: "past", label: "Ended " + shortDate(end), start, end };
  if (start && now < start) return { state: "upcoming", label: "Starts " + shortDate(start), start, end };
  return { state: "active", label: end ? "Active until " + shortDate(end) : "Active", start, end };
}
const stateRank = { active: 0, upcoming: 1, past: 2 };

// Top bar calendar button: badge with the number of active events, popup listing them
function eventBell() {
  document.querySelector(".page-head").insertAdjacentHTML("afterbegin",
    `<div class="topbar"><span class="site-name">Mira’s KS Value Guide</span><span class="kd-chip">#1584 · ${new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }).toUpperCase()} UTC</span></div>`);
  // The search and calendar buttons float over the page, so they stay in reach while scrolling
  document.querySelector(".side").insertAdjacentHTML("afterend",
    `<div class="floatbar">
      <div class="bell-wrap"><button type="button" class="bell" id="search-btn" aria-haspopup="dialog" aria-expanded="false" aria-controls="searchpop" aria-label="Search the guide">${icon("search")}</button>
      <div class="evpop searchpop" id="searchpop" role="dialog" aria-label="Search the guide" hidden><div class="evpop-head"><input type="search" placeholder="Search items, packs and pages" aria-label="Search items, packs and pages" autocomplete="off"><button type="button" class="evpop-x" aria-label="Close">${icon("close")}</button></div><div class="evpop-body" aria-live="polite"></div></div></div>
      <div class="bell-wrap"><button type="button" class="bell" id="cal-btn" aria-haspopup="dialog" aria-expanded="false" aria-controls="evpop" aria-label="Active events">${icon("cal")}<span class="badge" hidden></span></button>
      <div class="evpop" id="evpop" role="dialog" aria-label="Active events" hidden><div class="evpop-head"><strong>Active events</strong><button type="button" class="evpop-x" aria-label="Close">${icon("close")}</button></div><div class="evpop-body"><p class="dim">Loading…</p></div></div></div></div>`);
  const btn = document.getElementById("cal-btn"), pop = document.getElementById("evpop"), badge = btn.querySelector(".badge");
  popover(btn, pop, pop.querySelector(".evpop-x"));

  Promise.all([get("events").catch(() => ({ events: [] })), get("shops").catch(() => ({ shops: [] })), get("popups").catch(() => ({ popups: [] }))])
  .then(([{ events }, { shops }, { popups }]) => {
    const k = s => (s || "").trim().toLowerCase();
    const pageFor = name => {
      const n = k(name), all = [...shops, ...popups];
      if (all.some(x => k(x.recurring) === n)) return "recurring.html?e=" + encodeURIComponent(name.trim());
      if (all.some(x => k(x.event) === n)) return "event.html?e=" + encodeURIComponent(name.trim());
      return "";
    };
    const list = events.map(e => ({ ...e, st: eventStatus(e), page: pageFor(e.event) })).filter(e => e.st.state !== "past");
    const now = list.filter(e => e.st.state === "active").sort((a, b) => (a.st.end || Infinity) - (b.st.end || Infinity));
    const soon = list.filter(e => e.st.state === "upcoming").sort((a, b) => a.st.start - b.st.start);
    if (now.length) { badge.textContent = now.length; badge.hidden = false; }
    const row = e => `<li class="ev ${e.st.state}"><span class="ev-dot"></span><div class="ev-main"><strong>${esc(e.event)}</strong><span class="dim">${esc(e.st.label)}</span>
      <span class="ev-links">${e.page ? `<a href="${e.page}">Values</a>` : ""}${e.simulator ? `<a href="${esc(e.simulator)}" target="_blank" rel="noopener">Simulator</a>` : ""}</span></div></li>`;
    pop.querySelector(".evpop-body").innerHTML =
      (now.length ? `<ul class="evlist">${now.map(row).join("")}</ul>` : `<p class="dim">No events running right now.</p>`) +
      (soon.length ? `<p class="ev-sub">Coming up</p><ul class="evlist">${soon.map(row).join("")}</ul>` : "");
  });
}

// A floating button that opens a panel. Clicking elsewhere or pressing Escape closes it
function popover(btn, pop, focusEl, onOpen) {
  const setOpen = o => { pop.hidden = !o; btn.setAttribute("aria-expanded", String(o)); if (o) { focusEl.focus(); if (onOpen) onOpen(); } };
  btn.addEventListener("click", () => setOpen(pop.hidden));
  pop.querySelector(".evpop-x").addEventListener("click", () => { setOpen(false); btn.focus(); });
  document.addEventListener("click", e => { if (!pop.hidden && !pop.contains(e.target) && !btn.contains(e.target)) setOpen(false); });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && !pop.hidden) { setOpen(false); btn.focus(); } });
}

// Search button: finds items, packs and pages from anywhere in the guide. The sheet is only read once it is opened
function siteSearch(pages) {
  const btn = document.getElementById("search-btn"), pop = document.getElementById("searchpop"), input = pop.querySelector("input"), body = pop.querySelector(".evpop-body");
  let all = pages, loading;
  const show = () => {
    const q = input.value.trim().toLowerCase();
    if (!q) { body.innerHTML = '<p class="dim">Try “truegold” or the name of a pack.</p>'; return; }
    // Names that start with the search come first; items, then pages, then packs within that
    const hits = all.filter(x => x.name.toLowerCase().includes(q)).sort((a, b) => b.name.toLowerCase().startsWith(q) - a.name.toLowerCase().startsWith(q)).slice(0, 8);
    body.innerHTML = hits.length
      ? `<ul class="hits">${hits.map(x => `<li><a href="${esc(x.href)}">${x.kind === "Item" ? `<img class="item-img" src="${itemImg(x.name)}" alt="">` : `<span class="item-img">${icon(x.kind === "Page" ? "go" : "gift")}</span>`}<span><strong>${esc(x.name)}</strong><span class="dim">${x.note || x.kind}</span></span></a></li>`).join("")}</ul>`
      : `<p class="dim">${loading === "done" ? "Nothing matches that. Try a shorter word." : "Loading items and packs…"}</p>`;
  };
  const load = () => {
    if (loading) return;
    loading = "busy";
    Promise.all([unitValues().catch(() => ({})), get("packs").catch(() => ({ packs: [] })), get("popups").catch(() => ({ popups: [] }))]).then(([m, { packs }, { popups }]) => {
      const popHref = p => p.recurring ? "recurring.html?e=" + encodeURIComponent(p.recurring) : p.event ? "event.html?e=" + encodeURIComponent(p.event) : "packs.html";
      all = [
        ...Object.entries(m).map(([name, v]) => ({ name, kind: "Item", note: fmtUnit(v.unit) + " each", href: "finder.html?item=" + encodeURIComponent(name) })),
        ...pages,
        ...packs.map(p => ({ name: p.name, kind: "Pack", note: "Regular pack, " + fmt(p.price, 2), href: `packs.html?pack=${encodeURIComponent(p.name)}&price=${p.price}` })),
        ...popups.map(p => ({ name: p.name, kind: "Pack", note: esc(p.event || p.recurring || "Pop-up pack") + ", " + fmt(p.price, 2), href: popHref(p) }))
      ];
      loading = "done"; show();
    });
  };
  input.addEventListener("input", show);
  input.addEventListener("keydown", e => { if (e.key === "Enter") body.querySelector("a")?.click(); });
  // Phones: the keyboard covers part of the screen, so tell the styles how much is still visible
  const seen = () => pop.style.setProperty("--seen", visualViewport.height + "px");
  if (window.visualViewport) { seen(); visualViewport.addEventListener("resize", seen); }
  popover(btn, pop, input, () => { load(); show(); });
}
