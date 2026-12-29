# Gathering and making

What it is: land on a planet and enjoy the planet; gather plants, cut
trees with a device, take stones; put what was found into an analyser that shows what could come of it (no list of recipes); better
tools open what could not be taken before; everything shown, not told; it all looks like science fiction; no hunger, no voxels.

## The loop
**See it. Cut it. Carry it home. The analyser shows a shape with an empty place. Find what fits. Make it. Now you can take what you could not.**

- **Hands**: flowers, caps, reeds, small bushes come with one short press.
- **The cutter**: hold the key and a thin beam runs from the tool to a tree, a stone, a vein of metal, a crystal. A bright **seam** wanders
  over it, and keeping the beam on it goes faster and gives more. Then a tree comes down; a stone falls apart. The pieces fly to you.
- **From close up**: large and rare things have **cut lines**, one to four, and the picture comes near them (made by antoni-minkiewicz). Aim along the line; each is graded rough (pieces x0.95), clean
  (1.2) or perfect (1.5), and a sure hand is quicker. Letting go rests, and what is cut stays cut; R (pad: left, touch: a button) starts the line again. If all of it was perfect the thing glows for a breath, then falls apart.
  *Where the border lies* (`craft/cut.js` `wayOf`): ore, crystals of a metre and more, trees of 20 m and more (one in twenty at the first landing), giants, and every rare matter: rich veins, fallen stars, what lies deep in
  caves and seas. Loose and plain stone, ordinary trees and small crystals are cut by the hundred on the way to something else, so they stay one press and the picture does not move. The cutter one sets out with
  knows no lines: they come with the first tool one has made, and the first metal is the first of them. Each level the cutter has to spare past the first takes a line away, and three levels above a common thing it is cut from
  where one stands again and never comes apart worse than clean (1.2 to 1.5): what has become routine is quick, what is rare keeps its moment, always. The mark of a thing with lines has a small wave under its bands.
  While something hostile is near, or a weapon is out, everything is cut the simple way; an attack brings the picture back at once. Settings > Mining > Large and rare things: up close, or simple, which is the old way for all of them.
- **Bands** show how hard a thing is: 1 to 4 short lines, on the thing's mark and on the tool itself. Too few on the tool: the beam **glances off**
  in sparks with a dull sound, the thing's upper lines blink, nothing else. No words.
- **The scanner** (F): a wave runs out over the ground, and what can be taken near you shows its mark for a while; what fits an empty place comes first.
  A creature close by is scanned with the same key as everything else (hold E, keep it in view): then it is known, and may bring a new shape to the analyser.
- **The analyser** stands by the ship's door. Shapes made of light, turning. Each has places: filled ones in the colour of the matter you have, empty ones
  dark with the sign of what they want (hard, light, springy, live, clear) and how much. What it is made of decides what it can do, and how it looks.
- **No sign on the screen.** The sign of the nearest shape, once always in the lower right corner, is gone (the user, 2026-12-29: too large, and it confused). The goals say what to build;
  what can be built or improved now is one line on the page of what one brought home, in the ship (`d.next`, `game/trip.js`).
- **Said plainly.** (Changed 2026-12-23, after a playtest: signs alone were not understood.) The machine is called the Workshop and has three pages, Tools, Vehicles
  and Ship. Every thing says in one line what it is for, every number has a name, a value now and after, and the signs of what raises it; every place says what it
  wants and where that usually comes from. All those words are in `src/craft/uses.js`, and `dev/bench.test.mjs` checks that each number shown can really be raised that way.
  The world itself is still not explained: only one's own gear is.
- **Nothing without a use.** What does nothing for the player yet (the still, the empty trays) cannot be touched and the still's glass is put away. The glass at the back
  is the engine: E there opens the ship's page.

## Rules, done: `src/craft/matter.js` `plans.js` `bench.js` (read their headers), `dev/craft.test.mjs`
Kinds: wood, heart (of a giant), stone, metal, crystal, fibre, flower, fungus, kelp, fish. Properties 0..5: hard, light, springy, live, clear. On the screen `live` is called electric and `springy` elastic (`word()` in matter.js); a place that every metal or crystal fits names only the kind (`wanted()` in uses.js).
Starting gear: a cutter of 1 band, a scanner of level 1, a dim lamp. Plans now: cutter, rod, lamp, scanner, boots, wing; vehicles `bike`, `scooter`;
parts of the ship `drive` (flies faster), `jets` (climbs, brakes, turns, lands faster). A plan may come from another: `idea: { made }`.
The satchel has no end: a limit only got in the way. There is no storage aboard; what an older journey kept there is carried (`Work._oneBag()`).
An item: as in `essence/self.js`, and `species` (id of the plant or stone), `count`, `tint` (linear colour), `name`.

## Potions: `src/craft/potion.js` (rules), `src/game/potions.js`, `src/ui/cook.js`, `src/ui/potion-signs.js`, `dev/potion.test.mjs`
Brewed at the cooker aboard or a hearth in a base. A plant or a fish decides what a potion does, always the same for the same plant and always shown: 19 effects, 14 for a fight, 5 for the way.
A piece of a creature makes it stronger (a fine one twice), a mineral makes it last longer; both can be left out. One brew is three bottles. Two kinds hang at the belt, three bottles of each
(X and Z); the rest stays in the ship and fills the belt up at the cooker. Two work at once, a third takes the place of the oldest. Those for a fight last about 20 seconds, those for the way three minutes.
Drinking takes half a second with the left hand and stops nothing: `potions.gulp` 0..1 goes to `seeker/poses.js gulp()`. The empty bottle flies at whoever is near and breaks: fire, ice, shock and acid leave a pool, others push.
`potions.E` is the sum of what is at work, as multipliers: the fight (`game/fight.js`), the body (`work.apply()`) and the tools read it there. Coffee needs nothing and is a small one of these.

## Riding: `src/game/ride.js`, `dev/ride.test.mjs`
H anywhere on foot: the hoverbike is there, H again: gone. It moves the walker, so everything else (compass, animals, weather) goes on as on foot. Water is a road.
The sea scooter comes by itself when Space is held under water.

## What it all leads to: building
The first tools lead to the moon and to another star; from there the goals ask for a machine's gift or sky iron, a cutter of hard 5, the ship scanner, a cave, a rich vein and the refinery. The builder comes early (2026-12-28), right after the hoverbike: metal and something live.
With it: domes of three sizes, tubes between them, doors, a mast (`src/craft/dome.js`, shapes `src/ruins/domes.js`, `dev/dome.test.mjs`); after the first dome the furniture and the machines, the refiner with the refinery. What a base is for: machines within 30 m of a dome run 1.5, 2 or 3 times as fast (`POWER` in `src/craft/build.js`), a shelf opens the ship's storage, a table the workshop, a hearth cooks. In domes, tubes and their doors one looks through one's own eyes (`game.housed`).
A dome is of three materials: shell, frame, core. What it looks like comes from them alone, `src/craft/design.js` (skin: `src/ruins/shell.js`): the shell's kind gives the outline, its nature the plan; the frame's kind the joints, its nature what stands round the dome; the core's kind the windows, its nature the top; the species of each give numbers and sizes, and every two together one detail more. The same three always give the same dome, in another order another one. Only the frame has to be hard for the larger two.
A new kind or nature needs a line in every table there, and the outline must leave room to stand by the wall (`dev/dome.test.mjs` walks through all 168).
A dome stands before whoever builds it and is joined to the nearest one by a tube. The square floors, walls and roofs of before are not built any more (`old` in `build.js`), but those that stand stay. Machines only do what hands already do (collect, refine, store), more slowly, and go on while one is away. Rules `src/craft/finds.js` `build.js` `works.js`, `dev/build.test.mjs`.

## Levels 5 to 12: `src/craft/grades.js`, `src/ui/level.js`, `dev/path.test.mjs`
To level 4 a tool goes by what it is made of. From there the Workshop's page **Levels** raises it, each time paid from three places: much ordinary metal, a little of a rare matter, a few parts of creatures. A rare matter of grade n needs a cutter of level n, and pays for level n + 1.

| Grade | Matter | Where |
|---|---|---|
| 4 | ore of a rich vein | mountains |
| 5, 6 | blue garnet, black opal | deep in a large cave (`game/hunt.js cave()`) |
| 7, 8 | brine crystal, abyss iron | the sea floor |
| 9, 10, 11 | red iridium, star opal, dark iridium | guarded by a giant |
| 12 | violet diamond | by the first landing: seen in the first minute, cut last |

- `gradesOf(world)` says what a world has. The first world has 5, 7 and 9; the others are elsewhere, so that every other level asks for a journey. A world with hardly any sea has nothing on its sea floor (`sea > -25`).
- `whereIs(grade, system, world)` finds the nearest; the page says it in words. A level is never lost when a tool is made anew.
- Strange trees (`fruitOf`) have levels of their own; their fruit gives the strongest potions.
- A **rare core** lies in every third large cave. In a collector or refiner it doubles what comes out, in a weapon it gives half as much damage again; it can always be taken out.

## A base in a fight: `src/game/ward.js`
Domes heal within reach, keep creatures away and carry guns (1, 2 or 3 by size). A gun shoots only while the player is near; its material decides what it is strong against; a potion poured in makes it stronger for a minute. With a gun on the roof some creatures come at night, twice at most. The lure post calls three waves, each only when asked for. Nothing ever destroys a building.

## Small collectors and boxes: `src/game/pocket.js`, `src/game/work.js`
A small collector is laid by a rock with N: at most two, 20 pieces each. Workshop and cooker take from the boxes of this world. A machine that stands still says what it lacks. A machine can be replaced in place by one of another material.

## An animal at the base: `src/game/pet.js`
Whoever gives a visiting animal a plant three times keeps it. No goal and no message speaks of it.

## Events on the bus
| event | data |
|---|---|
| `cut-start` `cut-stop` | `{ pos, spec, band, tool }`; `{ done }` the beam goes on, or off |
| `cut` | every frame while it runs: `{ pos, seam:[x,y,z], on: bool (the beam is on the seam), k: 0..1 how far, spec }` |
| `cut-grade` | `{ grade 0..2, i, n, pos, last, fine }` after every line, from close up only; fine: the last one, and all were perfect |
| `cut-glance` | `{ pos, band, tool }` too hard: several times a second while held |
| `felled` | `{ pos, spec, size, item, n }` it is down, or apart |
| `picked` | `{ pos, item }` taken by hand |
| `scan-out` | `{ pos, far }` the wave |
| `scan-hold` `scanned` | `{ being, k }`; `{ being, spec, ideas:[plan] }` |
| `idea` | `{ plan }` a new shape is there to be seen |
| `made` is taken (essence), so: `built` | `{ gear, was }` |

## Who builds what
**A. The cut seen from outside**: `src/craft/view.js` (new), `src/craft/tool-model.js` (new), and the look of `ore` and `loose` stones in `src/life/minerals.js`.
```
toolGeometry(gear) -> { geometry, tip:[x,y,z], grip:[x,y,z], length }     any plan's thing, from its parts: their tints are its colours, their kinds its
   materials, its seed its shape. Bands glow on a cutter as that many short lines. parts: [] is the old worn one. Used in the hand, by the analyser and the shelf
new CutView({ stage, bus, planet, body }) .setTool(gear) .show(bool) .beam({ from, to, on, k, close, eye } | null) .glance(pos) .lineDone(grade) .fell(hit, dir, job, fine) .pick(hit) .light .update(dt, t, player) .dispose()
   fell: a tree tips over, slowly, along dir, and comes apart in dust and light when it meets the ground; a stone or crystal cracks and falls into pieces; then
   the pieces (few, pretty, in the thing's own colours) fly into the satchel
```
**B. The analyser and the signs**: `src/ui/bench.js` (new), `src/ui/hud.js` + `signs.js` (new small parts), `src/ui/icons.js` + `text.js` (icons and words of the new kinds), `src/ship/analyser.js` (new: the machine), `style.css`.
```
ui.open('bench', { craft, items, model: toolGeometry, onMake(plan, picks), onClose })       shapes() is what it shows
drawProp(P, prop, x, y, c)   propMark(prop, size)   drawPlan(P, plan, x, y, size, slots)     the five signs and the outline of each plan
     mark: null | { x, y, band, tool, k:0..1|null, dull: bool }      on the thing you look at: its lines, how many your tool has, how far it is cut
     found: [{ x, y, a, kind, band, tool, tint }]                    marks after a scan
new Analyser({ ship, bus }) .set({ plan, ready, fresh }) .update(dt, t)      stands by the door: a shape of light turns over it, see `model`
```
**C. Sound**: `src/audio/craft.js` (new) and its lines in `sound.js`.
**Lead**: `src/game/*`, `src/craft/{matter,plans,bench}.js`, words, saves, hiding what comes later, `dev/craft.test.mjs`.

For everybody: work only in your files; others work in the same folder at the same time. House rules in ARCHITECTURE.md. Nothing committed.

## What an upgrade looks like, and what a number says (2026-12-28)

A refined material carries `up: { prop: times }` and `root`, the seed of what it was made from (`upOf` in `src/craft/refine.js`; what was kept before that tells it by its name). Its lump keeps the shape it had. Hard is plates, light is holes, springy a coil, electric glowing veins, clear lets the light through, and each further time there is more of it: on the icon (`upgraded` in `src/ui/icons.js`), and on whatever is made of it (`src/craft/marks.js`: `stuff()` changes the colour, `dress()` lays the marks on tools, vehicles, parts of the ship, machines and furniture, `dressDome()` on domes). To look at them: `dev/viewer.html?scene=marks&plan=bike`, or `plan=icons`. Test: `dev/marks.test.mjs`.

A number is never shown alone. `tells(it, ideas)` in `src/craft/uses.js` says for each property what that much of it does, in the plainest thing one already knows how to make ("hoverbike engine: top speed 81 km/h"); the satchel, the page of materials and refining show it. `ladder(plan, slot, picks)` gives every step of a property in one place of a plan; the workshop shows it under the heap one is at, its own step marked, the next one, an upgrade away, in green. Both are worked out from `PLANS[].does`, so they are right when the numbers change.
