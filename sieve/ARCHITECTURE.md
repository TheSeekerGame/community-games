# Architecture and contracts

Static files, ES modules, no build step, no dependencies but the vendored `vendor/three.module.min.js`
(r170, imported only through `src/three.js`). Everything is made in code: no image or model files
except the SEEKER NET atlas. Read DESIGN.md first.

## House rules

- **Look at what you make.** `node tools/shot.mjs "dev/viewer.html?scene=<yours>&..." out.png` renders in
  headless Chrome on the real GPU; then open the PNG and be a harsh art director. Use `--steps file.json`
  to take many pictures from one page. Use `--size 960x600`. Save pictures outside the project.
- Put your own scene(s) in `dev/scenes/<name>.js`, node tests in `dev/<name>.test.mjs`.
- Deterministic: `Rng` / `hash*` from `src/core/hash.js`, never `Math.random()` for anything that shapes the world.
- Colours are **linear** `[r,g,b]` arrays (`hex('#..')` converts). Mix with `core/color.js` (OKLab).
- Meters, seconds, radians. Models: +y up, +z forward, origin at the feet / base (y = 0).
- No allocation in per-frame code (reuse arrays/vectors), no per-frame geometry building. Few draw calls: merge.
- Compact readable code, a short comment at the top of each file saying what it is for. No em dashes in
  player-facing text. Player-facing text never mentions primes, numbers theory, modulo, formulas.
- Hidden vocabulary (chord, tone, veil index, depth) is for code. Players see names: Still Tide Ember Haze Gale Glass Loam Spark.
- Texts read like those of any game of this kind: short and plain, with the words such games use (combo, cooldown, projectile, lifesteal). No poetry, nothing that says what can be seen, nothing childish. `dev/names.test.mjs` holds the words that names of plants and stones may use
  for names). A species is called by its colour and one noun, "Red Mushroom" (`essence/names.js`, `core/color.js` colorWord); in a spoken sentence `low(name)`. Names are only
  shown: ids, seeds and rules never come from them (finds, scrap and gifts keep an inner `key`), and `game/rename.js` gives old saves the new ones; raise its `NAMES` when names change.

## Shared kit (exists)

| file | gives |
|---|---|
| `core/hash.js` | `Rng(seed, tag)`: next range int chance pick gauss weighted shuffle; `hash2..4`, `hashStr`, `unit` |
| `core/color.js` | `hex mix blend shift scale luma toHex INK` |
| `core/keep.js` | `kept(key, fallback)`, `keep(key, v)`: the browser's storage, which may refuse or hand back rubbish |
| `core/math.js` | vectors on arrays, `clamp lerp smooth damp TAU` |
| `core/numbers.js` | the number line: `place(n)` lattice position, `PR`, `D`, `sunsNear`, `nameOf`, `numberFromName`, `sunOf` |
| `core/stage.js` | `Stage`: `add(obj, posArray)`, `eye`, `place()`. The camera is always at scene (0,0,0) |
| `essence/tones.js essence.js` | the eight natures (`TINT`, `NAME`, `MUL`, `TOUCHED`, `GIVEN`), `cross kinship ranked` |
| `essence/ecology.js` | `ecologyOf(world)` -> `{ flora, minerals, fauna, fish, singular, veils }` specs |
| `essence/self.js` | `Self`, `gather brew graft catchOf reach`; item shape is documented at its top |
| `essence/ledger.js` | `Ledger`: events, their types are listed at its top |
| `universe/types.js` | what kind of place a planet is: `planetOf(p)` `typeOf` `familyOf` `fuelOf` `reportOf` `TYPES`; by which rules a world is made: `GEN_NOW` `genOf` `keyOf` `KEPT` `PINS`. One folder for each type: `src/types/README.md` |
| `universe/world.js system.js` | `makeWorld(n, sun)`, `makeSystem(p)`: genome (`pal land air chord heat wet life kind radius ...`) |
| `gfx/kit.js` | `Mesher`: tube lathe grid box ball blade disc; per-vertex `glow sway gloss ao`; `build({crease})`; `bezier spline ico` |
| `gfx/materials.js` | `lit({instanced, interior, doubleSide, wrap, extra...})`, `glowMat`, `halo`, `cast(mesh)`, `fx(obj)`, shared uniforms `U`, `LAYER` |
| `gfx/composite.js` | the air pass; its uniforms `A` (`A.tStars` is a cube texture of the sky, `A.uStarRot`, `A.uStarPow`) |
| `gfx/pipeline.js` | `Pipeline`: `render(scene)`, `camera`, `look` (uExp uFade uWarp uVig uSat uBloom...) |
| `gfx/air.js` | `airOf(world)`, `light(air, {...})` sets all light from the sun's height and weather |
| `dev/viewer.html` | see its header for the URL options |

Materials: opaque things use `lit()`. Anything that glows additively, is transparent or is a sprite is an FX
object: `glowMat/halo` + `fx(obj)`, drawn after the fog. Emissive surfaces: `glow` 1..3.
Extra shader code goes in `lit({ extra: { parsV, vert, vertEnd, parsF, frag, out }, uniforms })`.

## Frames of reference

Positions are double arrays `[x,y,z]` in the *body frame*: the centre of the world you are at is `[0,0,0]`
and it does not turn (the sky does). Up is `norm(pos)`. `terra` is the ground, everywhere:

```
terra.world, terra.R
terra.alt(dir)          altitude of the ground above the sphere at a unit direction (m)
terra.ground(pos)       -> { alt, normal:[x,y,z] }        (reused object: copy what you keep)
terra.height(pos)       pos's height above the ground
terra.sea               altitude of the water or null;  terra.depth(pos): water depth there, 0 on land
terra.wet(dir)          0..1 how damp the place is
```
`player`: `{ pos, vel, up, facing: Vector3, speed, mode:'foot'|'swim'|'glide'|'sit'|'seat'|'cabin', hush 0..1 (1 = unnoticeable), self, lamp }`.
`clock`: `{ t, day 0..1 (0.25 noon, 0.75 midnight at the player), night 0..1, hour:'dawn'|'day'|'dusk'|'night' }`.
`weather`: `{ cloud, fog, storm, wind 0..1, falls:'none'|'rain'|'snow'|..., rain 0..1, sky:'clear'|'cloud'|'rain'|'snow'|'storm'|'fog'|... }`.

Dangerous weather (`game/climate.js`) adds to `weather`: `harsh` 0..1 how bad it is, `next` seconds until it begins (0 while it lasts, Infinity where there is none), and for the picture and the sound
`veil` 0..1 with `sight` in m, `lull` (all is still, just before), `roar` (heard from afar), `turn` of the wind, `haze`. All of it 0 on a world without a dangerous type.

## Modules and the shape they must have

Classes own a `root` (THREE.Object3D) the game adds to the stage, and `update(dt, t, ...)`.

- **life/flora.js** `buildFlora(spec, world)` -> `{ lods: [geo0, geo1, geo2], height, radius, reach, swept, hollow, doubleSide, wrap }` (kit attributes,
  no DOM: also runs in a worker). Budgets in triangles for lods: `BUDGET` at its top (trees and giants have a fourth, cheapest level). Later ways to stand: `life/kin.js` (trees), `life/under.js` (low ones in the woods, `scenery`: nothing asks for them), `life/sea.js` (the sea bed), `life/edge.js` (rims of woods, shallow water, cliffs, heights, poles). `spec.form`: the first fungus and the first flower of a world grow in a way of its own (`life/fungi.js`, `life/heads.js`).
- **life/minerals.js** `buildMineral(spec, world)` same shape, 260/70/16.
- What came to a world later draws from an `Rng` of its own, and in `essence/ecology.js` each group (landmarks, plants, animals) counts its ids from `k0`, so none of them changes the names of another.
- `land: 1` in a world's memory (`universe/world.js` KEPT): it was first visited when the ground had its great shapes. Without the mark the ground stays as it was. Anything later that moves the ground needs `land: 2`. Test: `dev/endless.test.mjs`.
- `gen` in a world's memory: the generation of rules it was first landed on in, or named by a buried case (`game.pin`). It keeps that for good; worlds nobody has been to follow `GEN_NOW`, and the first planet follows `home` in the save. Entries lie under `n.moonOf.sun` (`keyOf`); `worldsOf` in `game/save.js` moves older ones. Generation 1 is out since 2026-12-31 (`GEN_NOW = 1`); a later one is tried with `index.html?gen=2`, on a shelf of its own (`core/keep.js`). About 5 % of planets live. Those have an idea of their own (`universe/idea.js`), and either regions (`planet/biomes.js`) or one order all over (`world.order`, `essence/order.js`), half and half. A type that is drawn but not built yet is stood in for by one of its family (`STAND` in `types.js`) or by `bare`: a dead world with an idea of its own, so that no two are alike. `index.html?test` is the test flight: to any type, cave, storm or hour. Residue and ice are only to be looked at until ships burn them (`FUEL` in `game/work.js`). Tests: `dev/gen1.test.mjs`; one that needs a living world whatever the number begins with `import './old.mjs'`. Test: `dev/planet-types.test.mjs`.
- `land.great` (`terra.great`): the few great places of a world, on the map from the start, with a find in each (`ruins/finds.js` `prizesOf`); old works keep off them. `land.sheet`: a hand of water on a level pan that only the picture knows of, `terra.sea` stays null. `land.scar`: what a moon went through.
- `land.edges`: the world has a life of its own where one thing turns into another. `planet/edges.js` says where a wood ends and which way is out; `niche.at` of a plant is `rim`, `brink`, `cliff`, `high` or `pole`, laid by `build.js _edge` and nowhere else; on a cliff only in the joints of the painted beds (`edges.js bed`, the same sum as in `ground.js`: change both); trees grow low toward heights and poles (`_hard`), no grass lies on the white; `life/haunt.js` gives herds their places (at the water, before a wood, in the open). Never on worlds visited before, nor at the first sun.
- What a base is made of: `ruins/built.js`, its machines `ruins/machines.js`, its furniture `ruins/home.js`, the grain of each material `ruins/surface.js`. Not to be confused with `ruins/works.js`, the old works of a world.
- **gfx/skies.js** `skyOf(world)`: which clouds, night lights, dusk and falling things a world has. **life/meek.js**, **aloft.js**, **deep.js** later bodies; **life/swarm.js**, **patter.js** many small ones, one draw call each.
- Nothing on the graphics card is read back while the game runs: `readPixels` and `getBufferSubData` wait for all that is still to be drawn, with a fence before them or not. `ui/light.js` asks yes or no with occlusion queries instead.
- `tLocal` (the far height map, planet.js): r ground, g crowns, b the highest of both within 150 m; `uLocalTop` the highest of all. The march to the sun stops above them, so a map without b must have something high there.
- A loop in a shader has its length as a number in the code (`farOf(steps)` in `gfx/materials.js`), not as a parameter or a uniform: on plants the same march cost 3 to 10 ms a frame more. `lit({ whole })` is for what is never sifted: no `discard`, so what is hidden is not lit.
- `game/pace.js`: on a slow machine first thin clouds, distant rain, the relief of clouds and far low plants go (`SPARE`, worth half a millisecond in all), then the lines (`TIERS` in `game.js`, 6 to 8 ms each). Test: `dev/pace.test.mjs`.
- `stage.add(obj, pos, true)`: what comes late. It stays out of the picture until its shaders are made (pipeline.js `prepare`), instead of holding the game for them. Not for what would be missed, as the ground is.
- **life/slide.js** `slides(lods, kinds)`: near turns into far without a seam. Every corner of a level also knows its place in the next (`posB norB colB matB`); the shader
  slides it there by distance (`lit({ morph })`), and at the end the two are the same picture, so `planet._fill` can put each plant in one list only. Dithering is for what is far
  (`lit({ reach })`, each plant's own distance in `iVar.w`) and for a cell that has just arrived. Tests: `dev/slide.test.mjs`, and `dev/pops.js` in the running game: nothing near may ever blink.
- **life/fauna.js** `makeCreature(spec, world)` -> `Creature { root, height, length, radius, setPose({ speed, turn, alert 0..1, look:[x,y,z]|null, state }), update(dt, t), dispose() }`.
- **life/creature-lay.js** a species as shapes only (plan and skin), so that the workers can make it: `place.foresee()` asks for everyone who lives here ahead of time, `fauna.grown(spec)` says if it is there.
- **life/herd.js** `class Herd { constructor({ stage, terra, world, eco, bus }) ; update(dt, t, player, clock, weather); near(pos, radius) -> [being]; ring(being, clean) ; dispose() }`.
- **life/singular.js, life/counters.js** as in the fauna brief.
- **ship/** `class Ship { root, interior, exterior, update(dt, t, state), anchors, floorAt(x, z), solids }` in the ship's local frame.
- **seeker/body.js** `class SeekerBody { root, update(dt, t, motion), setSelf(self), hold(tool) }`.
- **crew/** `class Crew`, `class Voice`. **audio/** `class Sound`. **space/** `class Sky, Stars, Chart`; the chart goes on into `Dive` (one system, then one globe) with `Surfaces` (its pictures, in steps) and `veil.js` (what is not known: it is given a family and a number, nothing else). `game/starmap.js` holds its keys and `known(world)`, the one place that says what one knows. **ui/** `class UI`. **ruins/**, **gfx/weather.js**.

`bus` (`core/bus.js`): `bus.on(type, fn)`, `bus.emit(type, data)`. Everything that happens is said there.

- **game/climate.js** `Climate` (`game.climate`): the suit's shield (`shield`, bar `ui/shield.js`), `danger` that gets through to one, `sign` while a storm is near. A danger is a line in `DANGERS`, by the type of the world; `stormAt(world, t)` is pure, so everybody there has the same storm.
  To look at one: `dev/planet.html?danger=blackwell&when=-60&hold=1`, `toWall()` turns to it; in the game `sieve.sky.trial('blackwell', 60)`, `trial(null)` ends it. Test: `dev/climate.test.mjs`.

## Events on the bus

The rules behind the late game (doors, lamps, the other side):

- **game/work.js** `Work`: what hands do on a world: cutting, picking, scanning, and what one orders. `early` (scanner below level 4) hides doors, ringing and echoes.
  Rules without a screen: `craft/heaps.js` (what a thing counts as, and pays for), `goods.js` (what can be ordered), `gear.js` (what one owns), `trio.js` (a weapon of three parts), `tree.js` (its modules and prisms), `lodes.js` and `legends.js` (where those and the legendary parts are), `weapon.js` (how the fight reads it), `potion.js`, `matter.js` (how hard a thing is), `rarity.js` (how rare it is, and so how good), `grades.js` (rare ore), `convert.js` (older saves).
  Pages: `ui/shop.js`, `kit.js` (all one has and wears), `forge.js` and `smith.js` (the crafting bench: weapons, armor) with `preview.js`, `modify.js` (what one has, to be changed there), `made.js` (what was crafted flies into the equipment), `pot.js`; what they share `ui/panes.js`. What was ordered comes down: `game/parcel.js`. In play: potions `game/potions.js`, the base in a fight `ward.js`, small collectors `pocket.js`, the animal at the base `pet.js`, vehicles `ride.js`.
  Large and rare things from close up, along lines: `craft/cut.js` (which, and the rules; test `dev/cut.test.mjs`) `game/cutting.js` `ui/cutting.js`, the way in and out `seeker/camera.js` (`o.near`); all else, or everything with the setting `mining`, the simple way in `game/work.js`. Looks: `craft/view.js` (beam, cut, falling trees), `tool-model.js`, `gear-model.js`, `big-model.js`. See CRAFT.md.
- About the ship on foot: the eye asks how much of the way back from the head is free of the hull (`controller.js meet()`, never from where it is now), the doorposts are rounded (`slide()`), and on the ground the belly itself stops one (`duck()`), not what stands in the cabin. Tests: `dev/eye.test.mjs`, `dev/door.test.mjs`.
- Old machines (`ruins/remainders.js`, about one small place in five): each wants so many of one heap, once, and gives rich ore. Rules `craft/asks.js`; in play `game/requests.js` (`offer`, `give`, `now`); kept in `memory.asks`; the sign over it `ui/asked.js`. Answered, it wakes, points at the next one (`Remainders.next`) and puts that on the map. Test: `dev/asks.test.mjs`.
- Great things far apart (`ruins/works.js`: old works that move, ids `W..`; `ruins/wrecks.js`: hulls half in the ground, one of which one walks into, ids `X..`; `ruins/greats.js`: on one world in five something far larger, ids `G..`; `ruins/settlers.js`: what lives on them and answers a lamp): placed after everything older and clear of it, raised by one class. Where they stand is found in the ruins worker, since asking caves and hard places takes long.
- Scrap: `craft/scrap.js`, drawn by `ruins/scrap.js`.
- Where things lie: `rocky()` in `planet/terrain.js` says how much bare rock there is (ranges, high ground, steep sides); minerals with `niche.geo: [plains, mountains]`
  (`essence/ecology.js`) are sown by it in `planet/build.js`, on land worlds only. The map (M) is `ui/map.js`, its picture `planet/mapper.js` in a worker of its own. It shows
  only what one has found: `memory(world).found`, filled in `game/face.js`. A course set on it is flown along the ground, `acts.over()`. Test: `dev/map.test.mjs`.
- **game/atlas.js** `game.atlas`: what one knows of places (`step(at)` 0 to 4) and wrote on them (names, notes, pins, nine keys, home), stars and ways; its keys carry the sun, and nothing in it makes an entry in `game.worlds`. Its page is `ui/log.js` (`LogList`, `LogPlace`, which the map can use too). A place that is not `clear()` is shown as `veiled()`, which is given nothing of the world. Test: `dev/atlas.test.mjs`.
- The map, from the suns to the ground: **game/starmap.js** `StarMap` (`game.face.map`) opens the chart, reads the hands (`OWN`: its own keys, heard first through `input.own`; `input.fingers` for touch), and hands `state.chart` to **ui/chart.js**, which writes names, filters and keys over the picture. The panel is **ui/panel.js** `panelOf(facts)`, pure; the facts come from **game/facts.js**, which reads nothing of a world one does not know, and what a world is only through `identityOf()` and only after `atlas.read(world)`. **ui/beside.js** is the list over the living picture (window `beside`; the map goes on under it through `map.idle()`). Hearsay: **game/hints.js**, `game.hintOf(p)`, a family or null, only from generation 1 on. The ground of a world one is not at: `face.otherMap(body)`, the same window `map` with `you: null`. Test: `dev/panel.test.mjs`.
- Setting off: **game/leave.js** `Leave`, asked through `acts.ask(to)` (a sun's number, -1 -2 -3 an artefact, or a body of the system here), is the only one that calls `game.goTo()` or gives the ship a world to fly to. It opens **ui/card.js** (`cardOf(facts, LINES)`, pure; a new line on the card is one function in `LINES`; one with `warn` stands on top and makes Stay the first choice), waits for a yes and three seconds, then goes. On the ground it only sets a course and asks again in the air. `deep._hold()` keeps a ship flown by hand inside the system. Names go through `placeName(g, to)`. Test: `dev/card.test.mjs`.
- **game/aim.js** `Aim`: what E means at the helm. `Calm` and `Rest` keep the offer still, `hold(to)` locks (Tab, LB, a tap, a choice on the map), `held` is what is locked now. `acts.aim` and `acts.aimSun` are its answer. Test: `dev/aim.test.mjs`.
- **core/input.js**: Space is one key for faster (`run`, on foot and at the helm) and, tapped or pressed while standing, `jump`; `i.space` says which the moment calls for.
- **crew/wallet.js** `Wallet`: which seekers are yours. Asks a wallet for its address and for nothing else; `chain.holdings(address)` reads the rest.
- **space/far.js**, `far-worker.js`: suns past the list of the first million, worked out in workers as one flies, exact to 2^53. A world out there is
  named by its sun's own number. The bright edge of sight is worked out, not made of suns, and costs the same everywhere.
- **game/gate.js** `Gate`: a world's door. Where it stands, what its three lamps ask for (`gate-kinds.js`), what lights them, what it
  opens on, which star it points to. Kept as `memory(world).gate`. `gate.quiet` is true until the first door is open: nothing else asks
  for attention then. `game.path` lists the doors gone through, `game.letter` the pages found, `count.doors` how many were opened.
- **game/ready.js** `Ready`: the flask, the buttons, hard places, and how far a ring can close (`cap(need)`).
- **game/opening.js** `Opening`: the first thirteen seconds, and the one place (`SITE`) where every journey starts. `STONES`: twelve loose stones and twelve ore rocks laid there by hand (`planet.sow(id, dirs)`), so that the first cutter head is at hand.
- **essence/pairs.js** the twenty-eight pair gifts; `acts.mods` holds what the held ones change, read where it happens.
- How it looks: `ruins/gate.js`, `ruins/otherside.js`, `ruins/holds.js`, `ship/string.js`, `planet.ghosts/find/grow`. The letter: `story/letter.js`.

Caves (`src/caves`): `kinds.js` says what sort each one is (seven large sorts, from narrow warrens to one space 90 m wide, and four small ones) and what all caves of a world have in common: which sorts are usual, how the stone breaks, what they are dressed with. `growths.js` puts together what grows there, six kinds to a world. What walks and floats there is in `beings.js`, what fights there in `beasts/wild.js` (`where: 'cave'`; it never leaves the cave, `fight.js keep()`). `plan.js` says where they are, two nets of cells: `K`, large, one try in 700 m, and `J`, small, between those, so that one is usually within 150 to 350 m.
The ids are in saves: never move a `K` or a `J`. `worker.js` builds them and also finds out where they are (`survey`), `mouth.js` is what is seen of one from afar (standing rock, breath, small lights,
one draw call for all that shines), `caves.js` streams at most four, and has `scan()`, `known()` and `signs()`: a cave that was scanned or seen is in `memory.found` as `cave`, which the map and the compass read.
In a cave: `look.js` draws the rock in the beds it breaks along (`plan.rock`), `shapes.js drip()` gives hanging and standing stone the same form, `water.js` is every pool (one FX mesh each, it mirrors what is on the screen), `centre.js` the one large thing in a great hall, a kind to a world, `lashes.js` the small life on the walls that shuts before a lamp. New things there draw from an `Rng` of their own name: what can be taken is known by its place in the list. The centre keeps off the spot of the deep rare thing, for which `decor.js` repeats the draws of `game/hunt.js cave()`: change both or neither. `dev/cave.html` shows any cave without the game.
On worlds with an idea of their own (`world.idea`) all of that is drawn anew by `deep.js deepOf(world)`, null for every other world: how a hall is cut (`roomAt`), what stands in it (`insideAt`), how passages are cut and run (five more sorts in `kinds.js`), the stone as above ground (`builtAt`, and the same lines in `look.js ROCK.built`: change both), light, air, water. `dress.js` makes the two things such caves are dressed with and what grows there, `heart-of.js` says which heart large caves have and `heart.js` moves it (one draw call; what it keeps are finds of `cave.spots` with `held`), `stir.js` is what goes through the rock now and then, `folk.js` the bodies of `beings.js` there. The worker has no tables of numbers, so the forms of life above go with the world (`world.forms`, set in `caves.js`). `dev/deep.test.mjs` walks them: in, to the end, and out from everywhere.

Families of caves (`src/caves/families.js`): on worlds with `gen` 1 or more the type of the planet says what its caves are (`caveOf(world, site)`), and moons have their own; every older world keeps the row `living`, which is today's path line for line (`dev/caves-old.test.mjs` holds 61 of them to their sums). Each family is one folder, `src/caves/family/<key>/`, and its README says what goes in it. What a cave does to whoever is in it (ice, running sand, currents, a water level of its own) comes from `zones.js` through `caves.feel(p)`, which the walker reads once a step; nothing works in the first room (`porch`). `caves.shelter(p)` says how much of the weather is kept off. `beam.js` is daylight through a crack, `prints.js` the steps that stay.

What a ring shows is in `src/ruins/elsewhere.js` (where, how it looks, the buried cases) and `src/ruins/shapes.js` (the forms,
their names, shared with the book). `memory(world).echoes` and `.opened` hold the ids of what was recorded or dug up,
`game.echoes` what the book shows.

Ledger types (persist; see `essence/ledger.js`) are emitted with the same name. Payloads:

| event | data |
|---|---|
| `arrive` | `{ system }` came to a sun from between the stars; `orbit` `{ world }` near a world from space; `enter-air` `{ world }`; `land` `{ world, first }` ship settled; `leave` `{ world }` |
| `fold` | `{ from, to, duration }` the ship has left a system and is between the stars (to is 0 when flown by hand); ends with `arrive`. See `src/game/deep.js`: systems and the wall of suns are one space, 2e7 m to a lattice unit |
| `step` | `{ surface:'soil'|'rock'|'snow'|'sand'|'water'|'grass'|'metal'|'glass', speed, left }`; `jump`, `touch` `{ speed }`, `splash` `{ size }`, `glide` `{ on }`, `ride` `{ on }`, `blink` |
| `ring-start` `ring-hold` | `{ target, near 0..1, beat }` the fork is ringing; `ring` `{ target, clean 0..1, ok }` let go; `ring-out` `{}` a push with no target |
| `thin-air` `echo-seen` `echo-recorded` | `{ pos }` something unseen is close; `{ site, dist }` a ring has shown a thing from elsewhere; `{ echo, first, world }` it is in the book |
| `cache-seen` `unearth` `cache-open` | `{ pos }`; `{ pos }` a buried case is coming up; `{ item, from, world }` what was in it, and the world that grew there |
| `gate-seen` | `{ pos, first }` a ring has shown the door for the first time on this world |
| `gate-lamp` `gate-lit` | `{ i, n, kind, tone, from, pos }` lamp i has been earned, n of three now, and its light sets off (2.4 s); `{ i, n, pos }` it has arrived |
| `coil` `soar` `breach` | a pair gift at work in the legs: the spring is ready; `{ on }` the ground lets go; out of the water like a fish |
| `counter-asks` `counter-left` `stalker-near` | somebody wants what you do not have yet `{ tone, need }`; and gave up; something follows |
| `gate-knock` | `{ pos, left }` somebody knocked at the shut door; so many lamps are still dark |
| `cut-start` `cut-stop` | `{ pos, spec, band, tool }`; `{ done }` the cutter's beam goes on, or off (see CRAFT.md for all of these) |
| `cut` | `{ pos, seam, on, k, spec }` every frame while it runs |
| `cut-grade` | `{ grade, i, n, pos, last, fine }` a cut line is through and how well (from close up) |
| `cut-glance` | `{ pos, band, tool }` too hard for the tool |
| `chunk` | `{ kind, n }` one piece of what was cut has reached the hand; n: how many in a row |
| `felled` | `{ pos, spec, size, item, n }` it is down, or apart |
| `picked` | `{ pos, item }` taken by hand |
| `scan-out` | `{ pos, far }` a wave from the scanner |
| `scan-hold` | `{ being, k }` a creature held in its light |
| `scanned` | `{ being, spec }` it is known now |
| `identified` | `{ world }` the first scan there has told what it is (`game/identify.js`; written down in `atlas.d.scan`) |
| `built` | `{ gear, was }` something was made |
| `machine-fed` | `{ kind, left, pos }` an old machine was given something; left 0: all it wants |
| `core` | `{ kind, on, pos }` a rare core went into a machine, or came out |
| `parcel` `parcel-land` `parcel-pop` `built` `card` `rank` `look` `pot-in` `pot-boil` `machine-fed` | what is ordered, what grows, what is brewed: the table in `CRAFT.md` |
| `gun-load` | a potion went into the gun on a roof |
| `raid` | creatures of the night are on their way to the base |
| `lure` `lure-won` | a wave comes to the lure post; the wave is beaten |
| `pet` | `{ fed, pos, spec, stays }` an animal by the base was given a plant |
| `leave-note` | `{ on, secs }` the note before she sets off begins to rise; false: it was called off |
| `guild` | `{ kind }` join, give or news of one's own guild (game/guild.js). Its notices carry `guild: 1`, so the playtest leaves their names out |
| `goal` | `{ kind, text }` the goal on the screen is done (goals.js) |
| `cave-seen` `cave` | `{ id, pos }` the mouth of a cave is close for the first time; `{ in, id }` one has gone in under the rock, or come out |
| `gained` `tally` `trip-home` `home-go` `home-cut` `home-gone` `fight-shatter` | the list of what one gathers, the summary of a trip, the way back, a beast that comes apart: `COMBAT.md`, Death |
| `fight-armed` `fight-eased` | `{ pos }` something hostile is near, so the hands fight; nothing is any more. Fighting: `COMBAT.md`; all of these come from `game/fight.js` `said()`; what is shown of it `ui/fight.js`, placed by `face.js _fight()`; the page of the weapons `ui/forge.js` |
| `fight-rouse` `fight-wind` | `{ by, pos }` a beast has seen one; `{ by, move }` it is about to do that |
| `fight-swing` `fight-fire` | `{ by, pos, size }` it struck; `{ by, S, pos }` a shot of anybody's sets off |
| `fight-strike` `fight-move` | `{ id, n 0..2, pos }` one's own blow, id: the weapon; `{ id, name, pos }` the special attack |
| `fight-hit` | `{ on, pos, k, dmg, hide, element }` one hit a beast; k: how well it suited its body, over 1.3 weak, under 0.72 tough |
| `fight-drawn` `fight-away` | `{ id, pos }` the weapon is taken out by will, with no one near; it is put away |
| `fight-hurt` `fight-down` | `{ dmg, pos, element }` one was hit; `{ pos }` one is beaten and wakes aboard |
| `fight-dash` `fight-turned` | `{ pos }`; `{ pos, n }` shots sent back |
| `fight-stun` `fight-fell` | `{ on, pos }`; `{ by, beast, pos, size }` a beast is dead |
| `fight-mote` `fight-matter` | `{ pos }` a little health came to one; `{ name, n, spec, item }` a material, already in the satchel |
| `fight-form` `fight-wear` | `{ form }` learnt; `{ form, pos }` taken, null: oneself again |
| `potion-made` `potion-gulp` | `{ potion, kind, slot, first }` three bottles brewed; `{ potion, slot, fight }` one is being drunk |
| `potion` `potion-broke` | `{ potion, on }` it works, or has worn off (coffee too); `{ potion, pos, n, element }` the bottle on the ground, and how many it hit |
| `mix` | `{ kind, tone, step }` something goes into the still |
| `other-tick` | `{ pos }` on the other side all the clocks tick once, because you stopped |
| `gate-open` `gate-cross` `gate-done` | `{ pos }` the third is lit; `{ in, pos }` walked through, in or back; `{ world, star, page }` back through the door with the thing from the other side, page 1.. of the letter |
| `ghosts` | `{ pos, tones }` a ring has shown outlines of life one cannot see |
| `pair` `made` `sprout` | `{ a, b, name, first }` two natures held at once for the first time; `{ item, first }` a mix nobody made before; `{ pos, spec }` two planted things made a third between them |
| `creature-leads` `creature-there` `stalker-took` | `{ being, to }` it walks ahead to something hidden; `{ being, pos }` it has got there; `{ being, item }` |
| `hold-seen` `hold-rim` `hold-lost` | `{ hold }` a hard place, from far off; `{ hold, ready }` at its rim; `{ hold }` it was too much: one wakes aboard |
| `button` `flask` `ring-short` | `{ tone, first }` one nature that stays for good; `{ on, brew }` drunk out there, or worn off; `{ target, tone }` the ring will not close for want of this nature |
| `gather` | `{ item, spec, world, veiled, first }`; `found` `{ item, world }` an Answer |
| `cast` `bite` `hooked` `lost` `catch` | fishing; `catch` `{ item, spec }` |
| `coffee` `brew-start` `brew-done` `drink` | `{ brew }`; `drink` `{ brew, change:{came,went}, depth }`; `letgo` `{ change }`; `tune-fork` `tune-heart` `plant` `{ item }` |
| `creature-near` | `{ being, spec, dist }` first time close; `startle` `{ spec }`; `giant-seen` `{ spec }` |
| `singular-sign` `met-singular` `singular-rung` `took-note` `left-note` | `{ spec, stage }` |
| `giant-step` `counter-step` `leviathan` | `{ dist, size, pos }`, `{ dist, pos, rest }`, `{ spec, pos, dist }` |
| `counter-near` `counted` `counter-gone` | `{ item }` for what was taken |
| `storm` | `{ kind, on }` a dangerous storm has reached one, or is over |
| `read` | `{ remainder, text }`; `sit` `{ on, where }`; `idle` `{ seconds }` |
| `hour` | `{ hour }` dawn, day, dusk, night begins; `weather` `{ sky }` changed; `veil` `{ tone, open }` |
| `door` `ramp` `engine` `sit-helm` `stand-helm` | the ship |
| `invite` `dismiss` `say` | `{ token }`; `say` `{ token, lines }` a companion speaks |
| `ui-open` `ui-close` `ui-move` `ui-pick` `notice` | the interface; `notice` `{ text }` |

## The interface in the two looks

One interface, two ways of drawing it. In the pixel look (`Settings, Picture, Style: pixels`) every picture is set pixel by pixel in a `Pix`
(`src/ui/pix.js`) and grown by whole steps. In the drawn look `FINE.on` is true and nothing may be seen as pixels:

- A sign is lines and curves: `shape(P, name, ...)` in `src/ui/strokes.js`, one path for each in a square of 24.
- A thing is a picture of its own 3D body: `artIcon(item)`, `piecePix(item, n)`, `toolPix(id, gear, n)` in `src/ui/art.js`, taken by `src/gfx/portrait.js`.
- A field that is worked out point by point (a planet's disc, the flower) is worked out finer: `finer(w, h)`. Its `s` says how many of its points one interface pixel has.
- Everything else goes in with `P.vec((g) => ...)`, a 2d context that counts in interface pixels.
- Pixels are never smoothed, filtered or scaled up to look like more. What is cached for one look is dropped with `FINE.look(f)`.
- The Seeker pictures in Seeker Net are what they are on the chain: their own pixels in both looks.

## The ship on the ground, its engines, the music

- `ship/ramp.js`: `wayDown(ground)` finds where the ramp meets the ground (at most 43 degrees, five sliding parts); `ship.standOn(ground|null)` sets ramp and legs once per landing. `floorAt` walks on the same line. Test: `dev/ramp.test.mjs`.
- `game/flight.js` `HAND`, `SPOOL` and `game/deep.js` `LOW`, `HAND`, `BEND`, `SPOOL`: how fast it goes by hand and how long it takes to get there. The engine ordered in the shop multiplies the limit (`craft/goods.js`).
- `game/sword.js` (`game.sword`): what a fight looks like on oneself: the ready stance and the flinch (`seeker/poses.js`), the arms from inside the hood, the push of the camera (none with `game.calm`). Test: `dev/seeker.test.mjs`; `S.blow()` in `dev/scenes/seeker.js` lays a blow out in moments.
- `audio/fray.js`: every `fight-` event as sound, how many of a sort at once (`ROOM`), a voice for each beast (`voiceOf`), the pulse while armed. Test: `dev/fight-sound.test.mjs`; to measure: `node dev/audio-render.mjs blows:world fight --out dir`.
- `audio/sound.js` `_tide`: the music plays for two or three minutes, fades out over 30 s, is silent for one or two, and comes back over 35 s.

## Guilds

Three artefacts hang in the empty inside of the pyramid, new ones every 14 days. Guilds of up to five give them materials; who has given the most holds one. There is no server:
players' games send each other small signed messages over public Nostr relays, and every game counts them by itself (`src/guild/rules.js`, pure, the same result for all, whatever the order).
Rules, dates and the places of the artefacts must therefore not change while a season runs. `src/net/post.js` is the worker that talks to the relays: it signs, checks signatures, asks page by page,
sends again what a relay lacks. `src/game/guild.js` is the player's part, `src/ui/guild.js` the page, `src/space/artefacts.js` what one sees.

- Nothing is loaded or sent before the player says yes on the page. The key is made then, is used for nothing else and stays in the browser (`sieve.guild`), also when the journey is wiped.
- A guild's code gives a key; whoever has the code can sign that they belong. The code itself is never sent.
- Names are put together from lists, so there is nothing to moderate. Text from others is never shown.
- A course may be a sun's number or -1, -2, -3: the artefacts (deep.js `spotAt`). Anything that takes `toCourse` for a prime must ask whether it is above 0.
- `space/artefact-shapes.js` (pure) grows a body, `artefact-worker.js` runs it off the main thread, `artefacts.js` draws it; `sky.things` paints them into the night of a system. Look: `dev/viewer.html?scene=artefact&ground=0&air=0&kind=hopf&seed=1&view=3,0.4,0.3&color=1,0.4,0.2`.
- To try it alone: `node dev/relay.mjs` and `index.html?relays=ws://127.0.0.1:8161` (only on localhost). Never test on the public relays.

## The first half hour, played by a program

`node dev/half-hour.mjs <folder> [minute] [go]`: a new player in the real game, through real keys, walking everywhere, about four times as fast as the clock. It writes the minute of each step, refused presses, texts that stand long, time spent without a way, deaths, and takes a picture at each step.
Without `go` it begins a new journey, with `go` it goes on from `<folder>/state.json`; a few minutes of play at a time. `CUTS=1` also writes every cut, fight and where it was. The player itself is `dev/half-hour-bot.js`: it follows the goal on the screen, and fights worse than a person. No two runs are quite the same.

