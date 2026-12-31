# Gathering and making

What it is: land on a planet and enjoy it; gather plants, cut trees with a device, take stones; what one carries lies in heaps, and heaps pay for everything.
There are three ways to use them: the **tools** (ordered, they come down in a parcel), the **weapons and armor** (put together of parts taken off enemies and of materials), the **pot** (any three things make a potion).
No recipes to look up, no hunger, no voxels; it all looks like science fiction. New in 2026-12-30: the Workshop, its plans, refining and levels made of matter are gone.

## The loop
**See it. Cut it. Order the next thing. It lands beside you. Now you can take what you could not.**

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
  A creature close by is scanned with the same key as everything else (hold E, keep it in view): then it is known.
- **The analyser** by the ship's door shows the thing the goal asks for, in light, bright when one can pay for it. A thing one takes that it still needs says so (`ui/wanted.js`). Nothing can be pinned: what one cannot pay for says "Not enough materials" and where to get them, and has its button once one has them.
- **The goals say what to do next** (`game/goals.js`), with what it costs, what one has and where the first missing thing is. The scanner looks further for what the goal lacks (`goals.lacks(heap)`), and one enemy
  wears a sign with its distance while the goal asks for a fight or for an enemy part (`goals.foe`).
- The world itself is not explained: only one's own gear is.

## Heaps: `src/craft/heaps.js`
Everything one carries counts as one of the heaps wood, stone, metal, crystal, plant, fish, an enemy part (plate, sinew, membrane, splinter, tissue; fire, ice, shock, acid) or rare ore of grade 4 to 12. Metal is metal, whatever world it is from: tools, vehicles, parts of the ship and buildings ask for the heap alone, and the most common of it is spent first.
**How rare a material is** (`src/craft/rarity.js`, `dev/rarity.test.mjs`): Common, Uncommon, Rare, Epic, Legendary, the names and colors by antoni-minkiewicz. The kind says what a thing can be made of, how rare it is says how good it gets: armor gives 12 % more health for each step (`MORE` in `armor.js`), a weapon does 6 % more damage (`EDGE` in `trio.js`), and from Rare on a potion is stronger. A price that asks for better metal is `metal*2`: Rare or better (`ranked`, `baseOf`, `rankOf` in `heaps.js`).
A species is as rare as it is everywhere, so each planet has one metal, good or not. Dead planets have the least, then hollow, harsh and living ones (`ODDS`); what lies in caves and what large enemies leave is Rare at least; rare ore goes by its grade. Nothing of it is in the save, it follows from the species and the world. It shows as the color of a name (what one looks at, what one picks up), of a frame in the bag, of the corners after a scan, and as "Best: Epic metal" in what the scan says of a planet.
`heapOf(item)`, `groupOf(heap)` (enemy parts and rare ore are a group each: a price may ask for "any enemy part"), `have(items, heap)`, `bill`, `pay` (the most plentiful first), `whereFrom(heap, game)`: the words that say where it is.
A rare part of a large enemy counts for two (`worth`), and a better thing (`star`) makes a potion stronger. What a thing is made of, 0..5 of hard, light, springy, live, clear (`craft/matter.js`), still says how hard it is to cut and how it looks, not what it pays for. It is not shown.
The bag has no end; what lies in it is on the Equipment page (`ui/kit.js`), among all one has and wears. There is no storage aboard.

## The crafting bench

One place, by the door of the ship (`ship.anchors.analyser`, `work.bench()`), with four pages along the top (`ui/frame.js` BENCH): Weapons, Armor, Tools, Modify. No key opens it from elsewhere; Tools alone opens anywhere with O. Weapons and Armor only make new things: lay it, press Craft, or it says Not enough materials. The parts snap together (`preview.js join()`), and the thing flies to its place on the page Equipment (`ui/made.js`): a free frame, else the grid. Modify first asks which weapon or piece (`ui/modify.js`), then shows its page with parts, levels and modules. A part one can make (`trio.js` MAKE) is in the price of the weapon.

## Tools: `src/craft/goods.js` `gear.js`, `src/ui/shop.js`, `src/game/parcel.js`
- `GOODS` is the whole list: tools, vehicles, parts of the ship, the bigger pot. Each has marks, and each mark a price in heaps, one line, and the numbers now and after. Nothing else decides what a thing does: `C.stat(id, key)`.
- The page shows six things at most, and never many that are new at once (`open(marks)`); a thing waits for the one before it.
- What was paid for belongs to one at once. It comes down in one parcel near whoever ordered it, at a free, even place in sight; what is not down yet is in `C.parcel` and is sent again after loading. Then `built` for each thing.
- `Craft` (`gear.js`) is what one owns: marks, the weapons, the potions one knows, the parcel. `C.gear[id]` `{ id, mark, tints }` is what the models are drawn from (`gear-model.js`, `big-model.js`); the colors are those of what was paid, or chosen.
- An older journey is made into one of now by `convert.js`: no tool comes back weaker (`C.floor`), and no heap gets smaller. Weapons start anew with a bare sword, since their parts are won from beasts now (user's choice, 2026-12-30); `lift` in `trio.js` does the same for saves made between, and turns what was won since (heads, modules) into parts.
Tests: `craft`, `parcel`, `gear-model`, `convert`, `path` (one player from the first stone to the last mark), `start`, all `dev/*.test.mjs`.

## The weapons: `src/craft/trio.js`, `src/ui/forge.js`
How a weapon is built and what its keys do is in COMBAT.md. Another part costs a little metal, a few plain parts are made of wood, stone, metal and crystal (`MAKE`), and every part can be upgraded: metal and what such a beast is made of, from the fifth level on rare ore.
Modules and prisms are cut out of large crystals with a good cutter, and legendary parts are won in four ways; both are in COMBAT.md.

## The pot: `src/craft/potion.js` (rules), `src/game/potions.js`, `src/ui/pot.js`, `src/ui/potion-signs.js`
In the ship or at a hearth in a base. Any three things make a potion. What it does goes by the kinds of the three (wood, stone, metal, crystal, plant, fish, enemy, rare), the same in any order: 84 mixes, 19 effects.
Two alike make one of their own family, the third says which. What is known stands as a sign over the heap that would complete it. Each good piece among the three makes it stronger, one to three stars.
One brew is three bottles, more with the bigger pot. Two kinds hang at the belt, three bottles of each (X and Z); the rest stays in the ship and fills the belt up at the pot. Two work at once, a third takes the place of the oldest.
Drinking takes half a second with the left hand and stops nothing: `potions.gulp` 0..1 goes to `seeker/poses.js gulp()`. The empty bottle flies at whoever is near and breaks: fire, ice, shock and acid leave a pool, others push.
`potions.E` is the sum of what is at work, as multipliers: the fight, the body (`work.apply()`) and the tools read it there. Coffee needs nothing and is a small one of these. Tests: `potion`, `pot`.

## Riding: `src/game/ride.js`, `dev/ride.test.mjs`
H anywhere on foot: the hoverbike is there, H again: gone. It moves the walker, so everything else (compass, animals, weather) goes on as on foot. Water is a road.
The sea scooter comes by itself when Space is held under water.

## What it all leads to: building
The first tools lead to the moon and to another star; from there the goals ask for better cutters, the ship engine, a cave, rare ore and the machines of a base. The builder costs only metal and comes early.
With it: domes of three sizes, tubes between them, doors, a mast (`src/craft/dome.js`, shapes `src/ruins/domes.js`, `dev/dome.test.mjs`); after the first dome the furniture and the machines, the refiner among them. What a base is for: machines within 30 m of a dome run 1.5, 2 or 3 times as fast (`POWER` in `src/craft/build.js`), a table opens the shop, a hearth the pot. In domes, tubes and their doors one looks through one's own eyes (`game.housed`).
A dome is of three materials: shell, frame, core. What it looks like comes from them alone, `src/craft/design.js` (skin: `src/ruins/shell.js`): the shell's kind gives the outline, its nature the plan; the frame's kind the joints, its nature what stands round the dome; the core's kind the windows, its nature the top; the species of each give numbers and sizes, and every two together one detail more. The same three always give the same dome, in another order another one. Only the frame has to be hard for the larger two.
A new kind or nature needs a line in every table there, and the outline must leave room to stand by the wall (`dev/dome.test.mjs` walks through all 168).
A dome stands before whoever builds it and is joined to the nearest one by a tube. The square floors, walls and roofs of before are not built any more (`old` in `build.js`), but those that stand stay. Machines only do what hands already do (collect, refine, store), more slowly, and go on while one is away. Rules `src/craft/finds.js` `build.js` `works.js`, `dev/build.test.mjs`.

## Cutters 5 to 12: `src/craft/grades.js`, `dev/path.test.mjs`
From cutter 5 on each one asks for rare ore as well. Ore of grade n needs a cutter of level n, and pays for cutter n + 1 and for upgrading weapon parts.

| Grade | Matter | Where |
|---|---|---|
| 4 | ore of a rich vein | mountains |
| 5, 6 | blue garnet, black opal | deep in a large cave (`game/hunt.js cave()`) |
| 7, 8 | brine crystal, abyss iron | the sea floor |
| 9, 10, 11 | red iridium, star opal, dark iridium | guarded by a giant |
| 12 | violet diamond | by the first landing: seen in the first minute, cut last |

- `gradesOf(world)` says what a world has. The first world has 5, 7 and 9; the others are elsewhere, so that every other level asks for a journey. A world with hardly any sea has nothing on its sea floor (`sea > -25`).
- `whereIs(grade, system, world)` finds the nearest; the goal and the shop say it in words.
- Strange trees (`fruitOf`) have levels of their own; their fruit gives the strongest potions.
- A **rare core** lies in every third large cave. In a collector or refiner it doubles what comes out; it can always be taken out.

## A base in a fight: `src/game/ward.js`
Domes heal within reach, keep creatures away and carry guns (1, 2 or 3 by size). A gun shoots only while the player is near; its material decides what it is strong against; a potion poured in makes it stronger for a minute. With a gun on the roof some creatures come at night, twice at most. The lure post calls three waves, each only when asked for. Nothing ever destroys a building.

## Small collectors and boxes: `src/game/pocket.js`, `src/game/work.js`
A small collector is laid by a rock with N: at most two, 20 pieces each. Shop, weapons and pot take from the boxes of this world (`work.pool()`). A machine that stands still says what it lacks. A machine can be replaced in place by one of another material.

## An animal at the base: `src/game/pet.js`
Whoever gives a visiting animal a plant three times keeps it. No goal and no message speaks of it.

## Events on the bus
| event | data |
|---|---|
| `cut-start` `cut-stop` | `{ pos, spec, band, tool }`; `{ done }` the beam goes on, or off |
| `cut` | every frame while it runs: `{ pos, seam:[x,y,z], on: bool (the beam is on the seam), k: 0..1 how far, spec }` |
| `cut-grade` | `{ grade 0..2, i, n, pos, last, fine }` after every line, from close up only; fine: the last one, and all were perfect |
| `cut-glance` | `{ pos, band, tool }` too hard: several times a second while held |
| `felled` `picked` | `{ pos, spec, size, item, n }` it is down, or apart; `{ pos, item }` taken by hand |
| `scan-out` `scan-hold` `scanned` | `{ pos, far }` the wave; `{ being, k }`; `{ being, spec }` it is known now |
| `parcel` `parcel-land` `parcel-pop` | `{ what: fall, slam, open, sit, row, home, i, pos }`; `{ pos }`; `{ id, i }` one thing leaves it |
| `built` | `{ gear: { id, mark, tints } }` as each thing reaches one |
| `card` `rank` | `{ id }` a weapon has another part; a part has a level more |
| `module` | `{ item }` a weapon part was picked up (`beasts/wild.js` `take`) or found (`game/looks.js`) |
| `pot-in` `pot-boil` `potion-made` `potion-gulp` | `{ i }` a thing goes in; it is being made; `{ potion, kind, slot, first }`; `{ potion, slot, fight }` one is being drunk |
| `machine-fed` | `{ kind, left, pos, item }` an old machine was given something |
