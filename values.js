// Mira's KS Value Guide: loads the sheet tabs (links in config.js) and works out every item's value, the same
// numbers the masterlist shows. Shared with other sites, like the event simulators, so their values match the guide.
// Load config.js first, then this file. It sets window.KSValues; app.js unpacks it for the guide's own pages.
(function () {
  // A tab with no link in config.js is read from data/<tab>.csv next to this file, wherever it is loaded from
  const here = (typeof document !== "undefined" && document.currentScript && document.currentScript.src) || (typeof location !== "undefined" ? location.href : "");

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
      const url = (window.SHEETS || {})[name] || new URL(`data/${name}.csv`, here).href;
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
    // (0.5 or 0.5% both mean 0.5%). "pick" (or choose / select) marks the rows you choose one of.
    if (name === "chests") {
      const g = new Map();
      for (const r of rows.filter(r => r.chest && r.item)) {
        if (!g.has(r.chest)) g.set(r.chest, { name: r.chest, contents: [] });
        const q = num(r.qty), raw = String(r.chance || "").trim(), ch = num(raw.replace(/%/g, ""));
        const pick = /^(pick|choose|select|choice)/i.test(raw);
        g.get(r.chest).contents.push({ item: r.item, qty: q > 0 ? q : 1, pick, chance: !pick && isFinite(ch) ? ch / 100 : null });
      }
      return { chests: [...g.values()] };
    }
    const groups = new Map();
    const key = name === "shops" ? "shop" : "pack";
    const yes = v => /^(true|yes|1|x)$/i.test(v || "");
    // The same pack name at another price is its own pack (a price tier). A row with no price joins the pack above it with that name
    const lastId = {};
    for (const r of rows.filter(r => r[key] && r.item)) {
      const price = num(r.price), id = name === "shops" ? r[key] : isFinite(price) || !lastId[r[key]] ? r[key] + "|" + price : lastId[r[key]];
      lastId[r[key]] = id;
      if (!groups.has(id)) groups.set(id, { name: r[key], price: num(r.price), limit: r.limit, event: r.event || "", recurring: (r.recurring || r.reoccuring || r.reoccurring || "").trim(), category: (r.category || "").trim(), group: (r.group || "").trim(), available: false, list: [] });
      // sets: how many times the pack gives that qty (3 sets of 80 = 240). Blank means once
      const g = groups.get(id), sets = num(r.sets), q = num(r.qty) * (name !== "shops" && sets > 0 ? sets : 1);
      if (yes(r.available)) g.available = true;
      g.list.push(name === "shops" ? { item: r.item, tokens: num(r.tokens), qty: q > 0 ? q : 1, tier: r.tier || "", pick: yes(r.pick), f2p: yes(r.f2p || r["f2p pick"]), limit: String(r.limits || r.limit || "").trim() }
        : name === "packs" ? { item: r.item, qty: q, base: yes(r.base), value: num(r.value) } : { item: r.item, qty: q });
    }
    if (name === "shops") return { shops: [...groups.values()].map(g => ({ name: g.name, event: g.event, recurring: g.recurring, items: g.list })) };
    if (name === "packs") return { packs: [...groups.values()].map(g => ({ name: g.name, price: g.price, limit: g.limit, category: g.category, group: g.group, contents: g.list })) };
    return { popups: [...groups.values()].map(g => ({ name: g.name, price: g.price, limit: g.limit, event: g.event, recurring: g.recurring, group: g.group, available: g.available, contents: g.list })) };
  }

  // Item values, worked out in passes until nothing more can be priced:
  // - values tab: the starting value per item (usd / qty).
  // - packs tab: a row marked "base" replaces it. A base row's value is the dollars of the pack price given to that row
  //   ("value" column). Left blank, the pack's blank base rows share what is left of the price once its other items are
  //   priced, in equal dollars. Other rows linked to a blank base item ("based on", like Silver Goblet = 10% of Elite
  //   Spices) are solved together with it.
  // - "based on" + "ratio" in the values tab: worth ratio x one unit of another item, after that item is priced.
  // - chests tab: a chest is worth the expected value of its contents (guaranteed rows count in full, rows with a chance
  //   count chance x their worth, and of the "pick" rows only the best one counts). A chest that is itself a base item
  //   keeps its pack value.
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
    // Expected value of a chest's contents, pricing what it can and listing the rest as missing.
    // Pick rows: you choose one, so only the best of them counts (marked best for the "?" view).
    const chestValue = c => {
      const lines = c.contents.map(x => { const t = lookup(x.item), odds = x.chance == null ? 1 : x.chance;
        return { item: x.item, qty: x.qty, chance: x.chance, pick: !!x.pick, unit: t ? t.unit : null, worth: t ? t.unit * x.qty * odds : null }; });
      const picks = lines.filter(l => l.pick && l.worth != null);
      const best = picks.reduce((b, l) => (!b || l.worth > b.worth ? l : b), null);
      if (best) best.best = true;
      const chanceTotal = c.contents.filter(x => x.chance != null).reduce((a, x) => a + x.chance, 0);
      const unit = lines.filter(l => !l.pick).reduce((a, l) => a + (l.worth || 0), 0) + (best ? best.worth : 0);
      return { lines, unit, missing: lines.filter(l => l.worth == null).map(l => l.item), chanceTotal };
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

  // Just item -> { unit, source }, for sites that only need the numbers
  async function values() {
    const m = await unitValues();
    return Object.fromEntries(Object.entries(m).map(([k, v]) => [k, { unit: v.unit, source: v.source }]));
  }

  window.KSValues = { num, parseCSV, table, get, unitValues, values };
})();
