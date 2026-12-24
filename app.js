const fmt = (n, d = 4) => (n == null ? "unpriced" : "$" + n.toFixed(d));
// Value of one item: very cheap ones (like Gold) get extra decimals instead of showing as $0.0000
const fmtUnit = n => n > 0 && n < 0.001 ? "$" + n.toFixed(6) : fmt(n);

// Loading the sheet and working out item values live in values.js, shared with other sites
const { num, parseCSV, table, get, unitValues } = window.KSValues;

window.addEventListener("unhandledrejection", e =>
  document.querySelector("main").insertAdjacentHTML("afterbegin",
    `<p class="bad">Couldn't load the data: ${e.reason.message}. Check the links in config.js.</p>`));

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
  cal: '<rect x="4" y="5" width="16" height="15" rx="2.5"/><path d="M4 10h16M9 3v4M15 3v4"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  home: '<path d="M4 11l8-7 8 7v9a1 1 0 01-1 1h-4v-6H9v6H5a1 1 0 01-1-1z"/>',
  go: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  box: '<path d="M4 8l8-4 8 4v8l-8 4-8-4z"/><path d="M4 8l8 4 8-4M12 12v8"/>',
  search: '<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5"/>',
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
  document.body.classList.add("t3");
  const pages = [
    ["index.html", "Dashboard", "home", "Track what Kingshot packs, shops and events are really worth."],
    ["event.html", "Seasonal events", "star", "Holiday and limited-time events, each with its currency shop and pop-up packs."],
    ["recurring.html", "Recurring events", "repeat", "Events that come back on a rotation, with their currency shops ranked by dollars of value per token and their pop-up packs."],
    ["shops.html", "Permanent event shops", "bag", "Currency shops that are always available, ranked by dollars of value per token."],
    ["popups.html", "Pop-up packs", "gift", "How special event packs compare with the same contents at regular prices."],
    ["packs.html", "Regular packs", "box", "Every regular pack and what is inside. A base pack sets the value of an item."],
    ["finder.html", "Item finder", "search", "Pick an item to find the best value pack and shop for it right now."],
    ["build.html", "Pack builder", "calc", "Type in a pack's items and price to see how it compares with regular packs."],
    ["masterlist.html", "Masterlist", "list", "What every upgrade item is worth in dollars, based on regular packs."],
    ["others.html", "Other Pages by Mira", "link", "More Kingshot tools I built.", true],
    ["https://mirakingshot.github.io/", "My other projects", "ext", ""]
  ];
  const cur = pages.find(p => p[0] === active);
  const logo = `<svg class="logo" viewBox="0 0 32 32" aria-hidden="true"><path d="M16 3l11 8-11 18L5 11z" fill="#c2335f"/><path d="M5 11h22L16 29z" fill="#ffb3c3"/><path d="M16 3l5 8H11z" fill="#f0708f"/></svg>`;
  document.body.insertAdjacentHTML("afterbegin",
    `<aside class="side"><div class="brand">${logo}<span>Mira’s KS<small>Value Guide</small></span></div>
    <button type="button" class="menu-btn" aria-expanded="false" aria-controls="site-nav" aria-label="Menu">${icon("menu")}</button>
    <nav id="site-nav" aria-label="Pages">${pages.filter(p => !p[4]).map(([h, t, i]) => `<a href="${h}" title="${t}"${h === active ? " aria-current=page" : ""}${/^https?:/.test(h) ? ' class="ext" target="_blank" rel="noopener"' : ""}>${icon(i)}${t}</a>`).join("")}</nav>
    <p class="tagline">built on #1584 pack data</p></aside>`);
  document.querySelector("main").insertAdjacentHTML("afterbegin",
    `<header class="page-head">${sky(active === "index.html")}<p class="eyebrow">Mira’s KS Value Guide</p><h1>${cur[1]}</h1><p class="sub">${cur[3]}</p></header><div class="stats" id="stats"></div>`);
  document.querySelector("main").insertAdjacentHTML("beforeend", `<footer class="credits">made with love by <a href="https://mirakingshot.github.io/">Mira [238339221]</a></footer>`);
  // Phones: the page links sit behind the menu button
  const side = document.querySelector(".side"), menu = side.querySelector(".menu-btn");
  const setMenu = o => { side.classList.toggle("open", o); menu.setAttribute("aria-expanded", String(o)); };
  menu.addEventListener("click", () => setMenu(!side.classList.contains("open")));
  document.addEventListener("click", e => { if (!e.target.closest(".menu-btn, #site-nav")) setMenu(false); });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && side.classList.contains("open")) { setMenu(false); menu.focus(); } });
  if (active === "index.html") lanternPlay(document.querySelector(".page-head"));
  eventBell();
  siteSearch();
}

// Row of result boxes under the page title, used by the Pack builder. list: [[label, value, iconKey, tone("" | "pink" | "peach")]]
function stats(list) {
  document.getElementById("stats").innerHTML = list.map(([l, v, i, t]) =>
    `<div class="stat ${t || ""}"><span class="tile">${icon(i)}</span><div><p>${l}</p><strong>${v}</strong></div></div>`).join("");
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
    fams.get(g).variants.push({ ...r, option: option || r.name });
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
    return { item: x.item, tier: x.tier, tokens: x.tokens, qty, unit: u, value, perToken: value == null ? null : value / x.tokens, pick: !!x.pick, f2p: !!x.f2p };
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
// The numbered item list used by the permanent and event shops. show(shopData) fills the view; the chosen sort is kept
function shopList(view) {
  const sorts = [["perToken", "Best value", -1], ["tokens", "Tokens", 1], ["item", "Name", 1]];
  let shop, tier = -1, key = "perToken", dir = -1;
  const paint = () => {
    const v = tier < 0 ? shop.all : shop.tiers[tier], x = r => key === "item" ? r.item.toLowerCase() : r[key];
    const cost = r => `${r.tokens.toLocaleString()} tokens${r.qty !== 1 ? " for " + r.qty.toLocaleString() : ""}${tier < 0 && r.tier ? ", " + esc(r.tier) : ""}`;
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
  return `<div class="event-tiles">${list.map(e => `<a class="event-tile ${e.undated ? "undated" : e.st.state}" href="${page}?e=${encodeURIComponent(e.name)}"><strong>${esc(e.name)}</strong><span class="holds">${holds(e)}</span>${e.undated ? "" : `<span class="when" title="${esc(e.st.label)}">${eventWhen(e.st)}</span>`}<img src="${face(e)}" alt="" width="84" height="84"></a>`).join("")}</div>`;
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
    sheet.innerHTML = `<div class="pack-hero"><div><h2 id="pack-h">${esc(fam.name)}</h2><p class="hero-price">${money(v.price)}</p>${v.limit ? `<p>Limit ${esc(v.limit)}</p>` : ""}</div><span class="moon"><img src="${itemImg(item)}" alt="" width="86" height="86"></span><button type="button" class="evpop-x" aria-label="Close">${icon("close")}</button></div>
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
// Pack tiles with search, sorting and category chips, used by the Regular and Pop-up packs pages. rows: packFamilies(scored, true).
// ?pack=NAME&price=N in the address opens that pack straight away
function packShelf(root, rows, title, sort) {
  rows.forEach(packExtras);
  const cats = [...new Set(rows.map(r => r.category))], sorts = [["name", "Name", 1], ["lo", "Price", 1], ["best", "Best ratio", -1]];
  let cat = "", key = sort, dir = sorts.find(x => x[0] === sort)[2], q = "";
  root.innerHTML = `<div class="tiles-head"><div><h2>${title}</h2><p>Tap a pack to choose an item and price, and see what it is worth.</p></div>
    <input type="search" placeholder="Search packs or items" aria-label="Search packs or items">
    <div class="seg" role="group" aria-label="Sort by">${sorts.map(([k, l]) => `<button type="button" data-k="${k}">${l} <span aria-hidden="true"></span></button>`).join("")}</div></div>
    ${cats.length > 1 ? `<div class="cat-row" role="group" aria-label="Filter by category">${["", ...cats].map(c => `<button type="button" class="chip" data-cat="${esc(c)}">${c ? esc(c) : "All"} <span class="dim">${c ? rows.filter(r => r.category === c).length : rows.length}</span></button>`).join("")}</div>` : ""}
    <ul class="item-tiles"></ul>`;
  const grid = root.querySelector(".item-tiles");

  const draw = () => {
    const list = rows.filter(r => (!cat || r.category === cat) && r.find.includes(q))
      .sort((a, b) => (key === "name" ? a.name.localeCompare(b.name, "en", { numeric: true }) : a[key] - b[key]) * dir || a.name.localeCompare(b.name));
    grid.innerHTML = list.map(r => `<li class="item-tile pack-tile"><span class="pic n${r.pics.length}">${r.pics.map(s => `<img src="${s}" alt="" width="60" height="60" loading="lazy">`).join("")}</span>
      <button type="button" class="name" data-i="${rows.indexOf(r)}" aria-haspopup="dialog">${esc(r.name)}</button>
      <span class="src">${r.sum || (cats.length > 1 ? esc(r.category) : "One option")}</span>
      <span class="foot"><strong>${range(r.lo, r.hi)}</strong><span class="ratio">${r.best.toFixed(2)}x</span></span></li>`).join("") || '<li class="dim none">No packs match that search.</li>';
    root.querySelectorAll(".seg button").forEach(b => { const on = b.dataset.k === key; b.setAttribute("aria-pressed", on); b.lastElementChild.textContent = on ? (dir === 1 ? "↑" : "↓") : ""; });
    root.querySelectorAll(".chip").forEach(c => c.dataset.cat === cat ? c.setAttribute("aria-current", "true") : c.removeAttribute("aria-current"));
  };
  const openPack = packSheet(root, null, v => history.replaceState(null, "", v ? `?pack=${encodeURIComponent(v.name)}&price=${v.price}` : location.pathname));

  root.querySelector("input").addEventListener("input", e => { q = e.target.value.trim().toLowerCase(); draw(); });
  root.addEventListener("click", e => {
    const s = e.target.closest(".seg button"), c = e.target.closest(".chip"), t = e.target.closest(".pack-tile .name");
    if (s) { const k = s.dataset.k; dir = k === key ? -dir : sorts.find(x => x[0] === k)[2]; key = k; draw(); }
    if (c) { cat = c.dataset.cat; draw(); }
    if (t) { const r = rows[+t.dataset.i]; openPack(r, r.levels[0]?.variants[0] || r.variants[0]); }
  });
  draw();
  // The same name can be sold at several prices: use the price in the link, else the one that sets an item's value
  const params = new URLSearchParams(location.search), want = params.get("pack"), hit = want && rows.find(r => r.variants.some(v => v.name === want));
  if (hit) { const same = hit.variants.filter(v => v.name === want); openPack(hit, same.find(v => v.price === +params.get("price")) || same.find(v => v.lines.some(l => l.base)) || same[0]); }
}

// Shops with their own picture, such as their token; add a line here (lowercase name) for a new one
const SHOP_IMAGES = { "arena": "images/arena.png", "alliance championship": "images/alliancechamp.png", "swordland": "images/swordland.png", "tidal shop": "images/tidalshop.png", "kingdom of power": "images/kingdomofpower.png", "trial shop": "images/trialshop.png", "prestige shop": "images/prestige.png" };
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
    `<div class="topbar"><span class="kd-chip">#1584 · ${new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }).toUpperCase()} UTC</span></div>`);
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
function siteSearch() {
  const btn = document.getElementById("search-btn"), pop = document.getElementById("searchpop"), input = pop.querySelector("input"), body = pop.querySelector(".evpop-body");
  const pages = [...document.querySelectorAll("#site-nav a:not(.ext)")].map(a => ({ name: a.textContent, href: a.getAttribute("href"), kind: "Page" }));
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
      const popHref = p => p.recurring ? "recurring.html?e=" + encodeURIComponent(p.recurring) : p.event ? "event.html?e=" + encodeURIComponent(p.event) : "popups.html?pack=" + encodeURIComponent(p.name);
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
  popover(btn, pop, input, () => { load(); show(); });
}
