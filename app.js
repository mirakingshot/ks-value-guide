const fmt = (n, d = 4) => (n == null ? "unpriced" : "$" + n.toFixed(d));
const num = s => parseFloat(String(s).replace(/[$,\s]/g, ""));

function parseCSV(t) {
  const rows = []; let r = [], c = "", q = false;
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (q) { if (ch === '"') { if (t[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += ch; }
    else if (ch === '"') q = true;
    else if (ch === ",") { r.push(c); c = ""; }
    else if (ch === "\n" || ch === "\r") { if (ch === "\r" && t[i + 1] === "\n") i++; r.push(c); rows.push(r); r = []; c = ""; }
    else c += ch;
  }
  if (c || r.length) { r.push(c); rows.push(r); }
  const [h, ...b] = rows.filter(x => x.some(v => v.trim()));
  return b.map(x => Object.fromEntries(h.map((k, i) => [k.trim().toLowerCase(), (x[i] || "").trim()])));
}

// Each sheet tab is fetched once per page, even when the page and the events panel both ask for it
const tableCache = {};
function table(name) {
  return tableCache[name] ||= (async () => {
    const url = (window.SHEETS || {})[name] || `data/${name}.csv`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`the "${name}" sheet returned ${res.status}`);
    return parseCSV(await res.text());
  })();
}

async function get(name) {
  const rows = await table(name);
  if (name === "events") return { events: rows.filter(r => r.event) };
  if (name === "values")
    return { values: rows.filter(r => r.item).map(r => ({ item: r.item, qty: num(r.qty), usd: num(r.usd), source: r.source, superseded: /^(true|yes|1|x)$/i.test(r.superseded),
      basedOn: (r["based on"] || r.basedon || r.based_on || "").trim(), ratio: num(String(r.ratio || "").replace(/%$/, "")) / (/%\s*$/.test(r.ratio || "") ? 100 : 1) })) };
  if (name === "featured") return { featured: rows.filter(r => r.title) };
  // chests tab: chest, item, qty, chance. A blank chance is guaranteed; a chance is a percent as the game shows it
  // (0.5 or 0.5% both mean 0.5%).
  if (name === "chests") {
    const g = new Map();
    for (const r of rows.filter(r => r.chest && r.item)) {
      if (!g.has(r.chest)) g.set(r.chest, { name: r.chest, contents: [] });
      const q = num(r.qty), ch = num(String(r.chance || "").replace(/%/g, ""));
      g.get(r.chest).contents.push({ item: r.item, qty: q > 0 ? q : 1, chance: isFinite(ch) ? ch / 100 : null });
    }
    return { chests: [...g.values()] };
  }
  const groups = new Map();
  const key = name === "shops" ? "shop" : "pack";
  const yes = v => /^(true|yes|1|x)$/i.test(v || "");
  for (const r of rows.filter(r => r[key] && r.item)) {
    if (!groups.has(r[key])) groups.set(r[key], { name: r[key], price: num(r.price), limit: r.limit, event: r.event || "", recurring: (r.recurring || r.reoccuring || r.reoccurring || "").trim(), category: (r.category || "").trim(), group: (r.group || "").trim(), available: false, list: [] });
    const g = groups.get(r[key]), q = num(r.qty);
    if (yes(r.available)) g.available = true;
    g.list.push(name === "shops" ? { item: r.item, tokens: num(r.tokens), qty: q > 0 ? q : 1, tier: r.tier || "", pick: yes(r.pick), f2p: yes(r.f2p || r["f2p pick"]) }
      : name === "packs" ? { item: r.item, qty: q, base: yes(r.base), value: num(r.value) } : { item: r.item, qty: q });
  }
  if (name === "shops") return { shops: [...groups.values()].map(g => ({ name: g.name, event: g.event, recurring: g.recurring, items: g.list })) };
  if (name === "packs") return { packs: [...groups.values()].map(g => ({ name: g.name, price: g.price, limit: g.limit, category: g.category, group: g.group, contents: g.list })) };
  return { popups: [...groups.values()].map(g => ({ name: g.name, price: g.price, limit: g.limit, event: g.event, recurring: g.recurring, group: g.group, available: g.available, contents: g.list })) };
}

window.addEventListener("unhandledrejection", e =>
  document.querySelector("main").insertAdjacentHTML("afterbegin",
    `<p class="bad">Couldn't load the data: ${e.reason.message}. Check the links in config.js.</p>`));

// Item values, worked out in passes until nothing more can be priced:
// - values tab: the starting value per item (usd / qty).
// - packs tab: a row marked "base" replaces it. A base row's value is the dollars of the pack price given to that row
//   ("value" column). Left blank, the pack's blank base rows share what is left of the price once its other items are
//   priced, in equal dollars. Other rows linked to a blank base item ("based on", like Silver Goblet = 10% of Elite
//   Spices) are solved together with it.
// - "based on" + "ratio" in the values tab: worth ratio x one unit of another item, after that item is priced.
// - chests tab: a chest is worth the expected value of its contents (guaranteed rows count in full, rows with a chance
//   count chance x their worth). A chest that is itself a base item keeps its pack value.
// Anything that can't be worked out keeps its values-tab value.
async function unitValues() {
  const [{ values }, { packs }, { chests }] = await Promise.all([get("values"), get("packs").catch(() => ({ packs: [] })), get("chests").catch(() => ({ chests: [] }))]);
  const K = s => String(s || "").trim().toLowerCase();
  const fallback = {};
  // A row with a blank or broken usd/qty is unpriced rather than NaN (a linked row or chest can still be priced)
  for (const v of values) if (!v.superseded && isFinite(v.usd / v.qty)) fallback[v.item] = { unit: v.usd / v.qty, source: v.source };
  const linked = values.filter(v => !v.superseded && v.basedOn && isFinite(v.ratio));
  const linkOf = Object.fromEntries(linked.map(v => [K(v.item), v]));
  const label = p => p.name + (p.price ? ` ($${+p.price.toFixed(2)})` : "");
  const isBase = c => c.base && c.qty > 0;
  const based = packs.filter(p => p.contents.some(isBase));
  const baseKeys = new Set(based.flatMap(p => p.contents.filter(isBase).map(c => K(c.item))));
  let links = linked.filter(v => !baseKeys.has(K(v.item)));
  let pending = chests.filter(c => !baseKeys.has(K(c.name)) && c.contents.length);
  const derived = new Set([...links.map(v => K(v.item)), ...pending.map(c => K(c.name))]);
  const m = Object.fromEntries(Object.entries(fallback).filter(([k]) => !baseKeys.has(K(k)) && !derived.has(K(k))));
  const lookup = n => { const key = K(n); const hit = Object.keys(m).find(x => K(x) === key); return hit ? m[hit] : null; };

  const resolveLinks = () => {
    let any = false;
    links = links.filter(v => {
      const t = lookup(v.basedOn);
      if (!t) return true;
      m[v.item] = { unit: v.ratio * t.unit, source: `${+(v.ratio * 100).toFixed(2)}% of ${v.basedOn.trim()}`, of: v.basedOn.trim(), pack: t.pack };
      return (any = true, false);
    });
    return any;
  };
  // Expected value of a chest's contents, pricing what it can and listing the rest as missing
  const chestValue = c => {
    const lines = c.contents.map(x => { const t = lookup(x.item), odds = x.chance == null ? 1 : x.chance;
      return { item: x.item, qty: x.qty, chance: x.chance, unit: t ? t.unit : null, worth: t ? t.unit * x.qty * odds : null }; });
    const chanceTotal = c.contents.filter(x => x.chance != null).reduce((a, x) => a + x.chance, 0);
    return { lines, unit: lines.reduce((a, l) => a + (l.worth || 0), 0), missing: lines.filter(l => l.worth == null).map(l => l.item), chanceTotal };
  };
  // final=false waits until every content is priced; final=true settles for what is known
  const resolveChests = final => {
    let any = false;
    pending = pending.filter(c => {
      const v = chestValue(c);
      if (v.missing.length && !final) return true;
      // Partly priced: a values-tab value is safer than an undercount, if there is one
      const fb = v.missing.length && Object.keys(fallback).find(x => K(x) === K(c.name));
      m[c.name] = fb ? { ...fallback[fb], chest: v } : { unit: v.unit, source: "Chest contents", chest: v };
      return (any = true, false);
    });
    return any;
  };

  let todo = [];
  for (const p of based) {
    for (const c of p.contents) if (isBase(c) && isFinite(c.value)) m[c.item] = { unit: c.value / c.qty, source: label(p), pack: p.name };
    if (p.contents.some(c => isBase(c) && !isFinite(c.value))) todo.push(p);
  }
  // Follows "based on" links from an item until it reaches one of this pack's blank base rows: {item: row, coef}
  const chainTo = (name, blankByKey) => {
    let coef = 1;
    for (let i = 0; i < 20; i++) {
      const l = linkOf[K(name)];
      if (!l) return null;
      coef *= l.ratio; name = l.basedOn;
      if (blankByKey.has(K(name))) return { item: blankByKey.get(K(name)), coef };
    }
    return null;
  };
  // Each blank base row gets the same dollars D. Every other row is a known dollar amount or, when it is linked to a
  // blank base item, a multiple of D. So price = known + D x (blank rows + linked multiples). False if not solvable yet.
  const solvePack = p => {
    const blank = p.contents.filter(c => isBase(c) && !isFinite(c.value));
    const blankByKey = new Map(blank.map(c => [K(c.item), c]));
    let known = 0, perD = blank.length;
    for (const c of p.contents.filter(c => !blankByKey.has(K(c.item)))) {
      // A non-base row with a value (like "Other") counts as that many dollars
      if (isFinite(c.value)) { known += c.value; continue; }
      const t = lookup(c.item);
      if (t) { known += t.unit * c.qty; continue; }
      const ch = chainTo(c.item, blankByKey);
      if (!ch) return false;
      perD += ch.coef * c.qty / ch.item.qty;
    }
    const D = Math.max(0, p.price - known) / perD;
    blank.forEach(c => (m[c.item] = { unit: D / c.qty, source: label(p), pack: p.name }));
    return true;
  };

  for (let progress = true; (todo.length || links.length || pending.length) && progress;) {
    progress = resolveLinks() | resolveChests(false);
    todo = todo.filter(p => !(solvePack(p) && (progress = true)));
  }
  // Base packs that couldn't be worked out fall back to the values tab, then links and chests get another go
  for (const k in fallback) if (!m[k] && !derived.has(K(k))) m[k] = fallback[k];
  while ((links.length || pending.length) && (resolveLinks() | resolveChests(false)));
  while ((links.length || pending.length) && (resolveChests(true) | resolveLinks()));
  // A link whose item is unknown (or a loop of links) keeps its usd from the values tab
  for (const k in fallback) if (!m[k]) m[k] = fallback[k];
  // Chests valued some other way (a base pack, the values tab) still get their contents for the "?" view
  for (const c of chests) { const hit = Object.keys(m).find(x => K(x) === K(c.name)); if (hit && !m[hit].chest) m[hit] = { ...m[hit], chest: chestValue(c) }; }
  return m;
}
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
  "adventure supply": "adventuresupply"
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
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  home: '<path d="M4 11l8-7 8 7v9a1 1 0 01-1 1h-4v-6H9v6H5a1 1 0 01-1-1z"/>',
  go: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  box: '<path d="M4 8l8-4 8 4v8l-8 4-8-4z"/><path d="M4 8l8 4 8-4M12 12v8"/>',
  search: '<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5"/>',
  ext: '<path d="M14 4h6v6M20 4l-9 9"/><path d="M18 14v5a1 1 0 01-1 1H5a1 1 0 01-1-1V7a1 1 0 011-1h5"/>'
};
const icon = k => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[k]}</svg>`;
const hue = s => "c" + ([...String(s)].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7) % 5);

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
  const logo = `<svg class="logo" viewBox="0 0 32 32" aria-hidden="true"><path d="M16 3l11 8-11 18L5 11z" fill="#f0553f"/><path d="M5 11h22L16 29z" fill="#ffb43a"/><path d="M16 3l5 8H11z" fill="#4fbfd8"/></svg>`;
  document.body.insertAdjacentHTML("afterbegin",
    `<aside class="side"><div class="brand">${logo}<span>Mira’s KS<small>Value Guide</small></span></div>
    <nav aria-label="Pages">${pages.filter(p => !p[4]).map(([h, t, i]) => `<a href="${h}" title="${t}"${h === active ? " aria-current=page" : ""}${/^https?:/.test(h) ? ' class="ext" target="_blank" rel="noopener"' : ""}>${icon(i)}${t}</a>`).join("")}</nav>
    <p class="tagline">built on #1584 pack data</p></aside>`);
  document.querySelector("main").insertAdjacentHTML("afterbegin",
    `<p class="eyebrow">Mira’s KS Value Guide</p><h1>${cur[1]}</h1><p class="sub">${cur[3]}</p><div class="stats" id="stats"></div>`);
  document.querySelector("main").insertAdjacentHTML("beforeend", `<footer class="credits">made with love by <a href="https://mirakingshot.github.io/">Mira [238339221]</a></footer>`);
  eventBell();
}

// list: [[label, value, iconKey, tone("" | "pink" | "peach")]]
function stats(list) {
  document.getElementById("stats").innerHTML = list.map(([l, v, i, t]) =>
    `<div class="stat ${t || ""}"><span class="tile">${icon(i)}</span><div><p>${l}</p><strong>${v}</strong></div></div>`).join("");
}

// cols: [{key, label, text:(row)=>html, num:true}]; sortable, searchable on col 0
// openWhen (optional): rows matching it start expanded
function render(el, cols, rows, search, head, init, expand, openWhen) {
  let key = init ? init[0] : cols[0].key, dir = init ? init[1] : 1, q = "";
  const open = new Set(expand && openWhen ? rows.filter(openWhen) : []);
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
function packFamilies(scored) {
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
  return [...fams.values()].map(f => {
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

// The Qty column only appears when some item sells more than 1 per purchase; Worth is then the value of the whole purchase
// Pill colour per tier. A tier named after a colour (Gold, Purple, Blue...) gets that colour;
// any other tier gets the next colour not already taken, so tiers in one shop never share a colour.
const TIER_HUES = [[/gold|orange|yellow|bronze/i, "c3"], [/purple|violet|lavender/i, "purple"], [/blue/i, "c1"], [/green/i, "c4"], [/pink|red|rose/i, "c2"], [/silver|grey|gray|white/i, "grey"]];
function tierColors(order) {
  const map = {}, used = new Set();
  order.forEach(t => {
    const hit = TIER_HUES.find(([re, c]) => re.test(t) && !used.has(c));
    if (hit) { map[t] = hit[1]; used.add(hit[1]); }
  });
  const spare = ["purple", "c1", "c3", "c4", "c2", "grey"];
  order.forEach(t => {
    if (map[t]) return;
    const c = spare.find(c => !used.has(c)) || spare[order.indexOf(t) % spare.length];
    map[t] = c; used.add(c);
  });
  return map;
}

// Mira's own suggestions from the pick / f2p columns of the shops tab, shown whatever the value ranking says
const pickTags = r => (r.pick ? `<span class="mpick" title="Mira's suggested pick from this shop">${icon("star")}Mira's pick</span>` : "") +
  (r.f2p ? `<span class="mpick f2p" title="Mira's suggested pick for free-to-play players">${icon("star")}Mira's F2P pick</span>` : "");

// tierOrder (optional): array of tier names; adds a Tier column that sorts in sheet order
function shopCols(rows, tierOrder) {
  const multi = rows.some(r => r.qty !== 1);
  const tc = tierOrder ? tierColors(tierOrder) : {};
  return [
    { key: "item", label: "Item", text: r => `<span class="ranked"><span class="rank${r.rank ? "" : " none"}" aria-label="${r.rank ? "Rank " + r.rank : "Unranked"}">${r.rank ? "#" + r.rank : "–"}</span>${itemName(r.item)}${r.pick || r.f2p ? `<span class="mpicks">${pickTags(r)}</span>` : ""}</span>` },
    ...(tierOrder ? [{ key: "tier", label: "Tier", sort: r => tierOrder.indexOf(r.tier), text: r => `<span class="pill ${tc[r.tier]}">${esc(r.tier || "Other")}</span>` }] : []),
    { key: "tokens", label: "Tokens", text: r => r.tokens.toLocaleString() },
    ...(multi ? [{ key: "qty", label: "Qty", text: r => r.qty.toLocaleString() }] : []),
    multi ? { key: "value", label: "Worth", text: r => fmt(r.value) } : { key: "unit", label: "Baseline", text: r => fmt(r.unit) },
    { key: "perToken", label: "$ per token", text: r => `<span class="strong">${fmt(r.perToken, 6)}</span>` },
    { key: "pct", label: "% of best", hero: true, text: r => r.pct == null ? `<span class="pill amber">unpriced</span>` : `${Math.round(r.pct * 100)}%<span class="meter" style="width:${Math.round(r.pct * 60)}px"></span>` }
  ];
}

// Splits a shop's items by tier, in the order tiers first appear in the sheet. A shop with no tiers is one group with tier "".
function shopTiers(s) {
  const g = new Map();
  for (const x of s.items) {
    if (!g.has(x.tier)) g.set(x.tier, []);
    g.get(x.tier).push(x);
  }
  return [...g].map(([tier, items]) => ({ tier, items }));
}

// Renders a shop into el: one table, or (for a shop with tiers) a toggle between a separate table per tier,
// ranked within each tier, and one table ranking every tier's items together. The choice is remembered per viewer.
function renderShop(el, m, s) {
  const groups = shopTiers(s);
  const views = groups.map(g => ({ tier: g.tier, ...shopView(m, { ...s, items: g.items }) }));
  const summary = { name: s.name, tiers: groups.filter(g => g.tier).length, best: Math.max(0, ...views.map(v => v.best)), unpriced: views.reduce((a, v) => a + v.unpriced, 0) };
  const table = (box, v, tierOrder) => render(box, shopCols(v.rows, tierOrder), v.rows, false, null, ["perToken", -1]);
  if (groups.length === 1 && !groups[0].tier) { table(el, views[0]); return summary; }

  const all = shopView(m, s), order = groups.map(g => g.tier);
  let mode = "split";
  try { if (localStorage.getItem("tierMode") === "all") mode = "all"; } catch (e) {}
  el.innerHTML = `<div class="seg" role="group" aria-label="How to rank tiers"><button type="button" data-mode="split">Keep tiers separate</button><button type="button" data-mode="all">Rank all tiers together</button></div><div class="tier-body"></div>`;
  const body = el.querySelector(".tier-body");
  const draw = () => {
    el.querySelectorAll(".seg button").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.mode === mode)));
    if (mode === "all") {
      // A fresh element each time, since render() adds its click handler to the element it is given
      body.innerHTML = `<div class="tier-table"></div>`;
      table(body.firstChild, all, order);
    } else {
      body.innerHTML = views.map(v => `<section class="tier"><div class="tier-head"><h3>${esc(v.tier || "Other")}</h3>${v.best ? `<span class="pill">Best ${fmt(v.best, 6)} per token</span>` : ""}</div><div class="tier-table"></div></section>`).join("");
      body.querySelectorAll(".tier-table").forEach((box, i) => table(box, views[i]));
    }
  };
  el.querySelector(".seg").addEventListener("click", e => {
    const b = e.target.closest("button[data-mode]");
    if (!b || b.dataset.mode === mode) return;
    mode = b.dataset.mode;
    try { localStorage.setItem("tierMode", mode); } catch (e) {}
    draw();
  });
  draw();
  return summary;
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
  const main = document.querySelector("main");
  main.insertAdjacentHTML("afterbegin",
    `<div class="topbar"><span class="kd-chip">#1584 · ${new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }).toUpperCase()} UTC</span>
      <div class="bell-wrap"><button type="button" class="bell" aria-haspopup="dialog" aria-expanded="false" aria-controls="evpop" aria-label="Active events">${icon("cal")}<span class="badge" hidden></span></button>
      <div class="evpop" id="evpop" role="dialog" aria-label="Active events" hidden><div class="evpop-head"><strong>Active events</strong><button type="button" class="evpop-x" aria-label="Close">${icon("close")}</button></div><div class="evpop-body"><p class="dim">Loading…</p></div></div></div></div>`);
  const btn = main.querySelector(".bell"), pop = main.querySelector(".evpop"), badge = btn.querySelector(".badge");
  const setOpen = o => { pop.hidden = !o; btn.setAttribute("aria-expanded", String(o)); if (o) pop.querySelector(".evpop-x").focus(); };
  btn.addEventListener("click", e => { e.stopPropagation(); setOpen(pop.hidden); });
  pop.querySelector(".evpop-x").addEventListener("click", () => { setOpen(false); btn.focus(); });
  document.addEventListener("click", e => { if (!pop.hidden && !pop.contains(e.target)) setOpen(false); });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && !pop.hidden) { setOpen(false); btn.focus(); } });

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
