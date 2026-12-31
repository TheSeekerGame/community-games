# Crafting by type: implementation plan

**Goal:** parts ask for a type, the Workshop shows one part at a time with the best choice first, and materials read as types with a level and a rarity.
**Architecture:** pure rules in `src/craft/types.js` and `rank.js`; `plans.js` slots become `{ id, takes, by, n }`; the pages are built on one shared list, `src/ui/shelf.js`.
**Stack:** plain ES modules, no build step, tests are `node dev/*.test.mjs`. **Spec:** `../specs/2026-12-29-crafting-by-type-design.md`

Constraints: no new dependencies; old saves load unchanged; text says exactly what the spec's tables say; every page works by keys, pad, pointer and touch.

Review focus: one heap serving two parts; only reserved matter fits; nothing fits; old saves whose stones have no `band`; a long name in a narrow window.

- [x] **1. Rules.** `types.js`: `TYPES`, `typeOf(it)`, `takes(slot, it)`, `typeWords(slot)`, `mineLevel(it) -> 0..12 | null`, `rarityOf(it) -> 0..4`, `RARITY`, `reserved(it)`.
      `rank.js`: `rank(plan, i, items, picks) -> [{ item, have, enough, score, stats, reserved, best }]`, `bestPicks(plan, items) -> picks`. `plans.js`, `bench.js`, `uses.js`, `build.js` follow;
      `work.matter()` keeps `band`. Tests: new `dev/types.test.mjs`; craft, bench, refine, goals, build, path, marks, ride, fight, craft-view.
- [x] **2. Shared list.** `shelf.js`: `new Shelf(ui, parent, { items, of, width, height, count, label, dim, onSelect, onChoose, onHover, sel, quick })` with Grid's `cells, sel, move, pick, update`;
      `typeMark(type)`, `chips(parent, it)`. Used by satchel, materials, refine, storage; `tellMatter` shows the chips.
- [x] **3. Workshop.** Model drawing moves to `ui/form.js`; `ui/bench.js` becomes the steps choose, part, review. The sign at the foot of the screen shows types.
- [x] **4. Look and finish.** Browser pictures wide, narrow, tall and touch; drive the whole flow by keys; CRAFT.md and ARCHITECTURE.md.
