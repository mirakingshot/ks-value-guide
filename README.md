# Mira’s KS Value Guide

Static site (no build) that reads its data from a Google Sheet.

## Run locally
    python3 -m http.server   # then visit http://localhost:8000
(Use a server, not file://.) Publish with GitHub Pages: Settings > Pages > deploy from main, root folder.

## Data: Google Sheet with 4 tabs
Import `data/values.csv`, `data/shops.csv`, `data/popups.csv`, `data/featured.csv` into one sheet (File > Import > Insert new sheet), naming the tabs values, shops, popups, featured. Keep the header row exactly as is.

- **values**: item, qty, usd, source, superseded, plus optional `based on` and `ratio`. Unit value = usd / qty. Put TRUE in superseded to ignore a line. To make an item worth a share of another item, put the other item's name in `based on` and the share in `ratio` (0.1 or 10% both mean 10%): the item is then worth ratio × one unit of that item, and it follows it even when that item is set by a base pack. Links can chain (5m Training Speed based on 1h Training Speed based on 1hr General Speed); when the named item can't be found, the row's own usd is used. A row with a blank usd is left unpriced.
- **shops**: shop, item, tokens, plus optional event, recurring, qty, tier, limits. One row per shop item. `limits` is how many times the item can be bought; it shows next to the token cost and does not change the ranking (blank shows nothing). A new shop name starts a new shop. `qty` is how many units one purchase gives (blank means 1); any other number shows next to the token cost and value per token uses the whole purchase. `tier` splits a shop into tiers, with a button for each in the order they first appear and one for all tiers together (repeat the items on new rows for each tier with that tier's token cost). Ranks and "% of best" are worked out within each tier. On the Permanent event shops page you pick a shop from the row of icons to see its items, best value first; event pages use the same list. Put an x in an optional `pick` column to tag an item "Mira's pick", and in an optional `f2p` column to tag it "Mira's F2P pick" (both can be marked). The tags show on the shop lists and the Item finder whatever the value ranking says, and tagged items are never faded.
- **featured**: title, description, url, badge (optional `event` column too). If the url is an event page (event.html?e=Halloween) or the `event` column names an event with dates in the `events` tab, running and upcoming events become big picture banners at the top of the dashboard (visitors swipe between them when there are several) with the date and days left, and ended events drop off the dashboard automatically. Leave the description blank to have the banner name the event's best buy. url can be a page in this site (packs.html) or a full link; badge is optional (e.g. Ends Nov 7).
- **packs** (optional): regular packs, see [Regular packs and base values](#regular-packs-and-base-values). The packs and popups tabs can also have a `sets` column, for packs that give the same amount several times: `qty` 80 and `sets` 3 counts as 240. Blank means once. A dollar amount in `value` is for all the sets together.
- **chests** (optional): chest, item, qty, chance. One row per thing a chest can give; repeat the chest name on each row. Leave `chance` blank for guaranteed contents, or type the percent the game shows (`0.5` or `0.5%` both mean 0.5%). For a selection chest where you choose one item from a list, type `pick` in `chance` on each choice; only the best choice counts toward the chest's value (choices can sit next to guaranteed or chance rows in the same chest). A chest listed here is worth the expected value of its contents (chance × qty × the item's value, added up, with guaranteed rows counted in full), so it updates when its contents change value, and chests can contain other chests. You don't need a `usd` for it in the values tab; if you keep one, it is only used when some contents have no value yet. A chest that is a base item in the packs tab keeps its pack value. On the Masterlist, chests get a **?** that opens their contents. Publish the tab as CSV and paste the link next to `chests` in config.js.
- **popups**: pack, price, limit, item, qty, plus optional event, recurring or group. One row per item in the pack; repeat the pack name and price on each row. A pack with an `event` or `recurring` name shows on that event's page. A pack with neither belongs in the packs tab; it is skipped here.

Then for each tab: File > Share > Publish to web > pick the tab > Comma-separated values (.csv) > Publish. Paste each link into `config.js` and commit once. After that, editing cells updates the site (Google refreshes published sheets every few minutes).

Tips: format number columns as plain numbers. Item names must match exactly between tabs. Items missing from values show as unpriced.

## Active and past events
Add an optional `events` tab with the columns `event, start, end` (dates like 2026-10-25, or whatever format Google Sheets shows). Dates follow the game's UTC reset: an event starts at 00:00 UTC on its start date and ends at 23:59 UTC on its end date. The event name must match the `event` column on shops and packs. Events whose end date has passed are greyed out and listed last, still clickable, with an "Ended" label. Events with a future start show "Starts ...". An event with no row is treated as active. Publish the tab as CSV and paste the link into `config.js` on the `events` line.

## Event simulators
To put a Simulator button on an event's dashboard tile, add a `simulator` column to the `events` tab and put the simulator's link in that event's row. An optional `simulator description` column sets the text of an event that has only a simulator (no shop or packs). The menu always links to the simulator home page as Mira's Value Sim.

## Events calendar
Every page has a search button and a calendar button floating in the top right corner. Search finds items, packs and pages. The calendar button works from the `events` tab. Its red badge counts the events in the `events` tab that are running today, and clicking it lists them (plus anything starting soon) with links to the event's values page and its simulator. The values link goes to the Recurring events page when the event name appears in a `recurring` column, otherwise to its Seasonal events page. The look of the site lives in `theme.css`, layered on top of `style.css`.

## Regular packs and base values
Add a `packs` tab with the columns `pack, price, category, item, qty, base, value`, one row per item like the popups tab (repeat the pack name, price and category on each row). `packs.html` shows every pack as a tile you can search (by pack or item name), sort and filter by category. Tapping a tile opens the pack, where visitors pick an option and a price tier and see what is inside.

Variations of the same pack share one tile. When each price has its own name in the game, use `Pack ~ Tier - Option` (for example `Hope Market ~ Kindling Light - Truegold`): the tier name shows on that price's button, and options spelled the same at every price stay together. Name them `Pack - Option` or `Pack ~ Option` (for example `Common Custom Pet Chest - Pet Food`): packs sharing the text before " - " or " ~ " become one tile showing the number of options, the price range and the best ratio. To group packs whose names don't follow that pattern, add an optional `group` column and give them the same text there. When a family has options at different prices, the opened pack shows a row of price tiers under the options. Price tiers come from using the same pack name with a different price: `Custom Selection - Truegold` at 4.99 and again at 9.99 is one option with two prices (repeat the price on every row). Mark the item as base at one price only. Packs that differ only by a rarity at the front (`Epic Weekly Benefits Card - Pet` and `Mythic Weekly Benefits Card - Pet`) or a number at the end of the pack name (`Treasure Pack 1 - Emblems` and `Treasure Pack 2 - Emblems`) are joined as price tiers of one pack, as long as their prices are different. Tapping a pack in the Item finder opens the same panel. Seasonal and Recurring event pages list their packs in a table with one row per pack and do not join price tiers.

A row with a `value` but no x in `base` (like an "Other" row for filler) counts as exactly that many dollars, both in the pack's worth and when working out what is left for a blank base row. It stays out of the Item finder's search list.

Put an x in `base` on the row whose pack sets that item's value. The item's value then comes from that pack instead of the `values` tab:
- `value` filled in: the item is worth that many dollars for that row's qty (the same number you would put in `usd` on the values tab).
- `value` blank: the item gets what is left of the pack price after the pack's other items are priced. If several rows in one pack are base with a blank value, they split what is left evenly in dollars.

Other rows in a base pack can be linked to a blank base item through `based on` in the values tab (for example Silver Goblet = 10% of Elite Spices, in the same pack as base Elite Spices). The pack is then solved for both together: the price minus the other items is split so that Silver Goblet stays at 10% of Elite Spices.

Mark each item as base in one pack only. Items with no base row keep their `values` tab value, so breakdowns and conversion rates (like Truegold Dust) can stay there. If a pack's other items can't all be priced, its blank base rows fall back to the values tab too. On the Masterlist, an item's source links to its base pack.

Example rows:

    pack,price,category,item,qty,base,value
    Custom Selection,4.99,Custom packs,Truegold,40,x,2.86
    Custom Selection,4.99,Custom packs,1hr General Speed,20,x,
    Custom Selection,4.99,Custom packs,Gems,1000,,

## Rotational packs
The calendar at the bottom of the Regular packs page works out by itself when rotational packs are in the store. Each pack has one line in `data/rotation.csv` with `pack, start, end, every`: the first and last day of any one time it was in, and how often it comes back (`2 weeks`, or a number of days). For example, a pack that is in Monday to Thursday every other week: `Custom Selection,2026-01-05,2026-01-08,2 weeks`. Dates repeat from that start on, up to six months ahead, so nothing needs updating unless the pattern changes. `pack` is the name without the option. A second line for the same pack adds another pattern, and a line with `every` left blank adds a single run. Packs whose `category` in the packs tab has the word "Rotational" are listed even before they have a line. To keep the lines in the Google Sheet instead, publish a tab with those columns and add its link to `config.js` as `rotation`. These dates never show in the events calendar or on the dashboard.

## Item finder
`finder.html` lets visitors pick an item and see, for that item:
- every regular pack, plus every pack on sale right now, ranked by ratio, with the item's share of each pack's worth. **Units** sorts by how many of the item you get, and the pack with the most at its price is tagged;
- every shop open right now that sells it, ranked by "% of best" within its shop or tier.

A switch picks between **Available now** and **All**. Available now leaves out event and recurring packs and shops unless their event is active in the `events` tab, and rotational packs that are out of the store. All adds recurring events, upcoming events and rotational packs that are out, each with a grey label; seasonal events that have ended (or have no dates) never show. Link straight to All with `&show=all`. Permanent shops always count. The page can be linked to a specific item with `finder.html?item=Truegold`.

## Pack builder
`build.html` lets visitors search the masterlist's items, add them with a quantity and a total price, and see the pack's worth and ratio at baseline. It uses the `values` tab, so it needs no extra setup.

## Recurring events
Recurring events come back on a rotation (like Fantasy Theater). Put the event name in the `recurring` column of each of its shop rows (and of any pop-up packs in the popups tab that belong to it) and the shop moves from the Permanent event shops page to `recurring.html?e=Fantasy%20Theater`; `recurring.html` with no event shows a tile per recurring event. Use `tier` (for example Tier 1, Tier 2) when the shop sells the same items at different token costs, and `qty` when a purchase gives more than 1. A row in the `events` tab with the same name is optional and shows the current run's dates on the tile.

Example rows:

    shop,item,tokens,qty,tier,recurring
    Fantasy Theater Shop,Truegold,100,5,Tier 1,Fantasy Theater
    Fantasy Theater Shop,Truegold,80,5,Tier 2,Fantasy Theater

## Seasonal events
Seasonal events are holiday or limited-time events (like Halloween) that can have a currency shop and pop-up packs. Always-available shops, such as Tidal Shop, stay on the Permanent event shops page: leave their `event` and `recurring` columns empty. Give a shop or pop-up pack the same text in its `event` column (for example Halloween) and it appears on that event's page (`event.html?e=Halloween`) together with every other shop and pack that uses the same event name. A shop with an event is shown on its event page instead of the Permanent event shops page; packs with an event are shown on their event page. `event.html` with no event lists all events. Packs you pick one of (for example `Fiesta Sale - Truegold` and `Fiesta Sale - Lucky Chest`) are grouped into one row: name them `Pack - Option`, or give them the same text in an optional `group` column in the popups tab. This works on Recurring event pages too. To feature an event on the dashboard, add a row to the `featured` tab with url `event.html?e=Halloween`.

## Using the values on other sites
`values.js` loads the sheet and works out every item's value, the same numbers the Masterlist shows. Other sites (like the event simulators) load `config.js` and then `values.js` from this site and call `KSValues.values()`, which resolves to `{ item: { unit, source } }` (`unit` is dollars per item). Change how values are worked out in `values.js` only, so every site keeps matching the Masterlist.
